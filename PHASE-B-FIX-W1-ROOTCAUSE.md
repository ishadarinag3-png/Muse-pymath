# PyMath Academy — Phase B Fix, Worker 1: Reproduce & Root Cause

**Date:** 2026-12-05 · **Worker:** W1 (reproduce & root cause only) · **Scope (literal):**
live Phase B defect only — exact-position restore + Dashboard stopped line.
No code fixed (Worker 2 does that). No lesson content, parser, or Pyodide
changes. No Phase C work.

**Live defect (per brief, confirmed twice 2026-12-05 ~09:01 and ~09:03 IST,
cloud browser Environment 1, main `ac342a23` / source `64f99f50`):** open
the Addition maths lesson, scroll so "Worked example" is at the top of the
viewport, wait 5 seconds, leave via the Dashboard link, click "Continue
learning" — the lesson opens at the TOP, not at Worked example. The
Dashboard Continue hero shows only the generic hero text — NO stopped
section name and NO date. The new bundle serves live, so this is not a
stale-cache artifact *as far as the bundle shows* (but see §5 — that
qualification matters).

**Deliverables:** this report + the failing regression test
`tools/test-phase-b-regression.mjs` (14 PASS / 2 FAIL on current code,
exit 1 — see §4). No source file was changed by this worker.

## 1. Verdict in one paragraph

**One defect is CONFIRMED and reproduced:** the restore is single-shot —
it runs exactly once, in one `requestAnimationFrame` after mount, clamps
the saved `y` against whatever `document.documentElement.scrollHeight`
happens to be at that first frame, and never retries — and the clamped
restore then **overwrites the good saved position with the clamped value**
via the scroll handler, so the correct position is destroyed, not just
missed (§2). **But that defect alone does NOT fully explain the live
failure:** for the Addition lesson, post-mount layout growth in a real
browser is small (all content renders synchronously), so the clamp cannot
plausibly pin `y` to ~0 for this lesson — and the Dashboard symptom (no
stopped line at all) requires the *save* to have failed, which I could
**not** reproduce under any faithful model: the full live journey passes
end-to-end with real scroll-event flow (R1), the leaving flush passes
(R3), and the existing 38-check jsdom suite passes (§3). So: the restore
half has a confirmed in-code cause; the save half has **no confirmed
in-code cause** — the leading unconfirmed hypothesis is the tester's
browser running a stale pre-Phase-B build (§5), which explains both
symptoms with one cause. Do not present the restore defect as the whole
story.

## 2. Confirmed root cause — single-shot restore + self-overwrite

### 2a. The restore runs once and clamps against unsettled layout

`src/components/LessonPage.tsx:388-408` (restore-on-mount effect):

```tsx
useEffect(() => {
  if (hash) return;
  if (restoredRef.current === lesson.id) return;
  restoredRef.current = lesson.id;
  const saved = positionFor(state, lesson.id);
  if (!saved) return;
  const frame = requestAnimationFrame(() => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const y = Math.min(Math.max(saved.y, 0), maxScroll);   // <-- clamp, once
    window.scrollTo({ top: y, left: 0, behavior: "auto" });
  });
  return () => cancelAnimationFrame(frame);
}, [lesson.id, hash]);
```

There is no retry, no second `requestAnimationFrame`, no
`document.fonts.ready`, no `ResizeObserver`, no re-check after layout
settles. Whatever `scrollHeight` is at that first frame decides the
landing spot permanently. If layout is still settling then (webfonts
swapping in, late layout), `maxScroll` is small and the saved `y` is
clamped toward the top — the lesson "opens at the top".

### 2b. The clamped restore overwrites the good saved position

The restore's own `window.scrollTo` fires a `scroll` event, which the
auto-save handler treats as a user scroll
(`LessonPage.tsx:465`: `onScroll = () => saveThrottled({ section:
nearestSectionId(), y: window.scrollY })`). The throttled writer
(`:433-452`) saves it through the provider (`recordPosition` in
`src/lib/progress.tsx:383`, provider save-on-change effect `:456-460`
writes `localStorage`). Nothing distinguishes a restore-caused scroll
from a user scroll. So a clamped restore does not just land wrong — it
**persists the wrong position**, destroying the good saved value. After
that, no later correct restore is possible, because the saved value
itself is now the clamped one.

Reproduced in the regression test (R2, see §4): seed
`{ section: "worked", y: 1200 }` for `addition`, let the restore run
while `scrollHeight` is still the settling value (900, innerHeight 800
→ `maxScroll` 100), then let layout settle to the full height:

- restore issues exactly one scroll: `scrollTo({ top: 100, behavior: "auto" })`
- after layout settles, `scrollY` is still **100**, not 1200
- stored position is now `{"addition": {"section": "revision", "y": 100,
  "at": <fresh timestamp>}}` — the seed `y: 1200` is gone, overwritten
  by the clamped value. (The section `"revision"` is a jsdom artifact:
  with no fake layout installed at restore time, every section's
  `getBoundingClientRect().top` is 0, so `nearestSectionId()` returns
  the last id; the `y: 100` overwrite is the defect, not the section
  string.)

### 2c. Why the existing suite cannot catch this

`tools/test-phase-b-jsdom.mjs` stubs `document.documentElement.scrollHeight`
to a constant **10000 from t=0** (lines ~150-157) and `window.scrollTo`
to a stub that records calls but **does not dispatch a scroll event**
(the test dispatches scroll events manually, line ~433). So the suite
proves the wiring works *given* a settled layout and *given* synthetic
events. It can never observe a clamp against unsettled layout, nor a
restore overwriting its own saved position — both need the real
scroll/layout timing the stubs remove.

## 3. What I ruled out (with evidence)

| # | Hypothesis | Verdict | Evidence |
|---|---|---|---|
| 1 | Live chunk is stale / Phase B code not live | **RULED OUT** | Fetched the LIVE chunk `https://ishadarinag3-png.github.io/Muse-pymath/assets/LessonPage-DeKQ_B5m.js` (browser.open, 2026-12-05 03:38 UTC): it contains the Phase B code — `SECTION_IDS` (`we`), `nearestSectionId` (`ke()`), the restore effect with `requestAnimationFrame` + `scrollHeight` clamp + `scrollTo({top, behavior:"auto"})`, and the auto-save effect with `addEventListener("scroll",_,{passive:!0})`, `pagehide`, `visibilitychange`, 1000 ms throttle. Local `dist/assets/LessonPage-DeKQ_B5m.js` has the identical content-hashed filename and identical minified code; local `dist/assets/index-C_wRIOt2.js` contains `"positions"` (17 hits) and `"Stopped in"`. Live code == local dist == source. |
| 2 | A container scrolls instead of the window (scroll events never reach the `window` listener) | **RULED OUT** | Built CSS `dist/assets/index-BDXvuXof.css`: `.app-shell{min-height:100vh}`; `.workspace{margin-left:var(--sidebar-width);min-width:0}`; `.main-content{max-width:1440px;margin:0 auto;padding:...}`; `body{margin:0;min-width:280px}` — **no `overflow` on `html`/`body`/`#root`/`.workspace`/`.main-content`**. The only `overflow-y:auto` is the fixed `.sidebar` (the nav, not the lesson). The lesson page scrolls the window. Confirms the coordinator's CSS reading. |
| 3 | `nearestSectionId()` throws on a missing section | **RULED OUT** | `LessonPage.tsx:101-109`: `if (!el) continue` null-checks every section. Also verified the Addition lesson (`src/data/lessons-math.ts:210`, id `"addition"`): it has NO `simpleExplanation`, so `#simple` is absent and 8 of the 9 ids exist (`learn`, `understand`, `worked`, `try-python`, `practice`, `assessment`, `connection-ai`, `revision`); all render through `LessonRoute`/`LessonPage`. A missing section cannot throw in the scroll handler. |
| 4 | KaTeX / lesson content renders asynchronously, so layout is still growing long after mount | **RULED OUT as the main mechanism for this lesson** | `Equation` (`src/components/math/Equation.tsx`) renders with `katex.renderToString` via `dangerouslySetInnerHTML` **during render** — synchronous (`src/lib/katex.ts:7-13`). `BilingualText` and `Diagram` (incl. the Addition lesson's inline-SVG `visual`) also render synchronously; the lesson has no `<img>`. The only post-mount growth is the webfont swap (Inter Variable + Noto Sans Gurmukhi from CDN, `font-display:swap`) — a few percent of height, not an order of magnitude. That shifts a restored `y` by at most a few hundred px; it cannot pin `maxScroll` near 0 at restore time. This is why §2 is a *real weakness* but not, on its own, a proven explanation of the live session for this lesson — see §5. |
| 5 | The scroll handler / save path is broken under real scroll-event flow | **RULED OUT by experiment** | Regression test R1 models the real flow exactly: `window.scrollTo` moves the position **and** dispatches the scroll event asynchronously (coalesced; no event when the position does not change, as in a real browser); the test never dispatches a scroll event itself. Full live journey on `addition` — scroll to Worked example (y=1600), wait 5 s, leave via the breadcrumb Dashboard link, return via Continue — **passes end to end**: position saved (`{section:"worked", y:1600}`), Dashboard shows "Stopped in Worked example · 5 Dec", Continue restores to 1600 ±40 px. R3 (leaving flush with a trailing save pending) also passes: the unmount cleanup flushes the latest position (2400, not the last throttled 1200). |
| 6 | Layout's route-change effect fights the restore (`scrollTo(0,0)` after it) | **RULED OUT** | `src/components/Layout.tsx:177-199`: the effect skips `scrollTo(0,0)` when the route is `/lessons/:id` **and** `positionFor(state, lessonId)` exists; focus still moves to `#main-content` with `preventScroll: true`, and the effect runs in the same commit *before* the restore's `requestAnimationFrame` fires (child effects run before parent effects, and the rAF fires after paint), so the restore wins the ordering. R1's passing Continue-return confirms this end to end. |
| 7 | Provider never persists / `sanitizePositions` drops the entry | **RULED OUT** | `src/lib/progress.tsx:456-460` save-on-change effect writes the whole state on every change; `sanitizePositions` (`:166-184`) keeps a known lesson id with a non-empty `section` and finite `y ≥ 0` — `"addition"` / `"worked"` / `y≈1600` passes. R1 asserts the entry in `localStorage` after a real scroll, and B7 in the existing suite covers migration. |
| 8 | Dashboard reads the wrong lesson / wrong section id | **RULED OUT** | `src/components/Dashboard.tsx:114-121,211-219`: `stopped = positionFor(state, state.last)`; `SECTION_LABELS` has all 9 ids + `"top"`; renders only when `stopped && stoppedSection && stoppedDate`. R1 asserts the line renders with the real section name and today's UTC date. `state.last` is set to `"addition"` by the mount effect (`LessonPage.tsx:371-378`), and the Continue link targets it (asserted in R1). |

## 4. Failing regression test

**File:** `tools/test-phase-b-regression.mjs` (new, 564 lines; no existing
file modified, no source changed).

**What it models that `test-phase-b-jsdom.mjs` does not:**

- **R1 — real scroll-event flow, full live journey on `addition`:**
  `window.scrollTo` sets the position *and* dispatches the scroll event
  asynchronously (coalesced; no event for a no-op scroll). The test never
  dispatches a scroll event itself. Scroll to Worked example (y=1600),
  wait 5 s (the live repro wait), assert the position is in
  `localStorage`, leave via the breadcrumb Dashboard link, assert the
  Dashboard shows the stopped section + today's date, click Continue,
  assert restore to 1600 ±40 px.
- **R2 — restore vs settling layout:** `scrollHeight` is small while
  layout settles (900 vs innerHeight 800 → `maxScroll` 100) and becomes
  the full 10000 only after the restore's scrollTo is observed (layout
  settles just after the restore — the real-browser hazard). Seed
  `{section:"worked", y:1200}`; assert scrollY is 1200 ±40 px after
  settling, and the stored position is still `y:1200`.
- **R3 — leaving flush with a trailing save pending:** scroll to 1200
  (saved immediately), scroll to 2400, navigate away <1 s later;
  assert the flush saved 2400 and the Dashboard shows "Try the idea in
  Python".

**Runs (from `~/workspace/your_files/pymath-source/`):**

| Command | Exit | Result |
|---|---|---|
| `node tools/test-phase-b-regression.mjs` | **1** | **14 PASS / 2 FAIL** (R2's two assertions; R1 11/11 and R3 3/3 pass) |
| `node tools/test-phase-b-jsdom.mjs` (re-run, baseline) | 0 | **38 PASS / 0 FAIL** — the pre-existing suite is still green; the new test is the one that fails |

Failure output (verbatim, final run):

```
  note: restore scrollTo observed: true, calls: [{"top":100,"behavior":"auto"}]
FAIL: R2 after layout settles, scrollY is the saved position (1200 +/-40 px), not the clamped value — scrollY: 100, expected ~1200, scrollTo calls: [{"top":100,"behavior":"auto"}]
FAIL: R2 the saved position survives the restore (not overwritten by the clamped value) — {"addition":{"section":"revision","y":100,"at":1796442544968}}

RESULT: 14 PASS / 2 FAIL
```

The test uses its own port/outDir (8907 / `dist-phase-b-regression`) so it
cannot collide with the phase-b suite (8904 / `dist-phase-b-test`). The
R2 "restore ran while settling" observation is logged, not asserted, so
the test goes green after a correct fix (a fixed restore that retries
after settling produces the post-settle scrollY 1200 and stored y 1200
the assertions require).

## 5. What is NOT confirmed — the save half of the live failure

The live report has **two** symptoms, and they do not have the same
status:

- **Restore symptom ("opens at the top")** — explained by §2 *if*
  layout was still settling at restore time. Confirmed as a real defect
  by R2.
- **Dashboard symptom ("no stopped section, no date")** — this means
  `positionFor(state, state.last)` was `undefined` on the Dashboard in
  that live session, i.e. **no position was in provider state at all**,
  in-session (no reload was involved, so this is not a persistence
  question). I could not reproduce any save-path failure: R1 passes the
  whole journey under real scroll-event flow, R3 passes the flush, and
  the 38-check suite passes. The save path works under every faithful
  model available in jsdom.

**Leading unconfirmed hypothesis for the save half: the tester's browser
ran a stale pre-Phase-B build.** A cached old `index.html` loads the old
entry chunk, which lazy-loads the old LessonPage chunk — no Phase B code
at all — which produces *exactly* both observed symptoms with one cause
(no save, no restore, no Dashboard line). The "new bundle loads" check
does **not** rule this out unless it was performed in the same browser
session/profile as the failing check: a fresh fetch (curl / a new
browser context) bypasses that browser's cache and shows the new bundle
while the test browser still runs the old one. The push landed
~2026-12-05 08:00 IST and the checks ran ~09:01/09:03 IST; whether the
test browser had cached the pre-push HTML within its cache window cannot
be determined from here. **I did not confirm this — it is the hypothesis
that best fits the evidence, not a finding.**

Other unconfirmed possibilities (no evidence for any of them): a second
tab open on the site whose stale write clobbered the position via the
`storage`-event last-write-wins adoption (`progress.tsx:468-479` adopts
another tab's state wholesale — a stale tab writing after the save would
wipe it; this needs a second tab and no second tab is evidenced); a
cloud-test-browser quirk in how the scroll was performed.

**Evidence still missing (for the parent/coordinator to obtain with a
live browser):** re-run the exact live repro in a **fresh browser
profile** (or after emptying cache + hard refresh) and, immediately
after scrolling to Worked example and waiting 5 s, read
`localStorage["py-math-academy.v1"]`:
- if `positions.addition` is present (`{section:"worked", y≈1600}`),
  the save works live and only the restore is broken → Worker 2 fixes
  §2 and re-checks live;
- if it is absent, the save itself fails live and the cause is
  environmental (stale build most likely) or in something jsdom cannot
  model — do not accept the restore fix as the whole answer until this
  is checked.

## 6. Recommended smallest fix (for Worker 2)

In `src/components/LessonPage.tsx` only (restore effect ~:388-408,
auto-save effect ~:411-486):

1. **Do not restore once against unsettled layout.** Re-run the restore
   until layout has settled — e.g. poll `document.documentElement.scrollHeight`
   every ~100 ms for up to ~2 s and re-scroll whenever `maxScroll` grows
   past the previous value, and also re-run once on
   `document.fonts.ready`. The restore must converge on the saved `y`
   after settling, not on the first frame's `maxScroll`.
2. **Never let a restore overwrite the saved position.** Suppress the
   auto-save for scroll events the restore itself caused (e.g. a
   `restoringRef` flag set before the restore's `scrollTo` and cleared
   after the resulting scroll event is consumed), so a clamped value can
   never persist over the good saved position. This is the second half
   of the R2 failure and is required even if (1) is implemented.
3. Keep the R2 test as the gate: it must go fully green (16 checks —
   currently 14 PASS / 2 FAIL) after the fix, and the existing
   `test-phase-b-jsdom.mjs` must stay 38/38.
4. After the fix, re-run the live repro in a **fresh browser profile**
   per §5 and check `localStorage` after scrolling, before calling the
   live defect fixed.

## 7. Notes / caveats

- **StrictMode** (`src/main.tsx`) double-invokes effects only in
  development; the live site and the jsdom harness both run the
  production build, so it is not a factor here.
- The R2 corrupted section `"revision"` is a jsdom artifact (default
  rects, all tops 0 → last section wins); the defect is the `y: 100`
  overwrite, which is real.
- R1's fresh-load check ("no position saved before any scrolling")
  passes because a `scrollTo(0,0)` at scrollY 0 fires no scroll event
  in a real browser (modelled in the test stub); the mount itself does
  not invent a position.
- No file outside `tools/test-phase-b-regression.mjs` was created or
  modified by this worker. `dist-phase-b-regression/` is regenerated
  test/build scratch, like `dist-phase-b-test/`.
