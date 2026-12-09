# PyMath Academy — Independent verification of the round-2 defects fix

**Role:** Worker D — dedicated verifier (did not write the fix or the tests).
**Date:** 2026-12-09 (~03:22–03:45 IST).
**Source:** `~/workspace/your_files/pymath-source/` (clean reconstructed source;
round-1 fix already in it; source head e0834ca6).
**Scope of verification:** Worker C's round-2 fix only. No push, no live browser
check, no Phase C, civil-law site untouched, no `src/` or test file modified by
the verifier — except the temporary, fully-restored reverts described in §1
(the file ends byte-identical to how it was found; sha256 proven twice).

**Method note on the fail-before runs.** No git repository exists in this
working copy (`git log` → "not a git repository"), so the fail-before check was
done by hand as briefed: the fixed `src/components/LessonPage.tsx` was copied
aside, only the two round-2 hunks were reverted (tolerance 77 → 0; the
`isLessonPath` guard in `onScroll` commented out), both new suites were run,
and the fixed file was restored byte-for-byte (diff + sha256 proven). This
cycle was performed twice; the second cycle's logs are the durable record.
A runtime restart mid-verification wiped `/tmp` (including the first cycle's
log files), so all durable logs for this verification live in
`~/workspace/verif-round2-logs/` (13 suite logs, 2 verify-fixes.sh logs,
3 build logs, the saved fixed `LessonPage.tsx` copy, and the sweep script).
The first fail-before cycle's outputs were observed in full in-session and
the second cycle reproduced them exactly (same counts, same failing names).

## Verdict: VERIFIED

All claims confirmed: the two new suites genuinely fail on pre-fix code
(13/19 and 30/34, with exactly the expected failing checks) and pass on fixed
code (19/19 and 34/34); all 597 pre-existing checks still pass; grand total
650/650; `tsc` and `build` exit 0; verify-fixes.sh is 11 PASS / 4 FAIL /
1 MANUAL with all 4 FAILs proven pre-existing (identical output with the fix
reverted); the harness outDir bug is fixed and no other suite has a
build/serve mismatch; the only `src/` change vs round-1 is the two hunks in
`LessonPage.tsx`. No discrepancies found.

---

## 1. Fail-before / pass-after (the critical check)

Revert method (both cycles, identical): `SECTION_TOP_TOLERANCE_PX` 77 → 0
(reproduces the round-1 rule `top <= 0`), and the line
`if (!isLessonPath(window.location.pathname, lessonId)) return;` in `onScroll`
commented out. Nothing else touched. Fixed file saved aside first; after each
revert run the fixed file was restored and proven byte-identical:
`sha256 09557ed52f7b4a7ff31eade6bbcb802a580dafcc7aec0e606d606b810dd93648`,
`diff` empty, 0 revert markers remaining in the file.

### 1.1 `tools/test-defect1-round2-section-label.mjs` — 19 checks

| Run | Result | Exit |
|---|---|---|
| Pre-fix (reverted), cycle 1 | **13 PASS / 6 FAIL** | 1 |
| Pre-fix (reverted), cycle 2 (durable log) | **13 PASS / 6 FAIL** | 1 |
| Post-fix (restored) | **19 PASS / 0 FAIL** | 0 |

Failing pre-fix (identical in both cycles — exactly the 6 Worker B reported):

- R2a "Worked example top=+0.5 (fractional): saved section is \"worked\"" —
  saved `"understand"` (y=1199.5)
- R2b "Try the idea in Python top=+2: saved section is \"try-python\"" —
  saved `"worked"` (y=1498)
- R2c "Assessment top=+8: saved section is \"assessment\"" —
  saved `"practice"` (y=2092)
- R2g (setup) "Assessment top=+8: saved section is \"assessment\"" —
  saved `"practice"` (y=2092)
- R2g "dashboard Continue shows the stopped section (Assessment)" —
  dashboard text: "Stopped in Practice"
- R2g "dashboard does NOT name the previous section (Practice)" —
  dashboard text: "Stopped in Practice"

Passing pre-fix and post-fix (boundary guards + control): R2d top==0, R2e
top==-1, R2f top=+100 → `"understand"`. No check was weakened; the 6
failures are exactly the live failure band (container top +0.5/+2/+8 px).

### 1.2 `tools/test-defect-round2-breadcrumb.mjs` — 34 checks

| Run | Result | Exit |
|---|---|---|
| Pre-fix (reverted), cycle 1 | **30 PASS / 4 FAIL** | 1 |
| Pre-fix (reverted), cycle 2 (durable log) | **30 PASS / 4 FAIL** | 1 |
| Post-fix (restored) | **34 PASS / 0 FAIL** | 0 |

Failing pre-fix (identical in both cycles — exactly the 4 Worker B reported,
all R2-B1):

- R2-B1 "stored section is still \"worked\" after leaving via the breadcrumb"
  — stored: `{"section":"top","y":0,...}`
- R2-B1 "stored y is still 1200 after leaving via the breadcrumb" —
  stored: `{"section":"top","y":0,...}`
- R2-B1 "dashboard Continue shows the stopped section (Worked example)" —
  dashboard text: "Stopped in Top of the lesson"
- R2-B1 "dashboard does NOT read \"Stopped in Top of the lesson\"" —
  dashboard text: "Stopped in Top of the lesson"

The R2-B1 canary ("lesson is still mounted right after the click, pathname
already /") passed in the pre-fix run, confirming the live window the guard
closes. R2-B2 (sidebar leave), R2-B3 (plain breadcrumb leave) and R2-B4
(genuine scroll to the top saves `{top, 0}` and is kept on leaving) passed
pre-fix and post-fix — the guard discriminates exactly as pinned.

**Fail-before verdict: CONFIRMED.** Both suites fail on pre-fix code with
exactly the expected failing checks and pass on fixed code. The tests measure
the fix, not a stale build (see §4).

---

## 2. Full suites, typecheck, build

All 13 `tools/test-*.mjs` suites run sequentially in one sweep after the
restore (durable logs in `~/workspace/verif-round2-logs/`):

| Suite | Result | Exit |
|---|---|---|
| `test-defect1-round2-section-label.mjs` (new, §1.1) | 19 PASS / 0 FAIL | 0 |
| `test-defect-round2-breadcrumb.mjs` (new, §1.2) | 34 PASS / 0 FAIL | 0 |
| `test-defect1-section-label.mjs` (round-1 defect 1) | 20 PASS / 0 FAIL | 0 |
| `test-defect2-reset.mjs` (reset fix (e)) | 35 PASS / 0 FAIL | 0 |
| `test-phase-b-regression.mjs` | 16 PASS / 0 FAIL | 0 |
| `test-phase-b-jsdom.mjs` | 38 PASS / 0 FAIL | 0 |
| `test-phase-b-state.mjs` | 42 PASS / 0 FAIL | 0 |
| `test-phase-a-jsdom.mjs` | 116 PASS / 0 FAIL | 0 |
| `test-phase-a-state.mjs` | 44 PASS / 0 FAIL | 0 |
| `test-graph-parser.mjs` | 152 passed / 0 failed | 0 |
| `test-graphlab-render.mjs` | 29 passed / 0 failed | 0 |
| `test-audit2-wb.mjs` | 82 PASS / 0 FAIL | 0 |
| `test-worker-c-fixes.mjs` | 23 PASS / 0 FAIL | 0 |
| **Pre-existing suites (11)** | **597 PASS / 0 FAIL** | — |
| **Grand total (13 suites)** | **650 PASS / 0 FAIL** | — |

- `npx tsc --noEmit` — **exit 0** (no output).
- `npm run build` — **exit 0** (`✓ built in ~14 s`; chunk-size warning only,
  pre-existing). Rebuilt again after the final restore with the same result.

**Full-suite verdict: CONFIRMED.** The 597 pre-existing checks are all still
green and the grand total is 650/650, matching Worker C's claim exactly.

---

## 3. `tools/verify-fixes.sh` disposition

Run against the fresh `dist/` build, post-fix and with the fix reverted
(rebuild from reverted source, then restore + rebuild):

| Run | Result | Exit |
|---|---|---|
| Post-fix | **11 PASS / 4 FAIL / 1 MANUAL** | 1 |
| Fix reverted | **11 PASS / 4 FAIL / 1 MANUAL** | 1 |

The two logs are identical except for the chunk-hash line (rebuilds produce
new content hashes); `diff` of all check lines shows zero differences. The
4 FAILs are therefore proven pre-existing and not caused by the round-2 fix.

Each FAIL accounted for:

- **05b-p1-3-progress** — bundle heuristic reports `PROJECTS.map` refs: 0.
  The source DOES contain it: `src/components/ProgressPage.tsx:167`
  (`{PROJECTS.map((project) => (`). The check inspects the index chunk;
  the round-2 change is confined to the lazy `LessonPage` chunk, so it
  cannot affect this check. Bundle-heuristic miss, pre-existing.
- **09-p2-4-csp-meta** — no CSP meta tag in `index.html` (0 occurrences).
  Documented in the script's own header as an expected FAIL (P2 item, out
  of scope for the reconstruction). Pre-existing.
- **12-p2-2-sw-manifest** — manifest present, service worker absent.
  Documented in the script's own header as an expected FAIL (P2 item, out
  of scope). Pre-existing.
- **13-p2-3-svg-fills** — 0/92 SVG blocks with `class="svg-bg"` exactly
  once; 230 remaining `fill="#ffffff"` content fills. Documented in the
  script's own header as an expected FAIL (P3 item, out of scope).
  Pre-existing.
- **14 (MANUAL)** — warm-worker heuristic inconclusive (minified
  identifiers changed); needs a live-browser Run. Unchanged by this round.

**verify-fixes.sh verdict: CONFIRMED.** Same 11/4/1 with and without the
fix; no check regressed.

---

## 4. Harness-fix check

The bug: `tools/test-defect1-round2-section-label.mjs` built into
`dist-defect1-test` (old line 161) but served `dist-defect1-round2`
(line 88, `OUT` const), so it always executed a stale pre-fix build.

- **Line 161 now reads** `vite build --outDir dist-defect1-round2`,
  matching the served directory `dist-defect1-round2` (line 88). **Fixed.**
- **No other test file has a build/serve mismatch.** Grep of every
  `tools/test-*.mjs` for build `--outDir` vs served `OUT`:
  - `test-defect1-round2-section-label.mjs`: build `dist-defect1-round2` =
    serve `dist-defect1-round2` ✓
  - `test-defect-round2-breadcrumb.mjs`: build `dist-defect1-test` =
    serve `dist-defect1-test` ✓
  - `test-defect1-section-label.mjs`: build `dist-defect1-test` =
    serve `dist-defect1-test` ✓
  - `test-defect2-reset.mjs`: `dist-defect2-reset` = `dist-defect2-reset` ✓
  - `test-graphlab-render.mjs`: `dist-graphlab-test` = `dist-graphlab-test` ✓
  - `test-phase-a-jsdom.mjs`: `dist-phase-a-test` = `dist-phase-a-test` ✓
  - `test-phase-b-jsdom.mjs`: `dist-phase-b-test` = `dist-phase-b-test` ✓
  - `test-phase-b-regression.mjs`: `dist-phase-b-regression` =
    `dist-phase-b-regression` ✓
  - State-only suites (`test-graph-parser`, `test-phase-a-state`,
    `test-phase-b-state`, `test-worker-c-fixes`, `test-audit2-wb`) build
    nothing and serve nothing — no mismatch possible.
  - (Note: the breadcrumb suite and the round-1 label suite both use
    `dist-defect1-test`; they run sequentially, so there is no collision.
    The round-2 label suite now uses its own `dist-defect1-round2`.)
- **No test logic changed by the harness fix.** The only difference vs
  Worker B's file is the one outDir string on line 161 (mtime
  2026-12-08 21:51, the coordinator's repair). The test cases match Worker
  B's specification exactly: R2a +0.5, R2b +2, R2c +8, R2d 0, R2e −1,
  R2f +100 (control), R2g Dashboard — same geometries, same expected
  sections, same check names as in `ROUND2-ROOTCAUSE.md` §1.5 and
  `DEFECTS-FIX-ROUND2-REPORT.md` §3.1. (No git history exists to diff
  against, so this is a case-by-case comparison against the written spec,
  not a mechanical diff — stated honestly.)
- **Independent confirmation the harness fix works:** the fail-before runs
  in §1 were executed through the repaired test file itself — it failed
  13/19 on reverted source and passed 19/19 on fixed source. A stale-build
  harness could not produce that flip.

**Harness-fix verdict: CONFIRMED.**

---

## 5. Scope check

- **Only `src/components/LessonPage.tsx` changed in `src/` vs round-1.**
  It is the only file under `src/` with a Dec-8 mtime after the round-1
  work (2026-12-08 21:42); every other `src/` file is Dec 2 or Dec 4.
  `Layout.tsx`, `Dashboard.tsx`, `src/lib/progress.tsx` untouched
  (mtimes Dec 4 11:52–11:58).
- **The two hunks are the only round-2 changes in that file**, as read:
  (1) `SECTION_TOP_TOLERANCE_PX = 77` (line 131) and
  `top <= SECTION_TOP_TOLERANCE_PX` in `nearestSectionId()` (lines
  101–141, with the rewritten comment documenting the derivation);
  (2) the `isLessonPath()` helper (lines 143–169) and the `onScroll`
  early return `if (!isLessonPath(window.location.pathname, lessonId))
  return;` (line 601). No other functional code in the file differs from
  the round-1 description in `REVIEW-defects-fix.md` /
  `ROUND2-ROOTCAUSE.md`.
- **Reset code untouched.** Reset handler (now lines ~925–940, shifted by
  the added comment/helper lines): clears `lastSavedRef`/`latestRef`,
  cancels the trailing save, scrolls to top before
  `update(resetLesson(state, lesson.id))` — the round-1 sequence, intact.
  The 35-check reset suite passes 35/35 (§2).
- **Restore code untouched.** Restore-on-mount effect (now lines ~451+):
  retry-until-settled with the `restoringRef` guard — the round-1
  mechanism, intact. Round-1 defect-1 (20/20) and phase-b regression
  (16/16) suites pass.
- **"Continue learning" (`Dashboard.tsx:100-102`) untouched** — file
  mtime Dec 4; no edit.
- **No test file other than the one-line outDir fix was modified.**
  Test-file mtimes: round-1 suites Dec 8 09:50–09:58; the two new round-2
  suites Dec 8 21:20 (breadcrumb) and 21:51 (label, coordinator's
  one-line harness repair). No other test file has a round-2 mtime.
- **No other files in the repo were touched.** A find for non-report,
  non-dist files modified Dec 8 after 09:00 returns only the 5 test files
  above and `LessonPage.tsx`. (Build artifacts `dist/`, `dist-*/` are
  regenerated by the suites/build as they run — expected, not source.)
- **No leftover verifier instrumentation.** `grep -c "VERIFIER REVERT"
  src/components/LessonPage.tsx` = 0; `grep -c __nearestDbg` was already
  0 per Worker C's report and no debug code was added by this verifier.
- **No `__nearestDbg` / debug remnants, no stray files in the repo:**
  the verifier's scratch lives only in `~/workspace/verif-round2-logs/`
  (outside the repo) and `/tmp` (wiped by the restart; nothing needed
  there survives).

**Scope verdict: CONFIRMED.**

---

## 6. What was NOT verified (honest limits)

- **No live browser check was run** (out of scope for this role). The
  jsdom suites model the live geometry and the post-navigation window, but
  a real-browser check of defect (c) by wheel scroll and of the breadcrumb
  leave with no pre-click scroll is still the step that closes this round
  for the owner (see `DEFECTS-FIX-ROUND2-REPORT.md` §8).
- **The harness-fix "no logic changed" claim is a spec comparison, not a
  diff** — there is no git history and no surviving pre-repair copy of the
  test file to diff against. The check names, geometries and expected
  values match Worker B's written specification exactly.
- **Reset/restore "byte-identical to round-1" is a structural comparison,
  not a byte diff** — no round-1 snapshot of `LessonPage.tsx` exists on
  disk to diff against. The code matches the round-1 descriptions
  line-for-line in structure, and the round-1 suites that exercise it
  (reset 35/35, defect-1 label 20/20, phase-b regression 16/16) all pass.

## 7. Discrepancies

None. Every claim in `DEFECTS-FIX-ROUND2-REPORT.md` §3–§5 and the
coordinator's harness-repair note was reproduced independently:

1. Fail-before 13/19 (R2a/R2b/R2c/R2g) and 30/34 (R2-B1) — reproduced twice.
2. Pass-after 19/19 and 34/34 — reproduced.
3. Pre-existing suites 597/597; grand total 650/650 — reproduced.
4. `tsc` exit 0; `build` exit 0 — reproduced.
5. verify-fixes.sh 11/4/1 with the same 4 FAILs — reproduced, and proven
   identical with the fix reverted.
6. Harness outDir fix — confirmed; no other suite mismatched.
7. Scope confined to the two hunks in `LessonPage.tsx` — confirmed.

**Final verdict: VERIFIED (all claims confirmed).**

---

# Second-pass verification (Worker G — dedicated verifier, did NOT write the fix or the tests)

**Role:** Worker G — independent verifier, second pass (after Worker F addressed
the first reviewer's 8 defects D1–D8).
**Date:** 2026-12-09 (~03:50–04:05 IST).
**Source:** `~/workspace/your_files/pymath-source/`.
**Scope of verification:** Worker F's second pass only — tolerance 77 → 86, new
test cases R2h–R2l and R2-B5, header/comment corrections, report rewrite.
No push, no live browser check, no Phase C, civil-law site untouched, no `src/`
or test file modified by the verifier — except the temporary, fully-restored
reverts described in §8 (the file ends byte-identical to how it was found;
sha256 proven three times).
**Method note.** No git repository exists in this working copy, so the
fail-before check was done by hand as briefed: the fixed
`src/components/LessonPage.tsx` was copied aside first
(`~/workspace/verif-round2-pass2-logs/LessonPage-fixed.tsx`), only the two
round-2 hunks were reverted (tolerance 86 → 0; the `isLessonPath` guard in
`onScroll` commented out), both new suites were run, and the fixed file was
restored byte-for-byte (diff + sha256 proven). Durable logs for this pass live
in `~/workspace/verif-round2-pass2-logs/` (fail-before, tolerance-77, and
post-fix logs for both new suites, all 13 suite logs, 3 build logs,
2 verify-fixes.sh logs, the saved fixed `LessonPage.tsx` copy, and the sweep
script). The first-pass verification section above is left intact.

## Verdict: VERIFIED

All claims confirmed: tolerance is 86 with the guard active and the file's
sha256 matches Worker F's claimed restored sha exactly; the 14 px mobile
offset was re-verified in the shipped CSS; both new suites fail on pre-fix
code with exactly the expected failing checks (label 19/29, breadcrumb
35/43) and pass on fixed code (29/29, 43/43); the tolerance-77 intermediate
goes 28/29 with only R2l failing, pinning 86; all 597 pre-existing checks
still pass; grand total 669/669; `tsc` and `build` exit 0; verify-fixes.sh is
11 PASS / 4 FAIL / 1 MANUAL with the same 4 FAILs, proven identical with the
fix reverted; the only `src/` change vs round-1 is in `LessonPage.tsx`; the
R2-B5 clamp test is a faithful, non-vacuous simulation. No discrepancies found.

---

## 8. Current state (before any revert)

- `src/components/LessonPage.tsx:137` — `const SECTION_TOP_TOLERANCE_PX = 86;`
  **Confirmed.**
- `src/components/LessonPage.tsx:607` — guard active:
  `if (!isLessonPath(window.location.pathname, lessonId)) return;`
  **Confirmed.** `isLessonPath` helper at `:167-175` present.
- sha256 of the file as found:
  `4241fe58f4bf57da49b17ea4a65f38927c902c4f0d6ad3b02517f8db310e8c06` —
  **identical to Worker F's claimed restored sha.** (Verified again after
  every restore in this pass; same value all three times.)
- `grep -c "REVERT\|__nearestDbg" src/components/LessonPage.tsx` = 0;
  `grep -rn "console.log" src/` = 0 matches. No revert markers, no debug
  probes in `src/`.
- Comment at `:101-136` states both offsets (23 px desktop / 14 px mobile)
  and the 86 derivation (100 − 14), and that R2f pins < 100 only while
  R2h–R2l pin the value. **Confirmed as written.**

## 9. Mobile-offset check (verified in the shipped CSS, not taken on trust)

Checked `src/styles/index.css` directly (minified, single-line file) with a
scripted extraction:

- Desktop: `.lesson-section,.lab-panel{padding:22px}` → 22 px padding-top.
- `.metric,.panel{…;border:1px solid var(--line);…}` → 1 px border.
  Desktop offset = 22 + 1 = **23 px. Confirmed.**
- `@media(max-width:580px)` block (first of five such blocks, at offset
  23625): `.lesson-section,.lab-panel{padding:13px}` → 13 px padding-top.
  Mobile offset = 13 + 1 = **14 px. Confirmed.**
- Supporting facts also re-checked: `scroll-margin-top:16px` present;
  `position:sticky` count 0; `scroll-padding` count 0. All match the
  report's §1.1. **The 14 px mobile claim is confirmed from the CSS.**

## 10. Fail-before / pass-after (the critical check)

Revert method: tolerance 86 → 0, and the guard line at `:607` commented out
(temporary `// VERIFIER REVERT (temp):` marker, removed on restore). Nothing
else touched. Fixed file saved aside first; restored byte-for-byte after each
revert run (`diff` empty, sha256 `4241fe58…` re-proven).

### 10.1 `tools/test-defect1-round2-section-label.mjs` — 29 checks

| Run | Result | Exit |
|---|---|---|
| Pre-fix (reverted, tolerance 0 + guard off) | **19 PASS / 10 FAIL** | 1 |
| Intermediate (tolerance 77, guard still off) | **28 PASS / 1 FAIL** | 1 |
| Post-fix (restored) | **29 PASS / 0 FAIL** | 0 |

Failing pre-fix (exactly the 10 claimed — every case whose container top is
in (0, 86]):

- R2a "Worked example top=+0.5 (fractional)" — saved `"understand"`,
  expected `"worked"` (y=1199.5)
- R2b "Try the idea in Python top=+2" — saved `"worked"`, expected
  `"try-python"` (y=1498)
- R2c "Assessment top=+8" — saved `"practice"`, expected `"assessment"`
  (y=2092)
- R2h "Worked example top=+16 (scroll-margin landing)" — saved
  `"understand"`, expected `"worked"` (y=1184)
- R2i "Try the idea in Python top=+40 (coarse wheel step)" — saved
  `"worked"`, expected `"try-python"` (y=1460)
- R2j "Worked example top=+77 (full wheel notch, desktop)" — saved
  `"understand"`, expected `"worked"` (y=1123)
- R2l "Assessment top=+86 (full wheel notch, mobile)" — saved
  `"practice"`, expected `"assessment"` (y=2014)
- R2g (setup) "Assessment top=+8" — saved `"practice"` (y=2092)
- R2g "dashboard Continue shows the stopped section (Assessment)" —
  dashboard text: "Stopped in Practice"
- R2g "dashboard does NOT name the previous section (Practice)" —
  dashboard text: "Stopped in Practice"

Passing pre-fix and post-fix (boundary guards + controls): R2d top==0, R2e
top==-1, R2f top=+100 → `"understand"`, R2k top=+150 → `"understand"`.
No check was weakened.

Intermediate (tolerance 77): **only R2l fails** — proving R2l pins the 86
value specifically and the pinned range is T ∈ [86, 100) together with R2f.
(Note: the guard was still reverted during this intermediate run; the label
suite exercises no navigation, so the guard state cannot affect it.)

### 10.2 `tools/test-defect-round2-breadcrumb.mjs` — 43 checks

| Run | Result | Exit |
|---|---|---|
| Pre-fix (reverted, tolerance 0 + guard off) | **35 PASS / 8 FAIL** | 1 |
| Post-fix (restored) | **43 PASS / 0 FAIL** | 0 |

Failing pre-fix (exactly the 8 claimed, all R2-B1 and R2-B5):

- R2-B1 "stored section is still \"worked\" after leaving via the
  breadcrumb" — stored `{"section":"top","y":0}`
- R2-B1 "stored y is still 1200 after leaving via the breadcrumb" —
  stored `{"section":"top","y":0}`
- R2-B1 "dashboard Continue shows the stopped section (Worked example)" —
  dashboard text: "Stopped in Top of the lesson"
- R2-B1 "dashboard does NOT read \"Stopped in Top of the lesson\"" —
  dashboard text: "Stopped in Top of the lesson"
- R2-B5 "stored section is still \"worked\" after the clamp scroll" —
  stored `{"section":"top","y":0}`
- R2-B5 "stored y is still 1200 after the clamp scroll" — stored
  `{"section":"top","y":0}`
- R2-B5 "dashboard Continue shows the stopped section (Worked example)" —
  dashboard text: "Stopped in Top of the lesson"
- R2-B5 "dashboard does NOT read \"Stopped in Top of the lesson\"" —
  dashboard text: "Stopped in Top of the lesson"

Both canaries passed in the pre-fix run, proving the cases are not vacuous:
"R2-B1 lesson is still mounted right after the click (transition pending,
pathname already /)" and "R2-B5 clamp scroll was dispatched while the lesson
DOM was gone". R2-B2 (sidebar leave), R2-B3 (plain breadcrumb leave) and
R2-B4 (genuine scroll to the top saves `{top, 0}` and is kept on leaving)
passed pre-fix and post-fix — the guard discriminates exactly as pinned.

**Fail-before verdict: CONFIRMED.** Both suites fail on pre-fix code with
exactly the expected failing checks and pass on fixed code; the 77
intermediate pins 86 via R2l alone.

---

## 11. Full suites, typecheck, build

All 13 `tools/test-*.mjs` suites run sequentially in one sweep after the
final restore (durable logs in `~/workspace/verif-round2-pass2-logs/`):

| Suite | Result | Exit |
|---|---|---|
| `test-defect1-round2-section-label.mjs` (new, §10.1) | 29 PASS / 0 FAIL | 0 |
| `test-defect-round2-breadcrumb.mjs` (new, §10.2) | 43 PASS / 0 FAIL | 0 |
| `test-defect1-section-label.mjs` (round-1 defect 1) | 20 PASS / 0 FAIL | 0 |
| `test-defect2-reset.mjs` (reset fix (e)) | 35 PASS / 0 FAIL | 0 |
| `test-phase-b-regression.mjs` | 16 PASS / 0 FAIL | 0 |
| `test-phase-b-jsdom.mjs` | 38 PASS / 0 FAIL | 0 |
| `test-phase-b-state.mjs` | 42 PASS / 0 FAIL | 0 |
| `test-phase-a-jsdom.mjs` | 116 PASS / 0 FAIL | 0 |
| `test-phase-a-state.mjs` | 44 PASS / 0 FAIL | 0 |
| `test-graph-parser.mjs` | 152 passed / 0 failed | 0 |
| `test-graphlab-render.mjs` | 29 passed / 0 failed | 0 |
| `test-audit2-wb.mjs` | 82 PASS / 0 FAIL | 0 |
| `test-worker-c-fixes.mjs` | 23 PASS / 0 FAIL | 0 |
| **Pre-existing suites (11)** | **597 PASS / 0 FAIL** | — |
| **Grand total (13 suites)** | **669 PASS / 0 FAIL** | — |

- `npx tsc --noEmit` — **exit 0** (no output).
- `npm run build` — **exit 0** (`✓ built in 14.57s` in the sweep; `✓ built in
  13.20s` on the final rebuild after the last restore; chunk-size warning
  only, pre-existing).

**Full-suite verdict: CONFIRMED.** The 597 pre-existing checks are all still
green and the grand total is 669/669, matching Worker F's claim exactly.

---

## 12. `tools/verify-fixes.sh` disposition

Run against the fresh `dist/` build, post-fix and with the fix reverted
(rebuild from reverted source, then restore + rebuild):

| Run | Result | Exit |
|---|---|---|
| Post-fix | **11 PASS / 4 FAIL / 1 MANUAL** | 1 |
| Fix reverted | **11 PASS / 4 FAIL / 1 MANUAL** | 1 |

`diff` of the PASS/FAIL/MANUAL/TOTAL check lines between the two runs shows
**zero differences** (only the `Chunks:` hash line differs, as expected from
a rebuild). The 4 FAILs are therefore proven pre-existing and not caused by
this pass. Each FAIL accounted for (same as first-pass verification):

- **05b-p1-3-progress** — bundle heuristic reports `PROJECTS.map` refs: 0.
  The source DOES contain it: `src/components/ProgressPage.tsx:167`.
  Bundle-heuristic miss on the index chunk; the round-2 change is confined
  to the lazy `LessonPage` chunk. Pre-existing.
- **09-p2-4-csp-meta** — no CSP meta tag in `index.html` (0 occurrences).
  Documented in the script's own header as an expected FAIL (P2 item, out
  of scope). Pre-existing.
- **12-p2-2-sw-manifest** — manifest present, service worker absent.
  Documented in the script's own header as an expected FAIL (P2 item, out
  of scope). Pre-existing.
- **13-p2-3-svg-fills** — 0/92 SVG blocks with `class="svg-bg"` exactly
  once; 230 remaining `fill="#ffffff"` content fills. Documented in the
  script's own header as an expected FAIL (P3 item, out of scope).
  Pre-existing.
- **14 (MANUAL)** — warm-worker heuristic inconclusive (minified
  identifiers changed); needs a live-browser Run. Unchanged by this round.

**verify-fixes.sh verdict: CONFIRMED.** Same 11/4/1 with and without the
fix; no check regressed.

---

## 13. Scope check

- **Only `src/components/LessonPage.tsx` changed in `src/` vs round-1.**
  It is the only file under `src/` with a Dec-8 mtime (2026-12-08 22:12);
  every other `src/` file is Dec 2 or Dec 4. `Layout.tsx`,
  `Dashboard.tsx`, `src/lib/progress.tsx` untouched (mtimes Dec 4
  11:52–11:58).
- **The round-2 changes in that file are the tolerance value + comments +
  the pass-1 guard**, as read: `SECTION_TOP_TOLERANCE_PX = 86` (`:137`)
  with the rewritten comment (`:101-136`, both offsets, derivation, R2f
  vs R2h–R2l pinning); `top <= SECTION_TOP_TOLERANCE_PX` in
  `nearestSectionId()` (`:144`); the `isLessonPath()` helper (`:167-175`)
  and the `onScroll` early return (`:607`). No other functional code in
  the file was touched by this pass.
- **Reset code intact.** Reset handler (`:903-946`): clears `lastSavedRef` /
  `latestRef`, cancels the pending trailing save, scrolls to top before
  `update(resetLesson(state, lesson.id))`, with the `restoringRef` flag on
  the reset-caused scroll — the round-1 sequence, intact. The 35-check
  reset suite passes 35/35 (§11).
- **Restore code intact.** Restore-on-mount effect (`:465-530`):
  retry-until-settled (~100 ms / ~2 s) with the `restoringRef` guard, flag
  cleared on every exit path — the round-1 mechanism, intact. Round-1
  defect-1 (20/20) and phase-b regression (16/16) suites pass.
- **"Continue learning" (`Dashboard.tsx:100-102`) untouched** — file mtime
  Dec 4; no edit.
- **No test file other than the two round-2 files was modified in this
  pass.** Test-file mtimes: the two round-2 suites 2026-12-08 22:08; all
  other suites Dec 2 or Dec 8 09:50–09:58 (round-1 era). The new cases
  R2h–R2l (label suite `:480-511`) and R2-B5 (breadcrumb suite `:680-765`)
  are present as specified; the R2f comment now reads "pins the tolerance
  BELOW 100 px — nothing more" (`:499-502`); the breadcrumb header
  (`:1-70`) now describes the breadcrumb regression and states plainly
  that R2-B1 and R2-B5 deliberately dispatch a synthetic scroll event
  themselves.
- **Harness fix stands.** Label suite `:185` builds
  `--outDir dist-defect1-round2`, matching the served directory
  (`:112`, `OUT = dist-defect1-round2`). The fail-before flip through the
  repaired file itself (19/29 reverted → 29/29 fixed) proves the harness
  measures the code it claims to measure. No other suite has a build/serve
  mismatch (breadcrumb and round-1 label suites both build and serve
  `dist-defect1-test`; reset `dist-defect2-reset`; graphlab
  `dist-graphlab-test`; phase-a `dist-phase-a-test`; phase-b
  `dist-phase-b-test`; phase-b-regression `dist-phase-b-regression`).
- **No leftover instrumentation.** `grep -c "VERIFIER REVERT"` = 0 and
  `grep -c __nearestDbg` = 0 in `LessonPage.tsx` after the final restore;
  `grep -rn "REVERT\|__nearestDbg" src/ tools/*.mjs tools/*.sh` = 0 matches;
  `grep -rn "console.log" src/` = 0 matches. The verifier's scratch lives
  only in `~/workspace/verif-round2-pass2-logs/` (outside the repo).
- **Reviewer defects D2–D8 all addressed (spot-checked against the report
  and the files):** D2 — R2h–R2l pin the tolerance (fail-before §10.1,
  77-intermediate §10.1); D3 — report §1.2/§2.2/§8.1 now state honestly
  that the guard closes only the two post-navigation races as modelled
  and NOT the primary pre-click-scroll mechanism, with the live
  discriminator stated; D4 — R2-B5 added (see §14); D5 — tolerance 86,
  mobile offset re-verified in CSS (§9), R2l pins it; D6 — report §2.1
  no longer says R2f "pins" 77, §2.2 no longer says the guard "closes
  BOTH races", §6 no longer says "no test file was changed", totals now
  the fresh 669; D7 — breadcrumb header rewritten; D8 — R2f comment
  corrected. D1 (the reverted fix) was restored before this pass and is
  re-verified here by the sha256 match in §8.

**Scope verdict: CONFIRMED.**

---

## 14. R2-B5 faithfulness spot-check

Read `tools/test-defect-round2-breadcrumb.mjs:680-765` in full. The test
genuinely simulates the clamp race rather than passing vacuously:

- **Mechanism pinned:** a `MutationObserver` is armed on `document`
  (childList + subtree) *before* the breadcrumb click. Its callback fires
  as a microtask the moment the lesson DOM disappears — before the
  passive-effect cleanup task that would remove the scroll listener. It
  fires only once `#worked` is gone AND `window.location.pathname` is
  already `"/"`, then models the clamp synchronously: sets
  `page.window.__scrollY = 0` (the clamped value) and dispatches a
  `scroll` event on `window` while the listener may still be attached.
  No scrollTo stub is involved — the comment explains the stub's async
  event would land after cleanup, as R2-B3 shows.
- **Non-vacuity is self-checked:** the first check,
  "R2-B5 clamp scroll was dispatched while the lesson DOM was gone"
  (`clampDispatched`), FAILS if the observer never fired — and it
  **passed in the pre-fix run** while the four storage/dashboard checks
  failed with stored `{top, 0}`, proving the scroll event genuinely
  reached the still-attached listener pre-fix and the guard (not the
  absence of an event) is what saves the position post-fix. The comment
  states this explicitly: if it passes pre-fix, the case must be reported
  as untested, not as a pass.
- **Gap (honest limit, not a defect in the test):** the clamp is modelled
  in jsdom via the `__scrollY` stub + a synthetic `scroll` event, not by
  a real browser shrinking the document and firing a native clamp event.
  The microtask-before-passive-cleanup ordering is asserted in comments
  and is consistent with the observed pre-fix failure, but the test does
  not independently prove that ordering holds in a real browser — that is
  what the live check (breadcrumb click with no pre-click scroll, §8 Q1
  of the fix report) is for. Within jsdom, the simulation is faithful to
  Worker A's §2.3 model and the case is not vacuous.

**R2-B5 verdict: CONFIRMED faithful (jsdom-faithful; live-browser
confirmation still open, as with the rest of this round).**

---

## 15. What was NOT verified (honest limits)

- **No live browser check was run** (out of scope for this role). The jsdom
  suites model the live geometry and the post-navigation window, but a
  real-browser check of defect (c) by wheel scroll (desktop AND mobile
  ≤580 px, heading ~95 px below the edge) and of the breadcrumb leave
  with no pre-click scroll is still the step that closes this round for
  the owner (see `DEFECTS-FIX-ROUND2-REPORT.md` §8).
- **The pre-click-scroll mechanism (D3) remains unclosed by design** — the
  guard cannot help a learner who scrolls to the top to reach the
  breadcrumb before clicking; the follow-up (sticky breadcrumb bar) is a
  UI change needing an owner decision, not part of this fix.
- **"Byte-identical to round-1" for reset/restore code is a structural
  comparison, not a byte diff** — no round-1 snapshot of `LessonPage.tsx`
  exists on disk to diff against. The code matches the round-1
  descriptions line-for-line in structure, and the round-1 suites that
  exercise it (reset 35/35, defect-1 label 20/20, phase-b regression
  16/16) all pass.
- **The 11 pre-existing suites were run post-fix only in this pass** (their
  pre-fix baseline is Worker C's / Worker D's 597, repeated in the fix
  report §4). The pre-existing code is untouched by this round, and the
  post-fix 597 matches that baseline exactly; a pre-fix re-run of those
  suites was not needed to establish no regression.

## 16. Discrepancies

None. Every claim in `DEFECTS-FIX-ROUND2-REPORT.md` §3–§5 and §10 was
reproduced independently:

1. Tolerance 86, guard active, file sha256 `4241fe58…` — reproduced (§8).
2. Mobile 14 px offset (13 px padding + 1 px border) — re-verified in the
   shipped CSS (§9).
3. Fail-before label 19/29 (R2a/b/c/h/i/j/l + R2g) and breadcrumb 35/43
   (R2-B1 + R2-B5) — reproduced (§10).
4. Tolerance-77 intermediate 28/29, only R2l failing — reproduced (§10.1).
5. Pass-after 29/29 and 43/43 — reproduced (§10).
6. Pre-existing suites 597/597; grand total 669/669 — reproduced (§11).
7. `tsc` exit 0; `build` exit 0 — reproduced (§11).
8. verify-fixes.sh 11/4/1 with the same 4 FAILs — reproduced, and proven
   identical with the fix reverted (§12).
9. Scope confined to `LessonPage.tsx` (tolerance + comments + pass-1
   guard); reset/restore intact; no other test file modified; no leftover
   instrumentation — reproduced (§13).
10. R2-B5 is a faithful, non-vacuous clamp-race simulation — confirmed
    (§14).

**Final verdict (second pass): VERIFIED (all claims confirmed).**
