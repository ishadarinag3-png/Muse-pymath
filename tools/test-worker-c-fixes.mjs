/**
 * Fix Worker C verification: D1 sanitizer (bundle dx() exact) + P1-4 import
 * path (sanitizeState + looksLikeProgressData).
 *
 * Bundles src/lib/progress.tsx with esbuild to a temp file, then runs the
 * real sanitizeState/looksLikeProgressData against malformed payloads and
 * asserts bundle-identical output. Run: `node tools/test-worker-c-fixes.mjs`
 * Exit 0 = all PASS.
 *
 * Bundle dx() reference behaviour (from the v12 bundle, quoted in
 * REVIEW-phase1.md D1):
 *  - answers: entry kept only if index is "0".."3", correct is boolean,
 *    attempts is a safe integer >= 1; otherwise the entry is DROPPED.
 *    A lesson with every entry invalid is kept as answers[id] = {}.
 *  - drafts: a draft over 16,000 chars is DROPPED, never truncated.
 */
import { buildSync } from "esbuild";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const outFile = join(tmpdir(), `pymath-worker-c-test-${process.pid}.mjs`);
buildSync({
  entryPoints: ["src/lib/progress.tsx"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: outFile,
  logLevel: "silent",
});
const { sanitizeState, looksLikeProgressData } = await import(outFile);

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

// A known lesson id from the catalogue (first-python-program is a real id).
const LESSON = "first-python-program";
const UNKNOWN = "no-such-lesson";

// --- D1: malformed answer entries are DROPPED, not coerced ---
check(
  "D1 non-boolean correct dropped",
  sanitizeState({ answers: { [LESSON]: { 0: { correct: "yes", attempts: 2 } } } }).answers,
  { [LESSON]: {} },
);
check(
  "D1 attempts 0 dropped",
  sanitizeState({ answers: { [LESSON]: { 0: { correct: true, attempts: 0 } } } }).answers,
  { [LESSON]: {} },
);
check(
  "D1 attempts 1.5 dropped",
  sanitizeState({ answers: { [LESSON]: { 0: { correct: true, attempts: 1.5 } } } }).answers,
  { [LESSON]: {} },
);
check(
  "D1 attempts string dropped",
  sanitizeState({ answers: { [LESSON]: { 0: { correct: true, attempts: "3" } } } }).answers,
  { [LESSON]: {} },
);
check(
  "D1 missing correct dropped",
  sanitizeState({ answers: { [LESSON]: { 0: { attempts: 1 } } } }).answers,
  { [LESSON]: {} },
);
check(
  "D1 all-invalid lesson kept as {} (not omitted)",
  sanitizeState({ answers: { [LESSON]: { 0: { correct: 1, attempts: 0 } } } }).answers,
  { [LESSON]: {} },
);
check(
  "D1 valid entry kept verbatim",
  sanitizeState({ answers: { [LESSON]: { 2: { correct: true, attempts: 3 } } } }).answers,
  { [LESSON]: { 2: { correct: true, attempts: 3 } } },
);
check(
  "D1 mixed valid+invalid: only valid kept",
  sanitizeState({
    answers: { [LESSON]: { 0: { correct: false, attempts: 1 }, 1: { correct: "x", attempts: 1 } } },
  }).answers,
  { [LESSON]: { 0: { correct: false, attempts: 1 } } },
);
check(
  "D1 index '01'/'4'/'-1' dropped (bundle /^[0-3]$/ test)",
  sanitizeState({
    answers: { [LESSON]: { "01": { correct: true, attempts: 1 }, 4: { correct: true, attempts: 1 }, "-1": { correct: true, attempts: 1 } } },
  }).answers,
  { [LESSON]: {} },
);
check(
  "D1 unknown lesson id dropped entirely",
  sanitizeState({ answers: { [UNKNOWN]: { 0: { correct: true, attempts: 1 } } } }).answers,
  {},
);

// --- D1: drafts over 16,000 chars DROPPED, never truncated ---
check(
  "D1 draft 16,001 chars dropped",
  sanitizeState({ drafts: { [LESSON]: "x".repeat(16_001) } }).drafts,
  {},
);
check(
  "D1 draft exactly 16,000 chars kept whole",
  sanitizeState({ drafts: { [LESSON]: "x".repeat(16_000) } }).drafts,
  { [LESSON]: "x".repeat(16_000) },
);
check(
  "D1 draft 16,001 chars for a project id dropped",
  sanitizeState({ drafts: { "quiz-oop-project": "y".repeat(16_001) } }).drafts,
  {},
);

// --- D1: normal payload still round-trips ---
check(
  "D1 valid payload round-trips",
  sanitizeState({
    ui: "pa",
    reading: "en",
    theme: "dark",
    last: LESSON,
    started: [LESSON],
    bookmarked: [],
    answers: { [LESSON]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 2 } } },
    drafts: { [LESSON]: "print(1)" },
    coding: [LESSON],
    projects: ["quiz-oop-project"],
    completed: [LESSON],
  }),
  {
    ui: "pa",
    reading: "en",
    theme: "dark",
    last: LESSON,
    started: [LESSON],
    bookmarked: [],
    answers: { [LESSON]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 2 } } },
    drafts: { [LESSON]: "print(1)" },
    coding: [LESSON],
    projects: ["quiz-oop-project"],
    completed: [LESSON],
    positions: {},
  },
);

// --- P1-4: shape guard ---
check("P1-4 {} is not progress data", looksLikeProgressData({}), false);
check("P1-4 {foo:1} is not progress data", looksLikeProgressData({ foo: 1 }), false);
check("P1-4 null is not progress data", looksLikeProgressData(null), false);
check("P1-4 array is not progress data", looksLikeProgressData([]), false);
check("P1-4 {ui:'pa'} is progress data", looksLikeProgressData({ ui: "pa" }), true);
check("P1-4 full export is progress data", looksLikeProgressData({ ui: "en", answers: {}, drafts: {} }), true);

// --- P1-4: import path simulation (valid + invalid JSON files) ---
function simulateImport(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return "invalid-json";
  }
  if (!looksLikeProgressData(parsed)) return "wrong-shape";
  return sanitizeState(parsed);
}
check(
  "P1-4 valid export JSON imports (unknown ids dropped, known kept)",
  simulateImport(
    JSON.stringify({
      ui: "pa",
      theme: "dark",
      started: [LESSON, UNKNOWN],
      projects: ["quiz-oop-project", "no-such-project"],
      answers: { [LESSON]: { 2: { correct: true, attempts: 2 } } },
    }),
  ).projects,
  ["quiz-oop-project"],
);
check("P1-4 non-JSON file -> invalid-json", simulateImport("hello, not json"), "invalid-json");
check("P1-4 valid JSON, wrong shape -> wrong-shape", simulateImport('{"foo":1}'), "wrong-shape");

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
