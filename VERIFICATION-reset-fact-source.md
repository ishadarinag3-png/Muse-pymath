# Fact-and-Source Verification — PyMath per-lesson reset fix (Phase A)

**Verifier:** dedicated fact-and-source verifier (not involved in building the fix).
**Date:** 2026-12-03. **Scope:** `~/workspace/your_files/pymath-source/` only.
No `src/` or test edits by the verifier; nothing pushed. No live-browser
result is claimed anywhere in this report (no live-browser access in this
environment).

**Reports under verification:** `work-reset-wA.md` (mechanism + reproduction),
`work-reset-wB.md` (both fixes + verification), `work-reset-wC.md` (Pass 1,
contaminated baseline).

## Verdict: SOURCES PASS — 0 FAIL items

Every factual claim checked below traces to a source the verifier read or
re-ran itself: the pre-fix code in the scratch clone at commit `7facf1f`,
the fixed work tree, the workers' logs, and the verifier's own command runs
(exit codes and counts quoted verbatim). One minor prose slip is recorded
in §7; it does not change any number or conclusion.

---

## 1. Mechanism — the unfixed reset was gated on `window.confirm` on both pages

| Claim | Source checked | Result |
|---|---|---|
| `LessonPage.tsx:613` (unfixed) ran `window.confirm(...)` and only called `update(resetLesson(...))` inside `if (confirmed)` | `/tmp/pymath-unfixed/src/components/LessonPage.tsx:605–625`, `git rev-parse HEAD` = `7facf1fbded59d4ab3606171cc321df9b4b104c5`, `git log` head = `7facf1f PyMath Phase A: progress tracking + completion, logo wired` | **CONFIRMED.** Lines 613–622 show `const confirmed = window.confirm(label("Reset progress for this lesson? This clears your completed mark and answers for this lesson.", "ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰੋ? …"))` and `if (confirmed) { skipNextRecordStarted.current = true; update(resetLesson(state, lesson.id)); }`. |
| `ProgressPage.tsx:124` (unfixed) gated its per-lesson reset on `window.confirm(...)` | `/tmp/pymath-unfixed/src/components/ProgressPage.tsx:118–132` | **CONFIRMED.** Line 124 `window.confirm(label("Reset progress for this lesson? This clears its completed mark and answers.", "ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰਣੀ ਹੈ? …"))` gates `update(resetLesson(state, lesson.id))`. |
| Fixed tree has no `window.confirm` code call in `src/` | `grep -rn "window.confirm" src/` in the work tree | **CONFIRMED.** Exactly two hits, both comments: `LessonPage.tsx:306` and `ProgressPage.tsx:28`, each explaining the replacement. Zero code calls. |
| Fixed LessonPage uses in-app two-step (`resetArmed`, handler ~:625); fixed ProgressPage uses `armedLessonId` (~:33, handler ~:135) | Work-tree `src/components/LessonPage.tsx:306–317, 620–664` and `src/components/ProgressPage.tsx:28–33, 130–164`, read directly | **CONFIRMED.** First click arms (label `Click again to confirm` + Cancel button); second click performs the reset; Cancel disarms. |
| `resetLesson` (`src/lib/progress.tsx:343`) is correct and unchanged | `diff /tmp/pymath-unfixed/src/lib/progress.tsx` vs work tree → **identical**; read lines 335–353 | **CONFIRMED.** Clears `completed`, `answers[lessonId]`, `started`, and `last` when it points at the lesson; drafts are left alone (no `drafts` key in the returned patch). |
| `skipNextRecordStarted` guard correct and unchanged | Work-tree `LessonPage.tsx:300–309` read directly; `diff -u` vs `7facf1f` shows only additions around it (comment + `resetArmed` state), the guard code itself untouched | **CONFIRMED.** Ref declared at :305, consumed once by the mount effect; the reset handler still sets it before `update(...)`. |
| jsdom's native `window.confirm` returns `undefined` and logs `Not implemented` | `/tmp/probe-confirm.mjs` (exists, 800 bytes, 2026-12-02 21:49) read directly | **CONFIRMED.** Script calls `dom.window.confirm(...)` with no stub, captures `jsdomError` on the virtual console, and prints the return value / `Boolean(ret) === false`. This is the mechanism's jsdom half; the live-browser half (no dialog surfaces in the cloud test browser) is quoted from the coordinator's evidence, not independently re-proven here — no live-browser access exists in this environment. |

## 2. Counts — re-run by the verifier

All commands run by the verifier from `~/workspace/your_files/pymath-source/`.

| Check | Command (verifier) | Exit | Count (verifier) | Worker claim | Result |
|---|---|---|---|---|---|
| Typecheck | `npx tsc --noEmit --strict` | 0 | 0 errors | wB: 0; wC: 0 | **CONFIRMED** |
| Build | `npm run build` | 0 | built in 40.75 s (only the pre-existing >500 kB chunk warning) | wB: 0, 13.71 s; wC: 0, 15.10 s | **CONFIRMED** (exit code and warning match; wall time varies with machine load and is not a correctness claim) |
| State tests | `node tools/test-phase-a-state.mjs` | 0 | **44 PASS / 0 FAIL** | wB: 44/0; wC: 44/0 | **CONFIRMED** |
| jsdom suite (fixed tree) | `node tools/test-phase-a-jsdom.mjs` → `/tmp/verifier-jsdom-run.log` | 0 | **116 PASS / 0 FAIL** | wA: 116/0 | **CONFIRMED** |
| jsdom per-block (verifier's run) | `grep ^PASS: /tmp/verifier-jsdom-run.log` | — | A1 1, A1-dash 6, A2 5, A3 5, A4 4, A5 7, A5-lesson-button 7, **A6 14, A6-two-step 20, A6-progress 16, A6-progress-two-step 24**, A7 7 (pre-existing 42 + two-step 74 = 116) | wA: A6 14, A6-two-step 20, A6-progress 16, A6-progress-two-step 24, pre-existing 42 | **CONFIRMED** — identical block counts in `work-reset-wA-fixed.log` |
| Data validation | `node tools/validate-data.mjs` | 0 | **6 PASS**, ALL CHECKS PASSED | wC: 6/0 | **CONFIRMED** |
| Extraction check | `node tools/verify-extraction.mjs --bundle /home/hatch/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | 0 | **29 PASS**, ALL CHECKS PASSED | wC: 29/29 | **CONFIRMED** |
| Unfixed reproduction | `work-reset-wA-unfixed.log` (read, not re-run — the scratch clone is the source) | 1 | **70 PASS / 46 FAIL**, `RESULT: 70 PASS / 46 FAIL` | wA: 70/46 | **CONFIRMED** — `grep -c ^FAIL:` = 46, `grep -c ^PASS:` = 70. Failure breakdown: A6 8, A6-two-step 14, A6-progress 8, A6-progress-two-step 16 = 46, exactly as wA lists. |
| Fixed log | `work-reset-wA-fixed.log` | 0 | **116 PASS / 0 FAIL** (116 `^PASS:`, 0 `^FAIL:`) | wA: 116/0 | **CONFIRMED** |
| wB's mid-point jsdom 92/0 | Arithmetic from the fixed log's block counts | — | 42 pre-existing + 14 A6 + 20 A6-two-step + 16 A6-progress = **92** | wB: 92/0 (83/0 after Fix 1 alone, +9 new A6-progress checks) | **CONFIRMED** — 92 is the fixed total minus the 24 A6-progress-two-step checks added after wB's run; 83 = 42 + 14 + 20 + 7 (old A6-progress), matching wC's run-2 83/0. See §7 for wB's one prose slip ("19" for A6-two-step). |
| wC Pass 1 numbers | Cross-checked against the tree state at the time (LessonPage fixed, ProgressPage not yet fixed) | — | tsc 0, build 0, state 44/0, jsdom run 2 83/0, validate 6/0, extraction 29/29 | wC table | **CONFIRMED as internally consistent** — the 83 total is exactly 42 + 14 + 20 + 7 (old A6-progress, which then expected `__confirmCalls === 1`). wC's own log `/tmp/jsdom-baseline.log` was not re-read; the arithmetic and the mtime evidence (§5) support the table. |
| Built bundle (verifier's own build) | `grep` over `dist/assets/` | — | `LessonPage-CmP7XFXc.js`: `Click again to confirm` ×1, `window.confirm` ×0; main chunk `index-Ck_zeWMg.js`: `window.confirm` ×0 | wC (older build): LessonPage chunk confirm-text ×1, `window.confirm` ×0; main chunk ×1 (then-ProgressPage code) | **CONFIRMED for the current build** — the main-chunk `window.confirm` is now 0 because the ProgressPage fix is in. (Chunk hashes differ from wC's build because the verifier rebuilt.) |

## 3. Scope — every file changed vs the pushed source-reconstruction state (`7facf1f`)

Comparison: `diff -rq` of the work tree against the pristine scratch clone
`/tmp/pymath-unfixed` (HEAD `7facf1f`), plus `git diff HEAD -- tools/test-phase-a-jsdom.mjs`
inside the clone (the test file there was overwritten by wA's copy, so the
git diff is the authoritative view of it).

| File | Change | Verified |
|---|---|---|
| `src/components/LessonPage.tsx` | Two-step reset only: `resetArmed` state + disarm-on-lesson-change effect (lines ~306–317); `window.confirm` gate replaced by arm/second-click handler (lines ~620–664); old confirm-prompt strings removed. `skipNextRecordStarted` guard untouched. | `diff -u` vs `7facf1f` — no other hunks. |
| `src/components/ProgressPage.tsx` | Two-step reset only: `import { useState }`; `armedLessonId` state (~:28–33); `window.confirm` gate replaced by arm/second-click handler (~:130–164); old confirm-prompt strings removed. | `diff -u` vs `7facf1f` — no other hunks. |
| `tools/test-phase-a-jsdom.mjs` | Test-only: A6 rewritten to two-step; A6-progress rewritten to two-step; new `A6-two-step` block (header line 565, 20 checks) and new `A6-progress-two-step` block (header line 1044, 24 checks). `git diff --stat`: 568 insertions, 11 deletions. | `git diff HEAD` in the clone — no other file differs in `tools/`. |
| `src/lib/progress.tsx` (incl. `resetLesson`) | **No change** — byte-identical to `7facf1f`. | `diff` → identical. |
| All other `src/` files | **No change** — `diff -rq` lists only the two files above. | `diff -rq /tmp/pymath-unfixed/src` vs work-tree `src/`. |
| Lesson content / data | **No change** — `validate-data` 6 PASS and `verify-extraction` 29 PASS (both re-run by the verifier, §2). | §2. |
| PNG / binary files | **None added or modified in the fix window.** `find` for files modified 2026-12-02 21:40–22:10 UTC (excluding `node_modules`, `dist*`) returns only the two `src/` files, the test file, and the workers' reports/logs. No `*.png`/`*.jpg`/`*.ico` in that window. | `find -newermt` run by the verifier. (The `public/icon-*.png` files are Phase A logo files from commit `7facf1f` itself, not this fix.) |

Files modified in the fix window, complete list: `src/components/LessonPage.tsx`,
`src/components/ProgressPage.tsx`, `tools/test-phase-a-jsdom.mjs`,
`work-reset-wA.md`, `work-reset-wA-unfixed.log`, `work-reset-wA-fixed.log`,
`work-reset-wB.md`, `work-reset-wC.md`. No other file changed.

## 4. Strings — every new Punjabi string is draft-marked

New Punjabi strings introduced by this fix (both files, each immediately
preceded by `{/* DRAFT Punjabi — owner to confirm */}`):

| String | Location |
|---|---|
| `ਦੁਬਾਰਾ ਕਲਿੱਕ ਕਰਕੇ ਪੁਸ਼ਟੀ ਕਰੋ` ("Click again to confirm") | `LessonPage.tsx:634–636` (comment :634, label :636); `ProgressPage.tsx:143–145` (comment :143, label :145) |
| `ਰੱਦ ਕਰੋ` ("Cancel") | `LessonPage.tsx:647–648` (comment :647, label :648); `ProgressPage.tsx:156–157` (comment :156, label :157) |

Pre-existing reset strings kept and still draft-marked under the same
comments: `Reset progress for this lesson` / `ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰੋ`
(`LessonPage.tsx:634–637`) and `Reset` / `ਮੁੜ ਸੈੱਟ ਕਰੋ`
(`ProgressPage.tsx:143–146`). The old native-confirm prompt strings
(`Reset progress for this lesson? This clears…` / `ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰੋ? …`
and the ProgressPage equivalent) were removed with the `window.confirm`
calls — they were draft-marked in the old code and are gone, not silently
kept. Verified by `grep -nP '[^\x00-\x7F]'` over both files and the
`diff -u` hunks in §3.

## 5. Honesty

- **No live-browser result claimed by any worker.** wA: "No live-browser
  result is claimed anywhere in this report (no live-browser access in this
  environment)". wB: "No live-browser check claimed (no live-browser access
  in this session)". wC: "No live-browser access — no live-browser result is
  claimed anywhere in this report". All three statements were read in the
  reports and are accurate; the live failure itself is quoted from the
  coordinator's evidence and reproduced in jsdom, not re-proven live.
  The verifier likewise claims no live-browser result.
- **Pass 1 "baseline" contamination — disclosed, and confirmed.**
  wC's report states there is "no true pre-fix baseline" because the fix
  landed mid-Pass-1. The verifier confirms the timeline from file mtimes:
  task arrived 2026-12-02 21:48:32 UTC (per wC); `LessonPage.tsx` mtime
  **21:48:53 UTC** (stat, read by the verifier) — ~20 s later;
  `ProgressPage.tsx` mtime 21:53:42 UTC; test file last mtime 21:54:59 UTC
  (wC observed an intermediate 21:49:50 UTC edit during Pass 1).
  wC's Pass 1 numbers are therefore effectively **post-fix numbers for the
  LessonPage reset path**, exactly as wC labels them. The genuine pre-fix
  reproduction is wA's unfixed run (§2), not wC's Pass 1.
- **Unfixed-code 70/46 reproduction ran on a scratch clone at `7facf1f`.**
  `/tmp/pymath-unfixed` exists; `git rev-parse HEAD` =
  `7facf1fbded59d4ab3606171cc321df9b4b104c5`; `git log` head is `7facf1f`;
  the clone still contains `window.confirm` at `LessonPage.tsx:613` and
  `ProgressPage.tsx:124` (§1). `work-reset-wA-unfixed.log` exists
  (16,209 bytes) with header "Building /tmp/pymath-unfixed with
  PYMATH_BASE=/ …", `RESULT: 70 PASS / 46 FAIL`, and the 46 FAIL lines
  break down 8 / 14 / 8 / 16 across A6 / A6-two-step / A6-progress /
  A6-progress-two-step, matching wA's report exactly. The log's failure
  text also shows the mechanism's signature: under the native override,
  `native confirm calls: 1` with state byte-for-byte intact after both
  clicks and after reload.
- **wC's Pass 1 flag is resolved, not outstanding.** wC flagged
  `ProgressPage.tsx:124` as still a real `window.confirm` call at Pass 1
  time and asked the coordinator whether it was in scope. It was fixed
  (§1, §3); the current tree has zero `window.confirm` code calls.
- **wC's jsdom run-1 crash** (`ENOENT …/dist-phase-a-test/404.html`) is
  corroborated by wB's own note of the same concurrent-build collision
  (shared port 8903 and shared `dist-phase-a-test/` dir); both workers
  record it as a race, not a product defect, and both re-ran cleanly.
  The verifier's own jsdom run (§2) completed cleanly with no retry.

## 6. Worker A line-number spot-checks (all confirmed)

- `A6-two-step` header at test-file line 565; `A6-progress-two-step`
  header at line 1044 — both read directly.
- `LessonPage.tsx:312` `resetArmed` state, handler at ~:625 — read
  directly (state :312, `onClick` opens :624).
- `ProgressPage.tsx:33` `armedLessonId`, handler at ~:135 — read directly
  (state :32–33, `onClick` opens :135).
- wA's verdict on wB's `A6-progress` block (16 checks executed on the
  passing path, 18 `check()` call sites incl. 2 else-fallbacks) — the
  range count is 18 `check(` lines at file lines 932–1043, and the fixed
  log shows 16 executed `PASS: A6-progress` lines. **CONFIRMED.**

## 7. Minor observation (not a FAIL)

- **wB prose slip: "all 19 A6-two-step".** wB's verification section says
  "All 14 A6, all 19 A6-two-step (Worker A), and all 16 A6-progress checks
  pass". The `A6-two-step` block executes **20** checks (fixed log and the
  verifier's own run both show 20 `PASS: A6-two-step` lines). wB's own
  total of 92 only adds up with 20 (42 + 14 + 20 + 16 = 92; with 19 it
  would be 91), so the 92/0 result itself is consistent and the "19" is a
  miscount in prose, not a wrong test total. No action needed beyond
  noting it here.

## 8. What was NOT verified

- Live-browser behaviour of the fixed reset buttons (no live-browser
  access in this environment). The jsdom run executes the real built
  bundle and clicks the real buttons; that is the closest available
  check and it passes 116/0, but it is not a live-browser result.
- The live-browser failure itself (button did nothing, no dialog, state
  unchanged after reload) is taken from the coordinator's evidence and
  reproduced in jsdom on unfixed code; it was not re-observed live.

## Sources checked (complete list)

1. `work-reset-wA.md`, `work-reset-wB.md`, `work-reset-wC.md` (read in full).
2. `work-reset-wA-unfixed.log` (16,209 bytes) and `work-reset-wA-fixed.log`
   (7,972 bytes) — PASS/FAIL counts and RESULT lines counted with `grep -c`.
3. `/tmp/pymath-unfixed` scratch clone: `git log`, `git rev-parse HEAD`,
   `src/components/LessonPage.tsx:605–625`, `src/components/ProgressPage.tsx:118–132`,
   `git diff HEAD -- tools/test-phase-a-jsdom.mjs` (568 insertions, 11 deletions).
4. Work tree, read directly: `src/components/LessonPage.tsx:300–317, 620–664`,
   `src/components/ProgressPage.tsx:1, 25–40, 125–170`,
   `src/lib/progress.tsx:335–353`, `tools/test-phase-a-jsdom.mjs:565, 1044`,
   `grep -rn "window.confirm" src/`, `grep -nP '[^\x00-\x7F]'` on both files.
5. `diff -rq` (work tree vs scratch clone) for `src/` and `tools/`; `diff -u`
   for both changed `src/` files; `diff` for `src/lib/progress.tsx` (identical).
6. `/tmp/probe-confirm.mjs` (read in full).
7. Verifier's own runs: `npx tsc --noEmit --strict` (exit 0); `npm run build`
   (exit 0, 40.75 s); `node tools/test-phase-a-state.mjs` (44/0, exit 0);
   `node tools/test-phase-a-jsdom.mjs` → `/tmp/verifier-jsdom-run.log`
   (116/0, exit 0); `node tools/validate-data.mjs` (6 PASS, exit 0);
   `node tools/verify-extraction.mjs --bundle …/index-8bGMETcu.js` (29 PASS,
   exit 0); `grep` over `dist/assets/` (LessonPage chunk confirm-text ×1,
   `window.confirm` ×0; main chunk ×0); `stat` mtimes; `find -newermt`
   for the fix window.
