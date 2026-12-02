/**
 * Python Coding Lab (`ye`/`he` in the bundle's PythonLab chunk).
 *
 * Resolves `?lesson=` (default `first-python-program`) and `?project=`
 * (either project via a direct link). The starter <select> lists all
 * lessons plus BOTH projects from the shared PROJECTS array (P1-3 fix;
 * Phase 1 listed only the CSV project). Runs code in a WARM Pyodide
 * worker (src/workers/pyodideWorker.ts, Phase 2 §P1-2): one worker per
 * Lab session, reused across runs, terminated only on Stop, the
 * execution timeout, a worker failure, or unmount — never after a
 * successful run. Each run still gets a fresh Python namespace (the
 * worker's run_student builds one per call) and fresh stdout/stderr
 * buffers.
 *
 * Timers: 30s Pyodide load timeout (cold first run only), 60s
 * package-load allowance between `ready`/`started` (OWNER-TO-CONFIRM —
 * starting value from the plan, to confirm by measuring the heaviest
 * first load, ml-setup), 8s execution limit after `started` (the worker
 * posts `started` after loadPackagesFromImports and just before exec,
 * so package-download time is not charged against execution).
 * `onmessage` kinds `ready` / `started` / `failure` / `result`; the
 * handler is re-attached on every run so it always closes over the
 * current run's mode/code (plan §P1-2(b) option (a)). "Check output"
 * passes when the output matches `lesson.output + "\n"` exactly (or
 * the project tests pass) and records the lesson/project id in
 * `coding` / `projects`.
 *
 * §P1-1: the worker loads the packages the student's source imports
 * before executing it, so the 24 loadable lessons (numpy, pandas,
 * scikit-learn, SciPy, Matplotlib, Pillow) run in the lab. TensorFlow is
 * NOT in Pyodide and neither is Seaborn (verified against the 0.27.7
 * package index, 2026-12-02): the three TF lessons and the two seaborn
 * lessons still raise ModuleNotFoundError, and the Lab shows the
 * honest-note disclosure in the Hint panel for them instead of
 * pretending otherwise.
 * §Audit-2 item 4(c): stderr is reported separately from real errors —
 * a run that only writes to stderr (logging) is not a failure, and the
 * "Check output" comparison uses stdout followed by stderr.
 */
import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Play,
  RotateCcw,
  Save,
  Square,
  SquareTerminal,
} from "lucide-react";
import { useAcademy } from "../lib/progress";
import {
  CSV_PROJECT,
  LESSONS,
  LESSON_MAP,
  PROJECTS,
  QUIZ_PROJECT,
  lessonUrl,
} from "../lib/catalog";
import type { Lesson, Project } from "../data/types";
import { PageHeader } from "./PageHeader";
import { MonacoEditor } from "./MonacoEditor";

const DRAFT_LIMIT = 16_000;
const LOAD_TIMEOUT_MS = 30_000;
const EXECUTION_LIMIT_MS = 8_000;
/**
 * P1-2: package-load allowance between `ready`/`started` — the plan's
 * 60 s starting value, OWNER-TO-CONFIRM by measuring the heaviest first
 * load (ml-setup: numpy+pandas+matplotlib+seaborn). It is not a
 * verified figure; if measurement shows it is within 20% of the limit,
 * adjust this constant — do not weaken the loader.
 */
const PACKAGE_LOAD_TIMEOUT_MS = 60_000;
/**
 * P1-1 honest limit: TensorFlow is not in Pyodide, so these three
 * lessons cannot run in the lab. The Lab shows the honest-note
 * disclosure for them in the Hint panel (plan §P1-1(b)).
 * The same note is also the 4th codeNotes entry of each of the three
 * lessons in src/data/lessons-ml.ts (the plan's codeNotes edit, applied
 * by the coordinator after the fix worker's handover). The two copies
 * are a deliberate duplicate: the Hint panel renders only codeNotes[0],
 * so the panel copy is needed for the note to show in the Lab. If the
 * wording ever changes, edit BOTH copies together.
 */
const TENSORFLOW_LESSON_IDS: ReadonlySet<string> = new Set([
  "ml-cnn",
  "ml-neural-networks",
  "ml-rnn-lstm",
]);

/**
 * Audit-2 item 4(b): Seaborn is not in Pyodide 0.27.7 either (no wheel
 * in the package index — verified against pyodide-lock.json and by a
 * real run, 2026-12-02), so these two lessons cannot run in the lab.
 * Same disclosure pattern as TENSORFLOW_LESSON_IDS above: the note is
 * also the last codeNotes entry of ml-setup (ml-seaborn-plots already
 * discloses it in codeNotes[1]). If the wording ever changes, edit both
 * copies together.
 */
const SEABORN_LESSON_IDS: ReadonlySet<string> = new Set([
  "ml-setup",
  "ml-seaborn-plots",
]);

/** Local error boundary for the lazy Monaco chunk (the bundle's `ue`). */
class MonacoErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const MonacoEditorLazy = lazy(() =>
  import("./MonacoEditor").then((module) => ({ default: module.MonacoEditor })),
);

interface TraceEvent {
  line: number;
  scope: string;
  values: Record<string, string>;
}

interface LabResult {
  output: string;
  /** Standard-error text (logging, warnings) — displayed separately, never a failure. */
  stderr: string;
  error: string;
  errorLine: number | null;
  trace: TraceEvent[];
  traceTruncated: boolean;
  outputTruncated: boolean;
}

type WorkerMessage =
  | { kind: "ready" }
  | { kind: "started" }
  | { kind: "failure"; message: string }
  | { kind: "result"; result: LabResult };

type RunStatus = "idle" | "loading" | "running";
type CheckStatus = "" | "match" | "mismatch" | "saved" | "loaded";

export default function PythonLab() {
  const [searchParams, setSearchParams] = useSearchParams();
  const lesson =
    LESSON_MAP.get(searchParams.get("lesson") ?? "") ??
    LESSON_MAP.get("first-python-program") ??
    LESSONS[0];
  const projectParam = searchParams.get("project");
  const project =
    projectParam === QUIZ_PROJECT.id
      ? QUIZ_PROJECT
      : projectParam === CSV_PROJECT.id
        ? CSV_PROJECT
        : null;
  return (
    <PythonLabRunner
      key={project?.id ?? lesson.id}
      lesson={lesson}
      project={project}
      onSelect={(id) =>
        setSearchParams(
          id === CSV_PROJECT.id || id === QUIZ_PROJECT.id ? { project: id } : { lesson: id },
          { replace: true },
        )
      }
    />
  );
}

function PythonLabRunner({
  lesson,
  project,
  onSelect,
}: {
  lesson: Lesson;
  project: Project | null;
  onSelect: (id: string) => void;
}) {
  const { state, label, update } = useAcademy();
  const current = project ?? lesson;
  const [code, setCode] = useState(current.code ?? "");
  const [plainEditor, setPlainEditor] = useState(false);
  const [result, setResult] = useState<LabResult | null>(null);
  const [executedSource, setExecutedSource] = useState("");
  const [status, setStatus] = useState<RunStatus>("idle");
  const [error, setError] = useState("");
  const [check, setCheck] = useState<CheckStatus>("");
  const [traceStep, setTraceStep] = useState(0);
  const workerRef = useRef<{ worker: Worker; timer: ReturnType<typeof setTimeout> } | null>(null);
  const traceEvent = result?.trace[traceStep];
  const running = status !== "idle";
  const codeUnchanged = code === executedSource;

  function stopWorker() {
    if (workerRef.current) {
      workerRef.current.worker.terminate();
      clearTimeout(workerRef.current.timer);
      workerRef.current = null;
    }
  }

  useEffect(() => stopWorker, []);

  /**
   * P1-2: `resetRunState` (the plan's `R()`) clears the run state
   * WITHOUT terminating the warm worker. Used by: the result branch, the
   * Reset code button, the Load draft button, and the start of a new run
   * (to clear a stale result/error before the next run posts).
   */
  function resetRunState() {
    setStatus("idle");
    setError("");
    setResult(null);
    setTraceStep(0);
  }

  /**
   * P1-2: `stop` (the plan's `N()`) terminates the worker AND clears the
   * run state. Used by: the Stop button, the timeout/failure paths
   * (via `fail`), and unmount (via `stopWorker` directly).
   */
  function stop() {
    stopWorker();
    resetRunState();
  }

  function run(mode: "run" | "trace" | "check") {
    // P1-2: a new run no longer terminates anything at entry — the warm
    // worker is reused. (Previously `stop()` ran here unconditionally,
    // even for empty code, which killed the worker before validation.)
    resetRunState();
    if (!code.trim() || code.length > DRAFT_LIMIT) {
      setError(label(
        "Enter between 1 and 16,000 characters of Python.",
        "Python ਦੇ 1 ਤੋਂ 16,000 ਅੱਖਰ ਲਿਖੋ।",
      ));
      return;
    }
    const fail = (message = "") => {
      stopWorker();
      setStatus("idle");
      setError(message);
    };
    // Reuse the warm worker when there is one; create it only on the
    // first run or after a Stop/timeout/failure/unmount.
    const existing = workerRef.current;
    let worker: Worker;
    if (existing) {
      worker = existing.worker;
      // Warm path: Pyodide is already loaded, so the wait ahead is
      // package loading, not the runtime load — the 60 s package-load
      // allowance applies (OWNER-TO-CONFIRM, see the constant above).
      clearTimeout(existing.timer);
      existing.timer = setTimeout(
        () =>
          fail(label(
            "Packages took too long to load.",
            "Packages ਲੋਡ ਹੋਣ ਵਿੱਚ ਬਹੁਤ ਸਮਾਂ ਲੱਗਾ।",
          )),
        PACKAGE_LOAD_TIMEOUT_MS,
      );
      setStatus("running");
    } else {
      try {
        worker = new Worker(new URL("../workers/pyodideWorker.ts", import.meta.url), {
          type: "module",
        });
      } catch {
        setError(label(
          "This browser could not start a Python worker.",
          "ਇਹ Browser Python Worker ਸ਼ੁਰੂ ਨਹੀਂ ਕਰ ਸਕਿਆ।",
        ));
        return;
      }
      setStatus("loading");
      workerRef.current = {
        worker,
        timer: setTimeout(
          () =>
            fail(label(
              "Python took too long to load.",
              "Python ਲੋਡ ਹੋਣ ਵਿੱਚ ਬਹੁਤ ਸਮਾਂ ਲੱਗਾ।",
            )),
          LOAD_TIMEOUT_MS,
        ),
      };
    }
    // P1-2 option (a): re-attach the handler on EVERY run() call, exactly
    // as before, so the `result` branch's `mode === "check"` test and
    // `setExecutedSource(code)` refer to the current run. Attaching the
    // handler once per worker would capture a stale run mode — that bug
    // is deliberately not introduced here.
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const data = event.data;
      if (workerRef.current?.worker !== worker) return;
      if (data.kind === "ready") {
        // Cold first run only: Pyodide has loaded; package loading is
        // next, under its own 60 s allowance (not the 8 s execution
        // limit). `ready` is posted exactly once per worker lifetime.
        clearTimeout(workerRef.current.timer);
        workerRef.current.timer = setTimeout(
          () =>
            fail(label(
              "Packages took too long to load.",
              "Packages ਲੋਡ ਹੋਣ ਵਿੱਚ ਬਹੁਤ ਸਮਾਂ ਲੱਗਾ।",
            )),
          PACKAGE_LOAD_TIMEOUT_MS,
        );
        setStatus("running");
        return;
      }
      if (data.kind === "started") {
        // Packages loaded, execution starting now: the 8-second
        // execution limit runs from here, not from `ready`.
        clearTimeout(workerRef.current.timer);
        workerRef.current.timer = setTimeout(
          () =>
            fail(label(
              "Execution exceeded the eight-second limit.",
              "ਕੋਡ ਅੱਠ ਸਕਿੰਟਾਂ ਦੀ ਹੱਦ ਤੋਂ ਵੱਧ ਚੱਲਿਆ।",
            )),
          EXECUTION_LIMIT_MS,
        );
        return;
      }
      if (data.kind === "failure") {
        fail(
          label(
            "Python runtime error. Try running again.",
            "Python Runtime ਵਿੱਚ ਗਲਤੀ। ਫਿਰ ਚਲਾਓ।",
          ) + `\n${data.message}`,
        );
        return;
      }
      // P1-2: the result branch resets state WITHOUT terminating
      // (previously it called `fail()`, which terminated the worker
      // after every successful run). The warm worker stays alive.
      clearTimeout(workerRef.current.timer);
      resetRunState();
      setResult(data.result);
      setExecutedSource(code);
      if (mode === "check") {
        // Audit-2 item 4(c): only a real exception fails a run — stderr
        // (logging, warnings) is not an error. The expected output is
        // stdout followed by stderr: the two streams are separate
        // buffers, so order across them is not preserved — a lesson
        // whose documented output interleaves the two cannot pass, and
        // none does (python-debugging prints all stdout first).
        const passed =
          !data.result.error &&
          !data.result.outputTruncated &&
          (project !== null ||
            data.result.output + data.result.stderr === (lesson.output ?? "") + "\n");
        setCheck(passed ? "match" : "mismatch");
        if (passed) {
          if (project) {
            if (!state.projects.includes(current.id)) {
              update({ projects: [...state.projects, current.id] });
            }
          } else if (!state.coding.includes(current.id)) {
            update({ coding: [...state.coding, current.id] });
          }
        }
      }
    };
    worker.onerror = () =>
      fail(label(
        "Python worker stopped unexpectedly. Try running again.",
        "Python Worker ਅਚਾਨਕ ਰੁਕ ਗਿਆ। ਫਿਰ ਚਲਾਓ।",
      ));
    worker.postMessage({
      source: code,
      trace: mode === "trace",
      checks: mode === "check" ? project?.checks : undefined,
    });
  }

  const editorLabel = label("Python source", "Python Source code");
  const plainEditorElement = (
    <textarea
      className="plain-editor"
      spellCheck={false}
      aria-label={editorLabel}
      value={code}
      readOnly={running}
      maxLength={DRAFT_LIMIT}
      onChange={(event) => setCode(event.currentTarget.value)}
    />
  );

  return (
    <>
      <PageHeader
        title={label("Python Coding Lab", "Python ਕੋਡਿੰਗ ਲੈਬ")}
        description={label(
          "Write Python, run it in your browser, and inspect the result.",
          "Python ਲਿਖੋ, Browser ਵਿੱਚ ਚਲਾਓ ਅਤੇ ਨਤੀਜਾ ਵੇਖੋ।",
        )}
      />
      {project && (
        <section className="panel lesson-section">
          <div className="split wrap">
            <h2>{project.title[state.ui]}</h2>
            <Link className="text-link" to="/projects">
              {label("Project requirements and walkthrough", "Project ਦੀਆਂ ਲੋੜਾਂ ਅਤੇ ਹੱਲ ਦੇ ਕਦਮ")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <p>
            {project.id === "quiz-oop-project"
              ? label(
                  "Define Question and Quiz and run the project tests. The tests call your classes and check the scores.",
                  "Question ਅਤੇ Quiz ਬਣਾਓ ਅਤੇ Project ਦੀਆਂ ਜਾਂਚਾਂ ਚਲਾਓ। ਜਾਂਚਾਂ ਤੁਹਾਡੀਆਂ Classes ਨੂੰ ਚਲਾ ਕੇ Score ਵੇਖਦੀਆਂ ਹਨ।",
                )
              : label(
                  "Define summarize_expenses(text) and run the project tests. The tests call your function and check what it returns.",
                  "summarize_expenses(text) ਬਣਾਓ ਅਤੇ Project ਦੀਆਂ ਜਾਂਚਾਂ ਚਲਾਓ। ਜਾਂਚਾਂ ਤੁਹਾਡੇ Function ਨੂੰ ਚਲਾ ਕੇ ਉਸ ਦਾ ਵਾਪਸੀ ਮੁੱਲ ਵੇਖਦੀਆਂ ਹਨ।",
                )}
          </p>
        </section>
      )}
      <div className="python-lab-grid">
        <section className="panel python-editor-panel">
          <div className="sandbox-toolbar split wrap">
            <label className="field inline-field">
              {label("Starter example", "ਸ਼ੁਰੂਆਤੀ ਉਦਾਹਰਨ")}
              <select value={current.id} disabled={running} onChange={(event) => onSelect(event.currentTarget.value)}>
                {LESSONS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title[state.ui]}
                  </option>
                ))}
                {PROJECTS.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title[state.ui]}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="text-button" onClick={() => setPlainEditor(!plainEditor)}>
              {plainEditor
                ? label("Monaco editor", "Monaco Editor")
                : label("Plain text editor", "ਸਾਦਾ ਟੈਕਸਟ Editor")}
            </button>
          </div>
          <div className="editor-title">
            <SquareTerminal size={17} aria-hidden="true" />{" "}
            <span lang="en">main.py</span>
          </div>
          {plainEditor ? (
            plainEditorElement
          ) : (
            <MonacoErrorBoundary fallback={plainEditorElement}>
              <Suspense fallback={plainEditorElement}>
                <MonacoEditorLazy
                  value={code}
                  onChange={setCode}
                  label={editorLabel}
                  readOnly={running}
                  line={codeUnchanged ? traceEvent?.line ?? null : null}
                  errorLine={codeUnchanged ? result?.errorLine ?? null : null}
                />
              </Suspense>
            </MonacoErrorBoundary>
          )}
          <div className="sandbox-toolbar button-row">
            <button type="button" className="button primary" disabled={running} onClick={() => run("run")}>
              <Play size={16} aria-hidden="true" />
              {label("Run code", "ਕੋਡ ਚਲਾਓ")}
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={!running}
              onClick={() => {
                stop();
                setError(label("Execution stopped.", "ਕੋਡ ਚੱਲਣਾ ਰੁਕ ਗਿਆ।"));
              }}
            >
              <Square size={15} aria-hidden="true" />
              {label("Stop execution", "ਕੋਡ ਰੋਕੋ")}
            </button>
            <button type="button" className="button secondary" disabled={running} onClick={() => run("trace")}>
              {label("Trace execution", "ਕਦਮ ਵੇਖੋ")}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                // P1-2: Reset clears code state only — it must NOT
                // terminate the warm worker (previously `stop()`).
                resetRunState();
                setCode(current.code ?? "");
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
              {label("Reset code", "ਕੋਡ ਮੁੜ ਸੈੱਟ ਕਰੋ")}
            </button>
          </div>
          <div className="sandbox-toolbar button-row drafts">
            <button
              type="button"
              className="text-button"
              disabled={code.length > DRAFT_LIMIT}
              onClick={() => {
                update({ drafts: { ...state.drafts, [current.id]: code } });
                setCheck("saved");
              }}
            >
              <Save size={15} aria-hidden="true" />
              {label("Save draft", "Draft ਸੰਭਾਲੋ")}
            </button>
            <button
              type="button"
              className="text-button"
              disabled={state.drafts[current.id] === undefined}
              onClick={() => {
                // P1-2: Load draft clears run state only — it must NOT
                // terminate the warm worker (previously `stop()`).
                resetRunState();
                setCode(state.drafts[current.id]);
                setCheck("loaded");
              }}
            >
              {label("Load draft", "Draft ਲੋਡ ਕਰੋ")}
            </button>
          </div>
        </section>
        <section className="panel python-console-panel">
          <h2 className="icon-heading">
            <SquareTerminal size={19} aria-hidden="true" />
            {label("Output console", "Output Console")}
          </h2>
          <pre className="terminal" aria-live="polite" data-testid="python-output">
            {result?.output ?? ""}
          </pre>
          {result?.stderr ? (
            <>
              {/* Audit-2 item 4(c), fix-pass 2026-12-02: the Punjabi half
                  below is a manually-written draft for owner confirmation
                  ("standard" and "output" kept as transliterated technical
                  terms, per house style). */}
              <h3>{label("Standard error output", "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ")}</h3>
              <pre className="terminal" aria-live="polite" data-testid="python-stderr">
                {result.stderr}
              </pre>
            </>
          ) : null}
          <h3>
            {label("Errors", "ਗਲਤੀਆਂ")}
            {result?.errorLine
              ? label(` · line ${result.errorLine}`, ` · ਲਾਈਨ ${result.errorLine}`)
              : ""}
          </h3>
          <pre className="terminal error-console" aria-live="polite" data-testid="python-error">
            {result?.error || error}
          </pre>
          <div className="status-line" role="status">
            {status === "loading" && label("Loading Python…", "Python ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…")}
            {status === "running" && label("Running…", "ਕੋਡ ਚੱਲ ਰਿਹਾ ਹੈ…")}
            {check === "match" &&
              (project
                ? label(
                    `All ${project.cases.length} project tests passed.`,
                    `Project ਦੀਆਂ ਸਾਰੀਆਂ ${project.cases.length} ਜਾਂਚਾਂ ਪਾਸ ਹੋਈਆਂ।`,
                  )
                : label("Output matches.", "Output ਮਿਲਦਾ ਹੈ।"))}
            {check === "mismatch" &&
              (project
                ? label("Project tests failed.", "Project ਦੀਆਂ ਜਾਂਚਾਂ ਫੇਲ੍ਹ ਹੋਈਆਂ।")
                : label(
                    "Output differs. Check the lines and their order.",
                    "Output ਵੱਖਰਾ ਹੈ। ਲਾਈਨਾਂ ਅਤੇ ਕ੍ਰਮ ਦੀ ਜਾਂਚ ਕਰੋ।",
                  ))}
            {check === "saved" && label("Draft saved in this browser.", "Draft ਇਸ Browser ਵਿੱਚ ਸੰਭਾਲਿਆ ਗਿਆ।")}
            {check === "loaded" && label("Draft loaded.", "Draft ਲੋਡ ਹੋ ਗਿਆ।")}
            {result?.outputTruncated &&
              label("Console output was capped.", "Console Output ਨੂੰ ਸੀਮਤ ਕੀਤਾ ਗਿਆ।")}
          </div>
          <button type="button" className="button primary" disabled={running} onClick={() => run("check")}>
            <Check size={16} aria-hidden="true" />
            {project
              ? label("Run project tests", "Project ਦੀਆਂ ਜਾਂਚਾਂ ਚਲਾਓ")
              : label("Check output", "Output ਜਾਂਚੋ")}
          </button>
          <details className="coding-hint">
            <summary>
              {project
                ? label("Hint and sample return value", "ਇਸ਼ਾਰਾ ਅਤੇ ਨਮੂਨਾ ਵਾਪਸੀ ਮੁੱਲ")
                : label("Hint and expected output", "ਇਸ਼ਾਰਾ ਅਤੇ ਉਮੀਦ ਕੀਤਾ Output")}
            </summary>
            <p>{(project ? project.guidance[0] : lesson.codeNotes[0])[state.ui]}</p>
            {/* Audit-2 fix-pass 2026-12-02: the Punjabi half of the honest
                lab note below is a draft for owner confirmation. */}
            {!project && TENSORFLOW_LESSON_IDS.has(lesson.id) && (
              <p>
                {label(
                  "Honest lab note: TensorFlow is not available in the browser PythonLab, so this lesson runs on the learner's own computer, where TensorFlow is installed; it will not run in the lab.",
                  "ਇਮਾਨਦਾਰ ਲੈਬ ਨੋਟ: TensorFlow Browser PythonLab ਵਿੱਚ ਉਪਲਬਧ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਇਹ ਪਾਠ ਆਪਣੇ ਕੰਪਿਊਟਰ ਉੱਤੇ ਚਲਾਓ, ਜਿੱਥੇ TensorFlow ਇੰਸਟਾਲ ਹੈ; ਇਹ ਲੈਬ ਵਿੱਚ ਨਹੀਂ ਚੱਲੇਗਾ।",
                )}
              </p>
            )}
            {/* Audit-2 fix-pass 2026-12-02: the Punjabi half of the honest
                lab note below is a draft for owner confirmation. */}
            {!project && SEABORN_LESSON_IDS.has(lesson.id) && (
              <p>
                {label(
                  "Honest lab note: Seaborn is not available in the browser PythonLab, so this lesson runs on the learner's own computer, where Seaborn is installed; it will not run in the lab.",
                  "ਇਮਾਨਦਾਰ ਲੈਬ ਨੋਟ: Seaborn Browser PythonLab ਵਿੱਚ ਉਪਲਬਧ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਇਹ ਪਾਠ ਆਪਣੇ ਕੰਪਿਊਟਰ ਉੱਤੇ ਚਲਾਓ, ਜਿੱਥੇ Seaborn ਇੰਸਟਾਲ ਹੈ; ਇਹ ਲੈਬ ਵਿੱਚ ਨਹੀਂ ਚੱਲੇਗਾ।",
                )}
              </p>
            )}
            <pre className="expected-output">{current.output ?? ""}</pre>
            <Link className="text-link" to={project ? "/projects" : lessonUrl(lesson.id)}>
              {label("Read the solution walkthrough", "ਹੱਲ ਦੇ ਕਦਮ ਪੜ੍ਹੋ")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </details>
        </section>
      </div>
      {traceEvent && result && (
        <section className="panel lesson-section trace-panel">
          <div className="split wrap">
            <h2>{label("Execution trace", "ਕੋਡ ਦੇ ਕਦਮ")}</h2>
            <strong>
              {label(
                `Step ${traceStep + 1} of ${result.trace.length}`,
                `ਕਦਮ ${traceStep + 1} / ${result.trace.length}`,
              )}
            </strong>
          </div>
          <p>
            {label(
              `Before line ${traceEvent.line} in ${traceEvent.scope}. Values show the current Python frame.`,
              `${traceEvent.scope} ਵਿੱਚ ਲਾਈਨ ${traceEvent.line} ਚੱਲਣ ਤੋਂ ਪਹਿਲਾਂ ਮੌਜੂਦਾ Frame ਦੇ ਮੁੱਲ।`,
            )}
          </p>
          <pre className="expected-output">
            {executedSource.split("\n")[traceEvent.line - 1]}
          </pre>
          {Object.keys(traceEvent.values).length ? (
            <table>
              <thead>
                <tr>
                  <th>{label("Name", "ਨਾਮ")}</th>
                  <th>{label("Value", "ਮੁੱਲ")}</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(traceEvent.values).map(([name, value]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">
              {label(
                "No local names are bound at this step.",
                "ਇਸ ਕਦਮ ਤੇ ਕੋਈ ਸਥਾਨਕ ਨਾਮ ਨਹੀਂ ਜੁੜਿਆ।",
              )}
            </p>
          )}
          {result.traceTruncated && (
            <p>
              {label(
                "The trace shows the first 100 line events.",
                "Trace ਪਹਿਲੀਆਂ 100 ਲਾਈਨ ਘਟਨਾਵਾਂ ਦਿਖਾਉਂਦਾ ਹੈ।",
              )}
            </p>
          )}
          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              disabled={traceStep === 0}
              onClick={() => setTraceStep(traceStep - 1)}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              {label("Previous trace step", "ਪਿਛਲਾ Trace ਕਦਮ")}
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={traceStep === result.trace.length - 1}
              onClick={() => setTraceStep(traceStep + 1)}
            >
              {label("Next trace step", "ਅਗਲਾ Trace ਕਦਮ")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      )}
      {/* Audit-2 fix-pass 2026-12-02: the Punjabi half of the footer note
          below (loadable-package list corrected: Seaborn is NOT loadable)
          is a draft for owner confirmation. */}
      <p className="muted runtime-note">
        {label(
          "The lab runs your code in a browser worker. It can load NumPy, pandas, scikit-learn, SciPy, Matplotlib and Pillow. Interactive input, TensorFlow, Seaborn and desktop-only packages are outside this lab. Run code you trust.",
          "ਲੈਬ ਤੁਹਾਡਾ ਕੋਡ Browser Worker ਵਿੱਚ ਚਲਾਉਂਦੀ ਹੈ। ਇਹ NumPy, pandas, scikit-learn, SciPy, Matplotlib ਅਤੇ Pillow ਲੋਡ ਕਰ ਸਕਦੀ ਹੈ। Interactive input, TensorFlow, Seaborn ਅਤੇ Desktop ਵਾਲੇ Packages ਇੱਥੇ ਉਪਲਬਧ ਨਹੀਂ ਹਨ। ਭਰੋਸੇਯੋਗ ਕੋਡ ਚਲਾਓ।",
        )}
      </p>
    </>
  );
}
