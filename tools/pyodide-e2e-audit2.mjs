// tools/pyodide-e2e-audit2.mjs — real-Pyodide 0.27.7 end-to-end check.
//
// Re-runs the 12-case fixed-worker flow from the second audit (Worker B,
// work-audit2-wB.md) with the runner script AND its output log kept in the
// repo (this file + tools/pyodide-e2e-audit2.log), so the claim is
// evidence-backed instead of report-only (fact-verifier defect D2).
//
// What it does:
//   1. Downloads Pyodide 0.27.7 core files + the 20-wheel lesson closure
//      (transitive deps of sqlite3/matplotlib/pillow/numpy/pandas/scipy/
//      scikit-learn, computed from the published pyodide-lock.json) into a
//      cache dir (default: os.tmpdir()/pymath-pyodide-e2e-0.27.7 — a
//      download cache, deletable; re-downloads on the next run). Wheels
//      are sha256-verified against the lock. No files are kept in the repo
//      except this script and its log.
//   2. Loads Pyodide from that cache with indexURL set to the cache
//      DIRECTORY (a filesystem path, not an HTTP URL: in Node,
//      loadPyodide resolves indexURL with path.resolve, so an
//      http:// URL would be mangled into a relative path — and the
//      loader reads core files and wheels from disk directly).
//   3. Bundles src/workers/pyodideWorker.ts with esbuild and uses the
//      worker's OWN exported helpers (extractTopLevelImports,
//      assembleResult, RUNNER_PYTHON) to replicate the worker's onmessage
//      flow exactly: discard sink during loadPackagesFromImports +
//      pre-import, real buffers after, runStudent, assembleResult.
//   4. Loads the lesson data from src/data/*.ts (same esbuild trick as
//      tools/validate-data.mjs) and runs the 12 cases in ONE warm Pyodide
//      instance (matplotlib first, so the font-cache pre-import is
//      exercised in a fresh instance, as Worker B did):
//        - 7 lessons must PASS Check: python-matplotlib,
//          python-text-files, python-sqlite-sql, python-pillow-images,
//          python-debugging, ml-classification, ml-pandas-dataframes
//          (error empty, output+stderr == documented output + "\n").
//        - 3 lessons must FAIL Check with the expected ModuleNotFoundError:
//          ml-setup, ml-seaborn-plots (seaborn), ml-cnn (tensorflow).
//          Seaborn/TensorFlow are NOT in the 0.27.7 lock, so the load
//          phase either throws naming the missing package or exec raises
//          ModuleNotFoundError; either path counts, and the log records
//          which one happened.
//        - 1 real exception (1/0) must still fail with ZeroDivisionError.
//        - 1 logging-only snippet must pass with combined output
//          "done\nINFO:root:hi\n" (stderr counted, not treated as failure).
//
// Usage: node tools/pyodide-e2e-audit2.mjs [--cache <dir>] [--log <file>]
//   Exit 0 only if all 12 expectations hold; the log is written fresh on
//   every run. Needs network access to cdn.jsdelivr.net on first run (or
//   a warm cache). Takes a few minutes: package downloads + the matplotlib
//   font-cache build on first import.
//
// Audit-2 fix-pass, 2026-12-02. Pyodide 0.27.7, same version the Lab pins.
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { buildSync } = require("esbuild");

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// Downloads use curl, not Node's fetch: in this environment Node fetch
// hangs against the egress proxy (verified: a plain fetch of the lock
// file never returns, while curl fetches it in under a second).
async function curlDownload(url, dest) {
  // Download to a temp file and rename on success, so a failed run never
  // leaves a partial file that a later run would mistake for cached.
  const tmp = `${dest}.part`;
  try {
    await execFileAsync("curl", ["-fsSL", "--max-time", "600", "-o", tmp, url]);
  } catch (error) {
    try {
      fs.unlinkSync(tmp);
    } catch {}
    throw error;
  }
  fs.renameSync(tmp, dest);
}
const PYODIDE_VERSION = "0.27.7";
const CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full`;
const OUTPUT_LIMIT = 24_000;

const args = process.argv.slice(2);
const argVal = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cacheDir = argVal("--cache", path.join(os.tmpdir(), `pymath-pyodide-e2e-${PYODIDE_VERSION}`));
const logPath = argVal("--log", path.join(repoRoot, "tools", "pyodide-e2e-audit2.log"));

const logLines = [];
function log(line = "") {
  logLines.push(line);
  console.log(line);
}

const CORE_FILES = ["pyodide.mjs", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];
const CLOSURE_ROOTS = ["sqlite3", "matplotlib", "pillow", "numpy", "pandas", "scipy", "scikit-learn"];

async function download(url, dest, sha256) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
    if (sha256) {
      const sum = createHash("sha256").update(fs.readFileSync(dest)).digest("hex");
      if (sum === sha256) return "cached-verified";
    } else {
      return "cached";
    }
  }
  const res = await curlDownload(url, dest).then(
    () => ({ ok: true }),
    (error) => ({ ok: false, error }),
  );
  if (!res.ok) throw new Error(`download failed: ${url} -> ${res.error?.message ?? res.error}`);
  const buf = fs.readFileSync(dest);
  if (sha256) {
    const sum = createHash("sha256").update(buf).digest("hex");
    if (sum !== sha256) throw new Error(`sha256 mismatch: ${dest}`);
  }
  return "downloaded";
}

/** Byte-capped buffer, mirroring makeBuffer() in pyodideWorker.ts. */
function makeBuffer() {
  const bytes = new Uint8Array(OUTPUT_LIMIT);
  let used = 0;
  let wasTruncated = false;
  return {
    write(chunk) {
      const take = Math.min(chunk.length, OUTPUT_LIMIT - used);
      bytes.set(chunk.subarray(0, take), used);
      used += take;
      wasTruncated ||= take !== chunk.length;
      return chunk.length;
    },
    text: () => new TextDecoder().decode(bytes.subarray(0, used)),
    truncated: () => wasTruncated,
  };
}

const PASS_LESSONS = [
  "python-matplotlib", // first: fresh instance, font-cache pre-import exercised
  "python-text-files",
  "python-sqlite-sql",
  "python-pillow-images",
  "python-debugging",
  "ml-classification",
  "ml-pandas-dataframes",
];
const EXPECTED_FAIL = [
  { id: "ml-setup", missing: "seaborn" },
  { id: "ml-seaborn-plots", missing: "seaborn" },
  { id: "ml-cnn", missing: "tensorflow" },
];
const EXCEPTION_SNIPPET = "1/0\n";
const LOGGING_SNIPPET =
  'import logging\nlogging.basicConfig(level=logging.INFO)\nlogging.info("hi")\nprint("done")\n';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  const started = new Date();
  log(`PyMath Academy — real-Pyodide ${PYODIDE_VERSION} end-to-end (audit-2 fix-pass)`);
  log(`Started: ${started.toISOString()} (local time ${started.toString()})`);
  log(`Cache dir: ${cacheDir}`);
  log(`Repo: ${repoRoot}`);
  fs.mkdirSync(cacheDir, { recursive: true });

  // --- 1. Fetch the lock, compute the 20-wheel closure, download all. ---
  log("");
  log("--- downloads ---");
  const lockDest = path.join(cacheDir, "pyodide-lock.json");
  log(`pyodide-lock.json: ${await download(`${CDN}/pyodide-lock.json`, lockDest)}`);
  const lock = JSON.parse(fs.readFileSync(lockDest, "utf8"));
  log(`lock packages: ${Object.keys(lock.packages).length}; seaborn in lock: ${"seaborn" in lock.packages}; tensorflow in lock: ${"tensorflow" in lock.packages}`);
  const closure = new Set();
  const stack = [...CLOSURE_ROOTS];
  while (stack.length) {
    const name = stack.pop();
    if (closure.has(name)) continue;
    if (!lock.packages[name]) throw new Error(`lock has no package ${name}`);
    closure.add(name);
    stack.push(...(lock.packages[name].depends ?? []));
  }
  const wheels = [...closure].sort();
  log(`lesson closure: ${wheels.length} wheels: ${wheels.join(", ")}`);
  for (const name of CORE_FILES) {
    if (name === "pyodide-lock.json") continue;
    log(`${name}: ${await download(`${CDN}/${name}`, path.join(cacheDir, name))}`);
  }
  for (const name of wheels) {
    const entry = lock.packages[name];
    const status = await download(`${CDN}/${entry.file_name}`, path.join(cacheDir, entry.file_name), entry.sha256);
    log(`wheel ${name} (${entry.file_name}): ${status}`);
  }

  // --- 2. Load Pyodide from the cache dir (filesystem indexURL). ---
  // In Node, loadPyodide resolves indexURL with path.resolve, so it must
  // be a directory path; core files and wheels are then read from disk.
  const indexURL = `${cacheDir}${path.sep}`;
  log("");
  log(`Local indexURL (filesystem): ${indexURL}`);

  // --- 3. Bundle the worker + the lesson data with esbuild. ---
  globalThis.self ??= globalThis;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pymath-pyodide-e2e-"));
  const workerOut = path.join(tmpDir, "worker.mjs");
  buildSync({
    entryPoints: [path.join(repoRoot, "src/workers/pyodideWorker.ts")],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: workerOut,
    logLevel: "silent",
  });
  const worker = await import(pathToFileURL(workerOut).href);
  const { extractTopLevelImports, assembleResult, RUNNER_PYTHON } = worker;
  if (typeof extractTopLevelImports !== "function" || typeof assembleResult !== "function" || typeof RUNNER_PYTHON !== "string") {
    throw new Error("worker bundle does not export extractTopLevelImports / assembleResult / RUNNER_PYTHON");
  }
  const dataOut = path.join(tmpDir, "data.mjs");
  const entryPath = path.join(tmpDir, "entry.ts");
  fs.writeFileSync(
    entryPath,
    `import { mathLessons } from ${JSON.stringify(path.join(repoRoot, "src/data/lessons-math.ts"))};\n` +
      `import { pythonLessons } from ${JSON.stringify(path.join(repoRoot, "src/data/lessons-python.ts"))};\n` +
      `import { mlLessons } from ${JSON.stringify(path.join(repoRoot, "src/data/lessons-ml.ts"))};\n` +
      `export const LESSONS = [...mathLessons, ...pythonLessons, ...mlLessons];\n`,
  );
  buildSync({ entryPoints: [entryPath], bundle: true, format: "esm", platform: "node", outfile: dataOut, logLevel: "silent" });
  const { LESSONS } = await import(pathToFileURL(dataOut).href);
  const byId = new Map(LESSONS.map((l) => [l.id, l]));
  log(`lessons loaded: ${LESSONS.length}`);

  // --- 4. Load Pyodide once (warm instance, like the Lab's worker). ---
  log("");
  log("--- pyodide load ---");
  const loadStarted = Date.now();
  const { loadPyodide } = await import(pathToFileURL(path.join(cacheDir, "pyodide.mjs")).href);
  const pyodide = await loadPyodide({ indexURL });
  log(`loadPyodide OK in ${((Date.now() - loadStarted) / 1000).toFixed(1)}s; version: ${pyodide.version}`);
  const runStudent = pyodide.runPython(RUNNER_PYTHON);
  pyodide.setStdin({ stdin: () => undefined });

  // --- 5. The worker's onmessage flow, replicated exactly. ---
  async function runFixedFlow(source) {
    const stdout = makeBuffer();
    const stderr = makeBuffer();
    const discard = { write: (chunk) => chunk.length };
    pyodide.setStdout(discard);
    pyodide.setStderr(discard);
    try {
      await pyodide.loadPackagesFromImports(source);
    } catch (loadError) {
      return { loadError: String(loadError) };
    }
    for (const moduleName of extractTopLevelImports(source)) {
      try {
        pyodide.runPython(`import ${moduleName}`);
      } catch {
        // Swallowed: exec below reports the real failure (worker behaviour).
      }
    }
    pyodide.setStdout({ write: stdout.write });
    pyodide.setStderr({ write: stderr.write });
    const parsed = JSON.parse(runStudent(source, false, ""));
    pyodide.runPython("import sys; sys.stdout.flush(); sys.stderr.flush()");
    return { result: assembleResult(parsed, stdout.text(), stderr.text(), stdout.truncated(), stderr.truncated()) };
  }
  const checkPasses = (lesson, outcome) => {
    if (!outcome.result) return false;
    return outcome.result.error === "" && outcome.result.output + outcome.result.stderr === `${lesson.output ?? ""}\n`;
  };

  log("");
  log("--- cases (one warm instance) ---");
  for (const id of PASS_LESSONS) {
    const lesson = byId.get(id);
    if (!lesson) throw new Error(`lesson missing: ${id}`);
    const t0 = Date.now();
    const outcome = await runFixedFlow(lesson.code);
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (outcome.loadError) {
      record(`lesson ${id} (check PASS)`, false, `load phase threw: ${outcome.loadError} (${secs}s)`);
    } else if (checkPasses(lesson, outcome)) {
      record(`lesson ${id} (check PASS)`, true, `output+stderr matches documented output (${secs}s)`);
    } else {
      record(
        `lesson ${id} (check PASS)`,
        false,
        `error=${JSON.stringify(outcome.result.error)} output=${JSON.stringify(outcome.result.output)} stderr=${JSON.stringify(outcome.result.stderr)} want=${JSON.stringify(`${lesson.output}\n`)} (${secs}s)`,
      );
    }
  }
  for (const { id, missing } of EXPECTED_FAIL) {
    const lesson = byId.get(id);
    if (!lesson) throw new Error(`lesson missing: ${id}`);
    const outcome = await runFixedFlow(lesson.code);
    if (outcome.loadError) {
      const namesIt = outcome.loadError.toLowerCase().includes(missing);
      record(`lesson ${id} (expected fail, ${missing} absent)`, namesIt, `load phase threw naming ${missing}: ${outcome.loadError}`);
    } else if (outcome.result.error.includes("ModuleNotFoundError") && outcome.result.error.includes(missing) && !checkPasses(lesson, outcome)) {
      record(`lesson ${id} (expected fail, ${missing} absent)`, true, `exec raised: ${outcome.result.error}`);
    } else {
      record(`lesson ${id} (expected fail, ${missing} absent)`, false, `error=${JSON.stringify(outcome.result.error)} output=${JSON.stringify(outcome.result.output)}`);
    }
  }
  {
    const outcome = await runFixedFlow(EXCEPTION_SNIPPET);
    const ok = !!outcome.result && outcome.result.error.includes("ZeroDivisionError") && !checkPasses({ output: "" }, outcome);
    record("real exception 1/0 still fails", ok, outcome.result ? `error=${outcome.result.error}` : `loadError=${outcome.loadError}`);
  }
  {
    const outcome = await runFixedFlow(LOGGING_SNIPPET);
    const combined = outcome.result ? outcome.result.output + outcome.result.stderr : null;
    const ok = !!outcome.result && outcome.result.error === "" && combined === "done\nINFO:root:hi\n";
    record("logging-only snippet passes", ok, `combined=${JSON.stringify(combined)} error=${JSON.stringify(outcome.result?.error ?? outcome.loadError)}`);
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  log("");
  log(`RESULT: ${passed} PASS / ${failed} FAIL (${results.length} cases)`);
  log(`Finished: ${new Date().toISOString()}`);
  fs.writeFileSync(logPath, `${logLines.join("\n")}\n`);
  console.log(`Log written to ${logPath}`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  log(`FATAL: ${error?.stack ?? error}`);
  try {
    fs.writeFileSync(logPath, `${logLines.join("\n")}\n`);
  } catch {}
  process.exit(2);
});
