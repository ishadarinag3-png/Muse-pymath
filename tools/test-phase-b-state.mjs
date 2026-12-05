/**
 * Phase B (Worker A — state & storage): `positions` field — the learner's
 * saved reading position per lesson ({ section, y, at }), its sanitizer
 * (the Phase A D-A1 lesson: an explicit `positions:` entry in
 * sanitizeState, not defaults alone), recordPosition / positionFor
 * helpers, resetLesson clearing the position, and export including it.
 *
 * Bundles src/lib/progress.tsx with esbuild to temp files, then asserts
 * in plain Node. Run: `node tools/test-phase-b-state.mjs`
 * Exit 0 = all PASS.
 */
import { buildSync } from "esbuild";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const progressFile = join(tmpdir(), `pymath-phase-b-progress-${process.pid}.mjs`);
buildSync({
  entryPoints: ["src/lib/progress.tsx"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: progressFile,
  logLevel: "silent",
});
const progress = await import(progressFile);
const {
  sanitizeState,
  DEFAULT_STATE,
  PROGRESS_KEYS,
  recordPosition,
  positionFor,
  resetLesson,
} = progress;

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
const AT = 1764850000000;

function baseState(overrides = {}) {
  return { ...DEFAULT_STATE, ...overrides };
}

// --- (a) DEFAULT_STATE and PROGRESS_KEYS carry the new field ---
check("DEFAULT_STATE has positions: {}", DEFAULT_STATE.positions, {});
check("PROGRESS_KEYS includes positions", PROGRESS_KEYS.includes("positions"), true);

// --- (b) pre-Phase-B v1 state (no positions field) migrates losslessly ---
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
  completed: [LESSON],
};
const loaded = sanitizeState(v1);
check("(b) v1 state loads with positions: {}", loaded.positions, {});
check("(b) v1 old fields intact", [loaded.last, loaded.ui, loaded.theme, loaded.completed], [LESSON, "pa", "dark", [LESSON]]);
check("(b) v1 started/answers/drafts intact", [loaded.started, loaded.answers, loaded.drafts], [v1.started, v1.answers, v1.drafts]);

// --- (c) valid positions entries are kept ---
check(
  "(c) valid position entry kept",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: 1234, at: AT } } }).positions,
  { [LESSON]: { section: "worked", y: 1234, at: AT } },
);
check(
  "(c) multiple entries kept, unknown lesson id dropped",
  sanitizeState({
    positions: {
      [LESSON]: { section: "learn", y: 0, at: AT },
      [LESSON2]: { section: "practice", y: 500, at: AT + 1000 },
      [UNKNOWN]: { section: "learn", y: 10, at: AT },
    },
  }).positions,
  {
    [LESSON]: { section: "learn", y: 0, at: AT },
    [LESSON2]: { section: "practice", y: 500, at: AT + 1000 },
  },
);

// --- (d) invalid entries are dropped or coerced per plan §2.3 ---
check(
  "(d) empty section drops the entry",
  sanitizeState({ positions: { [LESSON]: { section: "", y: 10, at: AT } } }).positions,
  {},
);
check(
  "(d) non-string section drops the entry",
  sanitizeState({ positions: { [LESSON]: { section: 42, y: 10, at: AT } } }).positions,
  {},
);
check(
  "(d) missing section drops the entry",
  sanitizeState({ positions: { [LESSON]: { y: 10, at: AT } } }).positions,
  {},
);
check(
  "(d) negative y coerced to 0",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: -50, at: AT } } }).positions,
  { [LESSON]: { section: "worked", y: 0, at: AT } },
);
check(
  "(d) NaN y coerced to 0",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: NaN, at: AT } } }).positions,
  { [LESSON]: { section: "worked", y: 0, at: AT } },
);
check(
  "(d) Infinity y coerced to 0",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: Infinity, at: AT } } }).positions,
  { [LESSON]: { section: "worked", y: 0, at: AT } },
);
check(
  "(d) non-numeric y coerced to 0",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: "500", at: AT } } }).positions,
  { [LESSON]: { section: "worked", y: 0, at: AT } },
);
check(
  "(d) missing y coerced to 0",
  sanitizeState({ positions: { [LESSON]: { section: "worked", at: AT } } }).positions,
  { [LESSON]: { section: "worked", y: 0, at: AT } },
);
check(
  "(d) non-finite at coerced to 0",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: 10, at: "yesterday" } } }).positions,
  { [LESSON]: { section: "worked", y: 10, at: 0 } },
);
check(
  "(d) missing at coerced to 0",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: 10 } } }).positions,
  { [LESSON]: { section: "worked", y: 10, at: 0 } },
);
check(
  "(d) non-object entry dropped",
  sanitizeState({ positions: { [LESSON]: "worked", [LESSON2]: { section: "learn", y: 5, at: AT } } }).positions,
  { [LESSON2]: { section: "learn", y: 5, at: AT } },
);
check(
  "(d) null entry dropped",
  sanitizeState({ positions: { [LESSON]: null } }).positions,
  {},
);
check(
  "(d) extra fields on an entry are stripped",
  sanitizeState({ positions: { [LESSON]: { section: "worked", y: 10, at: AT, junk: true } } }).positions,
  { [LESSON]: { section: "worked", y: 10, at: AT } },
);

// --- (e) absent / non-object positions -> {} (the D-A1 lesson) ---
check("(e) positions absent -> {}", sanitizeState({}).positions, {});
check("(e) positions as string -> {}", sanitizeState({ positions: LESSON }).positions, {});
check("(e) positions as number -> {}", sanitizeState({ positions: 42 }).positions, {});
check("(e) positions as array -> {}", sanitizeState({ positions: [LESSON] }).positions, {});
check("(e) positions null -> {}", sanitizeState({ positions: null }).positions, {});
check("(e) non-object payload -> positions {}", sanitizeState("not an object").positions, {});
check("(e) non-object payload -> defaults", sanitizeState(null), { ...DEFAULT_STATE });

// --- (f) recordPosition returns a patch for update() ---
check(
  "(f) recordPosition creates the entry",
  recordPosition(baseState(), LESSON, "worked", 1234, AT),
  { positions: { [LESSON]: { section: "worked", y: 1234, at: AT } } },
);
check(
  "(f) recordPosition updates an existing entry, keeps others",
  recordPosition(
    baseState({ positions: { [LESSON]: { section: "learn", y: 10, at: AT }, [LESSON2]: { section: "practice", y: 5, at: AT } } }),
    LESSON,
    "worked",
    999,
    AT + 5000,
  ),
  {
    positions: {
      [LESSON]: { section: "worked", y: 999, at: AT + 5000 },
      [LESSON2]: { section: "practice", y: 5, at: AT },
    },
  },
);
check(
  "(f) recordPosition does not mutate the input state",
  (() => {
    const s = baseState();
    recordPosition(s, LESSON, "worked", 100, AT);
    return s.positions;
  })(),
  {},
);

// --- (g) positionFor reads a stored position ---
const withPos = baseState({
  positions: { [LESSON]: { section: "worked", y: 1234, at: AT } },
});
check("(g) positionFor returns the entry", positionFor(withPos, LESSON), { section: "worked", y: 1234, at: AT });
check("(g) positionFor returns undefined for a lesson with no entry", positionFor(withPos, LESSON2), undefined);
check("(g) positionFor on empty positions returns undefined", positionFor(baseState(), LESSON), undefined);

// --- (h) resetLesson clears this lesson's position, keeps others ---
const fullState = baseState({
  last: LESSON,
  started: [LESSON, LESSON2],
  completed: [LESSON, LESSON2],
  answers: { [LESSON]: { 2: { correct: true, attempts: 1 } } },
  positions: {
    [LESSON]: { section: "worked", y: 1234, at: AT },
    [LESSON2]: { section: "learn", y: 50, at: AT },
  },
});
const patch = resetLesson(fullState, LESSON);
check("(h) resetLesson patch deletes this lesson's position", patch.positions, {
  [LESSON2]: { section: "learn", y: 50, at: AT },
});
check("(h) resetLesson still clears completed/answers/started/last", 
  { completed: patch.completed, answers: patch.answers, started: patch.started, last: patch.last },
  { completed: [LESSON2], answers: {}, started: [LESSON2], last: "" },
);
check(
  "(h) resetLesson on a lesson with no position leaves positions untouched (no positions key in patch)",
  "positions" in resetLesson(baseState({ positions: { [LESSON2]: { section: "learn", y: 50, at: AT } } }), LESSON),
  false,
);
check(
  "(h) resetLesson does not mutate the input state's positions",
  (() => {
    const s = baseState({ positions: { [LESSON]: { section: "worked", y: 1, at: AT } } });
    resetLesson(s, LESSON);
    return s.positions;
  })(),
  { [LESSON]: { section: "worked", y: 1, at: AT } },
);

// --- (i) export shape: sanitized output JSON contains "positions" ---
check(
  "(i) export JSON contains positions",
  JSON.stringify(sanitizeState(v1)).includes('"positions"'),
  true,
);
check(
  "(i) export JSON positions value is {}",
  JSON.parse(JSON.stringify(sanitizeState(v1))).positions,
  {},
);
check(
  "(i) export JSON keeps a valid position",
  JSON.parse(JSON.stringify(sanitizeState({ positions: { [LESSON]: { section: "worked", y: 10, at: AT } } }))).positions,
  { [LESSON]: { section: "worked", y: 10, at: AT } },
);

// --- (j) import guard: a file with only "positions" counts as progress data ---
check(
  "(j) looksLikeProgressData true for positions-only payload",
  progress.looksLikeProgressData({ positions: { [LESSON]: { section: "worked", y: 10, at: AT } } }),
  true,
);
check(
  "(j) looksLikeProgressData false for unrelated payload",
  progress.looksLikeProgressData({ foo: 1 }),
  false,
);

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
