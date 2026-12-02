# Phase A — Worker B report (lesson page + course pages + roadmap)

**Scope:** `src/components/LessonPage.tsx`, `src/components/CoursePage.tsx`,
`src/components/Roadmap.tsx`, `src/components/LessonList.tsx` only, plus the
shared jsdom test `tools/test-phase-a-jsdom.mjs` (my A1/A2/A3/A4/A6-lesson
checks; Worker C later added A1-dash/A5/A6-progress/A7 sections to the same
file — I did not edit their sections). No push made. Nothing else touched:
no `progress.tsx`, `types.ts`, CSS, lesson data, routes, or the mastery rule /
Assessment pill (unchanged — it shows mastery only).

## What changed per file

### `src/components/LessonPage.tsx` (LessonReader)
- **(a) "Mark as completed" button**, next to the bookmark toggle (both now
  grouped in a `button-row` div). Real `<button>`, `aria-pressed`, calls
  `update(toggleCompleted(state, lesson.id))`. Unmarked: "Mark as completed" /
  "ਪੂਰਾ ਹੋਇਆ ਦਰਜ ਕਰੋ". Marked: green "Completed ✓" with the existing
  `CircleCheck` icon (existing `.correct` colour) and accessible label
  "Mark as not completed" / "ਪੂਰਾ ਹੋਇਆ ਹਟਾਓ" (pressing un-marks).
- **(b) Lesson progress indicator** under the header: "Lesson n of m in
  \<chapter title\>" (n = position within its module, m = lessons in module,
  chapter title = module title in UI language via `moduleTitle`) plus a thin
  `<progress>` bar for the chapter (`chapterCounts` completed / total).
- **(c) Per-lesson reset** near the footer, visually secondary (existing
  `.text-button` class): "Reset progress for this lesson" /
  "ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰੋ", with a `window.confirm` using `label()`
  text, calls `update(resetLesson(state, lesson.id))`. Drafts left alone
  (handled by `resetLesson`).
- Breadcrumbs, bookmark, Practice/Assessment, prev/next unchanged.

### `src/components/CoursePage.tsx`
- Each module (chapter) section header now shows: status pill (Not started /
  In progress / Completed — Punjabi "ਸ਼ੁਰੂ ਨਹੀਂ ਹੋਇਆ" / "ਜਾਰੀ ਹੈ" /
  "ਪੂਰਾ ਹੋਇਆ"), a green `CircleCheck` when Completed, a `<progress>` bar,
  and counts "Completed n / total · Mastered m / total" (Punjabi
  "ਪੂਰੇ n / total · ਪਕੜ m / total"). Lesson order/content unchanged.
  Status/counts come from `chapterStatus` / `chapterCounts`; pill colours
  reuse the existing `pill green` / `pill purple` pattern from the
  Assessment pill.

### `src/components/LessonList.tsx`
- Each lesson row gains a green completed indicator (`pill green` with
  `CircleCheck` + "Completed" / "ਪੂਰਾ ਹੋਇਆ") for manually completed lessons
  that are not mastered. Mastered lessons keep the mastered tile icon
  exactly as today. Structure otherwise unchanged.

### `src/components/Roadmap.tsx`
- Each lesson row gains its status as a small pill (Not started / In
  progress / Completed / Mastered — existing `pill` classes; Mastered keeps
  its existing meaning, assessment 2/2). Order and links unchanged.

### Bilingual
- Every new string goes through `label(en, pa)` with hand-written Punjabi.
- Every new Punjabi string is marked with an in-file comment
  `// DRAFT Punjabi — owner to confirm` (7 sites in LessonPage, 3 in
  CoursePage, 2 in Roadmap, 1 in LessonList). Reused existing Punjabi
  where it already existed ("ਜਾਰੀ ਹੈ", "ਪਕੜ ਹੈ", "ਤਰੱਕੀ") — those sites
  carry no DRAFT comment. No new colours; only existing theme variables
  and classes (`.pill`, `.correct`, `<progress>`, `.button secondary`,
  `.text-button`).

## Verification

### Typecheck
`npx tsc --noEmit --strict` → **exit 0** (run twice, before and after the
reset fix below).

Note: when I started, Worker A's state API did not exist yet in
`src/lib/progress.tsx`. I wrote the components against the contract names
exactly as specified and did not invent any API. Worker A landed the
implementation in the shared copy mid-task (progress.tsx, 14:56 UTC); I
verified the signatures match the contract exactly
(`lessonStatus`/`chapterStatus`/`chapterCounts`/`toggleCompleted`/
`resetLesson`/`isLessonCompleted`, mastered-wins display rule,
`chapterCounts.completed` counting mastered, reset clearing
completed/answers/started/`last` and leaving drafts).

### jsdom test — `tools/test-phase-a-jsdom.mjs`
Builds with `PYMATH_BASE=/` into `dist-phase-a-test`, serves it like GitHub
Pages (unknown paths → 404.html), executes the real bundle in jsdom via
`vm.SourceTextModule` (same approach as
`~/workspace/tools/jsdom-render/vmrender.mjs`; the file re-execs itself with
`--experimental-vm-modules` when run plainly), seeds localStorage before the
bundle runs, clicks real buttons, reloads to check persistence. Run:
`node tools/test-phase-a-jsdom.mjs` (full file) or
`node tools/test-phase-a-jsdom.mjs <root> NONE` (Worker B checks only;
Worker C's sections are filter-gated, mine always run).

- **Test-first baseline (unchanged source): 3 PASS / 9 FAIL** — the 3 passes
  were the negative checks (opening does not mark completed; chapter does
  not show Completed after one lesson). All new-UI checks failed, as
  required before fixing.
- **After my changes, Worker B checks only: 20 PASS / 0 FAIL.**
- **Full shared file (final run): 47 PASS / 0 FAIL**, exit 0 — my 20 plus
  Worker C's 27 (A1-dash, A5, A6-progress, A7).

### A2 / A3 / A4 evidence (all real jsdom clicks, real bundle)
- **A2:** opening `/lessons/python-conditions` records it in `started`,
  not in `completed`; roadmap pill for the lesson reads "In progress";
  chapter pill reads "Not started" and counts read
  "Completed 0 / 2 · Mastered 0 / 2" (see deviation 1 below).
- **A3:** clicking "Mark as completed" puts `python-conditions` in
  localStorage `completed`, the button becomes "Completed ✓", and after a
  reload (fresh jsdom window seeded with the stored JSON) it still shows
  "Completed ✓".
- **A4:** completing both `control-flow` lessons (`python-conditions`,
  `python-loops`) via UI clicks, then `/python` shows the chapter pill
  "Completed" and an `svg.lucide-circle-check` inside the section.
- **A6 (lesson-page reset, bonus):** seeded completed lesson, clicked
  "Reset progress for this lesson" (`window.confirm` stubbed to true, 1
  call recorded) → `completed`, `answers`, `started` cleared, `last`
  cleared, draft kept (`"x = 1"`), button back to "Mark as completed".

## Deviations from the plan (with reasons)

1. **A2 chapter status — plan §9 vs plan §3 contradiction.** §9 A2 says
   opening a lesson marks "its chapter 'In progress'", but §3 defines a
   chapter as In progress only when ≥ 1 lesson is Completed or Mastered
   (merely opened = Not started). Worker A's `chapterStatus` implements
   §3. My UI follows §3, and the test asserts §3: the *lesson* is
   "In progress" (roadmap pill), the *chapter* stays "Not started" with
   counts 0 / 2 until a lesson is completed or mastered. **Needs the
   owner/coordinator to confirm which wording wins** — if the chapter
   should go In progress on open, that is a `chapterStatus` change
   (Worker A), not a Worker B UI change.
2. **Reset vs the mount effect (real bug found by the A6 check, fixed in
   scope).** LessonPage's mount effect re-records the lesson as
   `started`/`last` whenever `state.last`/`state.started` change — so after
   a reset on the lesson page itself, the effect immediately re-added the
   lesson and it never returned to Not started (first A6 run: 19/20, stored
   state showed `last` and `started` re-added while `completed`/`answers`
   were correctly cleared). Fix, inside LessonPage only: a
   `skipNextRecordStarted` ref, set by the reset handler and consumed once
   by the effect run the reset triggers. No other behaviour changed.
3. **Test assertions check the status pill's own text, not whole-section
   substrings.** The counts line ("Completed 0 / 2 · Mastered 0 / 2")
   contains the word "Completed", so substring checks on the section would
   pass/fail for the wrong reason. Added `chapterPillText` /
   `roadmapPillText` helpers and a 1200 ms settle sleep after render
   (React commit timing; the first A6 run also showed a render-timing
   flake before the settle was added).
4. **Shared test file.** Worker C extended the same file while I worked
   (A1-dash/A5/A6-progress/A7 + a check filter). Mid-task the full file
   crashed in their A7 section (`exported.slice is not a function` —
   `waitFor` returns a boolean, not the value); they fixed it on their
   side afterwards and the final full run is 47/47. I did not touch their
   sections.

## NOT VERIFIED (honest limits)
- **Live browser:** no live-browser check was possible from this subagent
  (no browser access). A3/A4 persistence was verified across jsdom
  reloads (fresh windows seeded with stored JSON), not across a real
  browser restart.
- **Keyboard walkthrough (A9):** the button is a real `<button>` with
  `aria-pressed` and uses existing focus styles, but no live Tab
  walkthrough was performed.
- **Punjabi strings:** all new Punjabi is hand-written draft, marked
  `// DRAFT Punjabi — owner to confirm`; the owner still needs to confirm
  them.
- The `dist-phase-a-test/` build directory created by the test was removed
  after the final run; the Pages `dist/` build was not touched.
