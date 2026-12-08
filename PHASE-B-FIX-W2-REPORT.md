# PyMath Academy — Phase B Live-Defect Fix, Worker 2 (FIX)

**Date:** 2026-12-05 · **Worker:** W2 (fix only) · **Scope (literal):** the
confirmed restore defect from Worker 1's root-cause report
(`PHASE-B-FIX-W1-ROOTCAUSE.md`). No lesson content, parser, or Pyodide
changes. No Phase C work. No fix was invented for the unconfirmed
save-half hypothesis (see §5).

**Changed source left in place** in `~/workspace/your_files/pymath-source/`
for Worker 3 to push. Only one source file changed:
`src/components/LessonPage.tsx`. No test file was modified; the gate is
Worker 1's regression test, run before and after (§3).

## 1. Root cause (confirmed by Worker 1, reproduced — not assumed)

Two coupled defects in `src/components/LessonPage.tsx`, both in the
restore/auto-save interaction:

1. **Single-shot restore against unsettled layout.** The restore effect
   ran exactly once, in one `requestAnimationFrame` after mount, and
   clamped the saved `y` against whatever
   `document.documentElement.scrollHeight` was at that first frame
   (`Math.min(saved.y, maxScroll)`), never retrying. If layout was still
   settling then (webfonts swapping in, late layout), `maxScroll` was
   small and the saved `y` was clamped toward the top — the lesson
   "opens at the top".
2. **Self-overwrite.** The clamped restore's own `window.scrollTo` fires
   a `scroll` event, which the auto-save handler treated as a user
   scroll and persisted through the provider — so the clamped value
   **overwrote the good saved position**. The correct position was
   destroyed, not just missed, and no later restore could recover it.

Reproduction (Worker 1, confirmed by my own before-run, §3): seed
`{section: "worked", y: 1200}` for `addition`, restore while
`scrollHeight` is still the settling value (900, innerHeight 800 →
`maxScroll` 100), then let layout settle to the full height — the old
code issued exactly one `scrollTo({top: 100, behavior: "auto"})`,
`scrollY` stayed 100 after settling, and the stored position became
`{"addition": {"section": "revision", "y": 100, "at": <fresh>}}` (the
`"revision"` section is a jsdom artifact of default rects; the `y: 100`
overwrite is the defect).

## 2. The fix (smallest change for the confirmed cause)

One file: `src/components/LessonPage.tsx` (only file changed).

### (a) Retry the restore until layout settles — restore effect, `:412-465`

The single `requestAnimationFrame` + one `scrollTo` is replaced by a
bounded retry loop: `doRestore()` (`:428-440`) recomputes `maxScroll`
and scrolls to `min(target, maxScroll)`; `schedule()` (`:441-454`)
re-runs it every ~100 ms for up to ~2 s (`timer =
window.setTimeout(schedule, 100)`, `:453`) until the saved target is
reached or the budget is spent. Cleanup (`:455-461`) stops the loop,
clears the timer, cancels the frame, and clears the flag.

Retrying stops as soon as the learner scrolls themselves — `doRestore`
returns done when `window.scrollY !== lastRestoreY` (`:431`), i.e. the
scroll moved for a reason the restore did not cause — so the restore
never fights the user. `behavior: "auto"` is unchanged (instant, never
smooth); hash-wins, the once-per-mount `restoredRef` guard, and the
Layout skip logic are untouched.

### (b) Never let a restore overwrite the saved position — `restoringRef`

- New ref, `:348`: `const restoringRef = useRef(false);` — true while a
  scroll was caused by the restore, not the learner.
- Set just before each restore `scrollTo` (`:435`) and cleared on every
  exit path: converged (`:445`), budget spent (`:450`), effect cleanup
  (`:460`).
- Consumed by the auto-save handler — `onScroll`, `:521-531`: when the
  flag is set, the handler clears it and returns without saving, so a
  restore that lands on a still-clamped `y` can never be auto-saved
  over the good saved position. A no-op restore `scrollTo` (already at
  the target) never sets the flag, so a missing scroll event cannot
  leave it stale.

### What was deliberately NOT changed

- No `document.fonts.ready` re-run: Worker 1 listed it as an "also",
  but the 2 s / 100 ms poll already covers the R2 hazard (layout
  settling just after the restore), and a font swap after 2 s is
  transient — the next visit re-restores from the preserved good
  position, because the flag guarantees the good value is never
  destroyed. Adding a second async mechanism (FontFaceSet promise) for
  that case was not the smallest change. It can be added later if a
  slow-font case is ever observed.
- No change to the save path, the throttle, the leaving flush, the
  provider, the sanitizer, the Dashboard, Layout, or any lesson
  content. In particular, **no fix was invented for the unconfirmed
  save-half hypothesis** (stale pre-Phase-B build in the tester's
  browser) — see §5. My earlier scratch experiment (`/tmp/phase-b-repro.mjs`,
  a poll to save the position when no scroll event arrives) was
  abandoned for exactly that reason: it addressed an unconfirmed cause,
  not Worker 1's confirmed one. It is not in the tree and not part of
  this fix.

## 3. Regression test — before / after

Gate: Worker 1's `tools/test-phase-b-regression.mjs` (R1 real
scroll-event flow 11 checks, R2 restore vs settling layout 2 checks,
R3 leaving flush 3 checks; own port 8907 / outDir
`dist-phase-b-regression`). Run from
`~/workspace/your_files/pymath-source/`.

| Run | Command | Exit | Result |
|---|---|---|---|
| Before fix (my run) | `node tools/test-phase-b-regression.mjs` | 1 | **14 PASS / 2 FAIL** — both R2 assertions fail: `scrollY: 100, expected ~1200, scrollTo calls: [{"top":100,"behavior":"auto"}]`; stored position overwritten to `{"addition":{"section":"revision","y":100,"at":1796442908204}}`. R1 11/11, R3 3/3 pass. (Exit code 1 is the test's own `process.exit(fail ? 1 : 0)` and Worker 1's recorded exit 1; my before-run piped stdout through `tail`, which masked the exit code in the shell echo — the RESULT line is the evidence.) |
| After fix | `node tools/test-phase-b-regression.mjs` | 0 | **16 PASS / 0 FAIL** — R2 now passes: after layout settles, `scrollY` is the saved position (1200 ±40 px) and the stored position survives the restore (`y: 1200`). R1 11/11 and R3 3/3 still pass. |

## 4. Full verification (all re-run after the fix)

All from `~/workspace/your_files/pymath-source/`, 2026-12-05.

| # | Command | Exit | Result |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | 0 | zero errors |
| 2 | `npm run build` | 0 | built in 13.49 s (only the pre-existing chunk-size warning) |
| 3 | `node tools/test-phase-b-regression.mjs` | 0 | **16 PASS / 0 FAIL** (§3) |
| 4 | `node tools/test-phase-b-state.mjs` | 0 | **42 PASS / 0 FAIL** |
| 5 | `node tools/test-phase-b-jsdom.mjs` | 0 | **38 PASS / 0 FAIL** |
| 6 | `node tools/test-phase-a-state.mjs` | 0 | **44 PASS / 0 FAIL** |
| 7 | `node tools/test-phase-a-jsdom.mjs` | 0 | **116 PASS / 0 FAIL** |
| 8 | `node tools/validate-data.mjs` | 0 | ALL CHECKS PASSED |
| 9 | `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | 0 | ALL CHECKS PASSED — lessons total bundle 160 = emitted 160; questions 640 = 640; minutes 2472 = 2472; 0 unexpected diffs across 160 lessons / 67 modules / 2 projects |

Phase A behaviour untouched: manual completed, Mastered, per-lesson
reset, and the `#practice` deep link still win over restore (B4 in the
38-check suite) — the restore effect still returns early on any hash,
and the auto-save suppression only ever skips restore-caused scrolls.

## 5. Honest qualification — the live failure is NOT fully explained by this fix

Worker 1's §5, which I endorse and did not re-litigate: this fix
addresses the **confirmed restore half** only. The live report's second
symptom — the Dashboard showing NO stopped section and NO date at all —
requires the *save* to have failed in that live session, and Worker 1
could not reproduce any save-path failure: the full live journey passes
end-to-end under real scroll-event flow (R1), the leaving flush passes
(R3), and the 38-check suite passes. For the Addition lesson,
post-mount layout growth in a real browser is small (all content
renders synchronously — sync KaTeX, inline SVG, no `<img>`; only font
swap), so the clamp alone cannot plausibly pin `y` to ~0 there.

**Leading UNCONFIRMED hypothesis for the save half:** the tester's
browser ran a stale pre-Phase-B build (cached old `index.html` — one
cause explaining both symptoms). "New bundle loads" does not rule this
out unless it was checked in the same browser session/profile as the
failing check. **Do not present this restore fix as the whole answer
until the missing-evidence check is done.**

**Missing-evidence check for the parent (Worker 1, §5):** re-run the
exact live repro in a **fresh browser profile** (or after emptying
cache + hard refresh) and, immediately after scrolling to Worked
example and waiting 5 s, read
`localStorage["py-math-academy.v1"]`:
- if `positions.addition` is present (`{section: "worked", y ≈ 1600}`),
  the save works live and only the restore was broken → this fix plus
  a live re-check closes the defect;
- if it is absent, the save itself fails live and the cause is
  environmental (stale build most likely) or in something jsdom cannot
  model — do not call the live defect fixed on the strength of this
  restore fix alone.

## 6. Files changed (exact)

| File | Change |
|---|---|
| `src/components/LessonPage.tsx` | `restoringRef` declared (`:348`); restore effect rewritten as a bounded retry loop (`:412-465`: `doRestore` `:428`, `schedule` `:441`, 100 ms / 2 s budget, user-takeover stop, cleanup `:455-461`); `onScroll` skips restore-caused scrolls (`:521-531`). No other file changed. |

No other source, test, or data file was modified. `dist/`,
`dist-phase-b-regression/` and the other `dist-*/` directories are
regenerated build/test scratch, not source changes.
