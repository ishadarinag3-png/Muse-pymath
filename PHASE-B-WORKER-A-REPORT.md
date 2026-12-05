# PyMath Academy — Phase B Worker A Report: state & storage (`positions`)

**Date:** 2026-12-04 · **Worker:** A (state & storage only) · **Plan:** `PHASE-B-PLAN.md` (§2 design decisions, §3 file ownership, §5 acceptance criteria B1–B9 — state-side parts only)
**Scope (literal):** `positions` field in `AcademyState`, its sanitizer, `recordPosition` / `positionFor` helpers, `resetLesson` clearing a position, state tests. Nothing else.

## Files changed (3)

| File | Change |
|---|---|
| `src/data/types.ts` | New `LessonPosition` type (`{ section: string; y: number; at: number }`); `AcademyState` gains `positions: Record<string, LessonPosition>`. |
| `src/lib/progress.tsx` | `DEFAULT_STATE` gains `positions: {}`; new `sanitizePositions()` + an EXPLICIT `positions:` entry in `sanitizeState`'s returned object (the Phase A D-A1 lesson — defaults alone are not sufficient); `PROGRESS_KEYS` gains `"positions"` (so the import guard and whole-state export include it); new pure helpers `recordPosition(state, lessonId, section, y, at)` (returns a patch for `update()`, does not mutate input) and `positionFor(state, lessonId)`; `resetLesson` deletes `positions[lessonId]`. Header comment updated with the positions sanitizer rules. |
| `tools/test-phase-b-state.mjs` | NEW — 42 state tests following the `test-phase-a-state.mjs` esbuild-bundle pattern (sanitize/migration, recordPosition, positionFor, reset clears position, export includes positions, import guard). |

**Not created:** `src/lib/position.ts` — no pure helper needed a home. `recordPosition` / `positionFor` live in `progress.tsx` next to the other state helpers; the DOM/throttle work (nearest-section, scroll listener) is Worker B's in `LessonPage.tsx` and must not be duplicated here.

## Design decisions (recorded, not user-confirmed)

- **Sanitizer (plan §2.3):** keep an entry only for a known lesson id (`LESSON_MAP.has(id)`) with a non-empty string `section`; `y` must be a finite number ≥ 0 (else 0); `at` must be a finite number (else 0); non-object/absent `positions` → `{}`; extra fields on an entry are stripped. Invalid entries are dropped, never coerced into a different shape.
- **`resetLesson` patch shape:** `positions` is included in the returned patch ONLY when the lesson actually has a saved position to delete. The patch is a minimal diff, and this keeps the Phase A `resetLesson` patch shape unchanged for lessons without a position — which is what lets the Phase A state tests pass unmodified (see verification below). Applying the patch via `update()` has identical effect either way; a lesson with no position needs no positions change.

## Test-first record

- **Failing-before** — `node tools/test-phase-b-state.mjs` against the unfixed source: **24 FAIL / 2 PASS**, then the run aborted with `TypeError: recordPosition is not a function` (the helper did not exist yet). Every failure was for the right reason: no `positions` field anywhere (`undefined` instead of `{}` / the kept entries).
  - **Note (added 2026-12-04, fix worker — see `VERIFICATION-phase-b-fact-source.md` C6/N11): no log artifact for this failing-before run exists on disk. The 24 FAIL / 2 PASS figure above is the worker's own record and is not independently re-runnable or verified; do not present it as a verified run. The passing-after figure (42/42) has been independently re-run and confirmed.**
- **Passing-after** — same command after implementation: **42 PASS / 0 FAIL**, exit 0.

## Verification (all re-run, from `~/workspace/your_files/pymath-source/`)

| Command | Result |
|---|---|
| `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL**, exit 0 (no Phase A regression) |
| `npx tsc --noEmit --strict` | exit 0 |
| `node tools/validate-data.mjs` | ALL CHECKS PASSED, exit 0 |

## Defects found

- **None in my scope.** No defects found in the state layer; the sanitizer, helpers, reset behaviour and export shape all behave per plan §2.3/§2.7.
- **Noted, not a defect:** this working copy has no `.git` directory (`git status` fails: "not a git repository"), so no branch/commit state could be checked — the plan's "branch `source-reconstruction`, last pushed `69210588`" could not be verified from here. Nothing was pushed by this worker (no deploys in scope).

## What Worker B needs from this (handoff)

- `recordPosition(state, lessonId, section, y, at)` → patch for `update()`; `positionFor(state, lessonId)` → `LessonPosition | undefined`. Both are pure (no DOM access).
- `resetLesson` already clears the position; the per-lesson reset in `LessonPage.tsx` needs no change beyond this.
- `positions` is in `PROGRESS_KEYS`, so a positions-only export file passes `looksLikeProgressData` and export JSON contains `"positions"`.
- Section ids (§2.4: `learn`, `simple`, `understand`, `worked`, `try-python`, `practice`, `assessment`, `connection-ai`, `revision`, `top`) are Worker B's — this worker stores whatever section string it is given; no section-id validation happens in the sanitizer beyond non-empty string.

## Out of scope / not done (for the coordinator)

- No changes to `LessonPage.tsx`, `Layout.tsx`, `Dashboard.tsx` (Worker B), no lesson content changes, no mastery-rule change, no Phase C work. No live-browser verification claimed (jsdom/live checks B1–B9 are Worker B's + the main agent's).
