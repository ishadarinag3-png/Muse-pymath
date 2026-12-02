# Worker A — per-lesson reset: diagnosis + test-first reproduction

Date: 2026-12-03. Scope: PyMath Academy only (`~/workspace/your_files/pymath-source/`).
No `src/` file was edited by Worker A and nothing was pushed. The only files
Worker A changed are `tools/test-phase-a-jsdom.mjs` (two new regression blocks)
and this report (+ the two full run logs beside it).

## 1. Proven mechanism (lesson page)

The reset button did nothing live because the reset was gated on a native
dialog that never appears.

- `src/components/LessonPage.tsx:613` (unfixed source, commit `7facf1f`):
  the click handler ran `const confirmed = window.confirm(...)` and only
  called `update(resetLesson(state, lesson.id))` inside `if (confirmed)`.
- `window.confirm` is not implemented in jsdom and never surfaces in the
  cloud test browser, so `confirmed` is never true and the reset never runs.
- `resetLesson` itself is correct (`src/lib/progress.tsx:343` — clears
  `completed`, `answers[lessonId]`, `started`, and `last` when it points at
  the lesson; drafts left alone), and the `skipNextRecordStarted` ref guard
  (`LessonPage.tsx:305-309`, consumed by the mount effect) is correct.
  Neither needed changing.
- The same pattern existed on the Progress page:
  `src/components/ProgressPage.tsx:124` (unfixed) also gated its per-lesson
  reset on `window.confirm(...)`.

Why the old test suite missed it: `loadPage()` in
`tools/test-phase-a-jsdom.mjs` stubs `window.confirm` to return `true`, so
the old A6 / A6-progress checks passed in the harness while the real browser
never provides that `true`. The stub masked the bug.

### What jsdom's native `window.confirm` actually does (probe, 2026-12-03)

Probe script (plain jsdom, no stub — `/tmp/probe-confirm.mjs`):

- `window.confirm("...")` returns `undefined` (`typeof: undefined`).
- The virtual console receives `jsdomError: Not implemented: Window's confirm() method`.
- `Boolean(undefined) === false`, so `if (confirmed)` never runs.

That is the whole mechanism: the reset can only ever run when a native
dialog returns true, and no dialog ever surfaces in the test/live browser.
The live evidence matches exactly — clicked twice, no dialog, no change,
and after reload the lesson still showed "Completed ✓", "Lesson mastered",
and both answers "Previously answered correctly".

## 2. New regression tests (Worker A, in `tools/test-phase-a-jsdom.mjs`)

Both are written against the INTENDED two-step in-page behaviour and replace
the harness's confirm stub with jsdom-native behaviour (confirm returns
`undefined`, calls recorded), so they reproduce the live failure instead of
the stub-masked one. Both run unconditionally on every full run.

- **`A6-two-step`** (file line 565, 20 checks) — lesson page, lesson
  `python-loops`, seeded completed + mastered (answers 2 and 3 correct),
  `started: [python-loops]`, `last: python-loops`, draft `"x = 1"`:
  single click alone does NOT reset; no native confirm is ever invoked;
  first click arms (`Click again to confirm` + Cancel); Cancel disarms with
  nothing cleared; second click performs the reset (completed / answers /
  started / last cleared, `last === ""`, draft kept, button back to
  `Mark as completed`, no more `Lesson mastered` pill); the mount effect
  must NOT re-record the lesson (`started` stays empty, `last` stays `""`
  after a 1.5 s settle, no navigation); the reset persists across reload.
- **`A6-progress-two-step`** (file line 1044, 24 checks) — Progress page,
  lesson `python-conditions`, seeded completed + mastered, `started:
  [python-conditions, python-loops]`, `last: python-conditions`,
  draft `"x = 1"`, `python-loops` as the untouched control: same
  expectations (arm-only, never calls native confirm, Cancel disarms,
  second click clears all four fields, row shows `New`, chapter recomputed
  to `Completed 1 / 2`, other lesson still Completed, no re-record while
  staying on the page, reload persistence).

### Worker B's `A6-progress` block — verification verdict: COMPLETE, with gaps closed by the new block

Worker B rewrote the existing `A6-progress` block (file lines 932–1043;
16 checks executed on the passing path, 18 `check()` call sites including
2 else-fallbacks) to the two-step flow. Worker A did NOT overwrite it.
Verified against the intended behaviour, it asserts: reset button exists
and reads `Reset`; first click arms; Cancel appears; arming one lesson
does not arm another; arming clears nothing; no native confirm
(`__confirmCalls === 0`); Cancel disarms and clears nothing; second
arming works; second click clears completed/answers/started/last; other
lesson still Completed; chapter recomputed `Completed 1 / 2`; button back
to `Reset`; row shows `New`. Genuinely missing from it, now covered ONLY by
the new `A6-progress-two-step` block: (a) the native-confirm-override
proof of the live mechanism (B's block still runs under the stub that
returns true); (b) a completed+mastered seed (B's seeds answers `{0}`,
so the row reads `Completed`, never `Mastered`); (c) draft preservation;
(d) the settle/no-re-record check; (e) reload persistence; (f) running
unconditionally rather than behind the `A6-progress` filter. **ProgressPage
reset coverage is complete; nothing is still missing.** Final check:
`grep -rn "window.confirm(" src/` returns nothing — the only remaining
mentions are comments in `LessonPage.tsx:306` and `ProgressPage.tsx:28`.

## 3. Reproduction: run against UNFIXED code — 70 PASS / 46 FAIL (exit 1)

The work tree's `src/` was already fixed by sibling workers before this
run could execute, so the unfixed run was done in a scratch clone at the
pristine Phase A source commit `7facf1f` (`/tmp/pymath-unfixed`, public
repo `ishadarinag3-png/Muse-pymath`, `source-reconstruction` branch),
which still has `window.confirm` at `LessonPage.tsx:613` and
`ProgressPage.tsx:124`, with the current test file copied in verbatim.
Full log: `work-reset-wA-unfixed.log`.

Command: `node tools/test-phase-a-jsdom.mjs` (builds with `PYMATH_BASE=/`).

```
RESULT: 70 PASS / 46 FAIL
```

All 46 failures are the two-step checks — 8 in `A6` (B's block), 14 in
`A6-two-step`, 8 in `A6-progress` (B's block), 16 in
`A6-progress-two-step`. Every pre-existing check still passed, including
the old stub-masked reset checks that pass only because the stub returns
true. The failures show both faces of the bug:

- Under the native override (`A6-two-step`, `A6-progress-two-step`): the
  click calls `window.confirm` once (`native confirm calls: 1`), nothing
  arms, no Cancel appears, and the state is byte-for-byte intact after
  both clicks — `completed: ["python-loops"]`, both answers still correct,
  `started: ["python-loops"]`, `last: "python-loops"` — and still intact
  after reload. That is the live failure, reproduced exactly.
- Under the stub (`A6`, `A6-progress`): the first click resets immediately
  (`confirm calls: 1`, `completed: []`, `last: ""`), so "arming alone
  clears nothing" fails — proving the old tests could only pass because
  the stub supplied the `true` a real browser never does.

Exact failure list (46, from `work-reset-wA-unfixed.log`):

```
- A6 first click arms the reset ('Click again to confirm')
- A6 Cancel option appears once armed
- A6 arming alone clears nothing — {"ui":"en","reading":"both","theme":"light","last":"","started":["python-conditions"],"bookmarked":[],"answers":{},"drafts":{"python-loops":"x = 1"},"coding":[],"projects":[],"completed":[]}
- A6 reset uses no native confirm dialog — confirm calls: 1
- A6 Cancel disarms (label back to Reset progress) — no Cancel button found
- A6 Cancel clears nothing — no Cancel button found
- A6 second arming works after Cancel
- A6 reset still uses no native confirm dialog — confirm calls: 2
- A6-two-step clicking reset never invokes a native window.confirm dialog — native confirm calls: 1
- A6-two-step first click arms the button ('Click again to confirm') — buttons now: ["Skip to content","","Search lessons…","","Bookmark","Completed ✓","Hide explanation","Previous step","Next step","Check answer","Check answer","Check answer","Check answer","Reset progress for this lesson",""]
- A6-two-step an armed reset offers a Cancel option
- A6-two-step Cancel returns the button to 'Reset progress for this lesson' — no Cancel button to click
- A6-two-step Cancel leaves completed/answers/started/last intact — no Cancel button to click
- A6-two-step second arming shows 'Click again to confirm' again — no armed confirm button after re-clicking reset
- A6-two-step second click performs the reset (completed/answers/started/last cleared) — {"ui":"en","reading":"both","theme":"light","last":"python-loops","started":["python-loops"],"bookmarked":[],"answers":{"python-loops":{"2":{"correct":true,"attempts":1},"3":{"correct":true,"attempts":1}}},"drafts":{"python-loops":"x = 1"},"coding":[],"projects":[],"completed":["python-loops"]}
- A6-two-step reset clears last to empty (it pointed at this lesson) — "python-loops"
- A6-two-step lesson button is back to 'Mark as completed' after reset
- A6-two-step Assessment pill no longer reads 'Lesson mastered' after reset
- A6-two-step mount effect does NOT re-record the lesson (started stays empty, last stays '') — {"started":["python-loops"],"last":"python-loops"}
- A6-two-step reset persists across reload (completed still cleared) — ["python-loops"]
- A6-two-step reset persists across reload (answers still cleared) — {"python-loops":{"2":{"correct":true,"attempts":1},"3":{"correct":true,"attempts":1}}}
- A6-two-step lesson still shows 'Mark as completed' after reload
- A6-progress first click arms the reset ('Click again to confirm')
- A6-progress Cancel option appears once armed
- A6-progress arming alone clears nothing — {"ui":"en","reading":"both","theme":"light","last":"","started":["python-loops"],"bookmarked":[],"answers":{},"drafts":{},"coding":[],"projects":[],"completed":["python-loops"]}
- A6-progress reset uses no native confirm dialog — confirm calls: 1
- A6-progress Cancel disarms (label back to Reset) — no Cancel button found
- A6-progress Cancel clears nothing — no Cancel button found
- A6-progress second arming works after Cancel
- A6-progress reset still uses no native confirm dialog — confirm calls: 3
- A6-progress-two-step clicking reset never invokes a native window.confirm dialog — native confirm calls: 1
- A6-progress-two-step first click arms the button ('Click again to confirm') — button text: "Reset"
- A6-progress-two-step an armed reset offers a Cancel option
- A6-progress-two-step Cancel returns the button to 'Reset' — no Cancel button to click
- A6-progress-two-step Cancel leaves completed/answers/started/last intact — no Cancel button to click
- A6-progress-two-step second arming shows 'Click again to confirm' again
- A6-progress-two-step second click performs the reset (completed/answers/started/last cleared) — {"ui":"en","reading":"both","theme":"light","last":"python-conditions","started":["python-conditions","python-loops"],"bookmarked":[],"answers":{"python-conditions":{"2":{"correct":true,"attempts":1},"3":{"correct":true,"attempts":1}}},"drafts":{"python-conditions":"x = 1"},"coding":[],"projects":[],"completed":["python-conditions","python-loops"]}
- A6-progress-two-step reset clears last to empty (it pointed at this lesson) — "python-conditions"
- A6-progress-two-step chapter recomputed to Completed 1 / 2
- A6-progress-two-step reset still never invoked a native window.confirm dialog — native confirm calls: 3
- A6-progress-two-step reset lesson row shows New again
- A6-progress-two-step no re-record while staying on the page (started keeps only the other lesson, last stays '') — {"started":["python-conditions","python-loops"],"last":"python-conditions"}
- A6-progress-two-step reset persists across reload (completed still cleared) — ["python-conditions","python-loops"]
- A6-progress-two-step reset persists across reload (answers still cleared) — {"python-conditions":{"2":{"correct":true,"attempts":1},"3":{"correct":true,"attempts":1}}}
- A6-progress-two-step reset persists across reload (started/last still cleared for this lesson) — {"started":["python-conditions","python-loops"],"last":"python-conditions"}
- A6-progress-two-step lesson row still shows New after reload
```

Note: the fix landed in the work tree while this reproduction was being set
up (sibling workers). The fixed code was verified separately below; the
unfixed run above is the true failing reproduction. No different mechanism
showed up — `window.confirm` was the cause on both pages, as suspected.

## 4. Verification: run against FIXED code — 116 PASS / 0 FAIL (exit 0)

Command: `node tools/test-phase-a-jsdom.mjs` in the work tree, after
confirming port 8903 free and `dist-phase-a-test/404.html` present (the
earlier run had crashed with `ENOENT .../dist-phase-a-test/404.html`
because a sibling's concurrent vite build wiped the shared dir; the final
run needed no rebuild and no retry). Full log: `work-reset-wA-fixed.log`.

```
RESULT: 116 PASS / 0 FAIL
```

The fixed code implements the two-step flow Worker A tested against
(`LessonPage.tsx:312` `resetArmed` state, handler at `:625`;
`ProgressPage.tsx:33` `armedLessonId`, handler at `:135`) with the exact
contract strings `Click again to confirm` and `Cancel`. All 74
two-step-related checks pass (A6 14, A6-two-step 20, A6-progress 16,
A6-progress-two-step 24) plus all 42 pre-existing checks.

## 5. Deliverables

- `tools/test-phase-a-jsdom.mjs` — new `A6-two-step` block (line 565) and
  new `A6-progress-two-step` block (line 1044). B's `A6-progress` block
  (lines 932–1043) untouched. No existing assertion weakened.
- `work-reset-wA.md` — this report.
- `work-reset-wA-unfixed.log` — full 70 PASS / 46 FAIL run (unfixed `7facf1f`).
- `work-reset-wA-fixed.log` — full 116 PASS / 0 FAIL run (fixed work tree).

No live-browser result is claimed anywhere in this report (no live-browser
access in this environment); the live failure is quoted from the
coordinator's evidence and reproduced in jsdom.
