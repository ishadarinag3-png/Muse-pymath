// test-audit2-wb.mjs — Worker B tests for the second-audit triage-and-fix.
// Covers: numeric answer normalisation (4b), worker stderr separation +
// loader-chatter suppression + pre-import (4b/4c), cross-tab storage sync
// + OS-theme default (6, 4f), lesson-data honesty fixes (4a/4b), practice
// heading/key fix (4c), font pinning (8b), seaborn census correction (4b).
//
// Test-first: every assertion below FAILS on the unfixed source and must
// PASS after the fix. Run: `node tools/test-audit2-wb.mjs` from the repo
// root. Exit 0 only when every check passes. Bundles the TS sources under
// test with the repo's esbuild into tools/.audit2-tmp/ (removed afterwards).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TMP = join(ROOT, "tools", ".audit2-tmp");
const ESBUILD = join(ROOT, "node_modules", ".bin", "esbuild");

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, detail = "") {
  if (cond) {
    pass++;
  } else {
    fail++;
    failures.push(name + (detail ? ` — ${detail}` : ""));
    console.log(`FAIL: ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function eq(name, got, want) {
  check(name, got === want, `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
}

function bundle(src, out) {
  execFileSync(ESBUILD, [src, "--bundle", "--format=cjs", "--platform=node", `--outfile=${out}`, "--log-level=error"], { cwd: ROOT });
}

mkdirSync(TMP, { recursive: true });
try {
  bundle(join(ROOT, "src", "lib", "math.ts"), join(TMP, "math.cjs"));
  bundle(join(ROOT, "src", "lib", "progress.tsx"), join(TMP, "progress.cjs"));
  bundle(join(ROOT, "src", "workers", "pyodideWorker.ts"), join(TMP, "worker.cjs"));
  bundle(join(ROOT, "src", "data", "lessons-python.ts"), join(TMP, "lessons-python.cjs"));
  bundle(join(ROOT, "src", "data", "lessons-ml.ts"), join(TMP, "lessons-ml.cjs"));

  // --- 4(b) numeric answer normalisation (src/lib/math.ts) ---
  const { normalizeAnswer, checkAnswer } = require(join(TMP, "math.cjs"));
  eq("norm .5 -> 0.5", normalizeAnswer(".5"), "0.5");
  eq("norm 0.50 -> 0.5", normalizeAnswer("0.50"), "0.5");
  eq("norm 1,000 -> 1000", normalizeAnswer("1,000"), "1000");
  eq("norm 1,000,000 -> 1000000", normalizeAnswer("1,000,000"), "1000000");
  eq("norm 1,000.5 -> 1000.5", normalizeAnswer("1,000.5"), "1000.5");
  eq("norm 2/4 -> 1/2", normalizeAnswer("2/4"), "1/2");
  eq("norm -2/4 -> -1/2", normalizeAnswer("-2/4"), "-1/2");
  eq("norm 2/-4 -> -1/2", normalizeAnswer("2/-4"), "-1/2");
  eq("norm 4/2 -> 2", normalizeAnswer("4/2"), "2");
  eq("norm 0/5 -> 0", normalizeAnswer("0/5"), "0");
  eq("norm 2:4 -> 1:2", normalizeAnswer("2:4"), "1:2");
  eq("norm 2,3 unchanged (not a thousands group)", normalizeAnswer("2,3"), "2,3");
  eq("norm 1/0 -> 1/0 (no hang)", normalizeAnswer("1/0"), "1/0");
  eq("norm 5 -> 5", normalizeAnswer("5"), "5");
  eq("norm Gurmukhi ੫.੫ -> 5.5", normalizeAnswer("੫.੫"), "5.5");
  eq("norm 1,00,000 unchanged (Indian grouping not stripped)", normalizeAnswer("1,00,000"), "1,00,000");
  check("check 2/4 == 1/2", checkAnswer("2/4", "1/2") === true);
  check("check 1/3 != 1/2", checkAnswer("1/3", "1/2") === false);
  check("check .5 == 0.5", checkAnswer(".5", "0.5") === true);
  check("check 1,000 == 1000", checkAnswer("1,000", "1000") === true);
  check("strict mode unchanged (trim only)", checkAnswer("  x ", "x", true) === true);
  check("strict .5 != 0.5", checkAnswer(".5", "0.5", true) === false);
  check("strict 2/4 != 1/2", checkAnswer("2/4", "1/2", true) === false);
  check("check 5.0 == 5 (regression)", checkAnswer("5.0", "5") === true);
  check("check text answer unaffected", checkAnswer("last", "last") === true);
  check("check wrong text still fails", checkAnswer("first", "last") === false);

  // --- 4(c)/4(b) worker: stderr separation, import extraction ---
  globalThis.self = { postMessage: () => {} };
  const worker = require(join(TMP, "worker.cjs"));
  check("assembleResult is exported", typeof worker.assembleResult === "function");
  check("extractTopLevelImports is exported", typeof worker.extractTopLevelImports === "function");
  if (typeof worker.assembleResult === "function") {
    const parsed = { error: "", errorLine: null, trace: [], traceTruncated: false };
    const loggingOnly = worker.assembleResult(
      parsed,
      "5.0\n0\n",
      "INFO:root:Program started\nWARNING:root:Temperature file is empty\n",
      false,
      false,
    );
    eq("logging-only run: error is empty", loggingOnly.error, "");
    eq(
      "logging-only run: stderr kept separately",
      loggingOnly.stderr,
      "INFO:root:Program started\nWARNING:root:Temperature file is empty\n",
    );
    eq("logging-only run: output is stdout only", loggingOnly.output, "5.0\n0\n");
    check(
      "logging-only run: output + stderr matches documented output",
      loggingOnly.output + loggingOnly.stderr === "5.0\n0\nINFO:root:Program started\nWARNING:root:Temperature file is empty\n",
    );
    const realError = worker.assembleResult(
      { error: "ZeroDivisionError: division by zero", errorLine: 3, trace: [], traceTruncated: false },
      "",
      "some warning\n",
      false,
      false,
    );
    eq("real exception: error preserved", realError.error, "ZeroDivisionError: division by zero");
    check("real exception: stderr does not leak into error", !realError.error.includes("some warning"));
    const truncated = worker.assembleResult(parsed, "x", "y", false, true);
    check("outputTruncated ORs both streams", truncated.outputTruncated === true);
    const notTruncated = worker.assembleResult(parsed, "x", "y", false, false);
    check("outputTruncated false when neither truncated", notTruncated.outputTruncated === false);
  }
  if (typeof worker.extractTopLevelImports === "function") {
    const ex = worker.extractTopLevelImports;
    eq("extract matplotlib.pyplot", JSON.stringify(ex("import matplotlib.pyplot as plt\nimport numpy as np")), JSON.stringify(["matplotlib.pyplot", "numpy"]));
    eq("extract from-import", JSON.stringify(ex("from sklearn.metrics import confusion_matrix")), JSON.stringify(["sklearn.metrics"]));
    eq("extract skips indented import", JSON.stringify(ex("def f():\n    import os\n")), JSON.stringify([]));
    eq("extract skips commented import", JSON.stringify(ex("# import numpy as np\n")), JSON.stringify([]));
    eq("extract comma imports", JSON.stringify(ex("import os, sys")), JSON.stringify(["os", "sys"]));
    eq("extract from PIL", JSON.stringify(ex("from PIL import Image, ImageDraw")), JSON.stringify(["PIL"]));
    eq("extract strips trailing comment", JSON.stringify(ex("import os  # comment")), JSON.stringify(["os"]));
    eq("extract sqlite3", JSON.stringify(ex("import sqlite3")), JSON.stringify(["sqlite3"]));
  }

  // --- 6 + 4(f) progress: cross-tab sync + OS-theme default ---
  const progress = require(join(TMP, "progress.cjs"));
  const { externalStateUpdate, loadStoredState, STORAGE_KEY } = progress;
  check("externalStateUpdate is exported", typeof externalStateUpdate === "function");
  if (typeof externalStateUpdate === "function") {
    check("storage event for another key is ignored", externalStateUpdate("other.key", '{"theme":"dark"}') === null);
    check("storage event with no key is ignored", externalStateUpdate(null, '{"theme":"dark"}') === null);
    const cleared = externalStateUpdate(STORAGE_KEY, null);
    check("cleared storage adopts defaults", cleared !== null && cleared.theme === "light" && cleared.started.length === 0);
    check("corrupt external JSON is ignored", externalStateUpdate(STORAGE_KEY, "{not json") === null);
    check("non-progress JSON is ignored", externalStateUpdate(STORAGE_KEY, '{"foo":1}') === null);
    const valid = externalStateUpdate(
      STORAGE_KEY,
      JSON.stringify({ theme: "dark", started: ["python-text-files", "no-such-lesson"], coding: ["python-text-files"] }),
    );
    check(
      "valid external state is adopted and sanitised",
      valid !== null && valid.theme === "dark" && JSON.stringify(valid.started) === JSON.stringify(["python-text-files"]),
      valid ? JSON.stringify(valid.started) : "null",
    );
  }
  // Theme default: stub localStorage + window.matchMedia per case.
  function withStubs(stored, darkOs, fn) {
    globalThis.localStorage = {
      getItem: () => stored,
      setItem: () => {},
    };
    globalThis.window = {
      matchMedia: () => ({ matches: darkOs, addEventListener: () => {}, removeEventListener: () => {} }),
    };
    // Re-require a fresh copy so module state cannot leak between cases.
    delete require.cache[join(TMP, "progress.cjs")];
    const fresh = require(join(TMP, "progress.cjs"));
    return fn(fresh);
  }
  check(
    "no stored state + dark OS -> dark theme",
    withStubs(null, true, (m) => m.loadStoredState().state.theme === "dark"),
  );
  check(
    "no stored state + light OS -> light theme",
    withStubs(null, false, (m) => m.loadStoredState().state.theme === "light"),
  );
  check(
    "stored light + dark OS -> stored light wins",
    withStubs(JSON.stringify({ theme: "light" }), true, (m) => m.loadStoredState().state.theme === "light"),
  );
  check(
    "stored dark + light OS -> stored dark wins",
    withStubs(JSON.stringify({ theme: "dark" }), false, (m) => m.loadStoredState().state.theme === "dark"),
  );

  // --- 4(a)/4(b) lesson-data honesty ---
  const { pythonLessons } = require(join(TMP, "lessons-python.cjs"));
  const { mlLessons } = require(join(TMP, "lessons-ml.cjs"));
  const pyById = new Map(pythonLessons.map((l) => [l.id, l]));
  const mlById = new Map(mlLessons.map((l) => [l.id, l]));
  const textFiles = pyById.get("python-text-files");
  check(
    "text-files: no uncommented shelve import in code",
    !textFiles.code.split("\n").some((line) => line.startsWith("import shelve")),
  );
  eq("text-files: documented output is the lab output", textFiles.output, "ਗਣਿਤ and Python");
  check(
    "text-files: theory no longer claims a fresh filesystem per run",
    !textFiles.theory.en.includes("A fresh browser coding run starts with a fresh temporary filesystem"),
  );
  check(
    "text-files: shelve note no longer claims the shown output is the shelve run",
    !textFiles.codeNotes[8].en.includes("the output shown is the real output of that run"),
  );
  const mpl = pyById.get("python-matplotlib");
  check("matplotlib: theory no longer says NOT loaded", !mpl.theory.en.includes("matplotlib is NOT loaded in the browser PythonLab"));
  check("matplotlib: codeNotes[1] no longer says NOT loaded", !mpl.codeNotes[1].en.includes("NOT loaded"));
  const pil = pyById.get("python-pillow-images");
  check("pillow: intro no longer says every step runs on your own computer", !pil.intro.en.includes("every real image step in this lesson runs on your own computer"));
  check("pillow: codeNotes[0] no longer says NOT loaded", !pil.codeNotes[0].en.includes("NOT loaded"));
  const setup = mlById.get("ml-setup");
  check(
    "ml-setup: Seaborn honest note added to codeNotes",
    setup.codeNotes.some((n) => n.en.includes("Seaborn is not available in the browser PythonLab")),
  );
  check(
    "ml-setup: stale 'no libraries loaded' answer gone",
    !setup.questions.some((q) => q.answer === "it has no libraries loaded and no network"),
  );
  const sea = mlById.get("ml-seaborn-plots");
  check(
    "ml-seaborn-plots: lab-block disclosure still present",
    sea.codeNotes.some((n) => n.en.includes("the browser lab cannot run it")),
  );

  // --- Static source checks ---
  const workerSrc = readFileSync(join(ROOT, "src", "workers", "pyodideWorker.ts"), "utf8");
  const discardAt = workerSrc.indexOf("setStdout(discard)");
  const loadAt = workerSrc.indexOf("loadPackagesFromImports(data.source)");
  const attachAt = workerSrc.indexOf("setStdout({ write: stdout.write })");
  check("worker: discard sink attached before the loader call", discardAt !== -1 && loadAt !== -1 && discardAt < loadAt, `discard@${discardAt} load@${loadAt}`);
  check("worker: real buffers attached after the loader call", attachAt !== -1 && loadAt !== -1 && attachAt > loadAt, `attach@${attachAt} load@${loadAt}`);
  check("worker: error is no longer merged from stderr", !workerSrc.includes("[stderr.text().trimEnd(), parsed.error]"));
  check("worker: pre-import loop present", workerSrc.includes("extractTopLevelImports"));
  check("worker: seaborn named as NOT in Pyodide", workerSrc.includes("Seaborn is NOT in Pyodide"));
  const labSrc = readFileSync(join(ROOT, "src", "components", "PythonLab.tsx"), "utf8");
  check("lab: LabResult carries stderr", /interface LabResult \{[\s\S]*?stderr: string;/.test(labSrc));
  check("lab: check compares output + stderr", labSrc.includes("data.result.output + data.result.stderr"));
  check("lab: stderr shown in its own block", labSrc.includes('data-testid="python-stderr"'));
  check("lab: footer no longer lists Seaborn as loadable", !labSrc.includes("Matplotlib, Seaborn and Pillow"));
  check("lab: footer names Seaborn as outside the lab", labSrc.includes("TensorFlow, Seaborn and desktop-only packages"));
  check("lab: SEABORN_LESSON_IDS covers both lessons", labSrc.includes('"ml-setup"') && labSrc.includes('"ml-seaborn-plots"'));
  const lessonSrc = readFileSync(join(ROOT, "src", "components", "LessonPage.tsx"), "utf8");
  check("lesson page: no duplicate key={question.kind}", !lessonSrc.includes("key={question.kind}"));
  check("lesson page: practice heading derives from question.kind", lessonSrc.includes('question.kind === "independent"'));
  const css = readFileSync(join(ROOT, "src", "styles", "index.css"), "utf8");
  check("fonts: no @latest remains", !css.includes("@latest"));
  eq("fonts: 19 pinned @5.3.0 URLs", (css.match(/@5\.3\.0/g) || []).length, 19);
  const importTest = readFileSync(join(ROOT, "tools", "p1-1-test", "check-imports.mjs"), "utf8");
  check("import table: seaborn marked NOT-IN-PYODIDE", importTest.includes('seaborn: "NOT-IN-PYODIDE"'));
} finally {
  rmSync(TMP, { recursive: true, force: true });
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
