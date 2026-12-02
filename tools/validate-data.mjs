// tools/validate-data.mjs — CI data-integrity gate for PyMath Academy source.
//
// Loads src/data/*.ts (via esbuild, a Vite dependency — no extra install)
// and checks the lesson catalogue for the data-integrity bugs the external
// audits kept finding (most findings were data bugs, not code bugs):
//   (a) every question/assessment answer <= 100 chars (the Exercise input
//       has maxLength=100, so a longer stored answer can never be typed);
//   (b) every lesson has exactly 4 questions;
//   (c) no duplicate lesson ids;
//   (d) no duplicate React keys arising from question kinds — the Lesson
//       page used to render Practice questions with key={question.kind}, so
//       the first two questions of a lesson had to have distinct kinds;
//       the gate below fails if that pattern reappears (post-fix the page
//       keys Practice questions by index, like the Assessment block);
//   (e) every prerequisite id resolves to a real lesson;
//   (f) every lesson has a module that exists in modules.ts.
//
// Usage: node tools/validate-data.mjs   (run from the repo root)
// Exit code 0 only if every check passes; prints counts either way.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { buildSync } = require("esbuild");

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pymath-validate-"));
const entryPath = path.join(tmpDir, "entry.ts");
const outPath = path.join(tmpDir, "data.mjs");

fs.writeFileSync(
  entryPath,
  `import { mathLessons } from ${JSON.stringify(path.join(repoRoot, "src/data/lessons-math.ts"))};
import { pythonLessons } from ${JSON.stringify(path.join(repoRoot, "src/data/lessons-python.ts"))};
import { mlLessons } from ${JSON.stringify(path.join(repoRoot, "src/data/lessons-ml.ts"))};
import { modules } from ${JSON.stringify(path.join(repoRoot, "src/data/modules.ts"))};
import { projects } from ${JSON.stringify(path.join(repoRoot, "src/data/projects.ts"))};
export const LESSONS = [...mathLessons, ...pythonLessons, ...mlLessons];
export const MODULES = modules;
export const PROJECTS = projects;
`,
);

buildSync({
  entryPoints: [entryPath],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: outPath,
  logLevel: "silent",
});

const { LESSONS, MODULES, PROJECTS } = await import(outPath);
fs.rmSync(tmpDir, { recursive: true, force: true });

const failures = [];
const fail = (check, msg) => failures.push(`[${check}] ${msg}`);
const ok = (check, msg) => console.log(`PASS ${check}: ${msg}`);

console.log(
  `Loaded ${LESSONS.length} lessons, ${MODULES.length} modules, ${PROJECTS.length} projects.`,
);

// (a) every question/assessment answer <= 100 chars. `answer` is a plain
// string (see types.ts Question.answer), checked against the Exercise
// input's maxLength=100 in LessonPage.tsx.
{
  const over = [];
  for (const lesson of LESSONS) {
    lesson.questions.forEach((q, i) => {
      if (typeof q.answer === "string" && q.answer.length > 100) {
        over.push(`${lesson.id} q${i} (${q.kind}): ${q.answer.length} chars: ${JSON.stringify(q.answer)}`);
      }
    });
  }
  const total = LESSONS.reduce((n, l) => n + l.questions.length, 0);
  if (over.length) {
    fail("a", `${over.length} of ${total} answers exceed 100 chars:\n  - ${over.join("\n  - ")}`);
  } else {
    ok("a", `all ${total} answers are <= 100 chars`);
  }
}

// (b) every lesson has exactly 4 questions.
{
  const bad = LESSONS.filter((l) => l.questions.length !== 4).map(
    (l) => `${l.id}: ${l.questions.length}`,
  );
  if (bad.length) fail("b", `${bad.length} lessons do not have exactly 4 questions: ${bad.join(", ")}`);
  else ok("b", `all ${LESSONS.length} lessons have exactly 4 questions`);
}

// (c) no duplicate lesson ids.
{
  const seen = new Set();
  const dups = LESSONS.filter((l) => (seen.has(l.id) ? true : (seen.add(l.id), false))).map(
    (l) => l.id,
  );
  if (dups.length) fail("c", `duplicate lesson ids: ${dups.join(", ")}`);
  else ok("c", `no duplicate lesson ids (${LESSONS.length} unique)`);
}

// (d) no duplicate React keys arising from question kinds. The Lesson page
// used to render Practice questions with key={question.kind}; 69 lessons
// open with two "guided" questions (guided|guided|independent|independent),
// so the two Practice exercises shared one key and React could reuse the
// wrong Exercise instance (typed answer / correctness state bleeding
// between the two exercises). The kinds themselves are legitimate
// curriculum data, so the gate checks the SOURCE, not the data: the
// Practice render must not key by kind (it keys by index, like the
// Assessment block already did). The kind-pattern census is printed for
// the record.
{
  const lessonPage = fs.readFileSync(path.join(repoRoot, "src/components/LessonPage.tsx"), "utf8");
  const kindKeys = (lessonPage.match(/key=\{question\.kind\}/g) ?? []).length;
  const patterns = {};
  for (const l of LESSONS) {
    const pat = l.questions.map((q) => q.kind).join("|");
    patterns[pat] = (patterns[pat] || 0) + 1;
  }
  const guidedGuided = LESSONS.filter(
    (l) => l.questions.length >= 2 && l.questions[0].kind === l.questions[1].kind,
  ).length;
  console.log(`     kind patterns: ${JSON.stringify(patterns)} (${guidedGuided} lessons open with two identical kinds)`);
  if (kindKeys > 0) {
    fail("d", `LessonPage.tsx still uses key={question.kind} (${kindKeys} occurrence(s)) — ${guidedGuided} lessons would render duplicate Practice keys`);
  } else {
    ok("d", `no question-kind React keys in LessonPage.tsx (Practice keys by index; ${guidedGuided} guided|guided lessons safe)`);
  }
}

// (e) every prerequisite id resolves to a real lesson.
{
  const ids = new Set(LESSONS.map((l) => l.id));
  const bad = [];
  for (const l of LESSONS) {
    for (const r of l.requires ?? []) if (!ids.has(r)) bad.push(`${l.id} -> ${r}`);
  }
  if (bad.length) fail("e", `${bad.length} unresolved prerequisites: ${bad.join(", ")}`);
  else ok("e", "every prerequisite id resolves to a real lesson");
}

// (f) every lesson has a module that exists.
{
  const modIds = new Set(MODULES.map((m) => m.id));
  const bad = LESSONS.filter((l) => !modIds.has(l.module)).map((l) => `${l.id}: ${l.module}`);
  if (bad.length) fail("f", `${bad.length} lessons reference a missing module: ${bad.join(", ")}`);
  else ok("f", `every lesson's module exists (${MODULES.length} modules)`);
}

if (failures.length) {
  console.log(`\nFAIL: ${failures.length} check(s) failed:`);
  for (const f of failures) console.log(`  ${f}`);
  process.exit(1);
}
console.log("\nALL CHECKS PASSED");
