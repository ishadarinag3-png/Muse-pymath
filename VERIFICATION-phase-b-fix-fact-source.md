# PyMath Academy — Phase B Live-Defect Fix: Fact-and-Source Verification (FINAL)

**Date:** 2026-12-05 · **Verifier:** dedicated fact-and-source verifier (final; no code changes, no push)
**Scope:** the LIVE defect fix for Phase B (auto-save + exact-position restore). The defect was confirmed twice live on 2026-12-05 ~09:01 and ~09:03 IST (cloud browser Environment 1): scroll to Worked example in the Addition lesson, wait 5 s, leave via Dashboard, Continue returns to the TOP, Dashboard shows no stopped section/date. This report supersedes the interim SOURCES FAIL (fix had not landed); the fix has now landed and every claim below was checked by direct read or by re-running the exact command.

## Verdict: SOURCES PASS

Every factual claim in Worker 1's root-cause report (`PHASE-B-FIX-W1-ROOTCAUSE.md`) and Worker 2's fix report (`PHASE-B-FIX-W2-REPORT.md`) that could be checked was confirmed — including by independent reproduction: the regression test **fails 14/2, exit 1, on reconstructed pre-fix code** and **passes 16/0, exit 0, on the fixed code**, both run by this verifier. All verification counts were re-run by this verifier and match. **No FAIL items stand.**

**Two qualifications, stated plainly (not FAIL items):**
1. **The reviewer's final verdict is still pending.** `REVIEW-phase-b-fix.md` exists but is explicitly INTERIM — "PENDING — no verdict yet", final verdict section empty. Neither worker report claims a reviewer verdict, so nothing checked depends on it, but the coordinator must re-invoke the reviewer for a final READY / NOT READY before any push.
2. **The live defect is NOT fully explained by this fix.** This fix addresses only the confirmed restore half. The live Dashboard symptom (no stopped section/date at all) requires a save failure Worker 1 could not reproduce; the leading hypothesis (stale pre-Phase-B build in the tester's browser) is explicitly unconfirmed in both worker reports. A live re-check in a fresh browser profile, with `localStorage["py-math-academy.v1"]` read after scrolling, is still required — and only the main agent runs the live check. This verifier makes no live-browser claim.

## FAIL items (numbered)

_None. All six interim FAIL items (F1–F6) are resolved: both worker reports, the regression test, and the fix in `src/components/LessonPage.tsx` now exist; the pre-fix failure was reproduced by this verifier; no fix push is claimed (sync records still show source `64f99f50…`, main `ac342a23…`)._

## 1. Method

Working directory: `~/workspace/your_files/pymath-source/`. No source file was modified by this verifier. The jsdom suites and the regression test were run from byte-identical copies in `/tmp/factsrc2/` with only port/outDir substitutions (regression 8907→8917, phase-b jsdom 8904→8914, phase-a jsdom 8903→8913), verified identical by `diff -r` except those substitutions — because port 8907 was already in use during this session (another agent was running the regression test concurrently), confirming the documented collision risk. The build was run to a `/tmp` outDir so as not to disturb `dist/`. For the pre-fix run, a second copy in `/tmp/prefix/` had the restore effect (fixed lines 412–465) replaced with the pre-fix effect quoted verbatim in W1 §2a and the `onScroll` flag guard removed (port 8927); the `restoringRef` declaration was left in place but never set, so it is behaviourally inert. All other commands were run directly in the source tree.

## 2. Worker 1 root-cause claims — checked

| # | Claim (W1) | Source checked | Result |
|---|---|---|---|
| 1 | Restore ran exactly once, one rAF, clamped `y` against first-frame `scrollHeight`, never retried (`LessonPage.tsx:388-408` pre-fix) | Pre-fix code quoted in W1 §2a matches the interim verifier's §4 record of the pre-fix effect (`:395-409`: hash guard, `restoredRef` guard, `positionFor`, rAF + clamped `scrollTo`); reconstructed verbatim in `/tmp/prefix/` and reproduced the failure (§4) | **CONFIRMED** (line-range note N2 below) |
| 2 | Clamped restore's `scrollTo` fires a scroll event the auto-save treats as a user scroll; `onScroll` at `:465` calls `saveThrottled({section: nearestSectionId(), y: window.scrollY})`; save path via `recordPosition` (`progress.tsx:383`) and provider save-on-change (`:456-460`) | `progress.tsx:383` `export function recordPosition`, `:399` `positionFor`, `:458` `localStorage.setItem(STORAGE_KEY, ...)` inside the save-on-change effect (`:456-460`) — all read directly. The overwrite itself was reproduced: pre-fix run stored `{"addition":{"section":"revision","y":100,...}}` (§4) | **CONFIRMED** (line note N3) |
| 3 | Existing jsdom suite cannot catch this: `scrollHeight` stubbed to constant 10000, `scrollTo` stub records calls but dispatches no scroll event; manual dispatch at ~:433 | `tools/test-phase-b-jsdom.mjs:93` `FAKE_SCROLL_HEIGHT = 10000`, `:251-255` scrollHeight stub, `:256-269` scrollTo stub (records calls, sets `__scrollY`, no `dispatchEvent`), `:433` `window.dispatchEvent(new window.Event("scroll"))` — all read directly | **CONFIRMED** (line note N1) |
| 4 | Live chunk is Phase B code, not stale (fetched live `LessonPage-DeKQ_B5m.js` 2026-12-05 03:38 UTC; local dist identical) | Interim verifier's §3 direct fetch (same URL, same findings: `SECTION_IDS`, `ke()` nearest-section helper, restore effect with rAF + clamp, auto-save effect with 1000 ms throttle) + this verifier's sync-record check (§6: no push since, so the live chunk is unchanged) | **CONFIRMED** (via the interim verifier's direct fetch, re-corroborated by unchanged sync heads) |
| 5 | No container scrolls instead of the window (CSS: no `overflow` on html/body/`#root`/`.workspace`/`.main-content`; only `overflow-y:auto` is fixed `.sidebar`) | `dist/assets/index-BDXvuXof.css` read directly: `.app-shell{min-height:100vh}`, `.workspace{margin-left:var(--sidebar-width);min-width:0}`, `.main-content{max-width:1440px;margin:0 auto;...}`, `body{margin:0;min-width:280px}`; full overflow inventory: the only `overflow-y:auto` is `.sidebar{position:fixed;...;overflow-y:auto;...}`; other overflows are inner components (`.equation` overflow-x:auto, `.terminal` overflow:auto, etc.), none a lesson-page scroll container | **CONFIRMED** |
| 6 | `nearestSectionId()` cannot throw on a missing section (`LessonPage.tsx:101-109`, `if (!el) continue`); Addition lesson (`lessons-math.ts:210`, id `"addition"`) has NO `simpleExplanation`, so 8 of 9 section ids exist | `src/data/lessons-math.ts:210` `"id": "addition"`; `grep -c simpleExplanation` on the file = **0**; lesson carries an inline-SVG `visual`; regression test R1 asserts the 8 expected section ids and passes | **CONFIRMED** |
| 7 | KaTeX renders synchronously (no async layout growth except font swap); `Equation` uses `katex.renderToString` via `dangerouslySetInnerHTML` during render | `src/lib/katex.ts:7-13` `renderEquationToString` (`katex.renderToString`, displayMode, throwOnError false); `src/components/math/Equation.tsx:38` `dangerouslySetInnerHTML={{ __html: renderEquationToString(value) }}` | **CONFIRMED** |
| 8 | Full live journey passes under real scroll-event flow (R1) and leaving flush passes (R3); Layout route-change effect does not fight the restore (`Layout.tsx:177-199`); provider/sanitizer/Dashboard read correctly | `Layout.tsx:177-199` read: `hasSavedPosition` skip of `scrollTo(0,0)` for `/lessons/:id` with a saved position, focus to `#main-content` with `preventScroll: true`. `progress.tsx:166-184` `sanitizePositions` keeps known lesson id + non-empty section + finite `y ≥ 0`. `Dashboard.tsx:114-121` (`stopped`, `stoppedSection`, `stoppedDate`), `:211-219` (renders only when all three present), `:72` `SECTION_LABELS`. `LessonPage.tsx:370-372` mount effect sets `last: lesson.id`. R1 11/11 and R3 3/3 pass in **both** my pre-fix and post-fix runs (§4) | **CONFIRMED** |
| 9 | R2 reproduction: seed `{section:"worked", y:1200}`, settling `scrollHeight` 900 / innerHeight 800 → `maxScroll` 100; restore issues one `scrollTo({top:100})`; after settling scrollY stays 100 and stored position becomes `{"addition":{"section":"revision","y":100,...}}` | My own pre-fix run (§4) produced exactly: note `restore scrollTo observed: true, calls: [{"top":100,"behavior":"auto"}]`; FAIL `scrollY: 100, expected ~1200`; FAIL stored `{"addition":{"section":"revision","y":100,"at":1796443341632}}` — same shape as W1's recorded `at:1796442544968` and W2's `at:1796442908204` (timestamps differ, as expected) | **CONFIRMED by independent reproduction** |
| 10 | Honest qualification (§5): restore half confirmed; save half (Dashboard symptom) has no confirmed in-code cause; stale pre-Phase-B build is the leading **unconfirmed** hypothesis, not a finding; missing-evidence check specified (fresh profile + read `localStorage["py-math-academy.v1"]`) | W1 §5 and W2 §5 both state this explicitly and identically; no worker claims the live defect fully explained | **CONFIRMED as stated** — recorded as the standing qualification, not a failure |

## 3. Worker 2 fix claims — checked

| # | Claim (W2) | Source checked | Result |
|---|---|---|---|
| 1 | Only one source file changed: `src/components/LessonPage.tsx` | `find` for files modified 2026-12-05 (excluding `dist*/`, `node_modules`): only `LessonPage.tsx`, `tools/test-phase-b-regression.mjs` (new), and report files (`PHASE-B-FIX-W1-ROOTCAUSE.md`, `PHASE-B-FIX-W2-REPORT.md`, `PHASE-B-FIX-W3-BASELINE.md`, `REVIEW-phase-b-fix.md`, this file). `Layout.tsx`, `Dashboard.tsx`, `progress.tsx` still carry Dec 4 mtimes; `lessons-math.ts`, `katex.ts` Dec 2. No lesson content, parser, or Pyodide file changed; no Phase C work | **CONFIRMED** |
| 2 | Retry loop — restore effect `:412-465`; `doRestore()` `:428`; `schedule()` `:441`; ~100 ms retries up to ~2 s; stops when the learner scrolls | Read directly: effect starts `:412`, ends `:465`; `doRestore` `:428`; takeover stop `:431` (`window.scrollY !== lastRestoreY` → return true); `schedule` `:441`; `timer = window.setTimeout(schedule, 100)` `:453`; 2000 ms budget check in `schedule`; cleanup `:455-461` (stops loop, clears timer, cancels frame, clears flag) | **CONFIRMED** |
| 3 | `restoringRef` — declared `:348`, set before each restore `scrollTo` `:435`, cleared on every exit path (converged `:445`, budget spent `:450`, cleanup `:460`); no-op restore never sets the flag | Read directly: `:348` `const restoringRef = useRef(false);`; `:435` set inside `if (window.scrollY !== y)`; cleared `:445` (via `schedule` when `doRestore()` returns true — covers converged and user-takeover), `:450` (budget), `:460` (cleanup) | **CONFIRMED** |
| 4 | `onScroll` `:521-531` skips restore-caused scrolls | Read directly: `:521` `const onScroll = () => {`, `:527-528` flag check + clear + return, `:531` `saveThrottled({ section: nearestSectionId(), y: window.scrollY })` | **CONFIRMED** |
| 5 | No `document.fonts.ready` re-run (deliberate, smallest change); no change to save path, throttle, flush, provider, sanitizer, Dashboard, Layout, or lesson content; no fix invented for the unconfirmed save-half hypothesis; scratch experiment `/tmp/phase-b-repro.mjs` abandoned, not in tree | `grep` finds no `document.fonts` in `LessonPage.tsx`; §3 item 1 confirms no other file changed; `/tmp/phase-b-repro.mjs` does not exist in the tree | **CONFIRMED** |
| 6 | Regression test before: 14 PASS / 2 FAIL, exit 1; after: 16 PASS / 0 FAIL, exit 0 | Before: my own pre-fix run (§4) — 14/2, exit 1, both R2 assertions failing as W2 quotes. After: my own post-fix run (§4) — 16/0, exit 0. W2's before-run timestamps differ from W1's and mine, as expected for separate runs | **CONFIRMED by independent reproduction** |
| 7 | Full verification counts (§4 of W2 report) | All re-run by this verifier (§5) — every count matches | **CONFIRMED** (see §5) |
| 8 | Honest qualification (§5): fix addresses the confirmed restore half only; live failure NOT fully explained; missing-evidence check restated | Present verbatim in W2 §5, consistent with W1 §5 | **CONFIRMED as stated** |

## 4. Regression test — fail-before / pass-after (both run by this verifier)

| Run | Command | Exit | Result |
|---|---|---|---|
| **Before fix** (reconstructed pre-fix code, `/tmp/prefix/`, port 8927) | `node tools/test-phase-b-regression.mjs` | **1** | **14 PASS / 2 FAIL** — R1 11/11, R3 3/3 pass; both R2 assertions fail: `scrollY: 100, expected ~1200, scrollTo calls: [{"top":100,"behavior":"auto"}]`; stored `{"addition":{"section":"revision","y":100,"at":1796443341632}}` |
| **After fix** (byte-identical copy of fixed source, `/tmp/factsrc2/`, port 8917) | `node tools/test-phase-b-regression.mjs` | **0** | **16 PASS / 0 FAIL** — R1 11/11, R2 2/2, R3 3/3. Note line still shows the first restore `scrollTo({top:100})` while layout settles; the retry then converges to 1200 and the stored position survives |

Test file itself checked: `tools/test-phase-b-regression.mjs` (564 lines, mtime 2026-12-05 03:48): R1 real scroll-event flow (11 checks, `:406-487`), R2 restore vs settling layout (2 checks, `:490-527`, seed `{section:"worked", y:1200}`, settling `maxScroll` 100, assertions on post-settle scrollY ±40 px and stored `y === 1200`), R3 leaving flush (3 checks, `:529-560`); own port 8907 / outDir `dist-phase-b-regression`; `process.exit(fail ? 1 : 0)` at `:564`; `RESULT:` line at `:562`. The R2 "restore ran while settling" observation is logged, not asserted, so the test goes green after a correct fix — as observed.

## 5. Verification counts — all re-run by this verifier

Working directory `~/workspace/your_files/pymath-source/` unless noted.

| # | Command (as run) | Result | W2 claimed |
|---|---|---|---|
| 1 | `./node_modules/.bin/tsc --noEmit --strict` | exit 0, no output | 0 errors |
| 2 | `./node_modules/.bin/vite build --outDir /tmp/pymath-build-check-factsrc2` | exit 0, `✓ built in 13.91s` (only the pre-existing chunk-size warning) | exit 0, 13.49 s (timing variance only — N4) |
| 3 | `node tools/test-phase-b-regression.mjs` (in `/tmp/factsrc2/`, port 8917) | **16 PASS / 0 FAIL**, exit 0 | 16/0, exit 0 |
| 4 | `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL**, exit 0 | 42/0 |
| 5 | `node tools/test-phase-b-jsdom.mjs` (in `/tmp/factsrc2/`, port 8914) | **38 PASS / 0 FAIL**, exit 0 | 38/0 |
| 6 | `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL**, exit 0 | 44/0 |
| 7 | `node tools/test-phase-a-jsdom.mjs` (in `/tmp/factsrc2/`, port 8913) | **116 PASS / 0 FAIL**, exit 0 | 116/0 |
| 8 | `node tools/validate-data.mjs` | **ALL CHECKS PASSED** (160 lessons, 67 modules; all 160 lessons have exactly 4 questions) | ALL CHECKS PASSED |
| 9 | `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | **ALL CHECKS PASSED** — lessons 160 = 160; questions 640 = 640; minutes 2472 = 2472; 0 unexpected diffs across 160 lessons / 67 modules / 2 projects | ALL CHECKS PASSED, 160/67/640/2472 |
| — | `node tools/test-worker-c-fixes.mjs` (baseline, not claimed by W2) | **23 PASS / 0 FAIL**, exit 0 | — |

## 6. Push SHAs / scope status (read directly, not trusted from any report)

- Sync records unchanged since the interim check: source `~/workspace/your_files/pymath-source.muse-github-snapshot-sync.json` — 6 entries, latest `64f99f50950c7262a74f8bb789ee5d548cbcffe3`; main `~/workspace/your_files/pymath-v5/pages-muse-pymath.muse-github-snapshot-sync.json` — 19 entries, latest `ac342a23f823f159e12afbd94b876ccfda201598`. **No fix push exists yet** — W2 states the changed source is "left in place for Worker 3 to push", and no worker claims a push. Nothing to verify on push SHAs; W3's baseline file (`PHASE-B-FIX-W3-BASELINE.md`, 2026-12-05 ~09:15 IST) independently records the same heads and the same "nothing has been pushed" status, and states the Phase B push awaits coordinator go-ahead (W2 fix landed + reviewer READY + fact-source SOURCES PASS).

## 7. Minor notes (not FAIL items — substance confirmed, citation/timing only)

- **N1 — W1 jsdom-stub line citation.** W1 cites the `scrollHeight` stub at "lines ~150-157". The stub code is actually at `tools/test-phase-b-jsdom.mjs:251-255`, with the constant `FAKE_SCROLL_HEIGHT = 10000` at `:93` (the header comment describing the stubs is at `:17-29`). The claim itself — constant 10000 from t=0, stub records calls without dispatching — is correct.
- **N2 — W1 restore-effect line range.** W1 cites `:388-408`; the interim verifier recorded the pre-fix effect itself at `:395-409` (W1's range evidently includes the comment block above it). The quoted code matches the pre-fix effect and reproduces the defect.
- **N3 — W1 `onScroll` / mount-effect line citations are approximate** (`:465`, `:371-378`); the pre-fix file no longer exists to re-check exactly. The current file's `onScroll` body (minus the new flag guard) and mount effect (`:370-372`) are consistent, and the behaviour was confirmed by the pre-fix reproduction run.
- **N4 — Build time.** W2 reports 13.49 s; my run took 13.91 s. Timing variance only; exit code and warning are identical.
- **N5 — W2's before-run exit code.** W2 discloses that its before-run piped stdout through `tail`, masking the exit code in the shell echo, and relies on the RESULT line as evidence. My independent before-run confirms exit 1 directly, so this is not a gap.

## 8. What is still NOT verified (needs the reviewer and the live check)

1. **Reviewer's final verdict** — `REVIEW-phase-b-fix.md` is interim only (see the verdict section above). The reviewer must re-check the landed fix and regression test and issue READY / NOT READY before any push.
2. **Live-browser behaviour after the fix** — never claimable by this verifier; only the main agent runs the live check. The required check (per W1 §5 / W2 §5): re-run the exact live repro in a **fresh browser profile** (or after emptying cache + hard refresh) and, immediately after scrolling to Worked example and waiting 5 s, read `localStorage["py-math-academy.v1"]`. If `positions.addition` is present, the save works live and this restore fix plus a live re-check closes the defect; if absent, the save itself fails live and the cause is environmental (stale build most likely) or in something jsdom cannot model — do not call the live defect fixed on the strength of this restore fix alone.
3. **The live defect's save half** — no confirmed in-code cause exists; the stale-build hypothesis remains unconfirmed. Do not present the restore fix as the whole answer.

## What the coordinator needs next

1. Re-invoke the independent reviewer for a final verdict on the landed fix (`REVIEW-phase-b-fix.md` is still interim/pending).
2. Then the push decision (Worker 3) and the live re-check in a fresh browser profile with the `localStorage` read (§8 item 2) before calling the live defect fixed.
