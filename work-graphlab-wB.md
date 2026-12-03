# Worker B — Progress-page reset nuance: DEFECT or BY-DESIGN?

**Verdict: BY-DESIGN — not a defect. Nothing changed, nothing pushed.**

The observed combination — chapter "Not started, Completed 0/2" (correct) but the
lesson row still "In progress" and "Lessons started" not dropping — is exactly
the state produced when the reset **did not run**: a single click on Reset only
*arms* the two-step confirm and clears nothing. After a genuine two-click reset
the row goes to "New" and `started` is cleared. This is proven by the existing
jsdom suite run against the current source (89 PASS / 0 FAIL, see §4).

## 1. What each label derives from

| UI element | Source | Derivation |
|---|---|---|
| Lesson row status ("In progress" / "New" / "Completed" / "Mastered") | `src/components/ProgressPage.tsx:105-114` | `lessonStatus(state, lesson.id)`; "In progress" iff `state.started` contains the id |
| "Lessons started" metric | `src/components/ProgressPage.tsx:48-49` | `state.started.length`, directly |
| Chapter status ("Not started" / "In progress" / "Completed") | `src/components/ProgressPage.tsx:72-78` via `chapterStatus` | `src/lib/progress.tsx:314-319` — derives **only** from completed-or-mastered lessons, never from `started` |
| Chapter counts ("Completed n / total") | `src/lib/progress.tsx:295-312` (`chapterCounts`) | counts `isMastered` or `state.completed` only |

`lessonStatus` (`src/lib/progress.tsx:280-285`): mastered > completed >
`state.started.includes(lessonId)` → `"in-progress"` (line 283) > `"not-started"`.
So the row label is driven by `started` — the very field reset is specified to
clear. There is no stale-state or alternative-source derivation: no
"has answers/drafts" labelling exists anywhere.

## 2. What `resetLesson` clears

`src/lib/progress.tsx:343-351` — clears the manual `completed` mark, deletes the
lesson's `answers`, removes the id from `started` (line 349), and clears `last`
when it points at the lesson. Drafts are left alone, per plan §3/§5. This
matches the plan exactly:

- Plan `~/workspace/your_files/pymath-master/PHASE-A-PLAN.md` §3 (line 81c):
  reset "clears the manual Completed mark **and** that lesson's stored answers,
  removes the lesson id from `started`, and clears `last` if it points at that
  lesson (so it returns to Not started); drafts for the lesson are left alone."
- Acceptance A6 (plan line 124): reset returns the lesson to Not started and
  recomputes the chapter status.
- `~/workspace/your_files/pymath-source/PHASE-A-REPORT.md` §A6: implemented as
  specified; jsdom on lesson page + Progress page, "row back to 'New'".

## 3. Why the live observation is the single-click (armed, not reset) state

A started-but-never-completed/mastered lesson already reads exactly as
observed **before any click**:

- Chapter: `chapterStatus` sees 0 completed-or-mastered → "Not started",
  "Completed 0 / 2" (confirmed by the A2 note in PHASE-A-REPORT: opening a
  lesson leaves its chapter Not started, because chapter In progress needs
  ≥ 1 completed-or-mastered lesson).
- Row: `started` contains the id → "In progress".
- "Lessons started": includes the id.

A **single** click on the Progress-page Reset button only arms it
(`src/components/ProgressPage.tsx:134-140`: first click sets `armedLessonId`,
returns; the button relabels to "Click again to confirm" and a Cancel appears).
It clears nothing — the existing test asserts this verbatim
("a single click alone does NOT reset (completed/answers/started/last intact)").
Only the **second** click runs `update(resetLesson(state, lesson.id))` (line 140).

So the live observation is fully explained by one click (or zero clicks) on a
lesson that was never completed/mastered: the chapter line was already correct
before the click, and the row + metric correctly still reflect `started`.

## 4. No re-add path on the Progress page

- The only writer of `started` in the app is the LessonPage mount effect
  (`src/components/LessonPage.tsx:323-328`); the `skipNextRecordStarted` guard
  (lines 305, 319-320, set at 630) exists for the LessonPage's own reset.
- `ProgressPage.tsx` has no mount effect and never writes `started`; nothing
  re-adds the id while staying on the Progress page (asserted by
  "no re-record while staying on the page" below, and by the reload checks).
- `CoursePage.tsx` / `LessonList.tsx` do not compute "Lessons started" — that
  metric exists only on the Progress page (`ProgressPage.tsx:48-49`).

## 5. Evidence run (current source, no changes made)

- `node tools/test-phase-a-jsdom.mjs . A6-progress A6-progress-two-step` →
  **89 PASS / 0 FAIL**, including:
  - "A6-progress reset clears completed mark, answers, started and last"
  - "A6-progress reset lesson row shows New again"
  - "A6-progress-two-step a single click alone does NOT reset
    (completed/answers/started/last intact)"
  - "A6-progress-two-step second click performs the reset
    (completed/answers/started/last cleared)"
  - "A6-progress-two-step no re-record while staying on the page
    (started keeps only the other lesson, last stays '')"
  - "A6-progress-two-step lesson row still shows New after reload"
  - "A6-progress-two-step chapter recomputed to Completed 1 / 2"
- `node tools/test-phase-a-state.mjs` → **44 PASS / 0 FAIL** (incl. §(g)
  `resetLesson` clears this lesson's fields, leaves drafts alone).
- `npx tsc --noEmit --strict` → **0 errors**.
- No source file was modified; no test was added (none needed — the
  single-click-vs-reset behaviour is already asserted); nothing pushed.

## 6. What still needs a live-browser check (for the coordinator)

No subagent has live-browser access, so the one thing this investigation cannot
prove is what the live checker actually clicked. Recommended live re-test on
the Progress page: seed/open one lesson (started, not completed), click its
Reset button **twice** (second click on "Click again to confirm"), and confirm
the row changes to "New" and "Lessons started" drops by 1. If a double-click
still left the row "In progress" live, that would contradict the jsdom evidence
above and would point at the deployed bundle being stale, not at this code.

Secondary hypothesis to rule out live: if the checker clicked the lesson-title
link after resetting, opening the lesson legitimately re-records it in
`started` (A2 behaviour, `LessonPage.tsx:323-328`), so returning to Progress
would show "In progress" again — that is also by design, not a reset defect.
