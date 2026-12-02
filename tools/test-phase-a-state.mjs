/**
 * Phase A (Worker A — state & storage): `completed` field, lesson/chapter
 * status derivation, toggleCompleted / resetLesson, and the lossless v1
 * migration (a stored state with no `completed` field loads with
 * completed: [] and every old field intact).
 *
 * Bundles src/lib/progress.tsx (and src/lib/catalog.ts, for a real module
 * and its lesson ids) with esbuild to temp files, then asserts in plain
 * Node. Run: `node tools/test-phase-a-state.mjs`
 * Exit 0 = all PASS.
 */
import { buildSync } from "esbuild";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const progressFile = join(tmpdir(), `pymath-phase-a-progress-${process.pid}.mjs`);
const catalogFile = join(tmpdir(), `pymath-phase-a-catalog-${process.pid}.mjs`);
buildSync({
  entryPoints: ["src/lib/progress.tsx"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: progressFile,
  logLevel: "silent",
});
buildSync({
  entryPoints: ["src/lib/catalog.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: catalogFile,
  logLevel: "silent",
});
const progress = await import(progressFile);
const catalog = await import(catalogFile);
const {
  sanitizeState,
  DEFAULT_STATE,
  PROGRESS_KEYS,
  isLessonCompleted,
  lessonStatus,
  chapterCounts,
  chapterStatus,
  toggleCompleted,
  resetLesson,
} = progress;
const { lessonsByModule, MODULES } = catalog;

let pass = 0;
let fail = 0;
function check(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    pass++;
    console.log(`PASS: ${name}`);
  } else {
    fail++;
    console.log(`FAIL: ${name}\n  expected: ${e}\n  actual:   ${a}`);
  }
}

// Real lesson ids from the catalogue.
const LESSON = "first-python-program";
const LESSON2 = "python-variables";
const UNKNOWN = "no-such-lesson";

// A real module with exactly 2 lessons, found from the catalogue
// (plan §9 A4 names such modules, e.g. control-flow).
const TWO_LESSON_MODULE = MODULES.map((m) => m.id).find(
  (id) => lessonsByModule(id).length === 2,
);
const [MOD_A, MOD_B] = lessonsByModule(TWO_LESSON_MODULE).map((l) => l.id);
check("test setup: a 2-lesson module exists", typeof TWO_LESSON_MODULE, "string");

function baseState(overrides = {}) {
  return { ...DEFAULT_STATE, ...overrides };
}

// --- (a) real v1 stored state (NO completed field) loads losslessly ---
const v1 = {
  ui: "pa",
  reading: "en",
  theme: "dark",
  last: LESSON,
  started: [LESSON, LESSON2],
  bookmarked: [LESSON],
  answers: { [LESSON]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 2 } } },
  drafts: { [LESSON]: "print(1)" },
  coding: [LESSON],
  projects: ["quiz-oop-project"],
};
const loaded = sanitizeState(v1);
check("(a) v1 state loads with completed: []", loaded.completed, []);
check("(a) v1 started intact", loaded.started, [LESSON, LESSON2]);
check("(a) v1 bookmarked intact", loaded.bookmarked, [LESSON]);
check("(a) v1 answers intact", loaded.answers, v1.answers);
check("(a) v1 drafts intact", loaded.drafts, { [LESSON]: "print(1)" });
check("(a) v1 last/ui/theme intact", [loaded.last, loaded.ui, loaded.theme], [LESSON, "pa", "dark"]);
check("(a) v1 coding/projects intact", [loaded.coding, loaded.projects], [[LESSON], ["quiz-oop-project"]]);

// DEFAULT_STATE and PROGRESS_KEYS carry the new field.
check("DEFAULT_STATE has completed: []", DEFAULT_STATE.completed, []);
check("PROGRESS_KEYS includes completed", PROGRESS_KEYS.includes("completed"), true);

// --- (b) completed entries that are not known lesson ids are dropped ---
check(
  "(b) unknown completed ids dropped, known kept",
  sanitizeState({ completed: [LESSON, UNKNOWN, LESSON2] }).completed,
  [LESSON, LESSON2],
);
check("(b) all-unknown completed -> []", sanitizeState({ completed: [UNKNOWN] }).completed, []);

// --- (c) non-array completed is dropped ---
check("(c) completed as string -> []", sanitizeState({ completed: LESSON }).completed, []);
check("(c) completed as number -> []", sanitizeState({ completed: 42 }).completed, []);
check("(c) completed as object -> []", sanitizeState({ completed: { id: LESSON } }).completed, []);
check("(c) completed null -> []", sanitizeState({ completed: null }).completed, []);
check("(c) completed absent -> []", sanitizeState({}).completed, []);

// --- (d) lessonStatus: all four states, mastered beats completed ---
const masteredState = baseState({
  answers: { [LESSON]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 1 } } },
});
check("(d) fresh lesson is not-started", lessonStatus(baseState(), LESSON), "not-started");
check(
  "(d) started lesson is in-progress",
  lessonStatus(baseState({ started: [LESSON] }), LESSON),
  "in-progress",
);
check(
  "(d) manually completed lesson is completed",
  lessonStatus(baseState({ completed: [LESSON] }), LESSON),
  "completed",
);
check("(d) mastered lesson is mastered", lessonStatus(masteredState, LESSON), "mastered");
check(
  "(d) mastered beats completed in display",
  lessonStatus(baseState({ completed: [LESSON], answers: masteredState.answers }), LESSON),
  "mastered",
);
check("(d) isLessonCompleted false when neither", isLessonCompleted(baseState(), LESSON), false);
check(
  "(d) isLessonCompleted true when manually completed",
  isLessonCompleted(baseState({ completed: [LESSON] }), LESSON),
  true,
);
check("(d) isLessonCompleted true when mastered", isLessonCompleted(masteredState, LESSON), true);

// --- (e) chapterCounts / chapterStatus ---
check(
  "(e) empty module counts",
  chapterCounts(baseState(), TWO_LESSON_MODULE),
  { total: 2, completed: 0, mastered: 0 },
);
check("(e) empty module not-started", chapterStatus(baseState(), TWO_LESSON_MODULE), "not-started");
check(
  "(e) one completed counts",
  chapterCounts(baseState({ completed: [MOD_A] }), TWO_LESSON_MODULE),
  { total: 2, completed: 1, mastered: 0 },
);
check(
  "(e) one completed -> in-progress",
  chapterStatus(baseState({ completed: [MOD_A] }), TWO_LESSON_MODULE),
  "in-progress",
);
const oneMastered = baseState({
  answers: { [MOD_A]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 1 } } },
});
check(
  "(e) mastered counts as completed AND mastered",
  chapterCounts(oneMastered, TWO_LESSON_MODULE),
  { total: 2, completed: 1, mastered: 1 },
);
check(
  "(e) all complete -> completed",
  chapterCounts(baseState({ completed: [MOD_A, MOD_B] }), TWO_LESSON_MODULE),
  { total: 2, completed: 2, mastered: 0 },
);
check(
  "(e) all complete status completed",
  chapterStatus(baseState({ completed: [MOD_A, MOD_B] }), TWO_LESSON_MODULE),
  "completed",
);
check(
  "(e) mixed mastered + completed -> all complete",
  chapterStatus(
    baseState({
      completed: [MOD_B],
      answers: { [MOD_A]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 1 } } },
    }),
    TWO_LESSON_MODULE,
  ),
  "completed",
);
check(
  "(e) unknown module -> total 0, not-started",
  [chapterCounts(baseState(), UNKNOWN), chapterStatus(baseState(), UNKNOWN)],
  [{ total: 0, completed: 0, mastered: 0 }, "not-started"],
);

// --- (f) toggleCompleted add / remove ---
check("(f) toggle adds to empty", toggleCompleted(baseState(), LESSON), { completed: [LESSON] });
check(
  "(f) toggle adds alongside existing",
  toggleCompleted(baseState({ completed: [LESSON2] }), LESSON),
  { completed: [LESSON2, LESSON] },
);
check(
  "(f) toggle removes when present",
  toggleCompleted(baseState({ completed: [LESSON, LESSON2] }), LESSON),
  { completed: [LESSON2] },
);
check("(f) toggle removes last entry", toggleCompleted(baseState({ completed: [LESSON] }), LESSON), {
  completed: [],
});

// --- (g) resetLesson clears completed+answers+started+last, keeps the rest ---
const fullState = baseState({
  last: LESSON,
  started: [LESSON, LESSON2],
  completed: [LESSON, LESSON2],
  answers: {
    [LESSON]: { 2: { correct: true, attempts: 1 } },
    [LESSON2]: { 0: { correct: false, attempts: 2 } },
  },
  drafts: { [LESSON]: "print(1)", [LESSON2]: "x = 2" },
});
check("(g) resetLesson clears this lesson's fields", resetLesson(fullState, LESSON), {
  completed: [LESSON2],
  answers: { [LESSON2]: { 0: { correct: false, attempts: 2 } } },
  started: [LESSON2],
  last: "",
});
check(
  "(g) resetLesson leaves drafts alone (no drafts key in patch)",
  "drafts" in resetLesson(fullState, LESSON),
  false,
);
check(
  "(g) resetLesson keeps last when it points elsewhere",
  resetLesson(baseState({ last: LESSON2, started: [LESSON] }), LESSON).last,
  LESSON2,
);
check(
  "(g) resetLesson on an untouched lesson is a no-op patch",
  resetLesson(baseState({ last: LESSON2, started: [LESSON2] }), LESSON),
  { completed: [], answers: {}, started: [LESSON2], last: LESSON2 },
);

// --- (h) export shape: sanitized output JSON contains "completed" ---
check(
  "(h) export JSON contains completed",
  JSON.stringify(sanitizeState(v1)).includes('"completed"'),
  true,
);
check(
  "(h) export JSON completed value is []",
  JSON.parse(JSON.stringify(sanitizeState(v1))).completed,
  [],
);

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
