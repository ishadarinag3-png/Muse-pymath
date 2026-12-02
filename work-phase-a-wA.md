# Phase A — Worker A (state & storage) report

**Date:** 2026-12-02 · **Scope:** state layer only, in the clean source (`~/workspace/your_files/pymath-source/`).
No component file, CSS, lesson data, route, or the mastery rule (`masteryCount` / `isMastered`: questions 2+3 correct) was touched. Nothing pushed.

## What changed, per file

### `src/data/types.ts`
- Added `completed: string[]` to `AcademyState`, with the comment "Lesson ids the learner manually marked as completed (Phase A)."

### `src/lib/progress.tsx`
- `DEFAULT_STATE` gains `completed: []`.
- `sanitizeState` gains `completed: asStringArray(raw.completed).filter((id) => LESSON_MAP.has(id))` — absent/non-array → `[]`. Lossless migration: existing stored v1 states (no `completed` field) load with `completed: []` and every old field intact (verified by test (a)).
- `PROGRESS_KEYS` gains `"completed"`, so the import guard (`looksLikeProgressData`) and whole-state export include it automatically.
- New exports, exactly as contracted:
  - `LessonStatus = "not-started" | "in-progress" | "completed" | "mastered"`
  - `isLessonCompleted(state, lessonId)` — true when manually completed OR mastered.
  - `lessonStatus(state, lessonId)` — mastered > completed > in-progress (started) > not-started.
  - `ChapterStatus = "not-started" | "in-progress" | "completed"`
  - `chapterCounts(state, moduleId)` → `{ total, completed, mastered }`; completed counts completed-or-mastered, mastered counts mastered only. Uses `lessonsByModule` from `./catalog` (no circular import: catalog imports data only, progress already imported catalog).
  - `chapterStatus(state, moduleId)` — completed when completed === total && total > 0; in-progress when completed > 0; else not-started.
  - `toggleCompleted(state, lessonId)` → `{ completed: [...] }` with the id added or removed.
  - `resetLesson(state, lessonId)` → `{ completed, answers, started, last }` with the id removed from completed/answers/started and `last` cleared only if it pointed at the lesson. Drafts are LEFT ALONE (no `drafts` key in the patch).
- Header comment updated with the `completed` sanitizer rule.

### `tools/test-phase-a-state.mjs` (new)
- Test-first: written before the implementation, run to confirm FAIL on the old code (11 failures + a `TypeError: lessonStatus is not a function` crash), then green after implementation.
- Follows the `tools/test-worker-c-fixes.mjs` pattern (esbuild-bundles `src/lib/progress.tsx` to a temp file, asserts in plain Node). Also bundles `src/lib/catalog.ts` so chapter tests use a real 2-lesson module discovered from the catalogue rather than a hardcoded module id.
- **44 checks, all PASS**, covering (a) real v1 state with no `completed` field loads with `completed: []` and started/bookmarked/answers/drafts/last/ui/theme/coding/projects intact; (b) unknown completed ids dropped; (c) non-array completed (string/number/object/null/absent) → `[]`; (d) all four `lessonStatus` states incl. mastered-beats-completed display, plus `isLessonCompleted`; (e) `chapterCounts`/`chapterStatus` incl. mastered-counts-as-completed, mixed mastered+completed → all complete, and unknown module → `{total:0,...}` / not-started; (f) `toggleCompleted` add/remove; (g) `resetLesson` clears completed+answers+started+last, leaves other lessons and drafts untouched, keeps `last` when it points elsewhere; (h) sanitized output JSON contains `"completed"`.

### `tools/test-worker-c-fixes.mjs` (one expectation updated — see Deviations)
- Its "D1 valid payload round-trips" check asserted exact object equality of the full sanitized output, so the new `completed` field broke it. Updated the expectation to include `completed: [LESSON]` and the input payload to carry `completed: [LESSON]`, so it now also proves a non-empty `completed` round-trips.

## Verification
- `node tools/test-phase-a-state.mjs` — **44 PASS / 0 FAIL**, exit 0.
- `node tools/test-worker-c-fixes.mjs` — **23 PASS / 0 FAIL**, exit 0 (after the expectation update above).
- `npx tsc --noEmit --strict` (from `~/workspace/your_files/pymath-source/`) — **exit 0**.
- Full build NOT run, per instructions (coordinator runs it after integration).

## Deviations from the plan
1. **Old test expectation updated** (`test-worker-c-fixes.mjs`): the plan's §4 contract adds `completed` to the sanitized state, which necessarily changes the exact-equality shape that test asserted. Updated that one expectation (and input) to the new contract; no old behaviour changed — all 23 of its checks pass.
2. **Test-only addition:** the new test bundles `src/lib/catalog.ts` as well as `progress.tsx`, so chapter tests resolve a real 2-lesson module from the catalogue instead of hardcoding a module id. No production-code effect.

## NOT VERIFIED (honest limits)
- Live-browser behaviour (localStorage round-trip, cross-tab sync of the new field, UI wiring by Workers B/C) — not in this worker's scope; the state functions are verified only in Node via the esbuild bundle, as above.
- Full production build — not run, per instructions.
