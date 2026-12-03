# Worker B — Independent re-confirmation: Progress-page reset nuance

**Verdict: BY-DESIGN — not a defect. Nothing changed, nothing added, nothing pushed.**

This is an independent re-derivation from the code, not a copy of the earlier
report (`work-graphlab-wB.md`). I re-read every load-bearing claim in the
source and re-ran both test suites myself. Every claim in the earlier report
checks out; the verdict agrees.

## 1. What drives each label — re-read in the code

### Lesson row status label

`src/components/ProgressPage.tsx:105-114` — the row label is
`lessonStatus(state, lesson.id)`, rendered as "Mastered" / "Completed" /
"In progress" / "New":

```tsx
const lessonState = lessonStatus(state, lesson.id);
const status =
  lessonState === "mastered" ? label("Mastered", "ਪਕੜ ਹੈ")
  : lessonState === "completed" ? label("Completed", "ਪੂਰਾ ਹੋਇਆ")
  : lessonState === "in-progress" ? label("In progress", "ਜਾਰੀ ਹੈ")
  : label("New", "ਨਵਾਂ");
```

`src/lib/progress.tsx:280-285` (`lessonStatus`):

```tsx
export function lessonStatus(state: AcademyState, lessonId: string): LessonStatus {
  if (isMastered(state, lessonId)) return "mastered";
  if (state.completed.includes(lessonId)) return "completed";
  if (state.started.includes(lessonId)) return "in-progress";
  return "not-started";
}
```

So the row reads "In progress" **iff** the lesson id is in `state.started`
(and it is neither mastered nor manually completed). No other field feeds it.

### "Lessons started" metric

`src/components/ProgressPage.tsx:48-49`:

```tsx
<span>{label("Lessons started", "ਸ਼ੁਰੂ ਕੀਤੇ ਪਾਠ")}</span>
<strong>{state.started.length}</strong>
```

Directly `state.started.length`. It drops by exactly 1 when a reset removes
one id from `started`, and by nothing otherwise.

### Chapter status and chapter counts

`src/components/ProgressPage.tsx:72-78` — `chapterStatus(state, module.id)`
and `chapterCounts(state, module.id)`.

`src/lib/progress.tsx:295-312` (`chapterCounts`): counts only lessons where
`isMastered(...)` or `state.completed.includes(...)`. `started` is never
consulted.

`src/lib/progress.tsx:314-319` (`chapterStatus`):

```tsx
export function chapterStatus(state: AcademyState, moduleId: string): ChapterStatus {
  const { total, completed } = chapterCounts(state, moduleId);
  if (completed === total && total > 0) return "completed";
  if (completed > 0) return "in-progress";
  return "not-started";
}
```

Consequence, verified in code: a chapter whose lessons are merely started
(never completed/mastered) correctly reads "Not started, Completed 0 / total"
**before any reset is clicked**. That part of the live observation was already
correct and is unrelated to the reset.

## 2. What `resetLesson` clears, and what the two-step confirm does

`src/lib/progress.tsx:343-351`:

```tsx
export function resetLesson(state: AcademyState, lessonId: string): Partial<AcademyState> {
  const answers = { ...state.answers };
  delete answers[lessonId];
  return {
    completed: state.completed.filter((id) => id !== lessonId),
    answers,
    started: state.started.filter((id) => id !== lessonId),
    last: state.last === lessonId ? "" : state.last,
  };
}
```

It clears the manual `completed` mark, deletes the lesson's stored answers,
removes the id from `started` (line 349), and clears `last` when it points at
the lesson. Drafts are untouched (no `drafts` key in the patch). This matches
the plan (§3/§5) and the A6 acceptance.

The Progress-page reset button, `src/components/ProgressPage.tsx:134-140`:

```tsx
onClick={() => {
  if (armedLessonId !== lesson.id) {
    setArmedLessonId(lesson.id);
    return;
  }
  setArmedLessonId(null);
  update(resetLesson(state, lesson.id));
}}
```

- **First click:** only sets `armedLessonId` and returns. Nothing is
  cleared. The button relabels to "Click again to confirm"
  (`ProgressPage.tsx:143-146`) and a Cancel button appears.
- **Second click:** runs `update(resetLesson(state, lesson.id))` — the
  actual reset.

So the live observation — chapter already "Not started, Completed 0/2",
row still "In progress", "Lessons started" unchanged — is exactly the state
of a lesson that was started but never completed/mastered, after **zero or
one** clicks on Reset. A single click arms; it does not reset. There is no
code path in which a completed two-click reset leaves `started` intact.

## 3. Test evidence re-run by me (current source, no changes)

- `node tools/test-phase-a-jsdom.mjs . A6-progress A6-progress-two-step` →
  **89 PASS / 0 FAIL**, including the load-bearing assertions:
  - "A6-progress-two-step a single click alone does NOT reset
    (completed/answers/started/last intact)"
  - "A6-progress-two-step second click performs the reset
    (completed/answers/started/last cleared)"
  - "A6-progress-two-step reset lesson row shows New again"
  - "A6-progress-two-step no re-record while staying on the page
    (started keeps only the other lesson, last stays '')"
  - "A6-progress-two-step lesson row still shows New after reload"
  - "A6-progress chapter recomputed to Completed 1 / 2"
- `node tools/test-phase-a-state.mjs` → **44 PASS / 0 FAIL**, including
  "(g) resetLesson clears this lesson's fields" and "(g) resetLesson leaves
  drafts alone (no drafts key in patch)".
- `npx tsc --noEmit --strict` → **0 errors** (exit 0).

No source file was modified; no test was added — the single-click-vs-reset
behaviour is already asserted verbatim by the existing suite.

## 4. Secondary hypothesis — re-opening the lesson after reset — CONFIRMED as a real path

`src/components/LessonPage.tsx:317-331` — the mount effect records the
lesson as started on every visit:

```tsx
useEffect(() => {
  if (skipNextRecordStarted.current) {
    skipNextRecordStarted.current = false;
    return;
  }
  if (state.last === lesson.id && state.started.includes(lesson.id)) return;
  update({
    last: lesson.id,
    started: state.started.includes(lesson.id)
      ? state.started
      : [...state.started, lesson.id],
  });
}, [lesson.id, state.last, state.started, update]);
```

I also confirmed by grep that this is the **only** writer of `started` in
the app (outside state load/sanitize in `progress.tsx:158`): `ProgressPage`
never writes `started`, and `CoursePage`/`LessonList` do not compute
"Lessons started". The `skipNextRecordStarted` guard (`LessonPage.tsx:305`,
`319-320`, set at `630` next to the LessonPage's own reset at `631`) exists
only so a reset performed *on the lesson page* is not immediately undone
by the mount effect — it does not protect a reset performed on the Progress
page, because no re-record can happen while staying on the Progress page.

Therefore: if the live checker reset a lesson on the Progress page (two
clicks) and **then clicked the lesson-title link**, opening the lesson
legitimately re-adds the id to `started` (A2 behaviour), and returning to
the Progress page would show "In progress" again with "Lessons started"
back up by 1. That is by design, not a reset defect — opening a lesson is
what "started" means.

## 5. Verdict

**BY-DESIGN.** The observed combination is fully explained by either
(a) a single click (armed, not reset) on a started-but-never-completed
lesson, or (b) a genuine two-click reset followed by re-opening the lesson
via its title link. In both cases the code behaves exactly as specified;
`resetLesson` clears `started`, the chapter derivation never uses
`started`, and the two-click flow is asserted end-to-end (including across
reload) by the existing suite. No fix is warranted and none was made.

## 6. Live re-test steps for the main agent (cloud browser)

Run against the live site, on the Progress page, with a lesson that is
started but not completed/mastered (open it once first if needed):

1. Open the Progress page. Note the lesson row reads "In progress" and the
   "Lessons started" metric value.
2. Click that lesson's **Reset** button **once**. Confirm the button
   relabels to "Click again to confirm" and a Cancel button appears — and
   that the row still reads "In progress" and the metric is unchanged.
   (This is the armed state; it proves the first click does not reset.)
3. Click the **same** button a **second** time ("Click again to confirm").
4. Confirm: the row changes to **"New"** and **"Lessons started" drops
   by 1**. Do **not** click the lesson-title link between steps 3 and 4.
5. Reload the page and confirm the row is still "New" and the metric is
   still down by 1 (persistence check).

Expected outcome if the deployed bundle matches this source: all checks
pass. If step 4 still leaves the row "In progress" after a genuine double
click, that would contradict the jsdom evidence above and would point at a
stale deployed bundle, not at this code — report that back, do not re-open
this investigation as a code defect.

Files read (no modifications): `src/components/ProgressPage.tsx`,
`src/lib/progress.tsx` (§280-351), `src/components/LessonPage.tsx`
(§305-331, §630-631). Earlier report consulted:
`~/workspace/your_files/pymath-source/work-graphlab-wB.md`.
