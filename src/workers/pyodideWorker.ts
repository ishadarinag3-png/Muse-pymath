/**
 * Pyodide runner worker — faithful port of the bundle's
 * runtime.worker-C2yNbGSO.js (Pyodide 0.27.7 from jsDelivr).
 *
 * Protocol (Phase 2, FIX-PLANS-P0-P1.md §P1-1 + §P1-2):
 * - WARM worker: the Pyodide instance and the run_student proxy are
 *   created ONCE per worker lifetime (module-scope `pyodide` /
 *   `runStudent`, guarded by `if (!pyodide)`) and reused across runs.
 *   The lab terminates the worker only on Stop, the execution timeout,
 *   a failure, or unmount — never after a successful run.
 * - Fresh state per run is preserved exactly as the bundle had it:
 *   `run_student` creates a fresh namespace ({"__name__": "__main__"})
 *   on every call, and fresh stdout/stderr buffers are created and
 *   re-attached on every message, so one run's variables and output
 *   cannot leak into the next. What IS shared across runs, deliberately,
 *   is `sys.modules` (imported packages stay imported — the warm
 *   benefit) and the MEMFS filesystem.
 * - The worker loads Pyodide fresh on its first message, posts
 *   { kind: "ready" } exactly once per worker lifetime, then on every
 *   run: loads the packages the student's source imports
 *   (loadPackagesFromImports — §P1-1), posts { kind: "started" } just
 *   before executing, runs the student's code, flushes the streams and
 *   posts { kind: "result", result }; on load failure it posts
 *   { kind: "failure", message }.
 *
 * Message in:  { source, trace, checks }
 * Message out: { kind: "ready" }              (once per worker lifetime)
 *              { kind: "started" }            (per run, after packages load)
 *              { kind: "result", result: { error, errorLine, trace,
 *                traceTruncated, output, stderr, outputTruncated } }
 *              { kind: "failure", message }
 *
 * `error` is a real exception only; `stderr` is the run's standard-error
 * text (logging, warnings), reported separately and never treated as
 * failure. The Lab's "Check output" compares `output + stderr` against
 * the lesson's documented output (stdout first, then stderr — the two
 * streams are separate buffers, so order across them is not preserved;
 * no current lesson interleaves them).
 *
 * The embedded Python `run_student(source, tracing, checks)` runs the code
 * in a fresh namespace ({"__name__": "__main__"}), optionally with a
 * sys.settrace line recorder (student frames only, first 100 lines,
 * at most 16 locals per line, reprlib short reprs), then execs the
 * project `checks` source in the same namespace. Stdout/stderr are
 * byte-capped at 24,000 bytes each. The error line comes from the
 * SyntaxError lineno, or the last <student> traceback frame.
 *
 * TensorFlow is NOT in Pyodide (no wasm wheel exists): the three TF
 * lessons (ml-cnn, ml-neural-networks, ml-rnn-lstm) still raise
 * ModuleNotFoundError in the lab. Seaborn is NOT in Pyodide either — no
 * seaborn wheel exists in the 0.27.7 package index (verified against the
 * published pyodide-lock.json, 351 packages, and by a real run,
 * 2026-12-02): the two seaborn lessons (ml-setup, ml-seaborn-plots)
 * still raise ModuleNotFoundError. Both limits are disclosed honestly in
 * the Lab (see PythonLab.tsx), not worked around — there is no fake fix.
 * Net: 24 of the 29 package lessons load in the lab (the P1-1 plan's
 * "26/29" was wrong — it counted seaborn as loadable).
 *
 * Audit-2 item 4(b): the loader's own chatter must not pollute the
 * measured output. loadPackagesFromImports prints "Loading …" / "Loaded
 * …" (and "… already loaded …" on later runs) to stdout, so the worker
 * attaches a DISCARD sink during the load phase and only attaches the
 * real buffers after the packages load. It also warms the source's
 * top-level imports in the load phase (extractTopLevelImports), so
 * first-import side effects — notably matplotlib building its font cache,
 * which prints to stderr — happen before the measured run starts.
 * Both steps run under the Lab's 60 s package-load allowance, not the
 * 8 s execution limit.
 *
 * Audit-2 item 4(c): stderr is NOT merged into `error` any more.
 * `error` carries only a real exception (parsed.error); stderr content
 * (logging, warnings) is reported in its own `stderr` field, displayed
 * separately by the Lab and counted toward the output check — never
 * treated as failure.
 */
/// <reference lib="webworker" />

/** The embedded runner, exported so the real-Pyodide end-to-end check
 *  (`tools/pyodide-e2e-audit2.mjs`) can run the exact same code the worker
 *  runs, instead of a copy that could drift. */
export const RUNNER_PYTHON = `
import json
import sys
import traceback
from reprlib import repr as short_repr

def run_student(source, tracing, checks):
    frames = []
    error = ""
    error_line = None
    truncated = False

    def record(frame, event, arg):
        nonlocal truncated
        if frame.f_code.co_filename != "<student>":
            return None
        if event == "line":
            if len(frames) < 100:
                values = dict(list((name, short_repr(value)) for name, value in frame.f_locals.items() if not name.startswith("__"))[:16])
                frames.append({"line": frame.f_lineno, "scope": frame.f_code.co_name, "values": values})
            else:
                truncated = True
                sys.settrace(None)
        return record

    try:
        compiled = compile(source, "<student>", "exec")
        sys.settrace(record if tracing else None)
        namespace = {"__name__": "__main__"}
        exec(compiled, namespace)
        if checks:
            exec(compile(checks, "<project checks>", "exec"), namespace)
    except BaseException as exc:
        error = "".join(traceback.format_exception_only(type(exc), exc)).strip()
        if isinstance(exc, SyntaxError):
            error_line = exc.lineno
        else:
            for entry in traceback.extract_tb(exc.__traceback__):
                if entry.filename == "<student>":
                    error_line = entry.lineno
    finally:
        sys.settrace(None)
    return json.dumps({"error": error, "errorLine": error_line, "trace": frames, "traceTruncated": truncated})

run_student
`;

const OUTPUT_LIMIT = 24_000;

/** Byte-capped output buffer, as in the bundle (`i()`). */
function makeBuffer(): {
  write: (chunk: Uint8Array) => number;
  text: () => string;
  truncated: () => boolean;
} {
  const bytes = new Uint8Array(OUTPUT_LIMIT);
  let used = 0;
  let wasTruncated = false;
  return {
    write(chunk: Uint8Array): number {
      const take = Math.min(chunk.length, OUTPUT_LIMIT - used);
      bytes.set(chunk.subarray(0, take), used);
      used += take;
      wasTruncated ||= take !== chunk.length;
      return chunk.length;
    },
    text(): string {
      return new TextDecoder().decode(bytes.subarray(0, used));
    },
    truncated(): boolean {
      return wasTruncated;
    },
  };
}

interface Pyodide {
  setStdout: (options: { write: (chunk: Uint8Array) => number }) => void;
  setStderr: (options: { write: (chunk: Uint8Array) => number }) => void;
  setStdin: (options: { stdin: () => number | undefined }) => void;
  runPython: (code: string) => unknown;
  /** P1-1: scan the source for imports and load the matching packages
   *  from Pyodide's own package index (numpy, pandas, scikit-learn,
   *  scipy, matplotlib, pillow). Does not install from PyPI and cannot
   *  load TensorFlow or Seaborn — neither is in the 0.27.7 index (see
   *  the header note). */
  loadPackagesFromImports: (source: string) => Promise<void>;
}

type RunStudent = (
  source: string,
  tracing: boolean,
  checks: string,
) => string;

interface RunMessage {
  source: string;
  trace: boolean;
  checks?: string;
}

export interface ParsedRun {
  error: string;
  errorLine: number | null;
  trace: { line: number; scope: string; values: Record<string, string> }[];
  traceTruncated: boolean;
}

export interface LabRunResult extends ParsedRun {
  output: string;
  /** Standard-error text, kept separate from `error` (audit-2 item 4c). */
  stderr: string;
  outputTruncated: boolean;
}

/**
 * Audit-2 item 4(c): assemble the result WITHOUT merging stderr into
 * `error`. Only a real exception (parsed.error) fails a run; stderr
 * content (logging, warnings) is reported in its own field for display
 * and for the Lab's output check — never treated as failure. The output
 * cap still covers both streams (outputTruncated ORs them).
 */
export function assembleResult(
  parsed: ParsedRun,
  stdoutText: string,
  stderrText: string,
  stdoutTruncated: boolean,
  stderrTruncated: boolean,
): LabRunResult {
  return {
    ...parsed,
    output: stdoutText,
    stderr: stderrText,
    error: parsed.error,
    outputTruncated: stdoutTruncated || stderrTruncated,
  };
}

/**
 * Audit-2 item 4(b): top-level import statements in the source, as full
 * dotted paths ("matplotlib.pyplot", "sklearn.metrics"). Only column-0
 * `import X` / `from X import ...` lines count; indented, commented-out
 * and string-literal imports are skipped. Used to warm imports in the
 * load phase (see onmessage); it is a line scan, not a full parse, so a
 * multi-line string starting at column 0 with "import ..." inside it
 * would be warmed too — harmless (the module is imported again by exec,
 * or not at all).
 */
export function extractTopLevelImports(source: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (name: string) => {
    if (name && !seen.has(name)) {
      seen.add(name);
      found.push(name);
    }
  };
  for (const rawLine of String(source ?? "").split("\n")) {
    if (!/^(import|from)\s/.test(rawLine)) continue;
    const line = rawLine.split("#")[0].trim();
    if (line.startsWith("import ")) {
      for (const part of line.slice("import ".length).split(",")) {
        const name = /^[A-Za-z_][\w.]*/.exec(part.trim())?.[0];
        if (name) add(name);
      }
    } else {
      const name = /^from\s+([A-Za-z_][\w.]*)\s+import\s+/.exec(line)?.[1];
      if (name) add(name);
    }
  }
  return found;
}

/**
 * Warm-worker state (P1-2): the Pyodide instance and the run_student
 * proxy live for the whole worker lifetime. They are assigned together,
 * only after both the load and the RUNNER_PYTHON evaluation succeed, so
 * a failed first message can never leave a half-initialised worker that
 * skips init on the next message.
 */
let pyodide: Pyodide | null = null;
let runStudent: RunStudent | null = null;

self.onmessage = async (event: MessageEvent<RunMessage>) => {
  try {
    if (!pyodide) {
      const base = new URL("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/");
      const pyodideModule = (await import(new URL("pyodide.mjs", base).href)) as {
        loadPyodide: (options: { indexURL: string }) => Promise<Pyodide>;
      };
      const loaded = await pyodideModule.loadPyodide({ indexURL: base.href });
      const runner = loaded.runPython(RUNNER_PYTHON) as RunStudent;
      pyodide = loaded;
      runStudent = runner;
      self.postMessage({ kind: "ready" });
    }
    const activePyodide = pyodide;
    const activeRunner = runStudent;
    if (!activePyodide || !activeRunner) {
      throw new Error("Pyodide failed to initialise.");
    }
    const data = event.data ?? {};
    // Fresh stdout/stderr buffers per run — created here, but attached
    // only AFTER the load phase (below), so loader chatter never reaches
    // the measured output.
    const stdout = makeBuffer();
    const stderr = makeBuffer();
    activePyodide.setStdin({ stdin: () => undefined });
    // Audit-2 item 4(b): loadPackagesFromImports prints "Loading …" /
    // "Loaded …" (and "… already loaded …" on later runs) to stdout —
    // without a discard sink those lines land in the measured output and
    // "Check output" can never pass for a package lesson (verified with
    // real Pyodide 0.27.7, 2026-12-02). Discard loader-phase output.
    const discard: { write: (chunk: Uint8Array) => number } = {
      write: (chunk) => chunk.length,
    };
    activePyodide.setStdout(discard);
    activePyodide.setStderr(discard);
    // P1-1: load the packages this run's source imports, BEFORE exec.
    // The `checks` string is not scanned: no current project check
    // imports a package (verified in the Phase 2 handover test).
    await activePyodide.loadPackagesFromImports(data.source);
    // Audit-2 item 4(b): warm the imports the source names, still with
    // the discard sink attached. First-import side effects (notably
    // matplotlib building its font cache, which prints to stderr) then
    // happen in the unmeasured load phase instead of the measured run.
    // Best-effort: a failed pre-import is swallowed — exec raises the
    // real error (e.g. ModuleNotFoundError for seaborn/TensorFlow).
    // Pre-imports run under the Lab's 60 s package-load allowance, not
    // the 8 s execution limit, by design (environment warm-up, like the
    // package download itself).
    for (const moduleName of extractTopLevelImports(data.source)) {
      try {
        activePyodide.runPython(`import ${moduleName}`);
      } catch {
        // Swallowed: exec below reports the real failure.
      }
    }
    // Attach the real buffers now: everything from here on is the
    // student's own output, measured by the Lab.
    activePyodide.setStdout({ write: stdout.write });
    activePyodide.setStderr({ write: stderr.write });
    // P1-2: the Lab starts its 8-second execution timer on `started`,
    // so package-download time is not charged against execution.
    self.postMessage({ kind: "started" });
    const parsed = JSON.parse(
      activeRunner(data.source, data.trace, data.checks ?? ""),
    ) as ParsedRun;
    activePyodide.runPython("import sys; sys.stdout.flush(); sys.stderr.flush()");
    // No `destroy()` per run (P1-2): the run_student proxy is kept alive
    // for the worker's lifetime; terminating the worker discards it.
    self.postMessage({
      kind: "result",
      result: assembleResult(
        parsed,
        stdout.text(),
        stderr.text(),
        stdout.truncated(),
        stderr.truncated(),
      ),
    });
  } catch (error) {
    self.postMessage({ kind: "failure", message: String(error) });
  }
};

export {};
