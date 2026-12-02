import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Repo root: two levels up from tools/p1-1-test/.
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const worker = readFileSync(`${root}/src/workers/pyodideWorker.ts`, "utf8");
const lab = readFileSync(`${root}/src/components/PythonLab.tsx`, "utf8");
const vite = readFileSync(`${root}/vite.config.ts`, "utf8");
const app = readFileSync(`${root}/src/App.tsx`, "utf8");
let fail = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}: ${name}${extra ? " — " + extra : ""}`);
  if (!ok) fail++;
};

// --- P1-1: loader placement in the worker ---------------------------------
const iLoad = worker.indexOf("loadPackagesFromImports(data.source)");
const iStarted = worker.indexOf('postMessage({ kind: "started" })');
const iExec = worker.indexOf("activeRunner(data.source, data.trace");
check("worker calls loadPackagesFromImports", iLoad > 0);
check("worker posts 'started' AFTER the loader call", iStarted > iLoad);
check("worker executes student code AFTER 'started'", iExec > iStarted);
check("worker has no destroy() per run", !worker.includes(".destroy()"));
check("worker guards Pyodide init with if (!pyodide)", worker.includes("if (!pyodide) {"));
const readyCount = (worker.match(/postMessage\(\{ kind: "ready" \}\)/g) ?? []).length;
check("'ready' posted exactly once in source", readyCount === 1, `count=${readyCount}`);
const readyInGuard = worker.indexOf('postMessage({ kind: "ready" })') > worker.indexOf("if (!pyodide) {");
check("'ready' sits inside the cold-init guard", readyInGuard);
check("fresh namespace per run (run_student builds it)", worker.includes('namespace = {"__name__": "__main__"}'));
check("fresh stdout/stderr buffers per message", worker.includes("const stdout = makeBuffer();") && worker.includes("const stderr = makeBuffer();"));
check("loader scans source only (checks not scanned)", worker.includes("loadPackagesFromImports(data.source)") && !worker.includes("loadPackagesFromImports(data.source +"));

// --- P1-2: Lab warm-worker lifecycle ---------------------------------------
check("Lab reuses worker (workerRef.current read in run())", lab.includes("const existing = workerRef.current;"));
check("Lab creates worker only when none exists", lab.includes("if (existing) {") && lab.includes("} else {"));
check("Lab result branch keeps worker (resetRunState, no fail())",
  (() => {
    const rb = lab.slice(lab.indexOf('clearTimeout(workerRef.current.timer);\n      resetRunState();'));
    return rb.startsWith("clearTimeout");
  })());
check("Lab result branch does not call fail()", !lab.slice(lab.indexOf('if (data.kind === "failure")')).match(/fail\(\);/));
const terminateSites = [...lab.matchAll(/stopWorker\(\)/g)].length;
console.log(`INFO: stopWorker() call sites in PythonLab.tsx: ${terminateSites} (stop, fail, unmount cleanup)`);
check("terminate only via stop()/fail()/unmount (3 stopWorker call sites: stop, fail, useEffect)",
  terminateSites === 3, `count=${terminateSites}`);
check("Stop button still terminates (stop())", lab.includes("onClick={() => {\n                stop();"));
check("Reset uses resetRunState, not stop()", lab.includes("resetRunState();\n                setCode(current.code ?? \"\");"));
check("Load draft uses resetRunState, not stop()", lab.includes("resetRunState();\n                setCode(state.drafts[current.id]);"));
check("run() entry does not terminate (no stop() call at run start)",
  !lab.slice(lab.indexOf("function run("), lab.indexOf("function run(") + 400).includes("stop();"));
check("'ready' branch sets the 60s package timer", lab.includes('PACKAGE_LOAD_TIMEOUT_MS,\n        );\n        setStatus("running");'));
check("'started' branch sets the 8s execution timer", lab.includes('EXECUTION_LIMIT_MS,\n        );\n        return;\n      }\n      if (data.kind === "failure")'));
check("handler re-attached per run (worker.onmessage assigned in run())", lab.includes("worker.onmessage = (event: MessageEvent<WorkerMessage>) => {"));
check("new string 'Packages took too long to load.' present", lab.includes("Packages took too long to load."));
check("60s constant defined", lab.includes("const PACKAGE_LOAD_TIMEOUT_MS = 60_000;"));

// --- P1-1: Lab disclosure ----------------------------------------------------
check("footer lists loadable packages", lab.includes("It can load NumPy, pandas, scikit-learn, SciPy, Matplotlib and Pillow."));
check("footer names TensorFlow and Seaborn as outside the lab", lab.includes("Interactive input, TensorFlow, Seaborn and desktop-only packages are outside this lab."));
// Audit-2 (Worker B, 2026-12-02): seaborn is NOT in Pyodide 0.27.7, so it
// moved from the loadable list to the outside-the-lab list.
check("footer does not list Seaborn as loadable", !lab.includes("Matplotlib, Seaborn and Pillow"));
check("old footer text gone", !lab.includes("Interactive input and additional Python packages are outside this lab."));
check("TF honest note present (EN)", lab.includes("Honest lab note: TensorFlow is not available in the browser PythonLab"));
check("TF honest note present (PA draft)", lab.includes("ਇਮਾਨਦਾਰ ਲੈਬ ਨੋਟ: TensorFlow Browser PythonLab ਵਿੱਚ ਉਪਲਬਧ ਨਹੀਂ ਹੈ"));
check("TF note gated on the 3 TF lessons", lab.includes('TENSORFLOW_LESSON_IDS.has(lesson.id)') && lab.includes('"ml-cnn"') && lab.includes('"ml-neural-networks"') && lab.includes('"ml-rnn-lstm"'));

// --- P0-3: basename / base URL ----------------------------------------------
check("vite base from PYMATH_BASE with /Muse-pymath/ default", vite.includes('base: process.env.PYMATH_BASE ?? "/Muse-pymath/",'));
check("vite emits relative built URLs (renderBuiltUrl)", vite.includes("renderBuiltUrl: () => ({ relative: true })"));
check("vite 404 plugin keeps single-source base + guards", vite.includes("write404Plugin") && vite.includes("already has a <base> tag") && vite.includes("has no <head>"));
check("App router basename from BASE_URL", app.includes("basename={import.meta.env.BASE_URL}"));
const srcHardcoded = [...readFileSync(`${root}/src/App.tsx`, "utf8").matchAll(/Muse-pymath/g)].length;
console.log(`INFO: 'Muse-pymath' occurrences in src/App.tsx: ${srcHardcoded} (comment only, expected 1)`);

console.log(fail === 0 ? "RESULT: ALL STATIC CHECKS PASSED" : `RESULT: ${fail} CHECK(S) FAILED`);
process.exit(fail === 0 ? 0 : 1);
