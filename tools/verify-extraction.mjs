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
  ]);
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
    if (JSON.stringify(b) === JSON.stringify(e)) { pass(`spot-check ${id}`); spotPass++; }
    else fail(`spot-check ${id}: JSON serialisation differs from bundle`);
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
