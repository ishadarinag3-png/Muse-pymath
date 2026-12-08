# PyMath Academy — Phase B Live-Defect Fix: Independent Review (FINAL)

**Date:** 2026-12-05 · **Reviewer:** independent reviewer (final — I did not write the fix and made no changes to the workspace source; the only copy I modified was a scratch reconstruction in `/tmp/phase-b-oldcode`, used solely to verify the regression test fails on pre-fix code)
**Task:** review Worker 2's fix for the live defect (exact-position restore does not work in a real browser, confirmed twice live 2026-12-05 ~09:01 and ~09:03 IST), after Worker 1's root-cause report.
**Reports read:** `PHASE-B-PLAN.md`, `PHASE-B-WORKER-A-REPORT.md`, `REVIEW-phase-b.md` (Phase B review), `PHASE-B-FIX-W1-ROOTCAUSE.md`, `PHASE-B-FIX-W2-REPORT.md`, `PHASE-B-FIX-W3-BASELINE.md`, plus the interim version of this file (pre-fix, no verdict — superseded by this final review).

## Verdict: READY — 0 blocking defects

The fix addresses the confirmed root cause with evidence, is the smallest compatible change (one file), and every suite I re-ran myself passes. The coordinator may proceed to the push step (subject to the user's push approval, as always). **This READY covers the fix in source only.** The live defect is NOT fully explained by this fix — see §7 (honest qualification): the Dashboard save-half symptom has no confirmed in-code cause, and the live re-check in a fresh browser profile is still outstanding before anyone calls the live defect fixed. No live-browser result is claimed in this review.

## 1. Fix addresses the confirmed root cause — and nothing else

Worker 1's confirmed root cause (reproduced in R2): (a) single-shot restore — one `requestAnimationFrame`, clamp against whatever `scrollHeight` was at that first frame, never retry; (b) self-overwrite — the clamped restore's own `scrollTo` fires a scroll event the auto-save treats as a user scroll, persisting the clamped value over the good saved position.

Worker 2's fix, verified by direct read of `src/components/LessonPage.tsx`:

- **(a) Retry until layout settles — restore effect `:412-465`.** `doRestore()` (`:428-440`) recomputes `maxScroll` on every attempt and scrolls to `min(target, maxScroll)`; `schedule()` (`:441-454`) re-runs it every ~100 ms for up to ~2 s until the saved target is reached or the budget is spent. Retrying stops the moment the learner scrolls themselves (`:431`: `lastRestoreY !== null && window.scrollY !== lastRestoreY` → done), so the restore never fights the user. `behavior: "auto"` is unchanged (instant); hash-wins (`:413` early return on any hash) and the once-per-mount `restoredRef` guard (`:414`) are untouched.
- **(b) Restore never overwrites the saved position — `restoringRef`.** Declared `:348`; set just before each restore `scrollTo` (`:435`), and only when the scroll actually moves (`:434` `if (window.scrollY !== y)` — a no-op scrollTo never sets the flag, so a missing scroll event cannot leave it stale). Consumed by the auto-save handler (`:521-531`): when set, the handler clears it and returns without saving. I checked the flag is cleared on **every** exit path: converged (`:445`), budget spent (`:450`), effect cleanup/unmount (`:460`), user-takes-over (via `doRestore` returning `true` at `:431` → the converged branch at `:445`), and consumption by the scroll handler (`:528`). No leaked-flag path found — a leaked flag would silently disable auto-save, and none exists.
- **Smallest compatible change — scope verified, not assumed.** Only one source file changed: `src/components/LessonPage.tsx` (mtime 2026-12-05 03:55). Every other source file predates the fix work (`Layout.tsx`, `Dashboard.tsx`, `src/lib/progress.tsx`, `src/data/types.ts`, all parsers/labs — mtimes 2026-12-04 or earlier). No lesson-content, parser, Pyodide, MathLab, PythonLab, Dashboard, Layout, or provider changes; no Phase C work. The built bundle confirms the fix is what was built: `dist/assets/LessonPage-CtiixAW1.js` (16.31 kB — new hash vs pre-fix `LessonPage-DeKQ_B5m.js`, 15.91 kB) contains the `setTimeout(…, 100)` retry. The deliberate omissions are recorded and reasonable: no `document.fonts.ready` re-run (the 2 s / 100 ms poll covers the confirmed R2 hazard; see O3) and no invented fix for the unconfirmed save-half hypothesis (see §7).

## 2. Regression test — reproduces the live failure, passes with the fix (verified by me both ways)

`tools/test-phase-b-regression.mjs` (Worker 1, unmodified by Worker 2) models what the 38-check jsdom suite stubs away: `window.scrollTo` moves the position **and** dispatches the scroll event asynchronously (coalesced; no event for a no-op scroll), the test never dispatches a scroll event itself, and `scrollHeight` is small while layout settles (900 vs innerHeight 800 → `maxScroll` 100) and becomes 10000 only after the restore's scrollTo is observed.

- **With the fix (my run, direct exit capture): 16 PASS / 0 FAIL, exit 0.** R1 full live journey 11/11 (real scroll to Worked example y=1600, 5 s wait, position in localStorage, Dashboard shows "Worked example · 5 Dec", Continue restores to 1600 ±40 px); R2 2/2 (after settling, scrollY is 1200 ±40 px and the stored position survives); R3 3/3 (leaving flush saves 2400). The R2 log line is itself evidence the retry did the work: the first restore call was still the clamped `{"top":100,"behavior":"auto"}`, and the retry then reached 1200.
- **Against pre-fix behaviour (my own verification, not trusted from Worker 1): 14 PASS / 2 FAIL, exit 1.** I reconstructed the pre-fix code in a scratch copy at `/tmp/phase-b-oldcode` (restored the single-shot rAF restore from W1 §2a, removed `restoringRef` and the `onScroll` flag-consumption block; workspace source untouched) and ran the same test: both R2 assertions fail exactly as Worker 1 recorded — `scrollY: 100, expected ~1200, scrollTo calls: [{"top":100,"behavior":"auto"}]` and stored position overwritten to `{"addition":{"section":"revision","y":100,…}}`. R1 11/11 and R3 3/3 pass on the old code too, so the test fails on the old code **for the real-browser reason** (clamp against unsettled layout + self-overwrite), not by re-asserting already-passing behaviour. The test is a genuine gate.

## 3. Format / code — all re-run by me

| Command (from `~/workspace/your_files/pymath-source/`) | Result |
|---|---|
| `npx tsc --noEmit --strict` | exit 0, zero errors |
| `npm run build` | exit 0, built in 14.16 s (only the pre-existing chunk-size warning) |
| `node tools/test-phase-b-regression.mjs` | **16 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-b-jsdom.mjs` | **38 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-jsdom.mjs` | **116 PASS / 0 FAIL**, exit 0 |
| `node tools/validate-data.mjs` | ALL CHECKS PASSED, exit 0 |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | ALL CHECKS PASSED, exit 0 (see O6 for the bundle caveat) |

Checked by direct read: no `console.*` in `LessonPage.tsx`; no dead code (every new identifier — `restoringRef`, `doRestore`, `schedule`, `stopped`, `finished`, `timer`, `frame`, `lastRestoreY` — is used; no leftover pre-fix restore code); no focus API called by the restore (no focus stealing — Layout's `#main-content` focus with `preventScroll: true` is untouched, `Layout.tsx` unmodified); restore still instant (`behavior: "auto"`); `#practice` deep link still wins (restore returns early on any hash, `:413`; B4 covered in the 38/38 suite); reset still clears the position (`resetLesson` in `progress.tsx` unmodified; B5 covered in the 38/38 suite); Phase A behaviour untouched (state 44/44, jsdom 116/116 — manual completed, Mastered, same localStorage key with lossless migration, per-lesson reset — all green on re-run).

## 4. Bilingual

The fix adds **no user-facing strings at all** — the changed region is comments plus the retry/flag logic; no `label()` call was added or altered. Nothing to translate, nothing to draft-mark. (Dashboard "Stopped in" / section labels are Phase B originals, unchanged.)

## 5. Prerequisites / order

- **Robust to late layout growth within the budget:** yes — every retry recomputes `maxScroll` from the live `scrollHeight`, so growth at any point inside the ~2 s window is picked up (R2 proves the just-after-restore case). KaTeX renders synchronously, so the realistic late growth is webfont swap, which the poll covers.
- **Budget adequate, stops cleanly:** ~2 s / ~100 ms (≈20 attempts) is adequate for the confirmed hazard; the loop stops on convergence, on user takeover, on budget expiry, and on unmount (timer cleared, rAF cancelled, flag cleared — `:455-461`). No runaway timer: `schedule` returns immediately once `stopped || finished`.
- **No dependency on anything not in place:** the fix uses only existing APIs (`requestAnimationFrame`, `setTimeout`, `window.scrollTo`, `positionFor`); no new dependency, no schema change, no new file.

## 6. Originality

The retry loop + restore-flag mechanism is original implementation code written for this fix. No text, figures, diagrams, or code copied from any book; no lesson content reproduced. Nothing in this fix required a source citation.

## 7. Honest qualification — the live defect is NOT fully explained by this fix

This fix addresses **only the confirmed restore half**. The live report's second symptom — the Dashboard showing NO stopped section and NO date at all — requires the *save* to have failed in that live session, and Worker 1 could not reproduce any save-path failure: the full live journey passes end-to-end under real scroll-event flow (R1), the leaving flush passes (R3), and the 38-check suite passes. For the Addition lesson, post-mount layout growth in a real browser is small (synchronous KaTeX, inline SVG, no `<img>`; only font swap), so the clamp alone cannot plausibly pin `y` to ~0 there. **Leading UNCONFIRMED hypothesis for the save half:** the tester's browser ran a stale pre-Phase-B build (cached old `index.html` — one cause explaining both symptoms). "New bundle loads" does not rule this out unless checked in the same browser session/profile as the failing check. **Do not present this restore fix as the whole answer until the missing-evidence check is done:** re-run the exact live repro in a **fresh browser profile** (or after emptying cache + hard refresh) and, immediately after scrolling to Worked example and waiting 5 s, read `localStorage["py-math-academy.v1"]` — if `positions.addition` is present, the save works live and only the restore was broken; if absent, the save itself fails live and the cause is environmental or in something jsdom cannot model.

## Blocking defects

None. **0 defects.**

## Non-blocking observations

- **O1 — Flag-clear race on the budget-spent path (narrow residual of the self-overwrite).** `schedule()` clears `restoringRef` synchronously in the same task as the restore's `scrollTo` (`:445`, `:450`), but the scroll event is dispatched asynchronously afterwards. On the converged path this is harmless — the later save writes the correct target `y`. On the budget-spent path it is a real but narrow hole: if `maxScroll` grew in the final ~100 ms window and that last attempt actually moved the scroll (scrollY was not already at the new clamped `y`), the pending scroll event arrives after the clear and the still-clamped `y` is saved over the good position. Not blocking: it needs layout still growing after ~2 s *and* growth inside the final retry window (outside the confirmed R2 hazard), and the overwritten value is the largest `maxScroll` reached, not the top. Suggested hardening for a later pass: defer the flag clear on the converged/budget-spent paths until the pending scroll event is consumed, with effect cleanup as the backstop — do not change the flag's every-exit-path clearing without that backstop.
- **O2 — StrictMode double-invoke fragility unchanged (dev only; carried from interim O1).** `restoredRef` is set before the rAF is scheduled (`:414`) and cleanup cancels the rAF, so under dev StrictMode the second effect run returns early and the restore never runs. Production builds do not double-invoke, so this does not affect the live site; the fix did not make it worse. Not a gate.
- **O3 — No `document.fonts.ready` re-run (deliberate W2 choice).** A font swap after the 2 s budget still lands short on that visit, but the good position is preserved (subject to O1's corner), so the next visit restores correctly. Acceptable; add only if a slow-font case is ever observed.
- **O4 — First-rAF user-takeover window.** If the learner scrolls between mount and the first `schedule` run, `lastRestoreY` is still `null`, so the restore proceeds once and scrolls them back. Pre-existing behaviour (the old code did the same single scrollTo) in a ~one-frame window. Not a gate.
- **O5 — `pagehide` flush is best-effort (carried from REVIEW-phase-b.md O3).** Unchanged by this fix; close-tab persistence stays on the live checklist.
- **O6 — Extraction verified against the v12 bundle, not the fresh clean-source bundle.** `verify-extraction` passes with the v12 bundle path, as W2 ran it. Per W3 baseline §2, running it against the freshly built clean-source bundle fails on extractor anchors (pre-existing tooling limitation, not a code defect). No lesson content changed in this fix, so this is a tooling caveat, not a fix defect.

## Live-verification checklist (for the main agent — after the pushes)

- [ ] Fresh browser profile (or cache emptied + hard refresh): scroll to Worked example, wait 5 s, read `localStorage["py-math-academy.v1"]` — `positions.addition` present? (the §7 missing-evidence check)
- [ ] Leave via Dashboard, return via Continue — lands at the exact position, not the top; Dashboard shows the stopped section + date
- [ ] Auto-save survives reload; and survives closing/reopening the tab
- [ ] `#practice` deep link still goes to Practice, ignoring the saved position
- [ ] Reset a lesson → returns to top on next visit; other lessons keep their positions
- [ ] Mark as completed / Mastered / dashboard counts / per-lesson reset still work as before
- [ ] Homepage and one lesson page show no regression
- [ ] If anything fails: do not present the restore fix as the whole answer — report the live result with the §7 qualification

## Review method note

All suite counts above are from my own runs in this review (commands + exit codes in §3), including the old-code 14/2 failure reproduced from a scratch reconstruction in `/tmp/phase-b-oldcode` (workspace source untouched). No live-browser result is claimed anywhere in this review. Worker-reported counts were checked against my own runs and matched in every case (regression 16/0, state 42/42, jsdom 38/38, Phase A 44/44 + 116/116, tsc 0, build 0).
