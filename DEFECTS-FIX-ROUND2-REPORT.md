# PyMath Academy — Round-2 defects fix report

**Role:** Worker C — fix implementer.
**Date:** 2026-12-09 (work done ~02:52–03:30 IST).
**Second pass (Worker F):** 2026-12-09 ~03:36–03:55 IST — addressed the
independent reviewer's defects D2–D8 (D1, the reverted fix, was restored
by the coordinator before this pass and re-verified here: see §10).
Tolerance raised 77 → 86 (D5); new test cases R2h–R2l and R2-B5 added
(D2, D4); breadcrumb header and R2f comment corrected (D7, D8);
breadcrumb root-cause attribution and overclaims corrected (D3, D6).
All numbers in §3–§5 below are the fresh second-pass numbers, produced
by the current test files against the restored source — no manual `dist`
refresh was used in this pass.
**Source:** `~/workspace/your_files/pymath-source/` (clean reconstructed source;
round-1 fix already in it).
**Scope:** defect (c) "Stopped in …" names the PREVIOUS section, and the
breadcrumb-leave regression (live report (d)) that destroys the saved
position. No push, no live browser check, no Phase C, civil-law site
untouched, "Continue learning" untouched.
**Design authority:** `ROUND2-ROOTCAUSE.md` (Worker A); both root causes
re-verified against the code and the shipped CSS before implementing
(see §1).

## 1. Confirmed root causes (verified, not taken on trust)

### 1.1 Defect (c) — zero-tolerance threshold on the section CONTAINER

`nearestSectionId()`, `src/components/LessonPage.tsx:139-147` (was `:114-122`
pre-fix), used a zero-tolerance rule on the `<section>` container's top:

```ts
if (el.getBoundingClientRect().top <= 0) section = id;
```

Verified against the shipped CSS (`src/styles/index.css`, minified):

- `.lesson-section,.lab-panel{padding:22px;…;scroll-margin-top:16px}` —
  22 px padding-top, 16 px scroll margin.
- `.panel{…;border:1px solid var(--line);…}` — 1 px border.
- `h1,h2,h3,p,figure{margin:0}` — headings have no margins.
- No `position:sticky` anywhere in `index.css`/`math.css` (grep count 0);
  no `scroll-padding` anywhere (grep count 0).

So on desktop **heading top = container top + 23 px** (1 px border + 22 px
padding; 14 px on ≤580 px screens — the 13 px padding rule verified in
the shipped CSS inside the `@media(max-width:580px)` block, plus the
1 px border). Live scroll positions never land on the
exact boundary — a heading that looks "at the top" sits a fraction of a px
to ~one wheel notch below the edge — so whenever the heading landed more
than 23 px below the edge the container top was still positive, the `<= 0`
test failed, and the previous section won (live 3/3). The round-1 jsdom
tests only ever exercised container tops of exactly 0 or ≤ −100, never the
live failure band (container top +1 to ~+86 px). The standing "top == 0
does not count" hypothesis was wrong on the face of the code (`<= 0`
includes 0); the real mechanism is the zero tolerance + the 23 px
container-vs-heading offset. The Dashboard renders the stored section
verbatim (`Dashboard.tsx:114-115`), so the wrong value was already stored.

### 1.2 Breadcrumb regression — post-navigation scroll saved as reading, PLUS an unclosed primary mechanism

The only position writer is the auto-save effect
(`LessonPage.tsx:538-625`; `saveNow` `:547`, `flush` `:574`,
`onScroll` `:585-609`). Two distinct mechanisms destroy the position,
and the fix in this round closes only one of them — stated honestly
here, correcting the first version of this report, which called
Layout's `scrollTo(0,0)` "the destroyer" and claimed one guard "closes
BOTH races".

**Mechanism 1 — pre-click scroll (Worker A §2.2, the PRIMARY live
mechanism, NOT closed by this fix).** The breadcrumb sits at the top
of the article, off-screen once the learner has scrolled down, so
reaching/clicking it requires scrolling the page back to the top first.
That scroll lands while the pathname is still the lesson URL, so the
`isLessonPath` guard cannot block it — the auto-save faithfully
records `{section: "top", y: 0}` before the click ever happens. For a
human learner the breadcrumb is off-screen at y≈1200+, so reaching it
normally *requires* scrolling to the top first; the guard does not help
that path at all. Test R2-B4 *pins* saving a genuine scroll to the top,
which is exactly this pre-click scroll — so the suite itself locks in
the behaviour that destroys the position on that path. The only
follow-up that would close it is a sticky breadcrumb bar (a UI change,
owner decision required) — NOT implemented in this round.

**Mechanism 2 — post-navigation scrolls (closed by the guard, as
modelled in jsdom).** After the click, while the lesson is still
mounted and the pathname is already `/`, a scroll event can reach the
still-attached auto-save listener and record `{section: "top", y: 0}`,
persisted by the unmount `flush()`. Two such scrolls are modelled:
(a) the document-shrink clamp scroll event firing before the passive
cleanup removes the listener, with all sections then null → `"top"`
(Worker A §2.3 — the live post-navigation race; pinned by new test
R2-B5); (b) Layout's route-change `window.scrollTo(0, 0)`
(`src/components/Layout.tsx:198`) landing in the same window (pinned
by test R2-B1). On (b), Worker A §2.3 ruled the Layout-`scrollTo`
race **not real** in a browser — React runs child cleanups before
parent effect creates in the same passive flush, so the listener is
already removed before Layout's effect executes — and this report
offers no new evidence against that analysis: R2-B1 shows such a
window exists **in jsdom**, not that Layout's effect fires inside it
in a real browser. The guard is therefore defence-in-depth for (b)
and a real fix for (a) as modelled.

**The live discriminator (for the live check, §8 Q1):** a breadcrumb
click with NO pre-click scroll (JS click, or keyboard Tab to the
breadcrumb) with an immediate localStorage read — if the position
survives, the guard fixed the live cause; if it breaks, the pre-click
scroll is the cause and the follow-up is a sticky breadcrumb bar.
The sidebar link needs no scroll (fixed sidebar, always visible), which
is why that path survived live.

## 2. What changed (one file only)

**Only `src/components/LessonPage.tsx` changed in `src/`. `Layout.tsx` was not
touched. Test files changed in this second pass only as listed in §10
(new cases R2h–R2l and R2-B5, header/comment corrections); no existing
test assertion was changed or weakened.**

### 2.1 Defect (c): tolerance on the top-line rule — lines 101-147

- New constant `SECTION_TOP_TOLERANCE_PX = 86` (`:137`; was 77 in the
  first version of this fix — raised by the second pass, see below).
- `nearestSectionId()` now counts a section once its container top is
  within 86 px below the viewport top:
  `el.getBoundingClientRect().top <= SECTION_TOP_TOLERANCE_PX` (`:144`).
- Derivation of 86 (documented in the comment at `:101-136`, which
  replaces the stale round-1 comment so it describes the new rule
  truthfully, including WHY): a heading "at the top" may land up to
  ~100 px below the edge (one Chrome wheel notch, the coarsest live
  landing); minus the 14 px MOBILE container-to-heading offset (13 px
  padding on ≤580 px screens + 1 px border — the smaller offset, so
  the bound covers a full wheel notch on mobile too) = 86 px on the
  container top. On desktop the same 86 px covers headings up to
  109 px below the edge (86 + 23). The first version used 77
  (100 − 23, desktop only), which covered a heading only to 91 px
  below the edge on mobile — a mobile wheel-notch landing with the
  heading 92–100 px below the edge still named the previous section.
  The tolerance also covers the +16 px landing of
  `scrollIntoView()` on a section (`scroll-margin-top:16px`). The bound
  is deliberately below 100 px on the container top: a section whose
  top is 100 px below the edge is not "at the top" and must still name
  the previous section. Test R2f pins the tolerance BELOW 100 px
  only — it does not pin the value itself; the value is pinned by
  tests R2h–R2l (R2l, +86, needs tolerance ≥ 86; R2f needs < 100),
  so the pinned range is **[86, 100)**. Section ids, their order, and
  the Dashboard rendering are untouched.

### 2.2 Breadcrumb regression: lesson-side navigation guard — lines 149-175, 585-609

- New module helper `isLessonPath(pathname, lessonId)` (`:167-175`):
  true while the browser is still on this lesson's page, judged from the
  last two path segments (`…/lessons/<id>`). Basename-agnostic — works
  under `/` and under `/Muse-pymath/`.
- `onScroll` (`:585-609`) now returns early once navigation has started:
  `if (!isLessonPath(window.location.pathname, lessonId)) return;`
  (`:607`), placed after the existing `restoringRef` check. The check
  reads `window.location.pathname` fresh at event time — the location
  the component rendered with lags behind during the transition, so a
  `useLocation()` value would be stale here.
- This guard closes the TWO POST-NAVIGATION races as modelled in
  jsdom: the Layout `scrollTo(0,0)` scroll event (R2-B1) and the
  document-shrink clamp scroll event (R2-B5) both arrive after
  the pathname has already changed, so both are ignored. It does
  NOT close the primary live mechanism — the pre-click scroll to
  reach the breadcrumb (§1.2, mechanism 1), which lands while the
  pathname is still the lesson URL. The first version of this report
  claimed "this one guard closes BOTH races" without that
  qualification; that claim is withdrawn. The unmount
  `flush()` (`:574-584`) is unchanged and still saves the last genuine
  position from `latestRef` — so leaving keeps the position instead of
  destroying it. The guard cannot swallow genuine reading: a real
  scroll while still on the lesson (pathname still this lesson's URL)
  is saved exactly as before (pinned by test R2-B4 — a genuine scroll
  to the top MUST still save `{section: "top", y: 0}`).
- The breadcrumb link itself (`:624-626`) is unchanged.

## 3. Evidence — new suites: failing before, passing after

Baseline was recorded BEFORE any `src/` edit (2026-12-09 ~02:52–03:00 IST),
final runs after the fix (~03:15–03:30 IST). Each suite builds the bundle
itself with vite as part of its run. **Second pass (Worker F,
~03:36–03:55 IST):** the new cases below were run pre-fix and post-fix
against the restored source through the test files themselves (the
coordinator's line-161 harness fix is in place, §7); no manual `dist`
refresh was used. The pre-fix revert was tolerance 86 → 0 and the
`isLessonPath` guard commented out — the same two-hunk revert Worker D
used — with the fixed file saved aside first and restored byte-for-byte
afterwards (sha256 proven, §10).

### 3.1 `tools/test-defect1-round2-section-label.mjs` — 29 checks

| | Before | After |
|---|---|---|
| Result | **19 PASS / 10 FAIL**, exit 1 | **29 PASS / 0 FAIL**, exit 0 |

Failing before (exactly the 10 expected — every case whose container
top is in (0, 86]):

- R2a "Worked example" top=+0.5 (fractional) → saved `"understand"`,
  expected `"worked"`.
- R2b "Try the idea in Python" top=+2 → saved `"worked"`, expected
  `"try-python"`.
- R2c "Assessment" top=+8 → saved `"practice"`, expected `"assessment"`.
- R2h "Worked example" top=+16 (scroll-margin landing) → saved
  `"understand"`, expected `"worked"`.
- R2i "Try the idea in Python" top=+40 (coarse wheel step) → saved
  `"worked"`, expected `"try-python"`.
- R2j "Worked example" top=+77 (full wheel notch, desktop) → saved
  `"understand"`, expected `"worked"`.
- R2l "Assessment" top=+86 (full wheel notch, mobile) → saved
  `"practice"`, expected `"assessment"`.
- R2g (setup) "Assessment" top=+8 → saved `"practice"`.
- R2g Dashboard "Stopped in Assessment" → showed "Stopped in Practice".
- R2g Dashboard "does NOT name Practice" → showed "Stopped in Practice".

Passing before and after (boundary guards + controls): R2d top==0,
R2e top==-1, R2f top=+100 → `"understand"` (control pins the tolerance
below 100 px only — it does NOT pin the value; see §2.1), R2k
top=+150 → `"understand"` (negative control). All 10 failures are
fixed by the tolerance; no check was weakened.

Pinning check (tolerance 77, guard active): the suite went
**28 PASS / 1 FAIL** with ONLY R2l failing — proving R2l pins the
86 value specifically (77 passes every other case). Together with
R2f (< 100), the pinned range is T ∈ [86, 100).

### 3.2 `tools/test-defect-round2-breadcrumb.mjs` — 43 checks

| | Before | After |
|---|---|---|
| Result | **35 PASS / 8 FAIL**, exit 1 | **43 PASS / 0 FAIL**, exit 0 |

Failing before (exactly the 8 expected, all R2-B1 and R2-B5): after
leaving via the breadcrumb the stored position was
`{"section":"top","y":0}` instead of `{"section":"worked","y":1200}`,
and the Dashboard read "Stopped in Top of the lesson". The R2-B1
canary passed in both runs (lesson still mounted right after the click,
pathname already `/`), confirming the live window the guard closes as
modelled. The R2-B5 clamp-dispatched canary also passed in the pre-fix
run (the observer fired while the lesson DOM was gone), proving the
clamp case is not vacuous — the scroll event genuinely reached the
still-attached listener pre-fix. R2-B2 (sidebar leave), R2-B3 (plain
breadcrumb leave) and R2-B4 (genuine scroll to the top saves
`{top, 0}` and is kept on leaving) passed before and after — the guard
discriminates exactly as pinned.

## 4. Evidence — full existing suites: no regressions

Baseline (pre-fix) and final (post-fix) runs of every `tools/test-*.mjs`
suite, run sequentially (several share ports/outDirs, so they cannot run
concurrently). **Second-pass numbers (Worker F, ~03:47–03:53 IST,
all run through the current test files against the restored source
after the D1 restore and the 86 tolerance).** Note on the table: the
11 pre-existing suites were run once in this pass, post-fix only —
their "Baseline" column repeats Worker C's / Worker D's pre-fix
numbers (the pre-existing code is untouched by this round, so no
pre-fix re-run was needed); the two round-2 suites' baselines are
this pass's own revert runs (§3).

| Suite | Baseline | Final |
|---|---|---|
| `test-defect1-section-label.mjs` (round-1 defect 1) | 20 PASS / 0 FAIL | 20 PASS / 0 FAIL |
| `test-defect2-reset.mjs` (reset fix (e)) | 35 PASS / 0 FAIL | 35 PASS / 0 FAIL |
| `test-phase-b-regression.mjs` | 16 PASS / 0 FAIL | 16 PASS / 0 FAIL |
| `test-phase-b-jsdom.mjs` | 38 PASS / 0 FAIL | 38 PASS / 0 FAIL |
| `test-phase-b-state.mjs` | 42 PASS / 0 FAIL | 42 PASS / 0 FAIL |
| `test-phase-a-jsdom.mjs` | 116 PASS / 0 FAIL | 116 PASS / 0 FAIL |
| `test-phase-a-state.mjs` | 44 PASS / 0 FAIL | 44 PASS / 0 FAIL |
| `test-graph-parser.mjs` | 152 passed / 0 failed | 152 passed / 0 failed |
| `test-graphlab-render.mjs` | 29 passed / 0 failed | 29 passed / 0 failed |
| `test-audit2-wb.mjs` | 82 PASS / 0 FAIL | 82 PASS / 0 FAIL |
| `test-worker-c-fixes.mjs` | 23 PASS / 0 FAIL | 23 PASS / 0 FAIL |
| **Existing-suite total** | **597 PASS / 0 FAIL** | **597 PASS / 0 FAIL** |
| New round-2 suites (§3) | 19/29 + 35/43 (pre-fix, second pass) | 29/29 + 43/43 |
| **Grand total, all 13 suites** | — | **669 PASS / 0 FAIL** |

How each count was obtained in THIS pass: every suite was run with
`node tools/<suite>.mjs` from the repo root and its `RESULT:` line
recorded (graph-parser and graphlab-render print their totals in a
different format — "152 passed, 0 failed (152 checks)" and "GraphLab
render: 29 passed, 0 failed" — counted the same way). The label
suite's pre-fix baseline (19/29) and the breadcrumb suite's (35/43)
come from the §3 revert runs; the pre-existing suites were run once,
post-fix only, and match Worker C's and Worker D's 597 exactly.

## 5. Typecheck, build, verify-fixes.sh

- `npx tsc --noEmit` — **exit 0** (run before and after the fix;
  re-run in the second pass after the 86 change — exit 0).
- `npm run build` — **exit 0** (`✓ built in ~14 s`; chunk-size warning
  only, pre-existing; second pass: `✓ built in 13.66s`).
- `tools/verify-fixes.sh` (against the fresh `dist/` build) —
  **11 PASS / 4 FAIL / 1 MANUAL** (second pass, same totals and same
  4 FAILs). The 4 FAILs are pre-existing and
  unrelated to this round (none is in `LessonPage.tsx`, the only file
  changed): 05b (My Progress `PROJECTS.map` heuristic — the source
  DOES contain `PROJECTS.map` at `src/components/ProgressPage.tsx:167`;
  the bundle heuristic does not recognise the minified form), 09 (CSP
  meta), 12 (service worker), 13 (SVG fills) — 09/12/13 are documented
  in the script's own header as expected FAILs (P2/P3 items out of scope
  for the reconstruction). 14 is MANUAL (warm-worker heuristic, needs a
  live Run). No check in this script regressed: the same checks fail
  on this source with or without this round's change, because the change
  is confined to the lazy `LessonPage` chunk while 05b/09/12/13 inspect
  the index chunk / `index.html` / CSS.

## 6. Deliberately NOT changed (and why)

- **Reset fix (e)** (`LessonPage.tsx` reset handler, `update(resetLesson(…))`
  at `:946`): untouched — verified live in both rounds, and the
  breadcrumb guard cannot resurrect a reset position: after a reset
  `latestRef` is null, so the unmount `flush()` is a no-op. The
  35-check reset suite still passes 35/35.
- **Exact-position restore** (restore effect with the retry-until-settled
  `restoringRef` guard): untouched — verified live; the (c) fix changes
  only *which section id* is recorded alongside `y`, and the restore
  uses `y` only.
- **Storage key/schema** (`py-math-academy.v1`, `sanitizePositions`,
  `recordPosition`, `positionFor`, `resetLesson` in `src/lib/progress.tsx`):
  untouched.
- **Lesson content, section ids / `SECTION_IDS` order, Dashboard
  rendering**: untouched.
- **"Continue learning"** (`Dashboard.tsx:100-102`, `nextLesson` rule):
  untouched — separate bug, needs an owner product decision (resume-last
  vs. first-incomplete), per the brief and Worker A's §3.
- **`Layout.tsx`**: untouched — the fix is lesson-side, as pinned; no
  Layout deferral was needed.
- **No test file was changed in the FIRST version of this fix — but
  that statement is stale as of the second pass.** The coordinator
  changed `tools/test-defect1-round2-section-label.mjs:161` after the
  first report was written (the one-line harness fix, §7), and the
  second pass changed both round-2 test files: the label suite gained
  cases R2h–R2l (and header/comment corrections, §10), the breadcrumb
  suite gained case R2-B5 and a rewritten header (§10). No existing
  test assertion was changed or weakened in either pass.

## 7. BLOCKER FOUND AND WORKED AROUND — test-harness bug in the new label suite (FIXED by the coordinator after the first report)

**The bug.** `tools/test-defect1-round2-section-label.mjs` built into one
directory and served from another:

- Line 88: `const OUT = join(ROOT, "dist-defect1-round2");` — the static
  server serves `dist-defect1-round2`.
- Line 161: `vite build --outDir dist-defect1-test` — the build writes
  to `dist-defect1-test`.

Every other jsdom suite builds into the directory it serves (verified by
grep across all `tools/test-*.mjs` files); this file is the only
mismatch — a copy-paste slip (its header comment even says "outDir
dist-defect1-round2 … deliberately different … so concurrent runs cannot
collide"). Consequence: the suite always executes the STALE
`dist-defect1-round2` (last built 2026-12-08 21:19:16 UTC, pre-fix code
with `top <= 0`), no matter what the current source contains — so it
could never go green from a `src/` fix alone.

**How it was found.** After the src fix, the suite still failed 13/6
with byte-identical failures. A jsdom probe of the freshly built bundle
saved `"worked"` correctly at the same geometry, while the test saved
`"understand"`; temporary instrumentation (added to `nearestSectionId`,
since removed — see below) showed the function was NEVER called in the
test run, and the page's bundle script was `index-C0z90rYu.js` — the
stale `dist-defect1-round2` index — while `dist-defect1-test` held the
fresh fixed build. The stale chunk (`LessonPage-DWDC7QhE.js`) contains
`top<=0` and no debug code; the fresh chunk contains `top<=Se`,
`Se=77`.

**Workaround used (no test file touched).** I refreshed the served
build directory with the test's own intended parameters:

```
PYMATH_BASE=/ node_modules/.bin/vite build --outDir dist-defect1-round2
```

(exit 0; resulting chunk `LessonPage-CcwYHrXB.js`, `Se=77`,
`top<=Se`, no debug code). The official, unmodified test file then
went 19/19. This changes no assertion, threshold, or geometry — it
makes the served artifact match the current source, which is what the
test's header says it does. It is a one-time refresh, not a durable
fix: the next `src/` change will again leave `dist-defect1-round2`
stale, because the test's own build step still writes elsewhere.

**Status now (second pass): FIXED.** The coordinator applied the
one-line repair (`:161` now builds `--outDir dist-defect1-round2`,
matching the served directory). All second-pass numbers in §3–§5 were
produced by the test files themselves against the restored source, with
no manual `dist` refresh — the label suite's fail-before flip (19/29
on reverted source, 29/29 on fixed source) through the repaired file
proves the harness now measures the code it claims to measure. The
manual-refresh workaround described below is therefore historical
only; it is retained for the record of how the first 19/19 was
obtained.

**Temporary instrumentation.** During diagnosis I briefly added a
`__nearestDbg` recorder to `nearestSectionId()` (3 runs of a debug
COPY of the test in `/tmp`, never the repo's test file). It is fully
removed from `src/` — verified by `grep -c __nearestDbg
src/components/LessonPage.tsx` = 0, and the final `tsc` + `build` +
all suites above were run against the clean source. The debug copies
live only in `/tmp` (`/tmp/test-r2a-debug.mjs`, `/tmp/probe-r2a.mjs`,
`/tmp/bisect.mjs`); nothing in `~/workspace` was left behind by them.

## 8. Open questions for the next live check (for the parent agent)

1. **Breadcrumb click with NO pre-click scroll, read localStorage
   immediately.** Click the breadcrumb without scrolling the page back
   to the top first (e.g. keyboard Tab to it, or a JS `element.click()`
   that does not scroll into view), then read localStorage immediately
   after landing on the Dashboard. **This is the discriminator for
   whether the guard fixed the live cause: if the position survives,
   the post-navigation races (§1.2, mechanism 2) were the live cause;
   if it still breaks, the pre-click scroll (§1.2, mechanism 1) is
   the cause and the guard is insufficient for the live path — the
   follow-up is then a sticky breadcrumb bar, a UI change needing an
   owner decision, NOT a further guard tweak.** Note the honest limit
   of this round's fix: a learner who *manually* scrolls all the way
   to the top to reach the breadcrumb *before* clicking will still
   have that scroll recorded — it is indistinguishable from genuine
   reading, and test R2-B4 pins that behaviour as correct — so the
   live check must use the no-pre-click-scroll method to isolate the
   fixed mechanism.
2. **Defect (c) by wheel, 3/3 trials, desktop AND mobile.** After the
   fix, scroll a heading to "the top" by wheel (not by
   `scrollIntoView`) and confirm the Dashboard names that section in
   3/3 trials — the fix must survive ordinary human scrolling, not
   just exact-boundary positioning. Repeat at **mobile width
   (≤580 px)** with the heading ~95 px below the edge, to test the
   86 px tolerance's mobile coverage (heading 100 px below the edge
   on mobile = container top +86).
3. **(4) "Continue learning" product question** for the owner before
   anyone touches `Dashboard.tsx:100-102`: should it resume the last
   lesson, or open the first incomplete lesson?

## 9. Files changed

- `src/components/LessonPage.tsx` — ONLY file changed in `src/`:
  - `:101-137` — updated `nearestSectionId()` comment (round-2
    tolerance, WHY, both viewport offsets) + `SECTION_TOP_TOLERANCE_PX
    = 86` (`:137`; 77 in the first version, 86 since the second pass).
  - `:144` — `nearestSectionId()` uses `top <=
    SECTION_TOP_TOLERANCE_PX`.
  - `:149-175` — new `isLessonPath()` helper + comment.
  - `:585-609` — `onScroll` navigation guard (`:607`).
- `tools/test-defect1-round2-section-label.mjs` — second pass: added
  cases R2h (+16), R2i (+40), R2j (+77), R2k (+150), R2l (+86);
  corrected the R2f comment (pins < 100 only); header case list
  updated. No existing assertion changed. (Plus the coordinator's
  one-line `:161` harness fix, §7.)
- `tools/test-defect-round2-breadcrumb.mjs` — second pass: added case
  R2-B5 (clamp race); header rewritten to describe the breadcrumb
  regression accurately (R2-B1 DOES dispatch a synthetic scroll event;
  P5/P6 probe references removed); scroll-stub comment corrected.
  No existing assertion changed.
- `DEFECTS-FIX-ROUND2-REPORT.md` — this report (second-pass revision).
- Build artifacts refreshed (not source): `dist/` (via `npm run build`),
  `dist-defect1-round2/` (manual refresh in the first pass, see §7;
  rebuilt by the suite itself in the second pass),
  `dist-defect1-test/` and the other per-suite outDirs (rebuilt by the
  suites themselves as they run).
- NOT changed: `src/components/Layout.tsx`, `src/components/Dashboard.tsx`,
  `src/lib/progress.tsx`, any lesson content, reset handler, restore
  effect, storage key/schema, or any existing test assertion.

## 10. Second pass (Worker F) — reviewer defects D2–D8, and D1 re-verification

**D1 (BLOCKING, resolved by the coordinator before this pass —
re-verified here):** at pass start `src/components/LessonPage.tsx`
was byte-identical to Worker D's saved fixed copy (sha256
`09557ed52f7b4a7ff31eade6bbcb802a580dafcc7aec0e606d606b810dd93648`,
tolerance 77 at `:131`, guard active at `:601`, 0 `VERIFIER` markers).
The only `src/` change in this pass is the tolerance 77 → 86 plus its
comment; the fixed file's sha256 after this pass is
`4241fe58f4bf57da49b17ea4a65f38927c902c4f0d6ad3b02517f8db310e8c06`.

**D2 (HIGH) — label tests now pin the tolerance:** added R2h (+16,
scroll-margin landing), R2i (+40, coarse wheel step), R2j (+77, full
wheel notch on desktop), R2k (+150, negative control — must name the
previous section). Pre-fix (tolerance 0) all of R2h/R2i/R2j fail
alongside R2a/R2b/R2c/R2l (§3.1); the suite now distinguishes a
tolerance of 9 or 99 from the designed value.

**D5 (MEDIUM) — mobile gap closed:** the 14 px mobile offset was
verified in the shipped CSS before asserting it (13 px
`.lesson-section` padding inside the `@media(max-width:580px)` block,
+ 1 px border). Tolerance raised 77 → 86 (covers a heading 100 px
below the edge on mobile too; still < 100, so R2f holds). Added R2l
(+86, must name that section); at tolerance 77 the suite goes 28/1
with ONLY R2l failing, proving R2l pins 86 specifically. Code
comment now states both offsets (23 px desktop / 14 px mobile) and
why 86. Pinned range is now T ∈ [86, 100).

**D4 (HIGH) — clamp-race test added:** new case R2-B5
(`tools/test-defect-round2-breadcrumb.mjs`) simulates the
document-shrink clamp race faithfully — a MutationObserver armed
before the click fires as a microtask the moment the lesson DOM
disappears (before the passive-cleanup task), sets scrollY to 0 and
dispatches a scroll event synchronously while the listener may still
be attached. It FAILS pre-fix (35/43 run: all 4 R2-B5 storage/
dashboard checks fail with stored `{top, 0}`) and PASSES post-fix
(43/43); the pre-fix run's clamp-dispatched canary passed, proving
the case is not vacuous. No faithful-simulation caveat was needed.

**D7 (LOW) — breadcrumb test header rewritten:** the header now
describes the breadcrumb regression (not the round-1 midpoint
defect), lists R2-B1–R2-B5 honestly (R2-B1 DOES dispatch a synthetic
scroll event), and the P5/P6 probe references are removed (the P1
reference in R2-B3 is likewise removed); the scroll-stub comment no
longer claims the test never dispatches a scroll event itself.

**D8 (LOW) — R2f comment corrected:** it now states exactly that
+100 pins the tolerance below 100, nothing more, and points to
R2h–R2l as the cases that pin the value.

**D3 (HIGH) — breadcrumb attribution corrected:** §1.2/§2.2/§8.1
rewritten per Worker A — the pathname guard closes the two
post-navigation races as modelled (clamp race R2-B5; Layout
`scrollTo` window R2-B1, whose live reality Worker A ruled out)
but does NOT close the primary pre-click-scroll mechanism; the
"closes BOTH races" claim is withdrawn, the live discriminator is
stated (§8 Q1), and the R2-B4 tension (the suite pins the very
behaviour that destroys the position on the pre-click path) is
surfaced, not buried. No sticky breadcrumb/header was implemented
(UI change, owner decision required).

**D6 (MEDIUM) — report overclaims/stale statements fixed:** §2.1 no
longer says R2f "pins" 77 (it pins < 100 only); §2.2 no longer says
the guard "closes BOTH races"; §6 no longer says "no test file was
changed"; §3–§5 now carry fresh second-pass numbers with the
provenance of each count stated (how each suite count was obtained
in this pass); the "650 PASS / 0 FAIL" total is replaced by the
fresh **669 PASS / 0 FAIL** (597 pre-existing + 29 + 43).

**Not addressed:** nothing in D2–D8 was left unaddressed. The
reviewer's §5 live-check questions (Q1–Q5) remain open for the live
browser check, which is out of scope for this pass.
