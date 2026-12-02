// extract-data.mjs — PyMath Academy source reconstruction (Option A), Worker 1.
//
// Extracts ALL lesson / module / project data faithfully from the live v12
// bundle (pages-muse-pymath/assets/index-8bGMETcu.js, commit 7e41b673) into
// clean TypeScript data files. No content is changed, translated or "fixed":
// every string (English + Punjabi/Gurmukhi) is preserved byte-for-byte.
//
// METHOD
// ------
// The bundle is minified JS, but the lesson data is plain JS: bilingual-text
// helper i(en,pa), question helper x(...), worked-step helper w(...), term
// helper E(...), a shared-defaults object Jo spread into most maths lessons,
// reference helper Po(...), and String.raw (An) for LaTeX equations. The data
// lives in one contiguous region of the bundle: a series of top-level
// variable declarations (lesson arrays R2, ax, ... and single-lesson consts
// NM01.., V11M.., V12M..) plus `dt` (the full 160-lesson array), `ix` (module
// ids per course, in display order), `ox` (module id -> bilingual title) and
// the two projects Fi (csv-expense-report) and Fj (quiz-oop-project).
// A few pure MathLab helper functions are interleaved in the same region and
// are referenced by some data initialisers, so this script:
//   1. parses the bundle with acorn,
//   2. builds the transitive dependency closure of the roots dt/ix/ox/Fi/Fj
//      over the top-level declarations in that region (dropping unrelated
//      declarations such as the Lucide icon C2 = ve(...), which needs the
//      icon library),
//   3. evaluates ONLY those declarations, in original source order, inside a
//      Node `vm` sandbox (no DOM, no network, no file access at eval time),
//   4. serialises the resulting values to TypeScript with a small exact
//      emitter (JSON.stringify for every string/key, so Unicode and escapes
//      survive verbatim; `undefined` values are emitted explicitly).
//
// PREREQUISITES: acorn, installed as a dependency of this tools/ directory
// (`cd tools && npm i acorn` — see tools/package.json). The script fails with
// a clear message if it is missing.
//
// USAGE:
//   node tools/extract-data.mjs [--bundle <path>] [--out <dir>]
// Defaults: bundle = ../../pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js
//           out    = ../src/data   (relative to tools/)
// The script is re-runnable: it overwrites the emitted files deterministically.
//
// VERIFICATION: see tools/verify-extraction.mjs — it re-extracts from the
// bundle, parses the emitted .ts files back, and deep-compares field by field.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

let acorn;
try {
  acorn = await import('acorn');
} catch {
  console.error('ERROR: acorn is required. Run: npm i acorn (in tools/)');
  process.exit(2);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const BUNDLE = path.resolve(opt('--bundle', path.join(__dirname, '..', '..', 'pymath-v12', 'pages-muse-pymath', 'assets', 'index-8bGMETcu.js')));
const OUT = path.resolve(opt('--out', path.join(__dirname, '..', 'src', 'data')));

const ROOTS = ['dt', 'ix', 'ox', 'Fi', 'Fj'];

export function extractBundle(bundlePath) {
  const src = fs.readFileSync(bundlePath, 'utf8');
  const ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: 'module' });

  // Anchor statements: the helpers declaration (contains i=(s,u)=>...) and
  // the single statement that declares dt, ix, ox, Fi and Fj.
  let helpersSt = null;
  let dataSt = null;
  for (const st of ast.body) {
    const txt = src.slice(st.start, st.end);
    if (!helpersSt && st.type === 'VariableDeclaration' && txt.includes('i=(s,u)=>({en:s,pa:u})')) helpersSt = st;
    if (!dataSt && st.type === 'VariableDeclaration' && txt.includes('Fj={id:"quiz-oop-project"')) dataSt = st;
  }
  if (!helpersSt || !dataSt) throw new Error('Could not locate the data region in the bundle (helpers/dt/Fj anchors not found).');

  const between = ast.body.filter((st) => st.start >= helpersSt.start && st.end <= dataSt.end);
  // Declared top-level names in the region, in source order.
  const declared = new Map(); // name -> { node, stmt, kind: 'var'|'fn' }
  for (const st of between) {
    if (st.type === 'VariableDeclaration') {
      for (const d of st.declarations) declared.set(d.id.name, { node: d, stmt: st, kind: 'var' });
    } else if (st.type === 'FunctionDeclaration' && st.id) {
      declared.set(st.id.name, { node: st, stmt: st, kind: 'fn' });
    }
  }
  for (const r of ROOTS) if (!declared.has(r)) throw new Error(`Root ${r} not declared in the data region.`);

  // Referenced identifiers of a node that are FREE in that node (not bound
  // by an enclosing function parameter, function name, catch parameter or
  // `var` declaration inside the node). Property keys, member-expression
  // property names and binding identifiers are excluded. A genuinely free
  // name is either a bundle global (reported as external) or a bug.
  function patternNames(pat, into) {
    if (!pat) return;
    if (pat.type === 'Identifier') into.add(pat.name);
    else if (pat.type === 'ObjectPattern') for (const p of pat.properties) patternNames(p.type === 'RestElement' ? p.argument : p.value, into);
    else if (pat.type === 'ArrayPattern') for (const el of pat.elements) if (el) patternNames(el.type === 'RestElement' ? el.argument : el, into);
    else if (pat.type === 'AssignmentPattern') patternNames(pat.left, into);
    else if (pat.type === 'RestElement') patternNames(pat.argument, into);
  }
  function varNamesInFunction(fn) {
    // `var` declarations hoist across the whole function body (but not
    // across a nested function boundary).
    const names = new Set();
    (function rec(n) {
      if (!n || typeof n.type !== 'string') return;
      if (n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression') return;
      if (n.type === 'VariableDeclaration' && n.kind === 'var') for (const d of n.declarations) patternNames(d.id, names);
      for (const k of Object.keys(n)) {
        const c = n[k];
        if (Array.isArray(c)) c.forEach(rec);
        else if (c && typeof c.type === 'string') rec(c);
      }
    })(fn.body);
    return names;
  }
  function collectFree(node, bound, out) {
    if (!node || typeof node.type !== 'string') return;
    switch (node.type) {
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const inner = new Set(bound);
        if (node.id) inner.add(node.id.name);
        for (const p of node.params) patternNames(p, inner);
        for (const n of varNamesInFunction(node)) inner.add(n);
        collectFree(node.body, inner, out);
        return;
      }
      case 'VariableDeclaration': {
        const b = new Set(bound);
        for (const d of node.declarations) {
          if (d.init) collectFree(d.init, b, out);
          patternNames(d.id, b);
        }
        return;
      }
      case 'VariableDeclarator':
        if (node.init) collectFree(node.init, bound, out);
        return;
      case 'CatchClause': {
        const inner = new Set(bound);
        patternNames(node.param, inner);
        collectFree(node.body, inner, out);
        return;
      }
      case 'BlockStatement': {
        // `let`/`const` bind sequentially: a declaration binds all later
        // statements in the same block. (Function-scoped `var` is already
        // hoisted into the enclosing function scope by varNamesInFunction.)
        const b = new Set(bound);
        for (const st of node.body) {
          if (st.type === 'VariableDeclaration') {
            for (const d of st.declarations) {
              if (d.init) collectFree(d.init, b, out);
              patternNames(d.id, b);
            }
          } else {
            collectFree(st, b, out);
          }
        }
        return;
      }
      case 'ForStatement': {
        // The loop variable is bound in the test, update and body.
        const inner = new Set(bound);
        if (node.init && node.init.type === 'VariableDeclaration') {
          for (const d of node.init.declarations) {
            if (d.init) collectFree(d.init, inner, out);
            patternNames(d.id, inner);
          }
        } else if (node.init) collectFree(node.init, inner, out);
        if (node.test) collectFree(node.test, inner, out);
        if (node.update) collectFree(node.update, inner, out);
        collectFree(node.body, inner, out);
        return;
      }
      case 'ForInStatement':
      case 'ForOfStatement': {
        const inner = new Set(bound);
        if (node.left.type === 'VariableDeclaration') {
          for (const d of node.left.declarations) patternNames(d.id, inner);
        } else {
          collectFree(node.left, inner, out);
        }
        collectFree(node.right, bound, out);
        collectFree(node.body, inner, out);
        return;
      }
      case 'Identifier':
        // Only free names count: a name bound by an enclosing function
        // (parameter / function name / hoisted `var`) is not a dependency.
        if (!bound.has(node.name)) out.add(node.name);
        return;
      case 'Property':
      case 'MethodDefinition':
        if (node.computed) collectFree(node.key, bound, out);
        collectFree(node.value, bound, out);
        return;
      case 'MemberExpression':
        collectFree(node.object, bound, out);
        if (node.computed) collectFree(node.property, bound, out);
        return;
      default:
        for (const k of Object.keys(node)) {
          if (k === 'type') continue;
          const c = node[k];
          // Braces are load-bearing here: without them the `else` would
          // bind to the inner `if` (dangling else) and non-array child
          // nodes would never be visited.
          if (Array.isArray(c)) {
            for (const el of c) if (el && typeof el.type === 'string') collectFree(el, bound, out);
          } else if (c && typeof c.type === 'string') {
            collectFree(c, bound, out);
          }
        }
    }
  }
  function refsOf(node) {
    const used = new Set();
    collectFree(node, new Set(), used);
    return used;
  }

  // Transitive dependency closure from the roots.
  const closure = new Set();
  const external = new Set();
  const queue = [...ROOTS];
  while (queue.length) {
    const name = queue.pop();
    if (closure.has(name)) continue;
    const entry = declared.get(name);
    if (!entry) { external.add(name); continue; }
    closure.add(name);
    for (const r of refsOf(entry.node)) if (!closure.has(r)) queue.push(r);
  }
  // Built-ins / function parameters that legitimately appear as "external".
  const BUILTINS = new Set(['JSON', 'Math', 'Number', 'String', 'Object', 'Array', 'Boolean', 'Symbol', 'Error', 'RegExp', 'Date', 'Map', 'Set', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'undefined', 'NaN', 'Infinity']);
  const unexplained = [...external].filter((n) => !BUILTINS.has(n));
  if (process.env.DEBUG_FREE) {
    for (const name of [...closure].sort()) {
      const bad = [...refsOf(declared.get(name).node)].filter((n) => unexplained.includes(n));
      if (bad.length) console.error(`FREE ${name}: ${bad.join(',')} :: ${JSON.stringify(src.slice(declared.get(name).node.start, declared.get(name).node.start + 160))}`);
    }
  }
  if (unexplained.length) {
    throw new Error(`Unexplained external identifiers referenced by the data closure: ${unexplained.sort().join(', ')} (evaluation would be unfaithful — investigate before proceeding)`);
  }

  // Emit the closure declarations in original source order. Variable
  // statements are split per-declarator so unrelated declarators in the same
  // statement (e.g. the Lucide icon C2 = ve(...)) are left out.
  const ordered = [...between]
    .flatMap((st) => {
      if (st.type === 'VariableDeclaration') return st.declarations.map((d) => ({ name: d.id.name, code: src.slice(d.start, d.end), kind: st.kind }));
      if (st.type === 'FunctionDeclaration' && st.id) return [{ name: st.id.name, code: src.slice(st.start, st.end), kind: null }];
      return [];
    })
    .filter((d) => closure.has(d.name));
  const code = ordered.map((d) => (d.kind ? `${d.kind} ${d.code};` : d.code)).join('\n')
    + '\n;globalThis.__out = { dt, ix, ox, Fi, Fj };';

  const ctx = vm.createContext({ console });
  vm.runInContext(code, ctx, { filename: 'pymath-v12-data-region.js' });
  const out = ctx.__out;
  return { lessons: out.dt, modulesByCourse: out.ix, moduleTitles: out.ox, projects: [out.Fi, out.Fj], closureSize: closure.size, declaredCount: declared.size };
}

// ---- Exact TypeScript emitter -------------------------------------------
// Every string/key goes through JSON.stringify: no re-encoding, no escaping
// surprises, Unicode preserved as UTF-8. `undefined` is emitted explicitly
// so a field that exists-but-is-undefined in the bundle stays present.
export function emitValue(v, indent) {
  const pad = '  '.repeat(indent);
  const padIn = '  '.repeat(indent + 1);
  if (v === undefined) return 'undefined';
  if (v === null || typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) {
    if (v.length === 0) return '[]';
    return '[\n' + v.map((el) => padIn + emitValue(el, indent + 1)).join(',\n') + ',\n' + pad + ']';
  }
  if (typeof v === 'object') {
    const keys = Object.keys(v);
    if (keys.length === 0) return '{}';
    return '{\n' + keys.map((k) => padIn + JSON.stringify(k) + ': ' + emitValue(v[k], indent + 1)).join(',\n') + ',\n' + pad + '}';
  }
  throw new Error(`Cannot emit value of type ${typeof v} (functions / exotic values are not lesson data)`);
}

function header(title) {
  return `// ${title}\n// Generated by tools/extract-data.mjs from the PyMath Academy v12 bundle\n// (pages-muse-pymath/assets/index-8bGMETcu.js, commit 7e41b673).\n// DO NOT EDIT BY HAND — re-run the extractor. Content is reproduced\n// byte-for-byte from the bundle: no wording, translation or field changes.\n\n`;
}

function main() {
  const { lessons, modulesByCourse, moduleTitles, projects, closureSize } = extractBundle(BUNDLE);
  fs.mkdirSync(OUT, { recursive: true });

  const byCourse = {
    math: lessons.filter((l) => l.course === 'math'),
    python: lessons.filter((l) => l.course === 'python'),
    ml: lessons.filter((l) => l.course === 'ml'),
  };
  const other = lessons.filter((l) => !byCourse[l.course]);
  if (other.length) throw new Error(`Unexpected course values: ${[...new Set(other.map((l) => l.course))].join(', ')}`);

  const files = [
    ['lessons-math.ts', 'Maths lessons (course "math")', 'mathLessons', byCourse.math, 'Lesson'],
    ['lessons-python.ts', 'Python lessons (course "python")', 'pythonLessons', byCourse.python, 'Lesson'],
    ['lessons-ml.ts', 'Machine-learning lessons (course "ml")', 'mlLessons', byCourse.ml, 'Lesson'],
  ];
  for (const [file, title, varName, items, typeName] of files) {
    const body = header(title)
      + `import type { ${typeName} } from './types';\n\n`
      + `export const ${varName}: ${typeName}[] = ${emitValue(items, 0)};\n`;
    fs.writeFileSync(path.join(OUT, file), body);
  }

  // Modules: one entry per module id, in the bundle's per-course order
  // (ix), with the bilingual title from ox. Every ix id must have a title.
  const modules = [];
  for (const course of ['math', 'python', 'ml']) {
    for (const id of modulesByCourse[course]) {
      const title = moduleTitles[id];
      if (!title) throw new Error(`Module ${id} (course ${course}) has no title in the bundle module catalogue.`);
      modules.push({ id, course, title });
    }
  }
  fs.writeFileSync(path.join(OUT, 'modules.ts'),
    header('Module catalogue (67 modules, in bundle display order per course)')
    + `import type { Module } from './types';\n\n`
    + `export const modules: Module[] = ${emitValue(modules, 0)};\n`);

  fs.writeFileSync(path.join(OUT, 'projects.ts'),
    header('Projects (both projects from the bundle)')
    + `import type { Project } from './types';\n\n`
    + `export const projects: Project[] = ${emitValue(projects, 0)};\n`);

  const minutes = lessons.reduce((a, l) => a + l.minutes, 0);
  const questions = lessons.reduce((a, l) => a + l.questions.length, 0);
  console.log(`bundle: ${BUNDLE}`);
  console.log(`closure: ${closureSize} declarations evaluated`);
  console.log(`lessons: ${lessons.length} total (math ${byCourse.math.length}, python ${byCourse.python.length}, ml ${byCourse.ml.length})`);
  console.log(`modules: ${modules.length} (math ${modulesByCourse.math.length}, python ${modulesByCourse.python.length}, ml ${modulesByCourse.ml.length})`);
  console.log(`questions: ${questions}, minutes: ${minutes}`);
  console.log(`projects: ${projects.map((p) => p.id).join(', ')}`);
  console.log(`wrote: ${path.join(OUT, 'lessons-math.ts')}, lessons-python.ts, lessons-ml.ts, modules.ts, projects.ts`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
