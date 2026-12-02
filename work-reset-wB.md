# Per-lesson reset fix — Worker B report (lesson page + Progress page)

Date: 2026-12-03. Scope: PyMath Academy source in `~/workspace/your_files/pymath-source/` only.
No push made. No logo/binary files touched. No live-browser check claimed
(no live-browser access in this session).

## Defect (confirmed, not assumed)

Both per-lesson Reset buttons gated the reset behind a native
`window.confirm(...)`. A native dialog never surfaces in the cloud test
browser, so `confirmed` was false and `update(resetLesson(...))` never ran:
the button did nothing. `resetLesson` itself (`src/lib/progress.tsx`,
~line 343) was correct, and the `skipNextRecordStarted` guard
(`LessonPage.tsx`, ~line 300) was correct — so the fix is the confirm
mechanism only, on both reset paths.

## Fix 1 — Lesson page: `src/components/LessonPage.tsx`

In-app two-step confirm on the button itself; no native dialog anywhere
on this path.

- Lines 306–317: `const [resetArmed, setResetArmed] = useState(false);`
  plus `useEffect(() => { setResetArmed(false); }, [lesson.id]);`.
  Arming is local component state. `LessonReader` already remounts per
  lesson (`key={lesson.id}` in `LessonRoute`), so arming cannot leak
  across lessons; the effect disarms explicitly as well.
- Lines 620–664: the reset button. First click arms it — label changes to
  "Click again to confirm" and a Cancel button appears (same
  `text-button` visually-secondary styling). Second click on the armed
  button performs the reset: `skipNextRecordStarted.current = true;`
  then `update(resetLesson(state, lesson.id));` and disarms. Clicking
  Cancel disarms with nothing cleared.
- New Punjabi strings are DRAFT-marked: "ਦੁਬਾਰਾ ਕਲਿੱਕ ਕਰਕੇ ਪੁਸ਼ਟੀ ਕਰੋ"
  (Click again to confirm) and "ਰੱਦ ਕਰੋ" (Cancel), each with a
  `DRAFT Punjabi — owner to confirm` comment. Existing label kept.
- Kept unchanged: the `skipNextRecordStarted` guard, `resetLesson`
  semantics (completed + answers + started + last cleared, drafts
  untouched), visually-secondary styling. No other Phase A changes,
  no lesson-content changes, no new features.

## Fix 2 — Progress page: `src/components/ProgressPage.tsx`

Same defect, same mechanism (`window.confirm` at old line 124 gated
`update(resetLesson(state, lesson.id))`). Same in-app two-step pattern,
adapted for one page holding 160 per-lesson buttons.

- Line 1: `import { useState } from "react";`
- Lines 28–33: `const [armedLessonId, setArmedLessonId] =
  useState<string | null>(null);` — one armed lesson id at a time, so
  arming one row never arms another row's button.
- Lines 130–164: each row's Reset button. First click arms that lesson
  (`setArmedLessonId(lesson.id)`); label becomes "Click again to
  confirm" and a Cancel button appears beside it (same
  `button secondary small` styling, no `data-lesson-id`, so existing
  selectors still target the main button). Second click performs the
  reset (`setArmedLessonId(null); update(resetLesson(state, lesson.id));`).
  Cancel disarms. No `skipNextRecordStarted` guard is needed here: the
  mount effect that re-records a lesson lives in `LessonReader`
  (lesson page), not on the Progress page.
- New Punjabi strings DRAFT-marked as in Fix 1 (same two strings).
- Kept unchanged: `resetLesson` semantics, button styling/classes,
  `data-lesson-id` attributes, chapter recomputation. No other changes.

## `window.confirm` grep (after both fixes)

`grep -rn "window.confirm" src/` returns exactly two hits, both comments,
zero code calls:

- `src/components/LessonPage.tsx:306` — comment explaining the replacement
- `src/components/ProgressPage.tsx:28` — comment explaining the replacement

(The jsdom harness still stubs `window.confirm` in
`tools/test-phase-a-jsdom.mjs` to *detect* any native-dialog use; that is
test instrumentation, not app code.)

## Tests updated — `tools/test-phase-a-jsdom.mjs`

- A6 (lesson page, lines 24–31 header comment, 439–~560): rewritten from
  single-click + `__confirmCalls === 1` to the two-step flow. No
  assertion weakened: still asserts completed/answers/started/last
  cleared, draft left alone, button back to "Mark as completed". Added:
  arming alone clears nothing, Cancel disarms with nothing cleared,
  re-arming works, no native confirm is called (0 calls), and an
  explicit no-re-record check (1.5 s after reset, started/last still
  clear). Note: Worker A's regression block "A6-two-step" (line 565+,
  added by Worker A in parallel) also covers this flow, including
  persistence across reload; my A6 update and Worker A's block assert
  the same labels ("Click again to confirm", "Cancel") and both pass.
- A6-progress (lines 932–~1040): rewritten the same way. No assertion
  weakened: still asserts cleared fields, other lesson in the module
  still Completed, chapter recomputed to "Completed 1 / 2", row back to
  "New". Added: arming alone clears nothing, Cancel disarms with
  nothing cleared, re-arming works, no native confirm (0 calls),
  arming one lesson does not arm another lesson's button, button back
  to "Reset" after the reset. (Worker A's earlier A6-progress block
  expected `__confirmCalls === 1`; that expectation is gone because
  the native dialog is gone.)

## Verification (real commands, exact results)

All run from `~/workspace/your_files/pymath-source/`.

- `npx tsc --noEmit --strict` — exit 0.
- `npm run build` — exit 0 (built in 13.71 s; only the pre-existing
  >500 kB chunk-size warning).
- `node tools/test-phase-a-state.mjs` — exit 0, **44 PASS / 0 FAIL**.
- `node tools/test-phase-a-jsdom.mjs` — exit 0, **92 PASS / 0 FAIL**
  (was 83/0 after Fix 1 alone; the +9 are the new A6-progress checks).
  All 14 A6, all 19 A6-two-step (Worker A), and all 16 A6-progress
  checks pass; zero FAIL lines in the log
  (`/tmp/reset-wB-jsdom2.log`).

## Notes / caveats for the coordinator

- Parallel-run collision (2026-12-03, first jsdom attempt): my first
  jsdom run collided with Worker A's concurrent run of the same test
  (shared port 8903 and shared `dist-phase-a-test/` build dir). My run
  failed `EADDRINUSE`, and my concurrent `vite build` wiped the shared
  dist dir, crashing Worker A's run (`ENOENT .../dist-phase-a-test/
  404.html` at A4, log `/tmp/reset-wA-run.log`). I waited for the port
  to free and re-ran cleanly (92/0). Worker A may need to re-run its
  own verification — its run never reached A6.
- Not verified here: live-browser behaviour (no live-browser access in
  this session). The jsdom run executes the real bundle and clicks the
  real buttons, which is the closest available check.
- Nothing pushed. Files changed: `src/components/LessonPage.tsx`,
  `src/components/ProgressPage.tsx`, `tools/test-phase-a-jsdom.mjs`,
  plus this report (`work-reset-wB.md`).
