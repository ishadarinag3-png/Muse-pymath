# Independent review — PyMath two-defect fix (live report (c) + (e))

**Verdict: READY.**

Date: 2026-12-09 (review run ~01:45–01:53 IST). Reviewer: independent, read-only —
no source file was changed by this review except this report. Nothing was
pushed. Phase C was not started. The civil-law site was not touched.

## What was reviewed

- Fix under review: `src/components/LessonPage.tsx` in
  `~/workspace/your_files/pymath-source/`, plus new tests
  `tools/test-defect1-section-label.mjs` and `tools/test-defect2-reset.mjs`,
  plus an oracle update in `tools/test-phase-b-jsdom.mjs`.
- Pre-fix baseline: `src/components/LessonPage.tsx` from GitHub repo
  `ishadarinag3-png/Muse-pymath`, branch `source-reconstruction`, commit
  `8617a0736bd517c62f37a0e96e8d000bb1f6dcce`, fetched with the GitHub
  connector (`get_file_contents`).
- The two live defects (2026-12-08 14:40–14:53 IST check):
  - (c) Dashboard "Stopped in …" named the NEXT section, not the section at
    the top of the page.
  - (e) After a lesson reset the lesson did not scroll to the top and the
    saved position could be resurrected.

## 1. Baseline and scope (minimal change: confirmed)

- Baseline file extracted from the connector result and verified byte-exact:
  `git hash-object` of the extracted file =
  `0c4fe2c5a3dd2d08df53fb1d9a87d9f7c3ac33cc`, matching the blob SHA the
  connector reported for commit `8617a073`.
- Diff baseline → current `LessonPage.tsx`: 61 lines, exactly 2 hunks.
  - Hunk 1 (defect 1): `nearestSectionId()` reference line changed from the
    viewport midpoint (`window.innerHeight / 2`) to the viewport top
    (`getBoundingClientRect().top <= 0`), plus comments. File lines 101–120.
  - Hunk 2 (defect 2): the confirmed-reset handler now, before
    `update(resetLesson(...))`, nulls `lastSavedRef`/`latestRef`, cancels a
    pending trailing save, and scrolls to the top (guarded by
    `restoringRef`, only when `scrollY !== 0`), plus comments.
    File lines 852–880.
- Every other file spot-checked against the same GitHub commit is
  byte-identical: `src/lib/progress.tsx`, `src/components/Dashboard.tsx`,
  `package.json`, `tools/test-phase-b-regression.mjs`,
  `tools/test-phase-b-state.mjs`, `tools/test-phase-a-jsdom.mjs`,
  `tools/test-phase-a-state.mjs`.
- One further file differs, legitimately: `tools/test-phase-b-jsdom.mjs`,
  28 diff lines in a single hunk (lines 399–411). Its section oracle
  encoded the OLD midpoint rule (`<= innerHeight / 2`); it now encodes the
  corrected top rule (`<= 0`). This is a companion expectation update, not
  a weakening — the old expectation *was* the defect, and the independent
  reproduction is provided by the new defect-1 test, whose geometry the old
  oracle's geometry (800 px sections, 800 px viewport) could never catch.
- No lesson content, no legal text, no section ids, no storage key, no
  migration behaviour was changed. `src/lib/progress.tsx` is identical to
  baseline, so `recordPosition` / `positionFor` / `resetLesson` /
  `sanitizePositions` are untouched.

## 2. Defect 1 fix — correctness (checked, not a defect)

`src/components/LessonPage.tsx:114-120`. `nearestSectionId()` iterates
`SECTION_IDS` in render order and keeps the last id whose element top is
`<= 0` — i.e. the section containing the saved scroll position, the section
the restore lands on. The old midpoint rule named the next section whenever
the section at the top was shorter than half the viewport, which is exactly
the live symptom.

- Verified the comment's load-bearing claim independently: `position:sticky`
  occurs 0 times in `src/styles/index.css` and `src/styles/math.css`;
  `.topbar` carries no `position` property (in-flow, `display:flex` only);
  the 3 `position:fixed` occurrences are `.skip-link`, `.sidebar` and the
  mobile `.nav-overlay` — none overlays the reader viewport top. No header
  offset is needed. Correct.
- Verified `nearestSectionId` has exactly one production caller: the
  auto-save `onScroll` (`LessonPage.tsx:543`). The Dashboard renders the
  stored section verbatim (`Dashboard.tsx`, `SECTION_LABELS` +
  `positionFor(state, state.last)`), so fixing the saved value fixes the
  line. The date rendering is untouched and was already correct.
- Edge cases: missing sections are skipped (`getElementById` null);
  `revision` is an `<h3>` inside Connection to AI and is only named once
  scrolled into; at the very top (no section started) the result is
  `"top"`, which the Dashboard renders as "Top of the lesson"; at the very
  bottom the result is the last section whose top has passed, which is the
  section at the top. All consistent with the rule.
- No other live code still uses the midpoint rule: remaining "midpoint"
  mentions in `src/` are comments describing the old rule, or unrelated
  code (`Diagram.tsx` geometry, `MathLab.tsx` slider midpoint).

## 3. Defect 2 fix — correctness (checked, not a defect)

`src/components/LessonPage.tsx:852-880`. The reset handler now clears the
auto-save refs, cancels the pending trailing save, and scrolls to the top
*before* `update(resetLesson(...))` flushes.

- The three resurrection paths named in the test file are all real and all
  closed by this hunk: (1) a pending trailing timer re-writing
  `latestRef` — cancelled; (2) a scroll event after the reset re-saving
  the bottom position — the view is already at the top, so a layout
  shrink cannot clamp `scrollY` to a bottom value, and the reset's own
  scroll is swallowed by the Phase B `restoringRef` guard; (3) the
  unmount/pagehide flush — a no-op once `latestRef` is null.
- `resetLesson` itself (`progress.tsx`, unchanged) already deleted
  `positions[lessonId]` from state; the defect was purely the in-memory
  refs/timer/scroll in `LessonPage.tsx`, which this hunk addresses.
- `restoringRef` is set only when `scrollY !== 0`, so a reset performed at
  the top cannot swallow the learner's next real scroll. The flag is
  consumed by the first scroll event after the reset scroll, exactly like
  the pre-existing restore path.
- The auto-save effect does not re-run on the reset's state update (its
  deps are `[lesson.id, update]`), so nothing re-populates the cleared
  refs except a genuine later user scroll — which the defect-2 test
  verifies still saves (D2b final check).
- Dashboard consequence verified by reading `Dashboard.tsx`: the "Stopped
  in" line renders only when `positionFor(state, state.last)` exists; after
  the reset the position is deleted and `last` is cleared, so the line is
  gone — including after a fresh load re-records `last` (no position, so
  still no line).

## 4. Test quality — do the new tests reproduce the defects?

### Defect 1 — `tools/test-defect1-section-label.mjs` (474 lines): yes

- Real bundle built with vite, served locally, executed in jsdom with a
  real `scrollTo` stub that moves the position and dispatches a scroll
  event asynchronously; the test never dispatches scroll events itself.
- Fake geometry reproduces the live defect exactly: 300 px sections,
  1000 px viewport (midpoint 500), sections starting 600 px down the
  document, so with any section at the top the midpoint falls 200 px
  inside the NEXT section.
- Would it have failed pre-fix? Verified independently by simulating both
  rules against the test's geometry (pure arithmetic, no repo interaction):
  - D1a worked at top (y=1200): OLD `try-python` — FAIL; NEW `worked`.
  - D1b try-python at top (y=1500): OLD `practice` — FAIL; NEW `try-python`.
  - D1c practice at top (y=1800): OLD `assessment` — FAIL; NEW `practice`.
  - D1d assessment at top (y=2100): OLD `connection-ai` — FAIL; NEW `assessment`.
  - D1e top of lesson (y=0): OLD `top` (control, passes pre-fix); NEW `top`.
  - D1f 100 px into worked (y=1300): OLD `practice` — FAIL; NEW `worked`.
  - 5 of 6 scenarios fail under the old rule; the control passes under
    both. D1g (Dashboard line + date) follows D1d and fails pre-fix on its
    negative check. The test genuinely reproduces the defect.
- Coverage: section at top (D1a–D1d), 100 px into a section (D1f), top of
  lesson (D1e), Dashboard line naming the stopped section, Dashboard NOT
  naming the next section, and the last-activity date (D1g). All required
  edge cases are covered.

### Defect 2 — `tools/test-defect2-reset.mjs` (733 lines): yes

- Same real-bundle/jsdom approach, plus a `__setScrollHeight` helper
  modelling the browser clamping `scrollY` when the document shrinks
  (the dispatch inside it is the browser's clamp behaviour, not the test
  faking an app scroll).
- Would it have failed pre-fix? Established from the diff: the old handler
  contained no `scrollTo` and no ref/timer clearing, so D1(a)/D2a(a)/D2b(a)
  (view at top) fail outright; the trailing-timer path (D2a) and the
  clamp re-save path (D2b) are the exact mechanisms the old code left
  open — the test's D2a sleeps past the trailing window and D2b shrinks
  the page after the reset, so both resurrection checks fail pre-fix.
- Coverage: plain reset (live #1) incl. Cancel path; trailing-save
  resurrection (D2a); completed+mastered reset (live #2) incl. answers /
  completed / `last` / `started` cleared, other lesson's position and
  answers untouched, Dashboard shows no "Stopped in" line, fresh load
  opens at the top with no resurrection (even after `last` is re-recorded
  on mount), and scrolling after a reset still saves (guards against the
  fix over-suppressing saves). All required edge cases are covered.

## 5. Independent test runs (evidence)

All suites re-run by the reviewer from the current local source, in one
pass, total wall time ~264 s. Typecheck first:

| Command | Result |
|---|---|
| `npx tsc --noEmit --strict` | exit 0 |
| `node tools/test-defect1-section-label.mjs` | **20 PASS / 0 FAIL**, exit 0 |
| `node tools/test-defect2-reset.mjs` | **35 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-b-regression.mjs` | **16 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-b-jsdom.mjs` | **38 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-jsdom.mjs` | **116 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL**, exit 0 |

Total: **311 PASS / 0 FAIL**. The regression counts match the previously
recorded green counts (Phase B 16/38/42, Phase A 116/44), so no existing
behaviour regressed. The defect-test counts (20, 35) match the fix team's
reported counts and were reproduced here, not taken on trust. A full
production build was not re-run; each jsdom-family suite builds the bundle
itself with vite as part of its run (7 successful builds in this pass).

## 6. No weakening (checked, not a defect)

- `grep -rn "new Function\|eval(" src/` — no matches in production code.
  (`vm.SourceTextModule` appears in the new test files, the same harness
  pattern the pre-existing `test-phase-b-regression.mjs` already uses;
  test-only, never shipped.)
- Storage key unchanged: `STORAGE_KEY = "py-math-academy.v1"`
  (`progress.tsx:56`); `sanitizePositions` and the migration behaviour are
  untouched (file identical to baseline).
- No `dangerouslySetInnerHTML`, no auth/session change, no new dependency
  (`package.json` identical to baseline).

## 7. Out-of-scope item investigated (not a defect of this fix)

- **Phase A button note** (live report (f)): after mastering, the lesson
  button still reads "Mark as completed" while the Dashboard counts the
  lesson completed. Root cause confirmed by reading the code: the button
  reflects the MANUAL mark only — `completed = state.completed.includes(...)`
  (`LessonPage.tsx:328-330`, button at 606–634) — while mastery is derived
  via `masteryCount` and the Assessment pill shows "Lesson mastered".
  This is pre-existing, documented in-code ("D1 fix (reviewer)"), and
  untouched by the diff. Per the brief it was investigated and reported
  only, not fixed. It does not block this fix.

## 8. Defect list

1. **Defect 1 fix** — `src/components/LessonPage.tsx:101-120`. Correct.
   Top-line rule, CSS claim verified, single caller, no stale midpoint
   rule elsewhere. **Not blocking.**
2. **Defect 2 fix** — `src/components/LessonPage.tsx:852-880`. Correct.
   All three resurrection paths closed; `restoringRef` guard conditional
   on an actual scroll; post-reset scrolling still saves. **Not blocking.**
3. **Phase B jsdom oracle update** —
   `tools/test-phase-b-jsdom.mjs:399-411`. Legitimate companion change to
   the corrected rule; independent reproduction exists in the new defect-1
   test. **Not blocking.**
4. **Phase A button note** — `src/components/LessonPage.tsx:328-330,
   606-634`. Pre-existing cosmetic inconsistency, out of scope, unchanged.
   **Not blocking.**
5. **Reset-at-top path has no dedicated test case** — all defect-2 reset
   scenarios start from the bottom. Reasoning shows it safe (at
   `scrollY === 0` no scroll event can fire from a shrink, `latestRef` is
   null so the flush is a no-op), but it is not locked in by a test.
   **Not blocking.**

## 9. Non-blocking nits

1. **D1d geometry differs from live.** In the live browser the Assessment
   section was tall enough that the viewport midpoint stayed inside it, so
   live D1d passed by luck; in the defect-1 test's 300 px-section geometry
   the old code fails D1d too. Harmless — the test validates the new rule —
   but the file's header comment could note the difference so a future
   reader does not think the live report was wrong.
2. **One-scroll swallow window on reset.** The reset's `scrollTo(0)` sets
   `restoringRef`, consumed by the first scroll event after it. If the
   learner scrolled in that single event-loop turn, that one scroll event
   would be skipped (not saved). Worst case is a single unsaved scroll
   with no position resurrected — and the same characteristic already
   exists on the pre-existing restore path. Not introduced by this fix;
   no action required.

## Verdict

**READY.** The fix is minimal (two hunks in one file, plus a matching test
oracle update), both defects are genuinely reproduced by the new tests
(verified independently, including a pre-fix simulation of the old rule),
all 311 checks across the seven suites pass on re-run here with exit 0,
typecheck passes, and no regression, security, storage, or content risk
was found. The Phase A button note remains open as a separate, out-of-scope
item for a later owner decision.
