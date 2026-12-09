# Independent review — PyMath round-2 defects fix (live (c) + breadcrumb regression)

**Verdict: NOT READY.**

Date: 2026-12-09 (review run ~03:22–03:35 IST). Reviewer: independent, read-only —
no source file and no test file was changed by this review. Nothing was pushed.
No live browser check was run. Phase C was not started. The civil-law site was
not touched.

## 0. State of the evidence — read this first

Two different states of `src/components/LessonPage.tsx` were observed during
this review, and the verdict is driven by the second:

- At task start, the file contained the fix exactly as
  `DEFECTS-FIX-ROUND2-REPORT.md` describes it: `SECTION_TOP_TOLERANCE_PX = 77`
  and an active `isLessonPath` guard in `onScroll`. The design review below
  (§1–§3) judges that fix as designed.
- **During this review a concurrent verifier reverted the two operative lines
  in place.** On disk now (verified by direct shell reads, `ls -l` mtime
  2026-12-08 21:52:42 UTC):
  - `LessonPage.tsx:131` — `const SECTION_TOP_TOLERANCE_PX = 0;`
  - `LessonPage.tsx:601` — `// [VERIFIER REVERT] if (!isLessonPath(window.location.pathname, lessonId)) return;`
  - The comments still describe the 77 px tolerance and the guard, so the
    comments now contradict the code. `isLessonPath` is dead code
    (2 occurrences in the file: its definition and the commented-out call).
  - The served build agrees: `dist-defect1-round2/assets/LessonPage-*.js`
    contains `Se=0` (`top<=Se`).
- The same verifier is concurrently running the breadcrumb suite pre-fix;
  its log (`/tmp/verif-breadcrumb-prefx.log`, read only, not modified)
  shows **30 PASS / 4 FAIL** with exactly the 4 R2-B1 failures the report
  claims as baseline. That corroborates the report's §3.2 baseline and
  proves the breadcrumb test reproduces the regression under reverted code.
- I ran **no test suite myself**: the source was reverted mid-review, so any
  run would have measured the reverted code, and a concurrent verifier run
  was in flight (shared ports/outDirs). All counts below that I did not
  re-run are marked as reported-not-reproduced. Judgement rests on static
  analysis (shell `grep`/`sed`/arithmetic against the files on disk), the
  report, the root-cause document, and the verifier's pre-fix log.

## 1. Defect list

### D1 — BLOCKING — The fix is disabled on disk
`src/components/LessonPage.tsx:131, :601`. The tolerance constant is `0`
(round-1 behaviour) and the breadcrumb guard is commented out with a
`[VERIFIER REVERT]` marker. As the file stands, **both live defects are
unfixed** and the file's own comments lie about what the code does.
What must change: restore `SECTION_TOP_TOLERANCE_PX = 77` and uncomment the
guard at :601, remove the `[VERIFIER REVERT]` marker, then re-run both new
suites plus the full existing suite set, `tsc`, and `npm run build` against
the restored source and record fresh numbers. Do not call this READY on the
report's numbers alone: they were produced before the revert, and the label
suite's 19/19 was produced via a manual `dist` refresh (§7 of the report),
not via the test file as it now stands after the harness fix.

### D2 — HIGH — The label tests do not pin the tolerance (77 is unproven)
`tools/test-defect1-round2-section-label.mjs`. The cases exercise container
tops of only +0.5 (R2a), +2 (R2b), +8 (R2c), 0 (R2d), −1 (R2e) and +100
(R2f). By arithmetic, **any tolerance in [8, 99] passes all 19 checks**: a
tolerance of 9 (which would still fail ordinary live wheel landings) and a
tolerance of 99 (which overreaches) both go green. Worker A required
(`ROUND2-ROOTCAUSE.md` §1.5) cases at +1, **+16** (the `scrollIntoView()` /
`scroll-margin-top:16px` landing), **+40** (coarse wheel step), **+77**
(one full wheel notch, the outer edge) and a **+150** negative control —
**none of these is present** (grep for `+77`/`+40`/`+16`/`+150` in the file
returns nothing). The report's §2.1 claim that R2f "pins" 77 is false: R2f
pins the tolerance below 100 only.
What must change: add cases at container tops +16, +40 and +77 (each must
name the target section) and +150 (must name the previous section), as
Worker A specified. Until then the suite would not have caught a wrong
tolerance, and 77 itself is supported by reasoning only, not by any test.

### D3 — HIGH — Breadcrumb root cause misattributed; Worker A's primary mechanism is not closed by the guard
`DEFECTS-FIX-ROUND2-REPORT.md` §1.2 vs `ROUND2-ROOTCAUSE.md` §2.2–§2.3, and
`src/components/LessonPage.tsx:143-169, :579-603`.
- The report names Layout's route-change `window.scrollTo(0, 0)`
  (`Layout.tsx:198`) as "The destroyer". Worker A §2.3 ruled that race
  **not real**: React runs child cleanups before parent effect creates in
  the same passive flush, so the lesson's listener is already removed
  before Layout's effect executes. The report offers no new evidence
  against that analysis — the R2-B1 canary (pathname already `/` while the
  lesson is still mounted) shows such a window exists **in jsdom**, not
  that Layout's effect fires inside it in a real browser.
- Worker A's **primary** mechanism (§2.2) is the scroll the user (or their
  tooling) performs **before the click** to bring the off-screen breadcrumb
  into view. That scroll lands while the pathname is still the lesson URL,
  so the `isLessonPath` guard cannot block it — the position is already
  overwritten before the click. The report concedes this in §8.1 but still
  claims in §2.2 that "this one guard closes BOTH races". It closes the
  two *post-navigation* races as modelled; it does not close the primary
  live mechanism as Worker A described it.
- Consequence: whether the guard fixes the live regression depends entirely
  on how the live agent clicked the breadcrumb (JS/keyboard click with no
  pre-click scroll vs scroll-into-view first), which is unestablished.
  For a human learner the breadcrumb is off-screen at y≈1200+, so reaching
  it normally *requires* scrolling to the top first — the guard does not
  help that path at all.
What must change: correct report §1.2/§2.2 to match Worker A — Layout
`scrollTo` as an unproven hypothesis, the document-shrink clamp as the
live post-navigation race, and the pre-click scroll as the primary
mechanism this guard cannot close. State plainly that the breadcrumb fix
is partial, and let the live check's no-pre-click-scroll trial (§5, Q1)
decide which mechanism was live. (Note: test R2-B4 *pins* saving a genuine
scroll to the top, which is exactly the pre-click scroll — so the suite
itself locks in the behaviour that destroys the position on that path;
that tension must be surfaced to the owner, not buried.)

### D4 — HIGH — No clamp-race test exists
`tools/test-defect-round2-breadcrumb.mjs`. Worker A §4(b) required a case
that dispatches a scroll at y = 0 after the lesson DOM is unmounted but
before the passive cleanup runs (the document-shrink clamp race). The file
contains no document-shrink/clamp simulation (the only "clamp" mention is
a comment about `scrollHeight`). R2-B1 is a synthetic stand-in for
Layout's `scrollTo` (manual `scrollTo(0, 0)` plus a manual
`dispatchEvent(new Event("scroll"))`) — it proves the guard's logic, not
that either live race reaches the listener. R2-B3 (plain click) passes
pre-fix and post-fix and honestly documents the harness gap, but it is not
a clamp test either.
What must change: add a clamp-race case per Worker A §4(b), or explicitly
record the clamp race as untested and leave it to the live check (§5, Q4).

### D5 — MEDIUM — Tolerance 77 does not cover a full wheel notch on mobile
`src/components/LessonPage.tsx:101-131`. The derivation "77 = 100 − 23"
assumes the desktop 23 px container-to-heading offset (1 px `.panel`
border + 22 px `.lesson-section` padding-top — verified in the shipped
CSS). On ≤580 px screens the offset is **14 px** (13 px padding, confirmed
in `@media(max-width:580px)` at `src/styles/index.css`, plus the 1 px
border). So 77 covers a heading up to 100 px below the edge on desktop
but only **91 px** on mobile; a mobile wheel-notch landing with the heading
92–100 px below the edge still names the previous section. The comment
claims 100 px heading coverage without qualification.
What must change: either raise the tolerance to 86 (still below the +100
container control, so R2f still passes) with the comment rewritten to
state the bound is on the container top and the heading bound differs by
viewport — noting that 86 on desktop then covers headings to 109 px — or
explicitly scope the fix to desktop and record mobile 92–100 px as a
known residual. Do not leave the comment claiming unqualified 100 px
coverage.

### D6 — MEDIUM — Report overclaims and stale statements
`DEFECTS-FIX-ROUND2-REPORT.md`.
- §2.1: R2f "pins" 77 — false; see D2 (R2f pins <100 only). The +16
  scroll-margin landing is claimed covered but has no test case.
- §2.2: "This one guard closes BOTH races" — overstated; see D3.
- §3–§4 ("650 PASS / 0 FAIL") and §5 (`verify-fixes.sh` 11/4/1): not
  reproduced in this review. The label 19/19 was obtained via the manual
  `dist-defect1-round2` refresh (§7), not via the test file as it now
  stands after the harness fix, and no post-harness-fix run of either new
  suite against the restored fix exists in evidence. The 4 `verify-fixes`
  FAILs are claimed pre-existing; I did not re-run the script and cannot
  confirm that from the files.
- §6: "No test file was changed" — stale. The coordinator changed
  `tools/test-defect1-round2-section-label.mjs:161` after the report was
  written (file mtime 21:51:15 UTC vs report 21:50:42 UTC). The change
  itself is legitimate (see §4), but the report no longer describes the
  tree.
What must change: rewrite §2.1/§2.2 as above, and after the D1 restore
re-run everything and replace §3–§5 with fresh numbers produced by the
current harness against the restored source.

### D7 — LOW — Breadcrumb test file header is stale and self-contradictory
`tools/test-defect-round2-breadcrumb.mjs:1-42`. The header is copied
verbatim from the round-1 file: it describes the 2026-12-08 midpoint
defect, lists port 8908 / outDir `dist-defect1-test` (the same as the
round-1 file), and states "the test NEVER dispatches a scroll event
itself" — but R2-B1 manually dispatches a scroll event. Its comments
also reference "probe P5/P6" and "see the file header" for a transition
window the header never describes.
What must change: rewrite the header to describe the breadcrumb
regression, its R2-B1–R2-B4 cases, and the synthetic stand-in in R2-B1
honestly.

### D8 — LOW — Label-test R2f comment overstates what the control pins
`tools/test-defect1-round2-section-label.mjs` (R2f comment). It says the
control "pins the fix against an over-wide tolerance (e.g. `top <= 100`
would wrongly name 'worked' here)". True as far as it goes, but a reader
could take it to mean the tolerance value itself is pinned; it is not
(see D2). Reword to "pins the tolerance below 100".

## 2. Correctness (of the fix as designed, i.e. 77 + active guard)

- **Tolerance arithmetic, desktop: correct.** 100 px heading offset minus
  the verified 23 px container-to-heading offset = 77 px on the container
  top. The CSS claims in the comment were independently verified by grep:
  `.lesson-section` padding 22 px, `.panel` border 1 px, heading margins
  0, `position:sticky` 0 occurrences, `scroll-padding` 0 occurrences,
  `scroll-margin-top:16px` present. The round-1 failure band (container
  top ∈ (0, ~77]) follows from the live evidence, and 77 sits at its outer
  edge. Mobile: short by 9 px — D5.
- **`isLessonPath` logic: correct for this app's URLs.** `lessonUrl` is
  `/lessons/${id}` (`src/lib/catalog.ts:25-27`); the last-two-segments
  check works under `/` and under the `/Muse-pymath/` basename, is
  trailing-slash safe (`filter(Boolean)`), and is unaffected by hashes
  (pathname only). Footer Previous/Next navigation to another lesson is
  handled correctly (the old lesson's guard returns; the new lesson mounts
  its own listener). Hash-only navigation (`#practice`) leaves the
  pathname unchanged, so saves continue — correct.
- **Guard placement and interaction with reset/restore: correct.**
  Placed after the `restoringRef` check, it only suppresses
  post-navigation scrolls. `flush()` is deliberately unguarded and still
  saves the last genuine position from `latestRef`; the trailing timer is
  cancelled in cleanup before `flush()`. After a reset `latestRef` is
  null, so the unmount flush is a no-op — the guard cannot resurrect a
  reset position. The restore path is untouched and the (c) fix changes
  only which section id is recorded alongside `y`, which the restore does
  not use.
- **Comment truthfulness: mixed.** The tolerance comment (§101–130) is
  accurate on desktop and honestly derives 77. The breadcrumb comment
  (§143–160, and the `onScroll` comment at :601) asserts as fact that "the
  lesson stays mounted briefly after the click (the navigation commits in
  a transition)" — that held in the jsdom canary, but it is unproven in a
  real browser and contradicts Worker A's cleanup-ordering analysis for
  the Layout-`scrollTo` path. It should be worded as the mechanism the
  guard defends against, not as established live behaviour.
- **What the guard cannot do:** see D3. The design is a sound
  defence-in-depth for post-navigation scrolls; it is not a complete fix
  for the breadcrumb regression as Worker A diagnosed it.

## 3. Minimality

- **Confirmed, as designed.** Only `src/components/LessonPage.tsx` shows
  a recent mtime in `src/` (2026-12-08 21:52:42 UTC; every other component
  is Dec 2/4). `Layout.tsx`, `Dashboard.tsx` and `src/lib/progress.tsx`
  are untouched by mtime, and the `nextLesson` rule
  (`Dashboard.tsx:100-102`) is intact. No test file was changed by
  Worker C (the §7 workaround was a manual `vite build`, not a test edit).
  Reset handler (`:940`), restore effect and storage key/schema are
  untouched. No Phase C or civil-law work is present.
- **Harness repair (coordinator's one line): legitimate, not a weakening.**
  `tools/test-defect1-round2-section-label.mjs:161` now builds into
  `dist-defect1-round2`, matching the served directory `OUT` at :88 and
  the file's own header comment (:61–62). Every sibling suite builds into
  the directory it serves; this file was the only mismatch, and the
  report's §7 diagnosis of the mismatch is corroborated in mechanism by
  the stale `Se=0` chunk found in `dist-defect1-round2`. The change is a
  single build-arg token; no assertion, threshold or geometry line was
  touched. It makes the test measure the code it claims to measure.

## 4. Tests

- **Label suite** (`test-defect1-round2-section-label.mjs`, 19 checks):
  real bundle built with vite, real `scrollTo` stub, fractional geometry
  (+0.5/+2/+8) — a genuine improvement over round 1, and R2a/R2b/R2c
  would fail pre-fix by arithmetic (tops > 0 ⇒ previous section under
  `<= 0`). R2d (== 0) and R2e (−1) are good boundary guards; R2f is a
  good control but only pins <100; R2g correctly isolates defect (c) by
  leaving via the sidebar link. Check count reconciles: 1 ids + 6×2
  scroll expectations + 2 setup + 1 sidebar link + 1 dashboard-reached +
  2 dashboard checks = 19. **Gap: D2** — no +16/+40/+77/+150 cases, so
  the suite cannot distinguish the designed 77 from 9 or 99, and would
  not have caught a too-small tolerance live. No test can pass vacuously
  here (each `scrollAndExpect` waits on the stored `y` before asserting
  the section), but the suite is weaker than Worker A's §1.5 specification.
- **Breadcrumb suite** (`test-defect-round2-breadcrumb.mjs`, 34 checks):
  check count reconciles (B1 9 incl. the ids check, B2/B3 8 each, B4 8).
  The R2-B1 canary (lesson still mounted, pathname already `/`) is good
  anti-vacuity design, and it passed in the verifier's pre-fix run. The
  **pre-fix baseline is independently corroborated**: the verifier's log
  shows 30 PASS / 4 FAIL with exactly the 4 R2-B1 failures the report
  claims, stored `{"section":"top","y":0}`, Dashboard "Stopped in Top of
  the lesson". B2 (sidebar control) and B4 (genuine-scroll-to-top
  discrimination) are well designed and passed pre-fix, as expected.
  **Gaps: D4** (no clamp test); B1's event is a manual stand-in, not
  Layout's actual `scrollTo`, so it proves guard logic, not the live
  delivery window; **D7** (stale header). The **post-fix 34/34 was not
  corroborated by me** — the verifier was still on its pre-fix run and
  the source was reverted.
- **Existing suites (597 checks):** not re-run by me; the report's
  baseline-vs-final table is taken on trust for this review and must be
  re-established after the D1 restore.

## 5. Live-check readiness — open questions

The live browser check is the only thing that can settle these; none is
settled by the files:

1. **Breadcrumb click with NO pre-click scroll** (keyboard Tab to the
   breadcrumb, or a JS `element.click()` that does not scroll into view),
   then read localStorage immediately on the Dashboard. If the position
   survives, the post-navigation races were the live mechanism and the
   guard fixes it; if it still breaks, the pre-click scroll (§2.2) or
   another path is operative and the guard is insufficient. This is the
   discriminator for D3 — the check must use this method, not a
   scroll-into-view click.
2. **Defect (c) by wheel, 3/3 trials, desktop** — scroll a heading to the
   top by wheel (not `scrollIntoView`) and confirm the Dashboard names
   that section. Repeat at **mobile width (≤580 px)** with the heading
   ~95 px below the edge, to test D5.
3. **Transition-window question:** is the lesson still mounted with
   pathname `/` when Layout's `scrollTo(0, 0)` fires in a real browser,
   or is the listener already removed (Worker A's analysis)? If the
   latter, R2-B1's premise is jsdom-only and the guard is defence-in-depth
   for the clamp race only.
4. **localStorage read** immediately after each leave (breadcrumb and
   sidebar control), not just the Dashboard text.
5. **Re-run gate:** none of the above is meaningful until D1 is restored
   and both new suites + the full 13-suite set + `tsc` + build are
   re-run green against the restored source and the fresh numbers
   recorded. The current "650 PASS / 0 FAIL" does not describe the
   source on disk.

## 6. Scope

- **"Continue learning" (4): NOT touched.** `Dashboard.tsx:100-102`
  still contains the original `nextLesson` rule (prefer `state.last`
  when unmastered, else first unmastered). Correctly out of scope; the
  owner product decision (resume-last vs first-incomplete) is still open.
- **No Phase C work, no civil-law work, no reset/restore/storage change.**
  The change as designed is confined to `LessonPage.tsx` plus the
  one-line harness repair.
- Pre-existing items carried over, unchanged: the Phase A button note
  (mastered-but-not-marked lesson still shows "Mark as completed") and
  the reset-at-top path having no dedicated test case (round-1 review
  §8.5). Neither blocks this round, but neither was addressed.

## 7. What would make this READY

1. Restore the two reverted lines (D1) and re-run: both new suites,
   all 11 existing suites, `tsc --noEmit`, `npm run build` — fresh
   numbers, no manual `dist` refresh.
2. Add the +16/+40/+77/+150 label cases (D2) and confirm they fail
   pre-fix and pass post-fix.
3. Correct the report's root-cause attribution and "closes BOTH races"
   claim (D3), add or explicitly defer the clamp-race test (D4), resolve
   the mobile 91 px gap (D5), and fix the stale breadcrumb header (D7).
4. Re-issue the report with the fresh numbers and the corrected claims.
   Until then, **NOT READY** — the code on disk does not contain the fix,
   the tolerance value is unpinned by any test, and the breadcrumb fix's
   live efficacy rests on an unproven premise about how the live click
   happened.


---

# RE-REVIEW — Second pass (Worker F) — 2026-12-09

**FINAL VERDICT: READY.**

Date: 2026-12-09 (re-review run ~03:51 IST). Reviewer: independent
re-reviewer (Worker H) — did not write the fix, the tests, the first
review, or either report. Review only; no source file and no test file
was changed by this review. Nothing was pushed. No live browser check
was run. Phase C was not started. The civil-law site was not touched.

## 0. How this re-review was done — read this first

- **Read in full:** this file (first review, baseline), the updated
  `DEFECTS-FIX-ROUND2-REPORT.md` (including §10 second-pass summary),
  `ROUND2-ROOTCAUSE.md` (Worker A), and
  `VERIFICATION-defects-fix-round2.md` (first-pass verification).
- **Checked from the files myself, not on trust:** the sha256 of
  `src/components/LessonPage.tsx` (matches the report §10 post-pass
  hash exactly — see D1); the tolerance constant and guard lines by
  direct read; the desktop/mobile CSS offsets by direct grep of the
  shipped `src/styles/index.css`; every new test case (R2h–R2l, R2-B5)
  by reading the test files; the report for remaining overclaims by
  grep; scope by file mtimes.
- **What I did NOT do:** I ran **no test suite myself**. A concurrent
  verifier (Worker G) is independently re-running all suites in
  parallel — I observed its label-suite process in flight (shared
  ports/outDirs), so running suites myself risked colliding with it.
  Run numbers in this re-review (669/669, tsc 0, build 0, fail-before
  flips) are therefore **taken from the report and checked for internal
  consistency** (exact count reconciliation, failure sets matching the
  code logic — see D2/D4/D6), **not independently reproduced by me**.
  Worker G's parallel verification is the remaining independent check
  on the numbers; the parent may wish to wait for it before requesting
  the push. That is a sequencing note, not a defect in this round's
  work — everything I could verify statically passes.

## 1. Defect list — second pass

**0 remaining BLOCKING defects.** D1–D8 from the first review are all
closed (D1–D8 judged individually below). Three non-blocking nits
remain (N1–N3); none affects behaviour, test outcomes, or the live
check's ability to settle the open question, and none blocks READY.

- **N1 (LOW, non-blocking) — Code comments still present Layout's
  `scrollTo` as a live cause.** `LessonPage.tsx:149-160`
  (`isLessonPath` comment) and `:596-606` (`onScroll` comment) still
  describe Layout's route-change `window.scrollTo(0, 0)` as one of the
  scrolls landing in the transition window, with no qualification.
  Worker A §2.3 ruled that race **not real** in a browser, and the
  report (§1.2/§2.2) now says so — but the code comments were carried
  over unchanged from Worker C and still assert the unqualified
  version. Fix (follow-up edit, one sentence in each comment):
  qualify Layout `scrollTo` as defence-in-depth / jsdom-modelled only,
  with the clamp race as the live post-navigation race. Behaviour is
  unaffected.
- **N2 (LOW, non-blocking) — Report §10 overstates R2-B5's fidelity.**
  §10 D4 says "No faithful-simulation caveat was needed." R2-B5 is
  still a synthetic stand-in: a hand-dispatched scroll event with a
  hand-set `scrollY`, in a harness with no rendering step and no real
  document-shrink clamp. Its non-vacuity rests entirely on the
  fail-before run — which the test file's own header states more
  honestly ("if it ever passes pre-fix … the case must be reported as
  untested, not as a pass"). Soften §10 to match the file header.
  Test design itself is sound (see D4).
- **N3 (LOW, non-blocking) — The live discriminator's Tab arm is
  flawed.** Report §1.2 and §8 Q1 both offer "keyboard Tab to the
  breadcrumb" as a no-pre-click-scroll click method. That contradicts
  Worker A §2.2: Tab-focus scrolls an off-screen element into view,
  i.e. it **is** a pre-click scroll and cannot isolate the
  post-navigation mechanism. The live check must use JS
  `element.click()` only; drop or qualify the Tab arm in §1.2/§8 Q1
  before the live check runs. The JS-click arm is valid and
  sufficient, so this does not block READY.

## 2. D1 — CLOSED (fix restored on disk, verified)

- `sha256sum src/components/LessonPage.tsx` =
  `4241fe58f4bf57da49b17ea4a65f38927c902c4f0d6ad3b02517f8db310e8c06`
  — **byte-identical to the post-pass hash in report §10**.
- `SECTION_TOP_TOLERANCE_PX = 86` at `:137` (line shifted from `:131`
  by the expanded comment; report §9 says `:137` — consistent).
- Guard active at `:607`:
  `if (!isLessonPath(window.location.pathname, lessonId)) return;`
- `grep VERIFIER` in the file: **0 matches**. No revert markers.
- The file's own comments now describe the 86 px tolerance and the
  guard; code and comments agree. D1 is closed, with the caveat in §0
  that the fresh run numbers behind it are report-stated, not
  re-run by me.

## 3. D2 — CLOSED (tolerance genuinely pinned to [86, 100))

New cases read in full (`tools/test-defect1-round2-section-label.mjs`):

| Case | Container top | Expected | Needs |
|---|---|---|---|
| R2h | +16 (scroll-margin landing) | target section | T ≥ 16 |
| R2i | +40 (coarse wheel step) | target section | T ≥ 40 |
| R2j | +77 (full wheel notch, desktop) | target section | T ≥ 77 |
| R2l | +86 (full wheel notch, mobile) | target section | T ≥ 86 |
| R2k | +150 (negative control) | previous section | T < 150 |
| R2f | +100 (control) | previous section | T < 100 |

Together with the pre-existing R2a (+0.5), R2b (+2), R2c (+8), R2d
(0), R2e (−1): a tolerance passes all cases **iff T ∈ [86, 100)** —
R2l forces T ≥ 86 and R2f forces T < 100. The first review's "[8, 99]
passes" hole is closed: a tolerance of 9 fails R2h/R2i/R2j/R2l, and
a tolerance of 100 or more fails R2f. The suite pins a range, not a
single value, and the report states it that way ("pinned range is
[86, 100)").
Anti-vacuity holds: `scrollAndExpect` waits for the stored `y` to
equal the target before asserting the section, so a case cannot pass
without the save actually landing. The report's pinning check (28/1
at tolerance 77, only R2l failing) is exactly what the arithmetic
predicts. D2 closed.

## 4. D5 — CLOSED (86 is the right value; mobile gap closed)

CSS offsets verified by direct grep of shipped `src/styles/index.css`:

- Desktop: `.lesson-section,.lab-panel{padding:22px;…}` + `.panel`
  1 px border → **23 px** container-to-heading offset. Confirmed.
- Mobile (`@media(max-width:580px)`): `.lesson-section,.lab-panel
  {padding:13px}` + 1 px border → **14 px**. Confirmed.
- No `position:sticky` (count 0), no `scroll-padding` (count 0).
  Confirmed.

Arithmetic: 86 + 14 = **100 px heading coverage on mobile** (a full
wheel notch, exactly at the bound); 86 + 23 = **109 px on desktop**.
R2l (+86) pins the mobile edge; R2f (+100) still bounds from above.
The tolerance comment (`:101-136`) now states both offsets, the
derivation, and the desktop 109 px consequence — the unqualified
"100 px coverage" claim from the first review is gone.

**Downside of 86 vs 77 (asked explicitly):** on desktop, a scroll
landing with the next heading 101–109 px below the edge now names
that next section, where 77 would have named the previous one. That
is a real but narrow (9 px) overreach window, and its only consumer
is the Dashboard "Stopped in …" label — the restore uses `y`, not
the section id, so no position is harmed. A viewport-dependent
tolerance (77 desktop / 86 mobile) would eliminate it, but it would
add a viewport branch plus a mobile-geometry test dimension for a
9 px edge case in an already-approximate bound (a "wheel notch" is
~100 px, not exactly 100 px on every device). I do not require it:
86 is the correct single-value choice for this round. Recorded here
as a known trade-off, not a defect. D5 closed.

## 5. D4 — CLOSED (R2-B5 exists and is a sound clamp-race test)

New case R2-B5 read in full (`tools/test-defect-round2-breadcrumb.mjs
:680-767`):

- **Design:** a `MutationObserver` armed before the click fires as a
  microtask the moment `#worked` disappears (lesson DOM gone,
  pathname already `/`), sets `__scrollY = 0`, and dispatches a
  scroll event synchronously — modelling the document-shrink clamp
  event landing before the passive-cleanup task removes the listener.
  The observer's guards (pathname must be `/`, `#worked` must be
  gone) ensure it fires only in the genuine clamp window.
- **Anti-vacuity:** the canary check "clamp scroll was dispatched
  while the lesson DOM was gone" (`clampDispatched`) proves the event
  was actually delivered in the window; the file header honestly adds
  that if the case ever passes pre-fix it must be reported as
  untested, not as a pass.
- **Fail-before logic (verified statically, not by re-running):**
  pre-fix, `onScroll` has no guard, so the dispatched scroll runs
  `nearestSectionId()` with all section elements null → `"top"` at
  `y = 0`, which reaches storage via the immediate write or the
  unmount `flush()` — exactly the 4 R2-B5 outcome checks the report
  says fail pre-fix (stored section, stored y, two Dashboard checks),
  with link/canary/setup checks passing. Post-fix the guard returns
  early, `latestRef` stays `{worked, 1200}`, and `flush()` saves the
  genuine position. The failure set (35/43 pre-fix = B1's 4 + B5's 4)
  is exactly what the code predicts.
- **Fidelity caveat:** it is a faithful *ordering* simulation, not a
  literal browser clamp (jsdom has no rendering step) — see N2. The
  simulation is the best this harness can do, and Worker A §4(b)
  asked for exactly this shape ("dispatch a scroll event at y = 0
  after the lesson DOM is unmounted but before the passive cleanup
  runs"). D4 closed.

## 6. D7/D8 — CLOSED (header and R2f comment accurate)

- **D7:** the breadcrumb header now describes the breadcrumb
  regression (not the round-1 midpoint defect), lists R2-B1–R2-B5,
  states plainly that R2-B1 and R2-B5 deliberately dispatch synthetic
  scroll events, and surfaces the R2-B4 tension (the pre-click scroll
  is pinned as correct genuine-reading behaviour). `grep` for
  `P5|P6|probe` in the file: **0 matches** — the probe references are
  gone. The scroll-stub comment (`:256-260`) now correctly says all
  ordinary scrolling goes through the stub "EXCEPT the synthetic
  scroll events R2-B1 and R2-B5 dispatch deliberately". (Port 8908 /
  outDir `dist-defect1-test` in the header are the file's actual
  values, per the first verification's §4 — they were never wrong.)
- **D8:** the R2f comment now says exactly that +100 "pins the
  tolerance BELOW 100 px — nothing more. It does not pin the
  tolerance value itself … pinned only together with R2l … [86,
  100)". The header's R2f line says the same. No remaining reading
  implies R2f pins the value. D7/D8 closed.

## 7. D3 — CLOSED (attribution honest; residual gap NON-BLOCKING)

### (a) Attribution is now honest and internally consistent

Report §1.2, §2.2 and §8 Q1 were rewritten per Worker A and I checked
them against `ROUND2-ROOTCAUSE.md` §2.2–§2.3:

- Mechanism 1 (pre-click scroll, Worker A §2.2, **primary**) is named
  as **NOT closed by this fix**, with the reason stated (pathname
  still the lesson URL, so the guard cannot block it) and the human
  path spelled out (breadcrumb off-screen at y≈1200+, reaching it
  normally requires scrolling to the top first).
- Mechanism 2(a) (document-shrink clamp, Worker A §2.3) is named as
  the live post-navigation race, pinned by R2-B5.
- Mechanism 2(b) (Layout `scrollTo(0,0)`) is named as **ruled not
  real** in a browser per Worker A §2.3, with R2-B1 honestly described
  as showing the window exists **in jsdom**, not that Layout's effect
  fires inside it live; the guard is defence-in-depth for (b).
- The first version's "this one guard closes BOTH races" claim is
  withdrawn wherever it appeared; the operative claim is now "closes
  the TWO POST-NAVIGATION races as modelled in jsdom" (§2.2) — a
  qualified claim I verified as accurate. Grep for remaining
  unqualified "closes BOTH" / "pins 77" in the report: only historical
  mentions ("that claim is withdrawn", §10 summary). None remains as
  an operative claim.
- The R2-B4 tension (the suite pins saving a genuine scroll to the
  top, which is exactly the pre-click scroll) is surfaced in §1.2,
  §2.2, the breadcrumb test header, and §8 Q1 — not buried.
- One lag remains in the **code comments** (N1), not the report. The
  report-level attribution D3 asked for is fixed.

### (b) THE CENTRAL CALL — the residual pre-click-scroll gap does NOT block READY

**Judgement: the gap is properly disclosed, has a concrete live
discriminator, and has a named follow-up — this round is shippable
to the live check. READY.**

My reasons, in order:

1. **No minimal in-scope fix exists** (see (c) below). Holding READY
   hostage to a mechanism that cannot be fixed within this round's
   scope (no UI redesign, no save-semantics change) would make the
   round unshippable indefinitely, blocking verified fixes (defect
   (c) fully fixed and pinned; both post-navigation races closed as
   modelled) for a follow-up that needs an owner UI decision anyway.
2. **Disclosure is complete, not buried.** The report states the gap
   in §1.2, §2.2, §6/§10, and §8 Q1, and the test header states it
   too. An owner reading the report cannot mistake this fix for a
   complete breadcrumb fix.
3. **A concrete live discriminator exists** (§8 Q1, subject to N3):
   a breadcrumb click with NO pre-click scroll — JS
   `element.click()` only — followed by an immediate localStorage
   read. If the position survives, the post-navigation races were
   the live cause (or were closed by the guard); if it breaks, the
   pre-click scroll (or another path) is operative and the follow-up
   is a sticky breadcrumb bar. The live check is the designed next
   gate for exactly this question.
4. **Worker A's own recommendation is no stronger.** Worker A §5
   recommends a "leaving" flag set synchronously on click — which
   likewise does **not** close the pre-click scroll ("the pre-click
   scroll is still recorded only if it happens *before* the click").
   The implemented pathname guard is at least as strong as Worker
   A's recommended fix for the in-scope portion.
5. **Scope honesty cuts both ways.** The honest statement of this
   round is: defect (c) fixed and pinned; post-navigation breadcrumb
   races closed as modelled; the primary live mechanism (pre-click
   scroll) identified, disclosed, and queued as a UI follow-up
   pending an owner decision. That is a shippable increment, not a
   false claim of completeness.

**Plainly, so the parent is not misled:** READY here does **not**
mean "the breadcrumb regression is fixed live". It means this round's
in-scope work is complete, correctly scoped, and honestly reported,
and the live check is the right next step. The original live agent
very likely scrolled the breadcrumb into view before clicking (that
is what browser agents do), so the live check may well show the
guard insufficient on the natural path — and if so, the follow-up is
already named (sticky breadcrumb bar, owner/UI decision), not a
surprise. The live discriminator must be run as specified (JS click
only — see N3) for its result to mean anything.

### (c) No minimal code fix for the pre-click scroll was wrongly left out

I considered each candidate within this round's scope (no UI
redesign, no save-semantics change) and each fails:

- **"Leaving" flag on breadcrumb click (Worker A §5):** closes
  post-click scrolls only — exactly what the guard already does.
  The pre-click scroll happened before the click; no flag set at
  click time can un-record it.
- **On click, restore the last non-top position:** by click time the
  genuine position is already overwritten in `latestRef`/storage;
  restoring it would require keeping position history — a
  save-semantics change — and it is indistinguishable from genuine
  reading: a learner who really did scroll to the top and read there
  would have their correct `{top, 0}` wrongly replaced. It would
  break R2-B4's pinned behaviour.
- **Suppress saving `{top, 0}` scrolls / debounce the save:** same
  save-semantics change, same indistinguishability problem; and a
  pre-click scroll persists through any reasonable debounce before
  the click lands.
- **Sticky breadcrumb bar:** the only fix that closes the mechanism
  (the link is reachable without scrolling) — and it is a UI change
  requiring an owner decision, explicitly out of scope for this
  round. Not implemented, correctly.

**Conclusion: no minimal in-scope code fix exists. Worker F left
nothing out.** The sticky-bar follow-up is correctly named as a
separate, owner-decided item.

## 8. D6 — CLOSED (report accurate; counts reconcile)

- §2.1 no longer says R2f "pins" 77 (it pins < 100 only; the value
  is pinned by R2h–R2l). §2.2 no longer says the guard "closes BOTH
  races". §6 no longer says "no test file was changed" — it now
  states the coordinator's `:161` harness fix and the second-pass
  test changes explicitly, and that no existing assertion was changed
  or weakened (verified: the new cases are additions; R2f's comment
  change is a comment only).
- **669 provenance, reconciled by hand:** 597 pre-existing + 29
  (label: 19 + 5 new cases × 2 checks each) + 43 (breadcrumb: 34 +
  R2-B5's 9 checks — setup 2 + readDashboard 1 + link 1 + canary 1
  + stored 2 + Dashboard 2) = **669**. Pre-fix failure sets
  reconcile too: label 19/10 (7 failing scroll cases × 1 failed
  check each + R2g setup 1 + Dashboard 2); breadcrumb 35/8 (B1's 4
  + B5's 4 outcome checks). The 28/1 pinning check at tolerance 77
  (only R2l failing) is exactly what the [86,100) arithmetic
  predicts.
- **One honest limit, disclosed in the report itself:** §4 states
  the 11 pre-existing suites were run post-fix only in the second
  pass, with baselines repeated from Worker C/D. That is acceptable
  (the pre-existing code is untouched by this round) and it is
  stated, not hidden. The "650 PASS / 0 FAIL" total is replaced by
  669 throughout. D6 closed — subject to the §0 caveat that I did
  not re-run the suites myself.

## 9. Minimality / scope — CONFIRMED

- **Only `src/components/LessonPage.tsx` changed in `src/`:** `find
  src -newermt 2026-12-08` returns only that file. Every other
  `src/` file has a Dec 2/4 mtime; `Layout.tsx`, `Dashboard.tsx`,
  `src/lib/progress.tsx` untouched.
- **Change confined to:** tolerance 77 → 86 plus its comment
  (`:101-144`); `isLessonPath` helper + guard unchanged from the
  first version of the fix (`:149-175`, `:607`). No other functional
  code touched.
- **Reset/restore intact:** reset handler still calls
  `update(resetLesson(state, lesson.id))` at `:946` with the
  two-step confirm; `flush()` still unguarded and still a no-op
  after reset (`latestRef` null); restore path untouched. The
  35-check reset suite is claimed 35/35 (report-stated, §0 caveat).
- **"Continue learning" untouched:** `Dashboard.tsx:100-102`
  `nextLesson` rule is byte-for-byte the rule Worker A quoted
  (prefer `state.last` when unmastered, else first unmastered).
- **No Phase C, no civil-law leakage, no sticky header smuggled
  in:** `grep sticky` in `LessonPage.tsx` returns only the
  pre-existing "no sticky header" comment and an unrelated
  "sticky correctness" exercise comment; `src/styles/index.css`
  has 0 `position:sticky`. The sticky breadcrumb bar exists only as
  a named follow-up in the report, not in code. D-scope closed.

## 10. Live-check readiness — exact open questions

Nothing further in code or tests is needed before the push can be
requested (after the owner wakes and taps the approval — the push
itself is the parent's step, not this review's). The live browser
check must still settle, in this order:

1. **Breadcrumb discriminator (D3):** JS `element.click()` on the
   breadcrumb with **NO pre-click scroll** (do NOT use keyboard Tab
   — see N3, it scrolls the element into view), then read
   localStorage **immediately** on the Dashboard. Survives ⇒ the
   post-navigation races were the live cause (or are closed by the
   guard); breaks ⇒ pre-click scroll (or another path) is operative
   and the sticky-bar follow-up is needed. This is the single most
   important live result of this round.
2. **Defect (c) by wheel, 3/3 trials, desktop:** scroll a heading to
   the top by wheel (not `scrollIntoView`) and confirm the Dashboard
   names that section. **Repeat at mobile width (≤580 px)** with the
   heading ~95 px below the edge, to test the 86 px tolerance's
   mobile coverage (heading 100 px below the edge = container top
   +86). Also worth one desktop trial landing a heading 101–109 px
   below the edge, to observe the known 86-vs-77 overreach window
   (§4) — expected to name the next section; record it, do not treat
   it as a failure.
3. **Transition-window reality (first review §5 Q3):** is the lesson
   still mounted with pathname `/` when Layout's `scrollTo(0, 0)`
   fires in a real browser, or is the listener already removed per
   Worker A's analysis? If the latter, R2-B1's premise is jsdom-only
   and the guard is defence-in-depth for Layout plus a real fix for
   the clamp race only.
4. **localStorage read immediately after each leave** (breadcrumb and
   sidebar control), not just the Dashboard text — the stored
   `{section, y}` is the ground truth; the Dashboard line is derived.
5. **Sequencing note (not a defect):** Worker G's parallel
   independent verification of the run numbers is still in flight;
   the parent may wish to wait for it before requesting the push.
   Nothing in this review depends on it — my verdict rests on the
   static checks above — but it is the remaining independent check on
   the 669/669, tsc, build, and fail-before numbers I did not re-run
   (§0).

**Pre-existing items carried over, unchanged (not blocking):** the
Phase A button note (mastered-but-not-marked lesson still shows
"Mark as completed") and the reset-at-top path having no dedicated
test case (round-1 review §8.5). Neither was addressed; neither
blocks this round.

## 11. Summary

- D1 restored and sha-verified; D2 tolerance pinned to [86, 100);
  D5 mobile gap closed at 86 with CSS-verified offsets; D4 clamp
  test R2-B5 added and sound; D7/D8 header and comment accurate;
  D3 attribution corrected with the pre-click gap honestly disclosed
  and a concrete live discriminator; D6 counts reconcile to 669;
  scope confined to `LessonPage.tsx`; no Phase C / civil-law /
  sticky-header leakage.
- **0 blocking defects. 3 non-blocking nits (N1–N3)** — code-comment
  qualification, a §10 wording softening, and dropping the Tab arm
  of the live discriminator — all follow-up polish, none blocking.
- **FINAL VERDICT: READY** — for push (on the owner's approval tap)
  and then the live check in §10. READY does not mean the breadcrumb
  regression is proven fixed live; it means this round's in-scope
  work is complete and honestly reported, with the one unclosed
  primary mechanism (pre-click scroll) disclosed, discriminated by
  the live check, and queued as a named UI follow-up.
