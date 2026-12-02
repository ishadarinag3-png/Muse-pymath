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
 *                traceTruncated, output, outputTruncated } }
 *              { kind: "failure", message }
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
 * ModuleNotFoundError in the lab. That is disclosed honestly in the Lab
 * (see PythonLab.tsx), not worked around — there is no fake fix.
 */
/// <reference lib="webworker" />

const RUNNER_PYTHON = `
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
   *  scipy, matplotlib, seaborn, pillow). Does not install from PyPI
   *  and cannot load TensorFlow — see the header note. */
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
    // Fresh stdout/stderr buffers per run, re-attached every message —
    // this is what keeps one run's output out of the next.
    const stdout = makeBuffer();
    const stderr = makeBuffer();
    activePyodide.setStdout({ write: stdout.write });
    activePyodide.setStderr({ write: stderr.write });
    activePyodide.setStdin({ stdin: () => undefined });
    const data = event.data ?? {};
    // P1-1: load the packages this run's source imports, BEFORE exec.
    // The `checks` string is not scanned: no current project check
    // imports a package (verified in the Phase 2 handover test).
    await activePyodide.loadPackagesFromImports(data.source);
    // P1-2: the Lab starts its 8-second execution timer on `started`,
    // so package-download time is not charged against execution.
    self.postMessage({ kind: "started" });
    const parsed = JSON.parse(
      activeRunner(data.source, data.trace, data.checks ?? ""),
    ) as {
      error: string;
      errorLine: number | null;
      trace: { line: number; scope: string; values: Record<string, string> }[];
      traceTruncated: boolean;
    };
    activePyodide.runPython("import sys; sys.stdout.flush(); sys.stderr.flush()");
    // No `destroy()` per run (P1-2): the run_student proxy is kept alive
    // for the worker's lifetime; terminating the worker discards it.
    self.postMessage({
      kind: "result",
      result: {
        ...parsed,
        output: stdout.text(),
        error: [stderr.text().trimEnd(), parsed.error].filter(Boolean).join("\n"),
        outputTruncated: stdout.truncated() || stderr.truncated(),
      },
    });
  } catch (error) {
    self.postMessage({ kind: "failure", message: String(error) });
  }
};

export {};
