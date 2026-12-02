// verify-extraction.mjs — PyMath Academy source reconstruction (Option A), Worker 1.
//
// Independently verifies the emitted TypeScript data files against the v12
// bundle. It does NOT trust the extractor's in-memory values for the emitted
// side: each emitted .ts file is read back from disk, its `import type` line
// and const type annotation are stripped (the value literal itself is plain
// JS by construction), and the resulting array is evaluated in a fresh `vm`
// context. The bundle side is re-extracted with extract-data.mjs.
//
// Checks:
//   1. Counts (bundle vs emitted): lessons total + per course, modules,
//      questions, minutes, projects.
//   2. Field completeness: every lesson / project / module in the emitted
//      files has exactly the same field set as the bundle value, recursively
//      (missing / extra keys are listed with their JSON path; there must be
//      none). Values are deep-compared at the same time.
//   3. Content spot-check: 10 named lessons (spread across maths / Python /
//      ML, including one with a visual SVG and one with simpleExplanation)
//      compared by JSON serialisation after normalisation (key order
//      preserved by the emitter, so the strings must match exactly).
//   4. Leaf-value audit: every leaf in the emitted data is a string, number,
//      boolean, null or undefined (no functions, no exotic objects).
//   5. Referential checks (reported, not fatal): duplicate lesson ids,
//      lessons whose module is missing from modules.ts, requires[] entries
//      pointing at unknown lesson ids.
//   6. Syntax: each emitted file is stripped of types and passed through
//      `node --check` (exit codes reported).
//
// USAGE: node tools/verify-extraction.mjs [--bundle <path>] [--data <dir>]
// Exit code 0 only if every check passes.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extractBundle } from './extract-data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const BUNDLE = path.resolve(opt('--bundle', path.join(__dirname, '..', '..', 'pymath-v12', 'pages-muse-pymath', 'assets', 'index-8bGMETcu.js')));
const DATA = path.resolve(opt('--data', path.join(__dirname, '..', 'src', 'data')));

const failures = [];
const notes = [];
function fail(msg) { failures.push(msg); console.log(`FAIL: ${msg}`); }
function pass(msg) { console.log(`PASS: ${msg}`); }

// Load an emitted .ts file from disk and evaluate its array literal.
function loadEmitted(file, varName) {
  const text = fs.readFileSync(path.join(DATA, file), 'utf8');
  const stripped = text
    .replace(/^import type .*$/m, '')
    .replace(new RegExp(`^export const ${varName}: [A-Za-z]+\\[\\] = `, 'm'), `const ${varName} = `);
  if (stripped.includes('import type') || stripped.includes(`export const ${varName}:`)) {
    fail(`${file}: import/type annotation was not stripped`);
  }
  // Authority for "no leftover type annotation": the stripped file must
  // pass `node --check` (step 6 below) — a leftover `: Lesson[]` etc.
  // would be a syntax error there. No regex heuristic is used here because
  // lesson prose legitimately contains ": Capitalised" sequences.
  const ctx = vm.createContext({});
  vm.runInContext(stripped + `\n;globalThis.__v = ${varName};`, ctx, { filename: file });
  return ctx.__v;
}

// Deep comparison that reports missing/extra keys and value diffs by path.
function deepCompare(a, b, path, diffs) {
  if (a === b) return;
  if (typeof a !== typeof b) { diffs.push(`${path}: type ${typeof a} vs ${typeof b}`); return; }
  if (a === null || b === null || typeof a !== 'object') {
    // NaN never occurs in lesson data; strict equality above covers the rest.
    diffs.push(`${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
    return;
  }
  if (Array.isArray(a) !== Array.isArray(b)) { diffs.push(`${path}: array vs object`); return; }
  if (Array.isArray(a)) {
    if (a.length !== b.length) diffs.push(`${path}: length ${a.length} vs ${b.length}`);
    for (let i = 0; i < Math.min(a.length, b.length); i++) deepCompare(a[i], b[i], `${path}[${i}]`, diffs);
    return;
  }
  const ka = Object.keys(a);
  const kb = new Set(Object.keys(b));
  for (const k of ka) {
    if (!kb.has(k)) diffs.push(`${path}.${k}: MISSING in emitted`);
    else deepCompare(a[k], b[k], `${path}.${k}`, diffs);
  }
  for (const k of Object.keys(b)) if (!ka.includes(k)) diffs.push(`${path}.${k}: EXTRA in emitted`);
}

function leafAudit(v, path, bad) {
  if (v === null || v === undefined) return;
  const t = typeof v;
  if (t === 'string' || t === 'number' || t === 'boolean') {
    if (t === 'number' && !Number.isFinite(v)) bad.push(`${path}: non-finite number`);
    return;
  }
  if (Array.isArray(v)) { v.forEach((el, i) => leafAudit(el, `${path}[${i}]`, bad)); return; }
  if (t === 'object') { for (const k of Object.keys(v)) leafAudit(v[k], `${path}.${k}`, bad); return; }
  bad.push(`${path}: ${t}`);
}

function main() {
  const { lessons, modulesByCourse, moduleTitles, projects } = extractBundle(BUNDLE);
  const byCourse = {
    math: lessons.filter((l) => l.course === 'math'),
    python: lessons.filter((l) => l.course === 'python'),
    ml: lessons.filter((l) => l.course === 'ml'),
  };
  const emitted = {
    math: loadEmitted('lessons-math.ts', 'mathLessons'),
    python: loadEmitted('lessons-python.ts', 'pythonLessons'),
    ml: loadEmitted('lessons-ml.ts', 'mlLessons'),
    modules: loadEmitted('modules.ts', 'modules'),
    projects: loadEmitted('projects.ts', 'projects'),
  };

  // 1. Counts ---------------------------------------------------------------
  const count = (arr) => arr.length;
  const q = (arr) => arr.reduce((a, l) => a + l.questions.length, 0);
  const mins = (arr) => arr.reduce((a, l) => a + l.minutes, 0);
  const checks = [
    ['lessons total', count(lessons), count(emitted.math) + count(emitted.python) + count(emitted.ml)],
    ['lessons math', count(byCourse.math), count(emitted.math)],
    ['lessons python', count(byCourse.python), count(emitted.python)],
    ['lessons ml', count(byCourse.ml), count(emitted.ml)],
    ['questions total', q(lessons), q(emitted.math) + q(emitted.python) + q(emitted.ml)],
    ['minutes total', mins(lessons), mins(emitted.math) + mins(emitted.python) + mins(emitted.ml)],
    ['modules', Object.values(modulesByCourse).flat().length, count(emitted.modules)],
    ['projects', projects.length, count(emitted.projects)],
  ];
  for (const [name, bundleN, emittedN] of checks) {
    if (bundleN === emittedN) pass(`${name}: bundle ${bundleN} = emitted ${emittedN}`);
    else fail(`${name}: bundle ${bundleN} != emitted ${emittedN}`);
  }

  // 2. Field completeness + deep value comparison ---------------------------
  const allBundle = [...byCourse.math, ...byCourse.python, ...byCourse.ml];
  const allEmitted = [...emitted.math, ...emitted.python, ...emitted.ml];
  const byId = new Map(allEmitted.map((l) => [l.id, l]));
  const diffs = [];
  if (allEmitted.length !== allBundle.length) diffs.push(`lesson array length ${allBundle.length} vs ${allEmitted.length}`);
  for (const lesson of allBundle) {
    const em = byId.get(lesson.id);
    if (!em) { diffs.push(`lesson ${lesson.id}: MISSING in emitted files`); continue; }
    deepCompare(lesson, em, `lesson ${lesson.id}`, diffs);
  }
  // Order check: emitted files must preserve bundle order within each course.
  for (const course of ['math', 'python', 'ml']) {
    const bIds = byCourse[course].map((l) => l.id);
    const eIds = emitted[course].map((l) => l.id);
    if (JSON.stringify(bIds) !== JSON.stringify(eIds)) diffs.push(`course ${course}: lesson order differs from bundle`);
  }
  // Modules: id + course + bilingual title, in bundle order.
  const expectedModules = [];
  for (const course of ['math', 'python', 'ml']) {
    for (const id of modulesByCourse[course]) expectedModules.push({ id, course, title: moduleTitles[id] });
  }
  deepCompare(expectedModules, emitted.modules, 'modules', diffs);
  deepCompare(projects, emitted.projects, 'projects', diffs);
  // Accepted diffs — the ONLY lesson-text changes the P0/P1 fix plans allow
  // (FIX-PLANS-P0-P1.md §P1-1 TensorFlow notes, §P1-2 csv-data note).
  // Matched on the exact diff string, so any other change at these paths
  // (or anywhere else) is a real drift and still fails. If a plan note is
  // ever reworded, update the matching entry here in the same change.
  const ACCEPTED_DIFFS = new Set([
    `lesson python-csv-data.codeNotes[0].en: "The code writes weather.csv first, because the lab file system starts empty; the file disappears when the page is refreshed." vs "The code writes weather.csv first, because the lab file system starts empty when Python loads; the file disappears when the page is refreshed or execution is stopped."`,
    `lesson python-csv-data.codeNotes[0].pa: "Code ਪਹਿਲਾਂ weather.csv ਲਿਖਦਾ ਹੈ, ਕਿਉਂਕਿ Lab ਦਾ File System ਖਾਲੀ ਸ਼ੁਰੂ ਹੁੰਦਾ ਹੈ; Page Refresh ਹੋਣ ਉੱਤੇ ਫ਼ਾਈਲ ਗਾਇਬ ਹੋ ਜਾਂਦੀ ਹੈ।" vs "Code ਪਹਿਲਾਂ weather.csv ਲਿਖਦਾ ਹੈ, ਕਿਉਂਕਿ Python ਲੋਡ ਹੋਣ ਉੱਤੇ Lab ਦਾ File System ਖਾਲੀ ਹੁੰਦਾ ਹੈ; Page Refresh ਹੋਣ ਜਾਂ ਕੋਡ ਰੁਕਣ ਉੱਤੇ ਫ਼ਾਈਲ ਗਾਇਬ ਹੋ ਜਾਂਦੀ ਹੈ।"`,
    'lesson ml-neural-networks.codeNotes: length 3 vs 4',
    'lesson ml-rnn-lstm.codeNotes: length 3 vs 4',
    'lesson ml-cnn.codeNotes: length 3 vs 4',
    // Audit-2 item 2 (Worker A, 2026-12-02): five answers shortened to fit
    // the Exercise input's maxLength=100. The dropped detail stays in each
    // question's solution text, so the checked meaning is unchanged.
    `lesson python-style-refactoring.questions[3].answer: "Changing the shape of code without changing its answer; run both versions on the same input and compare" vs "Changing code's shape without changing its answer; run both on the same input and compare"`,
    `lesson python-gui-automation.questions[0].answer: "Move the mouse to any corner of the screen — the top-left corner (0, 0) is the easiest to remember — and the program stops at once" vs "Move the mouse to any corner of the screen and the program stops at once"`,
    `lesson ml-ensembles.questions[3].answer: "Boosting trains predictors one after another, each fixing the last one's errors; bagging trains them independently in parallel" vs "Boosting trains one after another, each fixing the last one's errors; bagging trains in parallel"`,
    `lesson ml-unsupervised-learning.questions[1].answer: "Cluster 0, because it is exactly the same distance from both centres (√24.5, about 4.95 each way) and the tie goes to the first centre" vs "Cluster 0, because it is the same distance from both centres and the tie goes to the first centre"`,
    `lesson ml-neural-networks.questions[3].answer: "It is the current Keras way to state the input shape, instead of the older input_shape on the first Dense layer" vs "The current Keras way to state the input shape, not input_shape on the first Dense layer"`,

    // Audit-2 items 4(a)/4(b) (Worker B, 2026-12-02): lesson text corrected
    // to match what the browser PythonLab actually does now that the P1-1
    // package loader loads sqlite3 / matplotlib / Pillow (seaborn is NOT
    // in Pyodide 0.27.7, so ml-setup/ml-seaborn-plots stay honest about it;
    // python-text-files shelve part commented out, output aligned).
    `lesson python-text-files.theory.en: "A path identifies a file location. Text encoding maps characters to bytes. UTF-8 can represent Punjabi and English together. write_text opens, writes and closes the file, replacing existing contents. open(\\"a\\") appends text. A with block closes the open file on exit, even when an exception occurs. A fresh browser coding run starts with a fresh temporary filesystem for these examples. The \`shelve\` module saves Python values to a file the way a dictionary stores them, and reads them back later — even after the program ends. Open a shelf with \`shelve.open(\\"data\\")\`, store values by key, and close it. Unlike JSON, a shelf keeps real Python objects such as lists and dictionaries, but a shelf file is only meant for your own computer, not for sharing. Topic from Automate the Boring Stuff Workbook, Chapter 10, 'Saving Variables with the shelve Module'; behaviour as documented in the Python 3.13 shelve documentation." vs "A path identifies a file location. Text encoding maps characters to bytes. UTF-8 can represent Punjabi and English together. write_text opens, writes and closes the file, replacing existing contents. open(\\"a\\") appends text. A with block closes the open file on exit, even when an exception occurs. The lab file system starts empty when Python loads, and a file written in one run is still there in the next run until execution is stopped or the page is refreshed. The \`shelve\` module saves Python values to a file the way a dictionary stores them, and reads them back later — even after the program ends. Open a shelf with \`shelve.open(\\"data\\")\`, store values by key, and close it. Unlike JSON, a shelf keeps real Python objects such as lists and dictionaries, but a shelf file is only meant for your own computer, not for sharing. Topic from Automate the Boring Stuff Workbook, Chapter 10, 'Saving Variables with the shelve Module'; behaviour as documented in the Python 3.13 shelve documentation."`,
    `lesson python-text-files.theory.pa: "Path ਫ਼ਾਈਲ ਦੀ ਥਾਂ ਦੱਸਦਾ ਹੈ। Text Encoding ਅੱਖਰਾਂ ਨੂੰ Bytes ਵਿੱਚ ਬਦਲਦੀ ਹੈ। UTF-8 ਪੰਜਾਬੀ ਅਤੇ English ਇਕੱਠੇ ਰੱਖ ਸਕਦੀ ਹੈ। write_text ਫ਼ਾਈਲ ਖੋਲ੍ਹਦਾ, ਲਿਖਦਾ ਅਤੇ ਬੰਦ ਕਰਦਾ ਹੈ ਅਤੇ ਪੁਰਾਣੀ ਸਮੱਗਰੀ ਬਦਲਦਾ ਹੈ। open(\\"a\\") ਅੰਤ ਵਿੱਚ Text ਜੋੜਦਾ ਹੈ। with Block ਤੋਂ ਬਾਹਰ ਨਿਕਲਦਿਆਂ ਫ਼ਾਈਲ ਬੰਦ ਹੁੰਦੀ ਹੈ, Exception ਹੋਵੇ ਤਾਂ ਵੀ। ਇਨ੍ਹਾਂ ਉਦਾਹਰਨਾਂ ਲਈ Browser ਵਿੱਚ ਹਰ ਨਵੀਂ Run ਨਵੀਂ ਅਸਥਾਈ Filesystem ਨਾਲ ਸ਼ੁਰੂ ਹੁੰਦੀ ਹੈ। \`shelve\` Module Python ਮੁੱਲਾਂ ਨੂੰ ਫ਼ਾਈਲ ਵਿੱਚ ਉਸੇ ਤਰ੍ਹਾਂ ਸੰਭਾਲਦਾ ਹੈ ਜਿਵੇਂ Dictionary ਉਨ੍ਹਾਂ ਨੂੰ ਰੱਖਦਾ ਹੈ, ਅਤੇ ਪ੍ਰੋਗਰਾਮ ਖ਼ਤਮ ਹੋਣ ਤੋਂ ਬਾਅਦ ਵੀ ਉਨ੍ਹਾਂ ਨੂੰ ਮੁੜ ਪੜ੍ਹਦਾ ਹੈ। \`shelve.open(\\"data\\")\` ਨਾਲ Shelf ਖੋਲ੍ਹੋ, Key ਨਾਲ ਮੁੱਲ ਰੱਖੋ, ਅਤੇ ਉਸ ਨੂੰ ਬੰਦ ਕਰੋ। JSON ਤੋਂ ਉਲਟ, Shelf ਅਸਲੀ Python Objects ਜਿਵੇਂ Lists ਅਤੇ Dictionaries ਰੱਖਦਾ ਹੈ, ਪਰ Shelf ਫ਼ਾਈਲ ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ ਹੁੰਦੀ ਹੈ, ਸਾਂਝੀ ਕਰਨ ਲਈ ਨਹੀਂ। ਵਿਸ਼ਾ Automate the Boring Stuff Workbook, Chapter 10, 'Saving Variables with the shelve Module' ਤੋਂ ਹੈ; ਵਿਹਾਰ Python 3.13 shelve documentation ਅਨੁਸਾਰ ਹੈ।" vs "Path ਫ਼ਾਈਲ ਦੀ ਥਾਂ ਦੱਸਦਾ ਹੈ। Text Encoding ਅੱਖਰਾਂ ਨੂੰ Bytes ਵਿੱਚ ਬਦਲਦੀ ਹੈ। UTF-8 ਪੰਜਾਬੀ ਅਤੇ English ਇਕੱਠੇ ਰੱਖ ਸਕਦੀ ਹੈ। write_text ਫ਼ਾਈਲ ਖੋਲ੍ਹਦਾ, ਲਿਖਦਾ ਅਤੇ ਬੰਦ ਕਰਦਾ ਹੈ ਅਤੇ ਪੁਰਾਣੀ ਸਮੱਗਰੀ ਬਦਲਦਾ ਹੈ। open(\\"a\\") ਅੰਤ ਵਿੱਚ Text ਜੋੜਦਾ ਹੈ। with Block ਤੋਂ ਬਾਹਰ ਨਿਕਲਦਿਆਂ ਫ਼ਾਈਲ ਬੰਦ ਹੁੰਦੀ ਹੈ, Exception ਹੋਵੇ ਤਾਂ ਵੀ। Lab ਦਾ File System Python ਲੋਡ ਹੋਣ ਉੱਤੇ ਖਾਲੀ ਸ਼ੁਰੂ ਹੁੰਦਾ ਹੈ; ਇੱਕ Run ਵਿੱਚ ਲਿਖੀ ਫ਼ਾਈਲ ਅਗਲੀ Run ਵਿੱਚ ਵੀ ਰਹਿੰਦੀ ਹੈ, ਜਦੋਂ ਤੱਕ ਕੋਡ ਰੁਕਦਾ ਨਹੀਂ ਜਾਂ Page Refresh ਨਹੀਂ ਹੁੰਦਾ। \`shelve\` Module Python ਮੁੱਲਾਂ ਨੂੰ ਫ਼ਾਈਲ ਵਿੱਚ ਉਸੇ ਤਰ੍ਹਾਂ ਸੰਭਾਲਦਾ ਹੈ ਜਿਵੇਂ Dictionary ਉਨ੍ਹਾਂ ਨੂੰ ਰੱਖਦਾ ਹੈ, ਅਤੇ ਪ੍ਰੋਗਰਾਮ ਖ਼ਤਮ ਹੋਣ ਤੋਂ ਬਾਅਦ ਵੀ ਉਨ੍ਹਾਂ ਨੂੰ ਮੁੜ ਪੜ੍ਹਦਾ ਹੈ। \`shelve.open(\\"data\\")\` ਨਾਲ Shelf ਖੋਲ੍ਹੋ, Key ਨਾਲ ਮੁੱਲ ਰੱਖੋ, ਅਤੇ ਉਸ ਨੂੰ ਬੰਦ ਕਰੋ। JSON ਤੋਂ ਉਲਟ, Shelf ਅਸਲੀ Python Objects ਜਿਵੇਂ Lists ਅਤੇ Dictionaries ਰੱਖਦਾ ਹੈ, ਪਰ Shelf ਫ਼ਾਈਲ ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ ਹੁੰਦੀ ਹੈ, ਸਾਂਝੀ ਕਰਨ ਲਈ ਨਹੀਂ। ਵਿਸ਼ਾ Automate the Boring Stuff Workbook, Chapter 10, 'Saving Variables with the shelve Module' ਤੋਂ ਹੈ; ਵਿਹਾਰ Python 3.13 shelve documentation ਅਨੁਸਾਰ ਹੈ।"`,
    `lesson python-text-files.code: "from pathlib import Path\\nfrom tempfile import TemporaryDirectory\\nwith TemporaryDirectory() as folder:\\n    path = Path(folder) / \\"notes.txt\\"\\n    path.write_text(\\"ਗਣਿਤ\\", encoding=\\"utf-8\\")\\n    with path.open(\\"a\\", encoding=\\"utf-8\\") as notes:\\n        notes.write(\\" and Python\\")\\n    print(path.read_text(encoding=\\"utf-8\\"))\\n\\n# Own-computer only: the lines below do NOT run in the browser lab — the lab has no shelf store (Pyodide removed the dbm module shelve needs). Run them on your own computer.\\nimport shelve\\n\\nwith shelve.open(\\"scores\\") as shelf:\\n    shelf[\\"amar\\"] = [72, 85, 68]\\n\\nwith shelve.open(\\"scores\\") as shelf:\\n    print(shelf[\\"amar\\"])" vs "from pathlib import Path\\nfrom tempfile import TemporaryDirectory\\nwith TemporaryDirectory() as folder:\\n    path = Path(folder) / \\"notes.txt\\"\\n    path.write_text(\\"ਗਣਿਤ\\", encoding=\\"utf-8\\")\\n    with path.open(\\"a\\", encoding=\\"utf-8\\") as notes:\\n        notes.write(\\" and Python\\")\\n    print(path.read_text(encoding=\\"utf-8\\"))\\n\\n# Own-computer only: the lines below are commented out because they do NOT run in the browser lab — the lab has no shelf store (Pyodide removed the dbm module shelve needs). Uncomment them to run on your own computer.\\n# import shelve\\n\\n# with shelve.open(\\"scores\\") as shelf:\\n#     shelf[\\"amar\\"] = [72, 85, 68]\\n\\n# with shelve.open(\\"scores\\") as shelf:\\n#     print(shelf[\\"amar\\"])"`,
    `lesson python-text-files.output: "ਗਣਿਤ and Python\\n[72, 85, 68]" vs "ਗਣਿਤ and Python"`,
    `lesson python-text-files.codeNotes[8].en: "This shelve part is own-computer code: it does not run in the browser lab, because the lab has no shelf store (Pyodide removed the dbm module that shelve needs). It was run on this machine and the output shown is the real output of that run." vs "The shelve lines below are commented out: they are own-computer code and do not run in the browser lab, because the lab has no shelf store (Pyodide removed the dbm module that shelve needs). Uncomment them to run on your own computer; the output shown is the lab output of the runnable part above."`,
    `lesson python-text-files.codeNotes[8].pa: "ਇਹ shelve ਵਾਲਾ ਹਿੱਸਾ ਆਪਣੇ Computer ਲਈ Code ਹੈ: ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦਾ, ਕਿਉਂਕਿ Lab ਵਿੱਚ Shelf Store ਨਹੀਂ ਹੈ (Pyodide ਨੇ dbm Module ਹਟਾ ਦਿੱਤਾ ਹੈ ਜਿਸ ਦੀ shelve ਨੂੰ ਲੋੜ ਹੈ)। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ ਅਤੇ ਦਿਖਾਈ ਗਈ Output ਉਸੇ Run ਦੀ ਅਸਲੀ Output ਹੈ।" vs "ਹੇਠਲੀਆਂ shelve ਲਾਈਨਾਂ Comment ਕੀਤੀਆਂ ਹੋਈਆਂ ਹਨ: ਇਹ ਆਪਣੇ Computer ਲਈ Code ਹਨ ਅਤੇ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀਆਂ, ਕਿਉਂਕਿ Lab ਵਿੱਚ Shelf Store ਨਹੀਂ ਹੈ (Pyodide ਨੇ dbm Module ਹਟਾ ਦਿੱਤਾ ਹੈ ਜਿਸ ਦੀ shelve ਨੂੰ ਲੋੜ ਹੈ)। ਆਪਣੇ Computer ਉੱਤੇ ਚਲਾਉਣ ਲਈ ਉਨ੍ਹਾਂ ਤੋਂ # ਹਟਾਓ; ਦਿਖਾਈ ਗਈ Output ਉੱਪਰਲੇ ਚੱਲਣ ਵਾਲੇ ਹਿੱਸੇ ਦੀ Lab Output ਹੈ।"`,
    // Audit-2 fix-pass (2026-12-02), reviewer polish item 3:
    // python-text-files codeNotes[9..14] reworded to past tense — they
    // annotate commented-out own-computer shelve lines that do not run
    // in the browser lab. Punjabi halves are hand-written drafts.
    `lesson python-text-files.codeNotes[9].en: "Import the shelve module." vs "Own-computer only: import the shelve module. (This line is commented out; it does not run in the browser lab.)"`,
    `lesson python-text-files.codeNotes[9].pa: "shelve Module Import ਕਰੋ।" vs "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: shelve Module Import ਕਰੋ। (ਇਹ ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"`,
    `lesson python-text-files.codeNotes[10].en: "Open the shelf named scores." vs "Own-computer only: open the shelf named scores. (This line is commented out; it does not run in the browser lab.)"`,
    `lesson python-text-files.codeNotes[10].pa: "scores ਨਾਮ ਵਾਲੀ Shelf ਖੋਲ੍ਹੋ।" vs "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: scores ਨਾਮ ਵਾਲੀ Shelf ਖੋਲ੍ਹੋ। (ਇਹ ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"`,
    `lesson python-text-files.codeNotes[11].en: "Store the list of marks under the key amar." vs "Own-computer only: store the list of marks under the key amar. (This line is commented out; it does not run in the browser lab.)"`,
    `lesson python-text-files.codeNotes[11].pa: "amar Key ਹੇਠ ਅੰਕਾਂ ਦੀ List ਰੱਖੋ।" vs "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: amar Key ਹੇਠ ਅੰਕਾਂ ਦੀ List ਰੱਖੋ। (ਇਹ ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"`,
    `lesson python-text-files.codeNotes[12].en: "Open the same shelf again." vs "Own-computer only: open the same shelf again. (This line is commented out; it does not run in the browser lab.)"`,
    `lesson python-text-files.codeNotes[12].pa: "ਉਹੀ Shelf ਮੁੜ ਖੋਲ੍ਹੋ।" vs "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: ਉਹੀ Shelf ਮੁੜ ਖੋਲ੍ਹੋ। (ਇਹ ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"`,
    `lesson python-text-files.codeNotes[13].en: "Read and display the list stored under amar." vs "Own-computer only: read and display the list stored under amar. (This line is commented out; it does not run in the browser lab.)"`,
    `lesson python-text-files.codeNotes[13].pa: "amar ਹੇਠ ਰੱਖੀ List ਪੜ੍ਹੋ ਅਤੇ ਦਿਖਾਓ।" vs "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: amar ਹੇਠ ਰੱਖੀ List ਪੜ੍ਹੋ ਅਤੇ ਦਿਖਾਓ। (ਇਹ ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"`,
    `lesson python-text-files.codeNotes[14].en: "In the code above, \`shelf[\\"amar\\"] = [72, 85, 68]\` first stores the value, then opening the shelf a second time, \`print(shelf[\\"amar\\"])\` prints the same list \`[72, 85, 68]\`." vs "On your own computer, \`shelf[\\"amar\\"] = [72, 85, 68]\` first stores the value, then opening the shelf a second time, \`print(shelf[\\"amar\\"])\` prints the same list \`[72, 85, 68]\`. (These lines are commented out in the lab.)"`,
    `lesson python-text-files.codeNotes[14].pa: "ਉਪਰੋਲੇ Code ਵਿੱਚ ਪਹਿਲਾਂ \`shelf[\\"amar\\"] = [72, 85, 68]\` ਮੁੱਲ ਸੰਭਾਲਦਾ ਹੈ, ਫਿਰ ਦੂਜੀ ਵਾਰ Shelf ਖੋਲ੍ਹਣ ਉੱਤੇ \`print(shelf[\\"amar\\"])\` ਉਹੀ List \`[72, 85, 68]\` ਛਾਪਦਾ ਹੈ।" vs "ਆਪਣੇ Computer ਉੱਤੇ ਪਹਿਲਾਂ \`shelf[\\"amar\\"] = [72, 85, 68]\` ਮੁੱਲ ਸੰਭਾਲਦਾ ਹੈ, ਫਿਰ ਦੂਜੀ ਵਾਰ Shelf ਖੋਲ੍ਹਣ ਉੱਤੇ \`print(shelf[\\"amar\\"])\` ਉਹੀ List \`[72, 85, 68]\` ਛਾਪਦਾ ਹੈ। (ਇਹ ਲਾਈਨਾਂ Lab ਵਿੱਚ Comment ਕੀਤੀਆਂ ਹੋਈਆਂ ਹਨ।)"`,
    `lesson python-matplotlib.theory.en: "matplotlib is a library for drawing charts, and pyplot is its usual front door: import matplotlib.pyplot as plt gives you the drawing commands. A line plot joins points in order, so plt.plot(days, marks, marker='o') draws a line through the five marks with a dot at each day; use it when the order matters, such as marks over a week. A scatter plot draws one dot per pair and joins nothing, so plt.scatter(days, marks) shows each day's mark on its own; use it when you want to see a pattern or an odd value without suggesting a line between the points. A bar chart grows one column per value, so plt.bar(days, marks) makes Thursday's column the tallest; use it when you want to compare sizes at a glance. Before saving, label the chart so a stranger can read it: plt.title('Marks this week') names the chart, plt.xlabel('Day') names the bottom axis, and plt.ylabel('Marks') names the side axis. Then save it with plt.savefig('marks_bar.png'), and call plt.close() before starting the next chart, or the old drawing will still be on the page. Do not call plt.show() in a saved script: it opens a window and waits for you to close it, which is awkward when a program should finish on its own. Honest lab note: matplotlib is NOT loaded in the browser PythonLab, so the plotting code in this lesson runs on the learner's own computer, where matplotlib is installed; it will not run in the lab. The lab version of the same idea needs no library at all: days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], marks = [72, 85, 68, 90, 77], and then for name, score in zip(days, marks): print(name, '#' * (score // 10)). Each '#' stands for ten marks, so Thursday prints nine marks. That text bar chart DOES run in the lab, and it is the runnable version of this lesson everywhere." vs "matplotlib is a library for drawing charts, and pyplot is its usual front door: import matplotlib.pyplot as plt gives you the drawing commands. A line plot joins points in order, so plt.plot(days, marks, marker='o') draws a line through the five marks with a dot at each day; use it when the order matters, such as marks over a week. A scatter plot draws one dot per pair and joins nothing, so plt.scatter(days, marks) shows each day's mark on its own; use it when you want to see a pattern or an odd value without suggesting a line between the points. A bar chart grows one column per value, so plt.bar(days, marks) makes Thursday's column the tallest; use it when you want to compare sizes at a glance. Before saving, label the chart so a stranger can read it: plt.title('Marks this week') names the chart, plt.xlabel('Day') names the bottom axis, and plt.ylabel('Marks') names the side axis. Then save it with plt.savefig('marks_bar.png'), and call plt.close() before starting the next chart, or the old drawing will still be on the page. Do not call plt.show() in a saved script: it opens a window and waits for you to close it, which is awkward when a program should finish on its own. Honest lab note: the browser PythonLab now loads matplotlib, so the plotting code in this lesson runs in the lab as well as on the learner's own computer, where matplotlib is installed. The lab version of the same idea needs no library at all: days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], marks = [72, 85, 68, 90, 77], and then for name, score in zip(days, marks): print(name, '#' * (score // 10)). Each '#' stands for ten marks, so Thursday prints nine marks. That text bar chart also runs in the lab, and it is the no-library version of this lesson."`,
    `lesson python-matplotlib.theory.pa: "matplotlib Charts ਬਣਾਉਣ ਲਈ Library ਹੈ, ਅਤੇ pyplot ਇਸ ਦਾ ਆਮ ਦਰਵਾਜ਼ਾ ਹੈ: import matplotlib.pyplot as plt ਤੁਹਾਨੂੰ ਡਰਾਇੰਗ Commands ਦਿੰਦਾ ਹੈ। Line Plot Points ਨੂੰ ਤਰਤੀਬ ਵਿੱਚ ਜੋੜਦਾ ਹੈ, ਇਸ ਲਈ plt.plot(days, marks, marker='o') ਪੰਜ Marks ਵਿੱਚੋਂ Line ਖਿੱਚਦਾ ਹੈ, ਹਰ ਦਿਨ ਉੱਤੇ Dot ਨਾਲ; ਇਸ ਨੂੰ ਵਰਤੋ ਜਦੋਂ ਤਰਤੀਬ ਮਾਇਨੇ ਰੱਖਦੀ ਹੈ, ਜਿਵੇਂ ਹਫ਼ਤੇ ਵਿੱਚ Marks। Scatter Plot ਹਰ ਜੋੜੇ ਲਈ ਇੱਕ Dot ਬਣਾਉਂਦਾ ਹੈ ਅਤੇ ਕੁਝ ਨਹੀਂ ਜੋੜਦਾ, ਇਸ ਲਈ plt.scatter(days, marks) ਹਰ ਦਿਨ ਦਾ Mark ਵੱਖਰਾ ਦੱਸਦਾ ਹੈ; ਇਸ ਨੂੰ ਵਰਤੋ ਜਦੋਂ ਤੁਸੀਂ Points ਵਿਚਕਾਰ Line ਸੁਝਾਏ ਬਿਨਾਂ Pattern ਜਾਂ ਅਜੀਬ ਮੁੱਲ ਦੇਖਣਾ ਚਾਹੋ। Bar Chart ਹਰ ਮੁੱਲ ਲਈ ਇੱਕ Column ਉਗਾਉਂਦਾ ਹੈ, ਇਸ ਲਈ plt.bar(days, marks) ਵੀਰਵਾਰ ਦਾ Column ਸਭ ਤੋਂ ਉੱਚਾ ਬਣਾਉਂਦਾ ਹੈ; ਇਸ ਨੂੰ ਵਰਤੋ ਜਦੋਂ ਤੁਸੀਂ ਇੱਕ ਨਜ਼ਰ ਵਿੱਚ ਆਕਾਰ ਤੁਲਨਾ ਕਰਨਾ ਚਾਹੋ। ਸੰਭਾਲਣ ਤੋਂ ਪਹਿਲਾਂ, Chart ਨੂੰ Label ਕਰੋ ਤਾਂ ਜੋ ਅਜਨਬੀ ਵੀ ਇਸ ਨੂੰ ਪੜ੍ਹ ਸਕੇ: plt.title('Marks this week') Chart ਦਾ ਨਾਮ ਦਿੰਦਾ ਹੈ, plt.xlabel('Day') ਹੇਠਲੇ Axis ਦਾ ਨਾਮ ਦਿੰਦਾ ਹੈ, ਅਤੇ plt.ylabel('Marks') ਪਾਸੇ ਵਾਲੇ Axis ਦਾ ਨਾਮ ਦਿੰਦਾ ਹੈ। ਫਿਰ ਇਸ ਨੂੰ plt.savefig('marks_bar.png') ਨਾਲ ਸੰਭਾਲੋ, ਅਤੇ ਅਗਲਾ Chart ਸ਼ੁਰੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ plt.close() ਬੁਲਾਓ, ਨਹੀਂ ਤਾਂ ਪੁਰਾਣੀ ਡਰਾਇੰਗ ਅਜੇ ਵੀ Page ਉੱਤੇ ਰਹੇਗੀ। ਸੰਭਾਲੇ Script ਵਿੱਚ plt.show() ਨਾ ਬੁਲਾਓ: ਇਹ Window ਖੋਲ੍ਹਦਾ ਹੈ ਅਤੇ ਤੁਹਾਡੇ ਬੰਦ ਕਰਨ ਦੀ ਉਡੀਕ ਕਰਦਾ ਹੈ, ਜੋ ਔਖਾ ਹੈ ਜਦੋਂ Program ਆਪੇ ਖਤਮ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ। ਇਮਾਨਦਾਰ Lab ਨੋਟ: matplotlib Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦਾ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ Plotting Code ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ, ਜਿੱਥੇ matplotlib Install ਹੈ; ਇਹ Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲੇਗਾ। ਉਸੇ ਵਿਚਾਰ ਦਾ Lab Version ਕਿਸੇ Library ਦੀ ਲੋੜ ਨਹੀਂ ਰੱਖਦਾ: days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], marks = [72, 85, 68, 90, 77], ਅਤੇ ਫਿਰ for name, score in zip(days, marks): print(name, '#' * (score // 10))। ਹਰ '#' ਦਸ Marks ਲਈ ਹੈ, ਇਸ ਲਈ ਵੀਰਵਾਰ ਨੌਂ ਨਿਸ਼ਾਨ ਛਾਪਦਾ ਹੈ। ਉਹ Text Bar Chart Lab ਵਿੱਚ ਚੱਲਦਾ ਹੈ, ਅਤੇ ਇਹ ਇਸ Lesson ਦਾ ਹਰ ਥਾਂ ਚੱਲਣ ਵਾਲਾ Version ਹੈ।" vs "matplotlib Charts ਬਣਾਉਣ ਲਈ Library ਹੈ, ਅਤੇ pyplot ਇਸ ਦਾ ਆਮ ਦਰਵਾਜ਼ਾ ਹੈ: import matplotlib.pyplot as plt ਤੁਹਾਨੂੰ ਡਰਾਇੰਗ Commands ਦਿੰਦਾ ਹੈ। Line Plot Points ਨੂੰ ਤਰਤੀਬ ਵਿੱਚ ਜੋੜਦਾ ਹੈ, ਇਸ ਲਈ plt.plot(days, marks, marker='o') ਪੰਜ Marks ਵਿੱਚੋਂ Line ਖਿੱਚਦਾ ਹੈ, ਹਰ ਦਿਨ ਉੱਤੇ Dot ਨਾਲ; ਇਸ ਨੂੰ ਵਰਤੋ ਜਦੋਂ ਤਰਤੀਬ ਮਾਇਨੇ ਰੱਖਦੀ ਹੈ, ਜਿਵੇਂ ਹਫ਼ਤੇ ਵਿੱਚ Marks। Scatter Plot ਹਰ ਜੋੜੇ ਲਈ ਇੱਕ Dot ਬਣਾਉਂਦਾ ਹੈ ਅਤੇ ਕੁਝ ਨਹੀਂ ਜੋੜਦਾ, ਇਸ ਲਈ plt.scatter(days, marks) ਹਰ ਦਿਨ ਦਾ Mark ਵੱਖਰਾ ਦੱਸਦਾ ਹੈ; ਇਸ ਨੂੰ ਵਰਤੋ ਜਦੋਂ ਤੁਸੀਂ Points ਵਿਚਕਾਰ Line ਸੁਝਾਏ ਬਿਨਾਂ Pattern ਜਾਂ ਅਜੀਬ ਮੁੱਲ ਦੇਖਣਾ ਚਾਹੋ। Bar Chart ਹਰ ਮੁੱਲ ਲਈ ਇੱਕ Column ਉਗਾਉਂਦਾ ਹੈ, ਇਸ ਲਈ plt.bar(days, marks) ਵੀਰਵਾਰ ਦਾ Column ਸਭ ਤੋਂ ਉੱਚਾ ਬਣਾਉਂਦਾ ਹੈ; ਇਸ ਨੂੰ ਵਰਤੋ ਜਦੋਂ ਤੁਸੀਂ ਇੱਕ ਨਜ਼ਰ ਵਿੱਚ ਆਕਾਰ ਤੁਲਨਾ ਕਰਨਾ ਚਾਹੋ। ਸੰਭਾਲਣ ਤੋਂ ਪਹਿਲਾਂ, Chart ਨੂੰ Label ਕਰੋ ਤਾਂ ਜੋ ਅਜਨਬੀ ਵੀ ਇਸ ਨੂੰ ਪੜ੍ਹ ਸਕੇ: plt.title('Marks this week') Chart ਦਾ ਨਾਮ ਦਿੰਦਾ ਹੈ, plt.xlabel('Day') ਹੇਠਲੇ Axis ਦਾ ਨਾਮ ਦਿੰਦਾ ਹੈ, ਅਤੇ plt.ylabel('Marks') ਪਾਸੇ ਵਾਲੇ Axis ਦਾ ਨਾਮ ਦਿੰਦਾ ਹੈ। ਫਿਰ ਇਸ ਨੂੰ plt.savefig('marks_bar.png') ਨਾਲ ਸੰਭਾਲੋ, ਅਤੇ ਅਗਲਾ Chart ਸ਼ੁਰੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ plt.close() ਬੁਲਾਓ, ਨਹੀਂ ਤਾਂ ਪੁਰਾਣੀ ਡਰਾਇੰਗ ਅਜੇ ਵੀ Page ਉੱਤੇ ਰਹੇਗੀ। ਸੰਭਾਲੇ Script ਵਿੱਚ plt.show() ਨਾ ਬੁਲਾਓ: ਇਹ Window ਖੋਲ੍ਹਦਾ ਹੈ ਅਤੇ ਤੁਹਾਡੇ ਬੰਦ ਕਰਨ ਦੀ ਉਡੀਕ ਕਰਦਾ ਹੈ, ਜੋ ਔਖਾ ਹੈ ਜਦੋਂ Program ਆਪੇ ਖਤਮ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ। ਇਮਾਨਦਾਰ Lab ਨੋਟ: Browser PythonLab ਹੁਣ matplotlib Load ਕਰਦਾ ਹੈ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ Plotting Code Lab ਵਿੱਚ ਵੀ ਚੱਲਦਾ ਹੈ ਅਤੇ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ, ਜਿੱਥੇ matplotlib Install ਹੈ। ਉਸੇ ਵਿਚਾਰ ਦਾ Lab Version ਕਿਸੇ Library ਦੀ ਲੋੜ ਨਹੀਂ ਰੱਖਦਾ: days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], marks = [72, 85, 68, 90, 77], ਅਤੇ ਫਿਰ for name, score in zip(days, marks): print(name, '#' * (score // 10))। ਹਰ '#' ਦਸ Marks ਲਈ ਹੈ, ਇਸ ਲਈ ਵੀਰਵਾਰ ਨੌਂ ਨਿਸ਼ਾਨ ਛਾਪਦਾ ਹੈ। ਉਹ Text Bar Chart Lab ਵਿੱਚ ਵੀ ਚੱਲਦਾ ਹੈ, ਅਤੇ ਇਹ ਇਸ Lesson ਦਾ ਬਿਨਾਂ Library ਵਾਲਾ Version ਹੈ।"`,
    `lesson python-matplotlib.codeNotes[1].en: "This code runs on your own computer, where matplotlib is installed; matplotlib is NOT loaded in the browser PythonLab." vs "This code runs in the browser PythonLab, which loads matplotlib, and on your own computer, where matplotlib is installed."`,
    `lesson python-matplotlib.codeNotes[1].pa: "ਇਹ Code ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ, ਜਿੱਥੇ matplotlib Install ਹੈ; matplotlib Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦਾ।" vs "ਇਹ Code Browser PythonLab ਵਿੱਚ ਚੱਲਦਾ ਹੈ, ਜੋ matplotlib Load ਕਰਦਾ ਹੈ, ਅਤੇ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ, ਜਿੱਥੇ matplotlib Install ਹੈ।"`,
    `lesson python-matplotlib.summary.en: "Use plt.plot for change over time, plt.scatter for separate dots, and plt.bar for comparing sizes. Label every chart with a title and axis labels, save it with savefig, and close it before the next chart. matplotlib is NOT loaded in the browser PythonLab, so this plotting code runs on your own computer; the pure-stdlib text bar chart is the version that runs in the lab." vs "Use plt.plot for change over time, plt.scatter for separate dots, and plt.bar for comparing sizes. Label every chart with a title and axis labels, save it with savefig, and close it before the next chart. matplotlib loads in the browser PythonLab, so this plotting code runs in the lab as well as on your own computer; the pure-stdlib text bar chart is the version that needs no library at all."`,
    `lesson python-matplotlib.summary.pa: "ਸਮੇਂ ਨਾਲ ਬਦਲਾਅ ਲਈ plt.plot, ਵੱਖਰੇ Dots ਲਈ plt.scatter, ਅਤੇ ਆਕਾਰ ਤੁਲਨਾ ਲਈ plt.bar ਵਰਤੋ। ਹਰ Chart ਨੂੰ Title ਅਤੇ Axis Labels ਨਾਲ Label ਕਰੋ, savefig ਨਾਲ ਸੰਭਾਲੋ, ਅਤੇ ਅਗਲੇ Chart ਤੋਂ ਪਹਿਲਾਂ Close ਕਰੋ। matplotlib Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦਾ, ਇਸ ਲਈ ਇਹ Plotting Code ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ; Pure-stdlib Text Bar Chart ਉਹ Version ਹੈ ਜੋ Lab ਵਿੱਚ ਚੱਲਦਾ ਹੈ।" vs "ਸਮੇਂ ਨਾਲ ਬਦਲਾਅ ਲਈ plt.plot, ਵੱਖਰੇ Dots ਲਈ plt.scatter, ਅਤੇ ਆਕਾਰ ਤੁਲਨਾ ਲਈ plt.bar ਵਰਤੋ। ਹਰ Chart ਨੂੰ Title ਅਤੇ Axis Labels ਨਾਲ Label ਕਰੋ, savefig ਨਾਲ ਸੰਭਾਲੋ, ਅਤੇ ਅਗਲੇ Chart ਤੋਂ ਪਹਿਲਾਂ Close ਕਰੋ। matplotlib Browser PythonLab ਵਿੱਚ Load ਹੁੰਦਾ ਹੈ, ਇਸ ਲਈ ਇਹ Plotting Code Lab ਵਿੱਚ ਵੀ ਚੱਲਦਾ ਹੈ ਅਤੇ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ; Pure-stdlib Text Bar Chart ਉਹ Version ਹੈ ਜਿਸ ਨੂੰ ਕਿਸੇ Library ਦੀ ਲੋੜ ਨਹੀਂ।"`,
    `lesson python-pillow-images.objectives[1].en: "Resize, draw on and save an image with Pillow on your own computer, and explain why that code cannot run in the lab." vs "Resize, draw on and save an image with Pillow in the lab, and explain why opening your own picture files still needs your own computer."`,
    `lesson python-pillow-images.objectives[1].pa: "ਆਪਣੇ Computer ਉੱਤੇ Pillow ਨਾਲ ਤਸਵੀਰ Resize ਕਰੋ, ਉਸ ਉੱਤੇ Draw ਕਰੋ ਅਤੇ Save ਕਰੋ, ਅਤੇ ਸਮਝਾਓ ਕਿ ਉਹ Code Lab ਵਿੱਚ ਕਿਉਂ ਨਹੀਂ ਚੱਲ ਸਕਦਾ।" vs "Lab ਵਿੱਚ Pillow ਨਾਲ ਤਸਵੀਰ Resize ਕਰੋ, ਉਸ ਉੱਤੇ Draw ਕਰੋ ਅਤੇ Save ਕਰੋ, ਅਤੇ ਸਮਝਾਓ ਕਿ ਆਪਣੀਆਂ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਣ ਲਈ ਅਜੇ ਵੀ ਆਪਣਾ Computer ਕਿਉਂ ਚਾਹੀਦਾ ਹੈ।"`,
    `lesson python-pillow-images.intro.en: "python-matplotlib taught you to draw charts, and python-organizing-files taught you to copy and move files. This lesson opens the files that charts are saved as: pictures. That is Workbook Chapter 21, making graphs and manipulating images — the graphs half is already taught in python-matplotlib, and this lesson is the missing images half. A picture file is not text, so open() and split() cannot read it; you need Pillow, the Python Imaging Library. Pillow is not loaded in the browser lab, and the lab has no image files to open, so every real image step in this lesson runs on your own computer. The code below was run on this machine, where Pillow 10.2.0 is installed, and its output is the real output of that run." vs "python-matplotlib taught you to draw charts, and python-organizing-files taught you to copy and move files. This lesson opens the files that charts are saved as: pictures. That is Workbook Chapter 21, making graphs and manipulating images — the graphs half is already taught in python-matplotlib, and this lesson is the missing images half. A picture file is not text, so open() and split() cannot read it; you need Pillow, the Python Imaging Library. Pillow is loaded in the browser lab, so the image steps in the code below run in the lab; opening your own picture files still needs your own computer, where the files live. The code below was run on this machine, where Pillow 10.2.0 is installed, and its output is the real output of that run."`,
    `lesson python-pillow-images.intro.pa: "python-matplotlib ਨੇ ਤੁਹਾਨੂੰ Charts Draw ਕਰਨਾ ਸਿਖਾਇਆ, ਅਤੇ python-organizing-files ਨੇ ਤੁਹਾਨੂੰ ਫ਼ਾਈਲਾਂ Copy ਅਤੇ Move ਕਰਨਾ ਸਿਖਾਇਆ। ਇਹ Lesson ਉਹ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਦੀ ਹੈ ਜਿਨ੍ਹਾਂ ਵਜੋਂ Charts Save ਹੁੰਦੇ ਹਨ: ਤਸਵੀਰਾਂ। ਇਹ Workbook Chapter 21 ਹੈ, Graphs ਬਣਾਉਣਾ ਅਤੇ ਤਸਵੀਰਾਂ ਬਦਲਣਾ — Graphs ਵਾਲਾ ਅੱਧ python-matplotlib ਵਿੱਚ ਪਹਿਲਾਂ ਹੀ ਸਿਖਾਇਆ ਗਿਆ ਹੈ, ਅਤੇ ਇਹ Lesson ਗਾਇਬ ਤਸਵੀਰਾਂ ਵਾਲਾ ਅੱਧ ਹੈ। ਤਸਵੀਰ ਫ਼ਾਈਲ Text ਨਹੀਂ ਹੈ, ਇਸ ਲਈ open() ਅਤੇ split() ਇਸ ਨੂੰ ਨਹੀਂ ਪੜ੍ਹ ਸਕਦੇ; ਤੁਹਾਨੂੰ Pillow ਚਾਹੀਦਾ ਹੈ, Python Imaging Library। Pillow Browser Lab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਅਤੇ Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ ਹਰ ਅਸਲ ਤਸਵੀਰ ਕਦਮ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ। ਹੇਠਾਂ ਦਿੱਤਾ Code ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਇਸ ਦਾ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ।" vs "python-matplotlib ਨੇ ਤੁਹਾਨੂੰ Charts Draw ਕਰਨਾ ਸਿਖਾਇਆ, ਅਤੇ python-organizing-files ਨੇ ਤੁਹਾਨੂੰ ਫ਼ਾਈਲਾਂ Copy ਅਤੇ Move ਕਰਨਾ ਸਿਖਾਇਆ। ਇਹ Lesson ਉਹ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਦੀ ਹੈ ਜਿਨ੍ਹਾਂ ਵਜੋਂ Charts Save ਹੁੰਦੇ ਹਨ: ਤਸਵੀਰਾਂ। ਇਹ Workbook Chapter 21 ਹੈ, Graphs ਬਣਾਉਣਾ ਅਤੇ ਤਸਵੀਰਾਂ ਬਦਲਣਾ — Graphs ਵਾਲਾ ਅੱਧ python-matplotlib ਵਿੱਚ ਪਹਿਲਾਂ ਹੀ ਸਿਖਾਇਆ ਗਿਆ ਹੈ, ਅਤੇ ਇਹ Lesson ਗਾਇਬ ਤਸਵੀਰਾਂ ਵਾਲਾ ਅੱਧ ਹੈ। ਤਸਵੀਰ ਫ਼ਾਈਲ Text ਨਹੀਂ ਹੈ, ਇਸ ਲਈ open() ਅਤੇ split() ਇਸ ਨੂੰ ਨਹੀਂ ਪੜ੍ਹ ਸਕਦੇ; ਤੁਹਾਨੂੰ Pillow ਚਾਹੀਦਾ ਹੈ, Python Imaging Library। Pillow Browser Lab ਵਿੱਚ Load ਹੁੰਦੀ ਹੈ, ਇਸ ਲਈ ਹੇਠਾਂ ਦਿੱਤੇ Code ਦੇ ਤਸਵੀਰ ਕਦਮ Lab ਵਿੱਚ ਚੱਲਦੇ ਹਨ; ਆਪਣੀਆਂ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਣ ਲਈ ਅਜੇ ਵੀ ਆਪਣਾ Computer ਚਾਹੀਦਾ ਹੈ, ਜਿੱਥੇ ਫ਼ਾਈਲਾਂ ਹਨ। ਹੇਠਾਂ ਦਿੱਤਾ Code ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਇਸ ਦਾ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ।"`,
    `lesson python-pillow-images.theory.en: "Workbook Chapter 21 starts with computer image fundamentals. A picture is a grid of pixels, and the size of a picture is its width and height in pixels, such as 200 by 100. Each pixel holds a colour, and the Pillow documentation says the usual colour model is RGB: three numbers from 0 to 255, one for red, one for green and one for blue. Red is (255, 0, 0), because red is at full strength and green and blue are at zero; white is (255, 255, 255), all three at full strength; black is (0, 0, 0). An image also has a mode, which says how its pixels are stored: RGB means three colour numbers per pixel, RGBA adds a fourth number for transparency, and L means one grey number per pixel. Pillow opens a file with Image.open('photo.jpg'), and the image object knows its size as a pair (width, height) and its mode as a string. The Pillow documentation says img.resize((100, 50)) makes a new image half as wide and half as tall, img.crop((0, 0, 100, 50)) cuts out a rectangle, and img.rotate(90) turns the image. Drawing needs a second object: draw = ImageDraw.Draw(img) gives you a pen for that image, and draw.line, draw.rectangle and draw.text paint on it. Pasting puts one image onto another: big.paste(small, (10, 20)) puts the small image on the big one with its top-left corner at x 10, y 20. The clipboard part of the chapter is about text and images outside your program: pyperclip copies and pastes text, while the chapter's clipboard-image tool is pyperclipimg, which copies and pastes Pillow Image objects to the clipboard, just as pyperclip does for text. Pillow's ImageGrab can also take a screenshot on your own computer, which is platform dependent and does not work everywhere. The chapter projects are own-computer projects: a rainbow flag image is six coloured stripes drawn one above another — if the picture is 300 pixels tall, each stripe is 300 divided by 6, which is 50 pixels tall — and a Snowpal image is a snowman drawn from circles on a winter background. Honest lab note, stated plainly: Pillow is NOT loaded in the browser PythonLab, so the code below does NOT run in the lab. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run. Run it on your own computer after pip install Pillow, and save the result as a PNG file." vs "Workbook Chapter 21 starts with computer image fundamentals. A picture is a grid of pixels, and the size of a picture is its width and height in pixels, such as 200 by 100. Each pixel holds a colour, and the Pillow documentation says the usual colour model is RGB: three numbers from 0 to 255, one for red, one for green and one for blue. Red is (255, 0, 0), because red is at full strength and green and blue are at zero; white is (255, 255, 255), all three at full strength; black is (0, 0, 0). An image also has a mode, which says how its pixels are stored: RGB means three colour numbers per pixel, RGBA adds a fourth number for transparency, and L means one grey number per pixel. Pillow opens a file with Image.open('photo.jpg'), and the image object knows its size as a pair (width, height) and its mode as a string. The Pillow documentation says img.resize((100, 50)) makes a new image half as wide and half as tall, img.crop((0, 0, 100, 50)) cuts out a rectangle, and img.rotate(90) turns the image. Drawing needs a second object: draw = ImageDraw.Draw(img) gives you a pen for that image, and draw.line, draw.rectangle and draw.text paint on it. Pasting puts one image onto another: big.paste(small, (10, 20)) puts the small image on the big one with its top-left corner at x 10, y 20. The clipboard part of the chapter is about text and images outside your program: pyperclip copies and pastes text, while the chapter's clipboard-image tool is pyperclipimg, which copies and pastes Pillow Image objects to the clipboard, just as pyperclip does for text. Pillow's ImageGrab can also take a screenshot on your own computer, which is platform dependent and does not work everywhere. The chapter projects are own-computer projects: a rainbow flag image is six coloured stripes drawn one above another — if the picture is 300 pixels tall, each stripe is 300 divided by 6, which is 50 pixels tall — and a Snowpal image is a snowman drawn from circles on a winter background. Honest lab note, stated plainly: Pillow IS loaded in the browser PythonLab, so the code below runs in the lab. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run. You can also run it on your own computer after pip install Pillow, and save the result as a PNG file."`,
    `lesson python-pillow-images.theory.pa: "Workbook Chapter 21 Computer Image Fundamentals ਨਾਲ ਸ਼ੁਰੂ ਹੁੰਦਾ ਹੈ। ਤਸਵੀਰ Pixels ਦਾ Grid ਹੈ, ਅਤੇ ਤਸਵੀਰ ਦਾ Size Pixels ਵਿੱਚ ਇਸ ਦੀ ਚੌੜਾਈ ਅਤੇ ਉਚਾਈ ਹੈ, ਜਿਵੇਂ 200 ਗੁਣਾ 100। ਹਰ Pixel ਇੱਕ ਰੰਗ ਰੱਖਦਾ ਹੈ, ਅਤੇ Pillow Documentation ਕਹਿੰਦੀ ਹੈ ਕਿ ਆਮ ਰੰਗ Model RGB ਹੈ: 0 ਤੋਂ 255 ਤੱਕ ਤਿੰਨ ਨੰਬਰ, ਇੱਕ ਲਾਲ ਲਈ, ਇੱਕ ਹਰੇ ਲਈ ਅਤੇ ਇੱਕ ਨੀਲੇ ਲਈ। ਲਾਲ (255, 0, 0) ਹੈ, ਕਿਉਂਕਿ ਲਾਲ ਪੂਰੀ ਤਾਕਤ ਉੱਤੇ ਹੈ ਅਤੇ ਹਰਾ ਅਤੇ ਨੀਲਾ ਜ਼ੀਰੋ ਉੱਤੇ ਹਨ; ਚਿੱਟਾ (255, 255, 255) ਹੈ, ਤਿੰਨੋਂ ਪੂਰੀ ਤਾਕਤ ਉੱਤੇ; ਕਾਲਾ (0, 0, 0) ਹੈ। ਤਸਵੀਰ ਦਾ ਇੱਕ Mode ਵੀ ਹੁੰਦਾ ਹੈ, ਜੋ ਦੱਸਦਾ ਹੈ ਕਿ ਇਸ ਦੇ Pixels ਕਿਵੇਂ ਸੰਭਾਲੇ ਜਾਂਦੇ ਹਨ: RGB ਦਾ ਮਤਲਬ ਹੈ ਹਰ Pixel ਲਈ ਤਿੰਨ ਰੰਗ ਨੰਬਰ, RGBA ਪਾਰਦਰਸ਼ਤਾ ਲਈ ਚੌਥਾ ਨੰਬਰ ਜੋੜਦਾ ਹੈ, ਅਤੇ L ਦਾ ਮਤਲਬ ਹੈ ਹਰ Pixel ਲਈ ਇੱਕ ਸਲੇਟੀ ਨੰਬਰ। Pillow ਫ਼ਾਈਲ ਨੂੰ Image.open('photo.jpg') ਨਾਲ ਖੋਲ੍ਹਦਾ ਹੈ, ਅਤੇ Image Object ਆਪਣਾ Size (ਚੌੜਾਈ, ਉਚਾਈ) ਜੋੜੇ ਵਜੋਂ ਅਤੇ ਆਪਣਾ Mode String ਵਜੋਂ ਜਾਣਦਾ ਹੈ। Pillow Documentation ਕਹਿੰਦੀ ਹੈ ਕਿ img.resize((100, 50)) ਅੱਧੀ ਚੌੜੀ ਅਤੇ ਅੱਧੀ ਉੱਚੀ ਨਵੀਂ ਤਸਵੀਰ ਬਣਾਉਂਦਾ ਹੈ, img.crop((0, 0, 100, 50)) ਆਇਤ ਕੱਟਦਾ ਹੈ, ਅਤੇ img.rotate(90) ਤਸਵੀਰ ਨੂੰ ਘੁਮਾਉਂਦਾ ਹੈ। Drawing ਲਈ ਦੂਜਾ Object ਚਾਹੀਦਾ ਹੈ: draw = ImageDraw.Draw(img) ਤੁਹਾਨੂੰ ਉਸ ਤਸਵੀਰ ਲਈ ਕਲਮ ਦਿੰਦਾ ਹੈ, ਅਤੇ draw.line, draw.rectangle ਅਤੇ draw.text ਇਸ ਉੱਤੇ ਪੇਂਟ ਕਰਦੇ ਹਨ। Pasting ਇੱਕ ਤਸਵੀਰ ਨੂੰ ਦੂਜੀ ਉੱਤੇ ਰੱਖਦਾ ਹੈ: big.paste(small, (10, 20)) ਛੋਟੀ ਤਸਵੀਰ ਨੂੰ ਵੱਡੀ ਉੱਤੇ ਰੱਖਦਾ ਹੈ, ਇਸ ਦਾ ਉੱਪਰ-ਖੱਬਾ ਕੋਨਾ x 10, y 20 ਉੱਤੇ। Chapter ਦਾ Clipboard ਹਿੱਸਾ ਤੁਹਾਡੇ Program ਤੋਂ ਬਾਹਰ Text ਅਤੇ ਤਸਵੀਰਾਂ ਬਾਰੇ ਹੈ: pyperclip Text Copy ਅਤੇ Paste ਕਰਦਾ ਹੈ, ਜਦੋਂ ਕਿ Chapter ਦਾ Clipboard-Image ਸੰਦ pyperclipimg ਹੈ, ਜੋ Pillow Image Objects ਨੂੰ Clipboard ਉੱਤੇ Copy ਅਤੇ Paste ਕਰਦਾ ਹੈ, ਜਿਵੇਂ pyperclip Text ਲਈ ਕਰਦਾ ਹੈ। Pillow ਦਾ ImageGrab ਆਪਣੇ Computer ਉੱਤੇ Screenshot ਵੀ ਲੈ ਸਕਦਾ ਹੈ, ਜੋ Platform ਉੱਤੇ ਨਿਰਭਰ ਕਰਦਾ ਹੈ ਅਤੇ ਹਰ ਥਾਂ ਕੰਮ ਨਹੀਂ ਕਰਦਾ। Chapter ਦੇ Projects ਆਪਣੇ Computer ਦੇ Projects ਹਨ: Rainbow Flag ਤਸਵੀਰ ਇੱਕ ਦੂਜੇ ਉੱਤੇ ਛੇ ਰੰਗਦਾਰ Stripes ਹਨ — ਜੇ ਤਸਵੀਰ 300 Pixels ਉੱਚੀ ਹੈ, ਤਾਂ ਹਰ Stripe 300 ਨੂੰ 6 ਨਾਲ ਵੰਡਣ ਉੱਤੇ, ਜੋ 50 Pixels ਉੱਚੀ ਹੈ — ਅਤੇ Snowpal ਤਸਵੀਰ ਸਰਦੀਆਂ ਦੀ Background ਉੱਤੇ Circles ਤੋਂ ਬਣਿਆ Snowman ਹੈ। ਇਮਾਨਦਾਰ Lab ਨੋਟ, ਸਾਫ਼ ਕਿਹਾ: Pillow Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਇਸ ਲਈ ਹੇਠਾਂ ਦਿੱਤਾ Code Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦਾ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ। ਇਸ ਨੂੰ pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਚਲਾਓ, ਅਤੇ ਨਤੀਜਾ PNG ਫ਼ਾਈਲ ਵਜੋਂ Save ਕਰੋ।" vs "Workbook Chapter 21 Computer Image Fundamentals ਨਾਲ ਸ਼ੁਰੂ ਹੁੰਦਾ ਹੈ। ਤਸਵੀਰ Pixels ਦਾ Grid ਹੈ, ਅਤੇ ਤਸਵੀਰ ਦਾ Size Pixels ਵਿੱਚ ਇਸ ਦੀ ਚੌੜਾਈ ਅਤੇ ਉਚਾਈ ਹੈ, ਜਿਵੇਂ 200 ਗੁਣਾ 100। ਹਰ Pixel ਇੱਕ ਰੰਗ ਰੱਖਦਾ ਹੈ, ਅਤੇ Pillow Documentation ਕਹਿੰਦੀ ਹੈ ਕਿ ਆਮ ਰੰਗ Model RGB ਹੈ: 0 ਤੋਂ 255 ਤੱਕ ਤਿੰਨ ਨੰਬਰ, ਇੱਕ ਲਾਲ ਲਈ, ਇੱਕ ਹਰੇ ਲਈ ਅਤੇ ਇੱਕ ਨੀਲੇ ਲਈ। ਲਾਲ (255, 0, 0) ਹੈ, ਕਿਉਂਕਿ ਲਾਲ ਪੂਰੀ ਤਾਕਤ ਉੱਤੇ ਹੈ ਅਤੇ ਹਰਾ ਅਤੇ ਨੀਲਾ ਜ਼ੀਰੋ ਉੱਤੇ ਹਨ; ਚਿੱਟਾ (255, 255, 255) ਹੈ, ਤਿੰਨੋਂ ਪੂਰੀ ਤਾਕਤ ਉੱਤੇ; ਕਾਲਾ (0, 0, 0) ਹੈ। ਤਸਵੀਰ ਦਾ ਇੱਕ Mode ਵੀ ਹੁੰਦਾ ਹੈ, ਜੋ ਦੱਸਦਾ ਹੈ ਕਿ ਇਸ ਦੇ Pixels ਕਿਵੇਂ ਸੰਭਾਲੇ ਜਾਂਦੇ ਹਨ: RGB ਦਾ ਮਤਲਬ ਹੈ ਹਰ Pixel ਲਈ ਤਿੰਨ ਰੰਗ ਨੰਬਰ, RGBA ਪਾਰਦਰਸ਼ਤਾ ਲਈ ਚੌਥਾ ਨੰਬਰ ਜੋੜਦਾ ਹੈ, ਅਤੇ L ਦਾ ਮਤਲਬ ਹੈ ਹਰ Pixel ਲਈ ਇੱਕ ਸਲੇਟੀ ਨੰਬਰ। Pillow ਫ਼ਾਈਲ ਨੂੰ Image.open('photo.jpg') ਨਾਲ ਖੋਲ੍ਹਦਾ ਹੈ, ਅਤੇ Image Object ਆਪਣਾ Size (ਚੌੜਾਈ, ਉਚਾਈ) ਜੋੜੇ ਵਜੋਂ ਅਤੇ ਆਪਣਾ Mode String ਵਜੋਂ ਜਾਣਦਾ ਹੈ। Pillow Documentation ਕਹਿੰਦੀ ਹੈ ਕਿ img.resize((100, 50)) ਅੱਧੀ ਚੌੜੀ ਅਤੇ ਅੱਧੀ ਉੱਚੀ ਨਵੀਂ ਤਸਵੀਰ ਬਣਾਉਂਦਾ ਹੈ, img.crop((0, 0, 100, 50)) ਆਇਤ ਕੱਟਦਾ ਹੈ, ਅਤੇ img.rotate(90) ਤਸਵੀਰ ਨੂੰ ਘੁਮਾਉਂਦਾ ਹੈ। Drawing ਲਈ ਦੂਜਾ Object ਚਾਹੀਦਾ ਹੈ: draw = ImageDraw.Draw(img) ਤੁਹਾਨੂੰ ਉਸ ਤਸਵੀਰ ਲਈ ਕਲਮ ਦਿੰਦਾ ਹੈ, ਅਤੇ draw.line, draw.rectangle ਅਤੇ draw.text ਇਸ ਉੱਤੇ ਪੇਂਟ ਕਰਦੇ ਹਨ। Pasting ਇੱਕ ਤਸਵੀਰ ਨੂੰ ਦੂਜੀ ਉੱਤੇ ਰੱਖਦਾ ਹੈ: big.paste(small, (10, 20)) ਛੋਟੀ ਤਸਵੀਰ ਨੂੰ ਵੱਡੀ ਉੱਤੇ ਰੱਖਦਾ ਹੈ, ਇਸ ਦਾ ਉੱਪਰ-ਖੱਬਾ ਕੋਨਾ x 10, y 20 ਉੱਤੇ। Chapter ਦਾ Clipboard ਹਿੱਸਾ ਤੁਹਾਡੇ Program ਤੋਂ ਬਾਹਰ Text ਅਤੇ ਤਸਵੀਰਾਂ ਬਾਰੇ ਹੈ: pyperclip Text Copy ਅਤੇ Paste ਕਰਦਾ ਹੈ, ਜਦੋਂ ਕਿ Chapter ਦਾ Clipboard-Image ਸੰਦ pyperclipimg ਹੈ, ਜੋ Pillow Image Objects ਨੂੰ Clipboard ਉੱਤੇ Copy ਅਤੇ Paste ਕਰਦਾ ਹੈ, ਜਿਵੇਂ pyperclip Text ਲਈ ਕਰਦਾ ਹੈ। Pillow ਦਾ ImageGrab ਆਪਣੇ Computer ਉੱਤੇ Screenshot ਵੀ ਲੈ ਸਕਦਾ ਹੈ, ਜੋ Platform ਉੱਤੇ ਨਿਰਭਰ ਕਰਦਾ ਹੈ ਅਤੇ ਹਰ ਥਾਂ ਕੰਮ ਨਹੀਂ ਕਰਦਾ। Chapter ਦੇ Projects ਆਪਣੇ Computer ਦੇ Projects ਹਨ: Rainbow Flag ਤਸਵੀਰ ਇੱਕ ਦੂਜੇ ਉੱਤੇ ਛੇ ਰੰਗਦਾਰ Stripes ਹਨ — ਜੇ ਤਸਵੀਰ 300 Pixels ਉੱਚੀ ਹੈ, ਤਾਂ ਹਰ Stripe 300 ਨੂੰ 6 ਨਾਲ ਵੰਡਣ ਉੱਤੇ, ਜੋ 50 Pixels ਉੱਚੀ ਹੈ — ਅਤੇ Snowpal ਤਸਵੀਰ ਸਰਦੀਆਂ ਦੀ Background ਉੱਤੇ Circles ਤੋਂ ਬਣਿਆ Snowman ਹੈ। ਇਮਾਨਦਾਰ Lab ਨੋਟ, ਸਾਫ਼ ਕਿਹਾ: Pillow Browser PythonLab ਵਿੱਚ Load ਹੁੰਦੀ ਹੈ, ਇਸ ਲਈ ਹੇਠਾਂ ਦਿੱਤਾ Code Lab ਵਿੱਚ ਚੱਲਦਾ ਹੈ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ। ਤੁਸੀਂ ਇਸ ਨੂੰ pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਵੀ ਚਲਾ ਸਕਦੇ ਹੋ, ਅਤੇ ਨਤੀਜਾ PNG ਫ਼ਾਈਲ ਵਜੋਂ Save ਕਰੋ।"`,
    `lesson python-pillow-images.codeNotes[0].en: "This is own-computer code: Pillow is NOT loaded in the lab, so it does not run there. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run." vs "This code runs in the browser PythonLab, which loads Pillow. It was run on this machine, where Pillow 10.2.0 is installed, and the output shown is the real output of that run."`,
    `lesson python-pillow-images.codeNotes[0].pa: "ਇਹ ਆਪਣੇ Computer ਦਾ Code ਹੈ: Pillow Lab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਇਸ ਲਈ ਇਹ ਉੱਥੇ ਨਹੀਂ ਚੱਲਦਾ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ।" vs "ਇਹ Code Browser PythonLab ਵਿੱਚ ਚੱਲਦਾ ਹੈ, ਜੋ Pillow Load ਕਰਦੀ ਹੈ। ਇਹ ਇਸ Machine ਉੱਤੇ ਚਲਾਇਆ ਗਿਆ ਸੀ, ਜਿੱਥੇ Pillow 10.2.0 Installed ਹੈ, ਅਤੇ ਦਿਖਾਇਆ Output ਉਸ Run ਦਾ ਅਸਲ Output ਹੈ।"`,
    `lesson python-pillow-images.mistake.en: "Do not try from PIL import Image in the lab and expect a picture: Pillow is not loaded there, and the lab has no image files to open. Run Pillow code on your own computer after pip install Pillow. And do not confuse resize with crop: resize squeezes the whole picture smaller, while crop cuts a piece out and throws the rest away." vs "Do not try Image.open('photo.jpg') in the lab and expect a picture: the lab has no image files to open, so open your own pictures on your own computer after pip install Pillow. And do not confuse resize with crop: resize squeezes the whole picture smaller, while crop cuts a piece out and throws the rest away."`,
    `lesson python-pillow-images.mistake.pa: "Lab ਵਿੱਚ from PIL import Image ਅਜ਼ਮਾ ਕੇ ਤਸਵੀਰ ਮਿਲਣ ਦੀ ਉਮੀਦ ਨਾ ਕਰੋ: Pillow ਉੱਥੇ Load ਨਹੀਂ ਹੁੰਦੀ, ਅਤੇ Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ। Pillow Code pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਚਲਾਓ। ਅਤੇ resize ਨੂੰ crop ਨਾਲ ਨਾ ਰਲਾਓ: resize ਪੂਰੀ ਤਸਵੀਰ ਨੂੰ ਛੋਟਾ ਕਰਦਾ ਹੈ, ਜਦੋਂ ਕਿ crop ਇੱਕ ਟੁਕੜਾ ਕੱਟਦਾ ਹੈ ਅਤੇ ਬਾਕੀ ਸੁੱਟ ਦਿੰਦਾ ਹੈ।" vs "Lab ਵਿੱਚ Image.open('photo.jpg') ਅਜ਼ਮਾ ਕੇ ਤਸਵੀਰ ਮਿਲਣ ਦੀ ਉਮੀਦ ਨਾ ਕਰੋ: Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ, ਇਸ ਲਈ ਆਪਣੀਆਂ ਤਸਵੀਰਾਂ pip install Pillow ਤੋਂ ਬਾਅਦ ਆਪਣੇ Computer ਉੱਤੇ ਖੋਲ੍ਹੋ। ਅਤੇ resize ਨੂੰ crop ਨਾਲ ਨਾ ਰਲਾਓ: resize ਪੂਰੀ ਤਸਵੀਰ ਨੂੰ ਛੋਟਾ ਕਰਦਾ ਹੈ, ਜਦੋਂ ਕਿ crop ਇੱਕ ਟੁਕੜਾ ਕੱਟਦਾ ਹੈ ਅਤੇ ਬਾਕੀ ਸੁੱਟ ਦਿੰਦਾ ਹੈ।"`,
    `lesson python-pillow-images.questions[3].prompt.en: "Why can the Pillow code in this lesson not run in the browser lab?" vs "What does the Pillow code in this lesson still need your own computer for?"`,
    `lesson python-pillow-images.questions[3].prompt.pa: "ਇਸ Lesson ਦਾ Pillow Code Browser Lab ਵਿੱਚ ਕਿਉਂ ਨਹੀਂ ਚੱਲ ਸਕਦਾ?" vs "ਇਸ Lesson ਦੇ Pillow Code ਲਈ ਆਪਣਾ Computer ਅਜੇ ਕਿਸ ਲਈ ਚਾਹੀਦਾ ਹੈ?"`,
    `lesson python-pillow-images.questions[3].answer: "Pillow is not loaded in the lab and the lab has no image files" vs "Opening your own picture files"`,
    `lesson python-pillow-images.questions[3].hint.en: "Two reasons: the library is missing, and there are no files to open." vs "The lab has no picture files of yours to open."`,
    `lesson python-pillow-images.questions[3].hint.pa: "ਦੋ ਕਾਰਨ: Library ਗਾਇਬ ਹੈ, ਅਤੇ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ।" vs "Lab ਕੋਲ ਤੁਹਾਡੀਆਂ ਖੋਲ੍ਹਣ ਵਾਲੀਆਂ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ।"`,
    `lesson python-pillow-images.questions[3].solution.en: "Pillow is not loaded in the browser PythonLab, and the lab has no image files to open. The code runs on your own computer after pip install Pillow." vs "Pillow loads in the browser PythonLab, so the code in this lesson runs there. Opening your own picture files still needs your own computer, where the files live, after pip install Pillow."`,
    `lesson python-pillow-images.questions[3].solution.pa: "Pillow Browser PythonLab ਵਿੱਚ Load ਨਹੀਂ ਹੁੰਦੀ, ਅਤੇ Lab ਕੋਲ ਖੋਲ੍ਹਣ ਲਈ ਕੋਈ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਨਹੀਂ ਹਨ। Code pip install Pillow ਤੋਂ ਬਾਅਦ ਤੁਹਾਡੇ ਆਪਣੇ Computer ਉੱਤੇ ਚੱਲਦਾ ਹੈ।" vs "Pillow Browser PythonLab ਵਿੱਚ Load ਹੁੰਦੀ ਹੈ, ਇਸ ਲਈ ਇਸ Lesson ਦਾ Code ਉੱਥੇ ਚੱਲਦਾ ਹੈ। ਆਪਣੀਆਂ ਤਸਵੀਰ ਫ਼ਾਈਲਾਂ ਖੋਲ੍ਹਣ ਲਈ ਅਜੇ ਵੀ ਆਪਣਾ Computer ਚਾਹੀਦਾ ਹੈ, ਜਿੱਥੇ ਫ਼ਾਈਲਾਂ ਹਨ, pip install Pillow ਤੋਂ ਬਾਅਦ।"`,
    `lesson ml-setup.codeNotes: length 2 vs 3`,
    `lesson ml-setup.questions[2].answer: "it has no libraries loaded and no network" vs "Seaborn is not available in the browser lab"`,
    `lesson ml-setup.questions[2].solution.en: "The browser lab has no libraries loaded and no network, so NumPy, pandas, Matplotlib and Seaborn cannot run there." vs "Seaborn is not available in the browser lab's Python (Pyodide), so the import fails there; NumPy, pandas and Matplotlib do load in the lab. Run this lesson on your own computer or in Colab."`,
    `lesson ml-setup.questions[2].solution.pa: "Browser Lab ਵਿੱਚ ਕੋਈ Library Load ਨਹੀਂ ਹੈ ਅਤੇ ਕੋਈ Network ਨਹੀਂ ਹੈ, ਇਸ ਲਈ NumPy, pandas, Matplotlib ਅਤੇ Seaborn ਉੱਥੇ ਨਹੀਂ ਚੱਲ ਸਕਦੇ।" vs "Seaborn Browser Lab ਦੀ Python (Pyodide) ਵਿੱਚ ਉਪਲਬਧ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਉੱਥੇ Import ਅਸਫਲ ਹੁੰਦਾ ਹੈ; NumPy, pandas ਅਤੇ Matplotlib Lab ਵਿੱਚ Load ਹੁੰਦੇ ਹਨ। ਇਹ Lesson ਆਪਣੇ Computer ਉੱਤੇ ਜਾਂ Colab ਵਿੱਚ ਚਲਾਓ।"`,  ]);
  const accepted = diffs.filter((d) => ACCEPTED_DIFFS.has(d));
  const unexpected = diffs.filter((d) => !ACCEPTED_DIFFS.has(d));
  if (unexpected.length === 0) pass(`field completeness + deep value comparison: 0 unexpected diffs across all 160 lessons, 67 modules, 2 projects (${accepted.length} accepted plan-mandated note diff(s))`);
  else {
    fail(`field/value comparison: ${unexpected.length} unexpected diff(s) (${accepted.length} accepted)`);
    for (const d of unexpected.slice(0, 40)) console.log(`  - ${d}`);
    if (unexpected.length > 40) console.log(`  ... and ${unexpected.length - 40} more`);
  }

  // 3. Content spot-check (10 lessons, JSON serialisation) ------------------
  const spotIds = [
    'understanding-numbers', // maths, has visual SVG + equation
    'fractions', // maths, equation + visual
    'probability-distributions-intro', // maths, format-model lesson
    'python-setup', // python, has simpleExplanation
    'python-csv', // python, array-form code + project link
    'python-matplotlib', // python, simpleExplanation + non-stdlib import
    'python-oop-example', // python
    'ml-landscape', // ML, v11
    'ml-preparing-data', // ML, v12 (V12M09)
    'ml-unsupervised-learning', // ML, v11 (unsupervised)
  ];
  const bundleById = new Map(allBundle.map((l) => [l.id, l]));
  let spotPass = 0;
  for (const id of spotIds) {
    const b = bundleById.get(id);
    const e = byId.get(id);
    if (!b) { notes.push(`spot-check: lesson ${id} not found in bundle (id list may have shifted) — skipped`); continue; }
    if (!e) { fail(`spot-check ${id}: missing in emitted files`); continue; }
    // Compare through the same deepCompare + ACCEPTED_DIFFS allowlist as §2
    // (raw JSON.stringify would flag the five accepted audit-2 answer
    // shortenings on ml-unsupervised-learning; the allowlist is the single
    // source of truth for deliberate bundle-vs-source differences).
    const spotDiffs = [];
    deepCompare(b, e, `lesson ${id}`, spotDiffs);
    const spotUnexpected = spotDiffs.filter((d) => !ACCEPTED_DIFFS.has(d));
    if (spotUnexpected.length === 0) { pass(`spot-check ${id}`); spotPass++; }
    else fail(`spot-check ${id}: JSON serialisation differs from bundle (${spotUnexpected.length} unexpected diff(s)): ${spotUnexpected.slice(0, 3).join(" | ")}`);
  }
  console.log(`spot-check: ${spotPass} passed (of ${spotIds.length} named; see notes for any skipped)`);

  // 4. Leaf-value audit ------------------------------------------------------
  const bad = [];
  leafAudit(allEmitted, 'lessons', bad);
  leafAudit(emitted.modules, 'modules', bad);
  leafAudit(emitted.projects, 'projects', bad);
  if (bad.length === 0) pass('leaf-value audit: every leaf is string / finite number / boolean / null / undefined');
  else { fail(`leaf-value audit: ${bad.length} bad leaves`); for (const b of bad.slice(0, 20)) console.log(`  - ${b}`); }

  // 5. Referential checks (reported, not fatal) ------------------------------
  const ids = new Set(allBundle.map((l) => l.id));
  const dupes = allBundle.map((l) => l.id).filter((id, i, arr) => arr.indexOf(id) !== i);
  if (dupes.length) notes.push(`duplicate lesson ids: ${[...new Set(dupes)].join(', ')}`);
  else pass('no duplicate lesson ids');
  const moduleIds = new Set(emitted.modules.map((m) => m.id));
  const orphanModules = allBundle.filter((l) => !moduleIds.has(l.module)).map((l) => l.id);
  if (orphanModules.length) notes.push(`lessons whose module is missing from modules.ts: ${orphanModules.join(', ')}`);
  else pass('every lesson module is present in modules.ts');
  const dangling = [];
  for (const l of allBundle) for (const r of l.requires) if (!ids.has(r)) dangling.push(`${l.id} -> ${r}`);
  if (dangling.length) notes.push(`requires[] pointing at unknown lesson ids (as in bundle): ${dangling.join('; ')}`);
  else pass('all requires[] entries resolve to known lesson ids');
  const unusedModules = emitted.modules.filter((m) => !allBundle.some((l) => l.module === m.id)).map((m) => m.id);
  if (unusedModules.length) notes.push(`modules with no lessons: ${unusedModules.join(', ')}`);
  else pass('every module has at least one lesson');

  // 6. Syntax: node --check on type-stripped files ---------------------------
  const tmp = fs.mkdtempSync(path.join('/tmp', 'pymath-verify-'));
  for (const [file, varName] of [['lessons-math.ts', 'mathLessons'], ['lessons-python.ts', 'pythonLessons'], ['lessons-ml.ts', 'mlLessons'], ['modules.ts', 'modules'], ['projects.ts', 'projects']]) {
    const text = fs.readFileSync(path.join(DATA, file), 'utf8');
    const stripped = text
      .replace(/^import type .*$/m, '')
      .replace(new RegExp(`^export const ${varName}: [A-Za-z]+\\[\\] = `, 'm'), `const ${varName} = `);
    const outFile = path.join(tmp, file.replace(/\.ts$/, '.mjs'));
    fs.writeFileSync(outFile, stripped);
    try {
      execFileSync('node', ['--check', outFile], { stdio: 'pipe' });
      pass(`node --check ${file} (type-stripped): exit 0`);
    } catch (e) {
      fail(`node --check ${file} (type-stripped): exit ${e.status} — ${String(e.stderr || e.message).slice(0, 300)}`);
    }
  }

  for (const n of notes) console.log(`NOTE: ${n}`);
  console.log(`\nRESULT: ${failures.length === 0 ? 'ALL CHECKS PASSED' : `${failures.length} FAILURE(S)`}`);
  process.exit(failures.length === 0 ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
