# Phase A — Worker C report: Progress page + Dashboard + Settings + CSS

**Scope:** `src/components/ProgressPage.tsx`, `src/components/Dashboard.tsx`,
`src/components/SettingsPage.tsx`, `src/styles/index.css`, plus jsdom test
additions in `tools/test-phase-a-jsdom.mjs`. No other component, lesson data,
route, or the mastery rule was touched. Nothing pushed.

**Result: all Worker C checks pass in jsdom — 27/27 (A1-dash 6, A5 7,
A6-progress 7, A7 7); full suite 47 PASS / 0 FAIL; `npx tsc --noEmit
--strict` exit 0.**

## What changed per file

### `src/components/ProgressPage.tsx`
- NEW "Chapters" section, first section after the metrics row: one
  `.progress-row.chapter-row` per module (67, catalogue order) with the
  module title (UI language), status word (`chapterStatus()`), a green
  `CircleCheck` when Completed, a `<progress>` bar, and
  "Completed n / total · Mastered m / total" (`chapterCounts()`).
- "Lesson assessment results" rows now use `lessonStatus()` so they show
  Completed (manually completed) as well as Mastered / In progress / New.
  Each row gained a small Reset button (`button secondary small`,
  `data-lesson-id`), labelled "Reset" / "ਮੁੜ ਸੈੱਟ ਕਰੋ", with
  `window.confirm`, calling `update(resetLesson(state, lesson.id))`.
  Rows use the new `.progress-row.has-reset` 5-column grid.
- Metrics row, Projects and Bookmarks sections UNCHANGED.

### `src/components/Dashboard.tsx`
- "Lessons completed" is now the completed-or-mastered count
  (`isLessonCompleted()` — manual mark OR mastered). NEW separate
  "Lessons mastered" metric (assessment 2/2 only, existing count), so the
  two are never confused.
- **Overall progress now uses the completed-or-mastered count** (was the
  mastered count). Stated explicitly, as instructed.
- NEW "Chapters completed n / 67" and "Chapters remaining n" metrics
  (Punjabi: "ਪੂਰੇ ਅਧਿਆਇ" / "ਬਾਕੀ ਅਧਿਆਇ").
- CourseCard progress bars UNCHANGED (mastered-based), as instructed.
  Continue Learning, course cards, lab links UNCHANGED.
- Side effect to know about: the hero CTA's "Review lessons" threshold
  uses the same `completed` variable, so it now triggers when every lesson
  is completed-or-mastered rather than every lesson mastered. The
  "Continue learning" target logic itself is untouched.

### `src/components/SettingsPage.tsx`
- "Clear local data" dialog warning extended minimally to name manually
  completed marks (EN + Punjabi). No other change.
- Export verified by inspection: `exportData()` serialises the whole
  state with `JSON.stringify(state)`, so `completed` is included
  automatically once the state carries it — no code change needed
  (and A7 proves it at runtime, see below).

### `src/styles/index.css` (appended at the end, existing theme variables only)
- `.progress-row.has-reset` — 5-column grid for lesson rows with a Reset
  button (`.progress-row` alone has 4 columns).
- `.button.small` — compact per-row button (min-height 30px).
- `.chapter-status` — lines the green checkmark up with the status word;
  `.chapter-status svg` uses `var(--green-text)`.
- Mobile (≤580px): `.progress-row.has-reset` drops the thin per-lesson
  `<progress>` bar (the `n/2` score text next to it carries the same
  information) so the 5-column row stays usable.
- Chapter rows reuse `.progress-row`; no new colours, no new icon set
  (Lucide `CircleCheck`, already used for "Lesson mastered").

### `tools/test-phase-a-jsdom.mjs` (extended Worker B's file, not replaced)
- `loadPage` gained a `URL.createObjectURL` stub that captures the
  Export blob, exposed as `exportedText()` (Worker C, A7).
- Added Worker C checks A1-dash, A5, A6-progress, A7 (see evidence),
  plus a filter: `node tools/test-phase-a-jsdom.mjs [root-dir] A5 A7`
  runs only the named Worker C checks. Worker B's checks are untouched.

## Evidence — jsdom (real built app, `tools/test-phase-a-jsdom.mjs`)

- Baseline (pre-implementation, Worker B suite only): **3 PASS / 9 FAIL**
  (`/tmp/phase-a-wB-baseline.log`) — the failing reproduction for the
  Phase A feature area. Honest caveat: my own Worker C checks were
  authored after my components, so they were never executed against the
  pre-change build; the red phase is evidenced by that baseline run and
  by the fact that the asserted UI (chapter rows, split metrics, reset
  buttons, `completed` in export) did not exist before these changes.
- Final run (`/tmp/phase-a-wC-run3.log`): **RESULT: 47 PASS / 0 FAIL**.
  Worker C checks, all PASS:
  - **A1** (fresh learner): dashboard "Chapters completed 0 / 67",
    "Chapters remaining 67", "Lessons completed 0 / 160"; progress page
    has 67 chapter rows, every status "Not started", no checkmark.
  - **A5** (1 manual + 1 mastered lesson in `control-flow`): dashboard
    "Lessons completed 2 / 160" vs "Lessons mastered 1 / 160",
    "Chapters completed 1 / 67", "Chapters remaining 66"; progress page
    shows both "Mastered" and "Completed" rows, chapter counts
    "Completed 2 / 2 · Mastered 1 / 2", green checkmark present.
  - **A6** (Progress-page reset of `python-conditions`, other lesson in
    the same module untouched): completed/started/answers/`last` all
    cleared, `python-loops` still Completed, chapter recomputed to
    "Completed 1 / 2", confirm asked exactly once, row back to "New".
  - **A7** (real v1 state with no `completed` field): loads with
    `started`/`bookmarked`/`answers`/`last` intact and `completed: []`;
    clear-data warning names manually completed marks; Export JSON
    captured, parses, contains `"completed"` and keeps the old fields.
- `npx tsc --noEmit --strict` exit 0 (empty log,
  `/tmp/phase-a-wC-tsc-final.log`).
- The mastered lesson in A5 was produced by seeding its two assessment
  answers (indices 2 and 3 correct) in localStorage — the same state the
  UI produces when a learner answers both questions correctly. Driving
  the question inputs in jsdom adds no signal about this display code.

## Deviations from the plan, with reasons

1. **Worker A API was missing at session start.** My first read of
   `src/lib/progress.tsx` had no `completed` field and none of
   `lessonStatus` / `chapterStatus` / `chapterCounts` / `resetLesson`.
   I coded against the contract names exactly as specified (no invented
   helpers, no edits to `progress.tsx` or `types.ts`). Worker A landed
   the API mid-session; I verified it matches the contract (including
   `resetLesson` clearing completed/answers/started/`last`, drafts left
   alone) and `tsc` then passed. I also used Worker A's
   `isLessonCompleted()` for the dashboard completed count, as the task
   wording asks.
2. **Chapters section placement:** "at the TOP" read as the first
   *section*, i.e. after the metrics strip and before "Lesson assessment
   results" (the metrics are a summary strip, not a section).
3. **Overall progress basis changed** (see Dashboard above) — required
   by the task, stated explicitly here.
4. **Two test bugs of mine, fixed in the test (not the components):**
   (a) the A1-dash progress check first asserted no "Completed" substring
   anywhere, but every chapter row's counts label reads
   "Completed 0 / total" — fixed to assert on each row's `.chapter-status`
   cell instead; (b) A7 treated `waitFor()`'s boolean return as the
   exported text (`exported.slice is not a function` crashed run1 after
   "A7 export JSON was captured") — fixed to re-read `exportedText()`
   after the capture is confirmed.
5. **Run2 died silently** (no RESULT line, process gone, no error in the
   log) after Worker B's A6 lesson-reset check. Cause unknown. Re-ran
   detached with `setsid` (run3) → 47/47 PASS. Stated, not hidden.

## Follow-ups for the coordinator (not changed — out of the stated scope)

- `SettingsPage.isNonDefault()` does not include `state.completed`, so a
  learner whose only progress is manual completions can import a file
  without the replace-confirmation dialog. Plan §5 says no Settings
  change except the warning text, so I left it; a one-line addition
  (`state.completed.length > 0`) would close it.
- Cross-worker note: in run1, Worker B's A2 check expected a chapter to
  show "In progress" after merely opening a lesson, which conflicts with
  plan §3 (chapter In progress needs ≥1 completed-or-mastered lesson),
  and their A6 lesson-page reset then left `started`/`last` uncleared.
  Both are Worker B scope; by run3 their checks were revised to the plan
  semantics and pass 47/47. My A6-progress (Progress-page reset) passed
  throughout, proving Worker A's `resetLesson` itself is correct.
- Worker B edited `tools/test-phase-a-jsdom.mjs` concurrently; my blocks
  survived intact (verified by grep: 8 "Worker C" markers, all checks
  present).

## NOT VERIFIED

- **Live-browser verification** (A1/A5/A6/A7 live parts, A9 keyboard
  walkthrough): no live browser access in this subagent. Needs the live
  check before any push.
- **Punjabi strings are DRAFT** (11 `// DRAFT Punjabi — owner to confirm`
  markers across the three components): "ਅਧਿਆਇ", "ਪੂਰਾ ਹੋਇਆ",
  "ਸ਼ੁਰੂ ਨਹੀਂ ਹੋਇਆ", "ਪੂਰੇ", "ਪਕੜ", "ਮੁੜ ਸੈੱਟ ਕਰੋ", the reset confirm
  sentence, "ਪੂਰੇ ਅਧਿਆਇ", "ਬਾਕੀ ਅਧਿਆਇ", and the extended clear-data
  warning. All hand-written, none auto-translated; owner to confirm.
- Nothing was pushed; `dist-phase-a-test/` is the test harness's build
  output only.
