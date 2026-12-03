# Independent review — PyMath Academy Graph Lab blank-graph fix

**Verdict: READY — 0 defects.**

**Reviewer:** independent reviewer (subagent, read-only — no source file edited, nothing pushed).
**Date:** 2026-12-03 ~04:10–04:30 IST.
**Source reviewed:** `~/workspace/your_files/pymath-source/` (branch `source-reconstruction`).
**Inputs read:** `work-graphlab-wA.md` (fix description), `work-graphlab-wB.md` (secondary check, BY-DESIGN),
`work-graphlab-wC.md` (baseline + post-fix verification), `work-graphlab-wA-unfixed.log`,
`work-graphlab-wA-fixed.log`, plus the actual code, the v4 original
`~/workspace/your_files/pymath-v4/graphlab.js`, and my own re-runs below.

## 1. Code — `src/components/MathLab.tsx`, GraphLab only

The fix is minimal and correct. All changes sit inside `GraphLab()` (starts line 2446,
ends before `AddSubtractTool`); the only "restored from v4" markers in the whole file are
at lines 2471 and 2501–2502, both inside GraphLab.

| Claim (wA) | Independent check | Result |
|---|---|---|
| Old unstyled classes gone | `grep -rn 'graph-svg\|"graph-axis"\|graph-line\|"graph-label"' src/` | **0 occurrences.** The only remaining hits for those strings anywhere are comments inside the new test file itself. |
| Styled v4 classes in use | Lines 2565 (`coordinate-graph`), 2570/2580 (`graph-axes` / `graph-grid-lines`), 2589 (`graph-function`), 2594 (`graph-selected`), 2596/2599 (`axis-label`) | **Confirmed, all present.** |
| 12% y-padding | Lines 2476–2478: `pad = (max − min) * 0.12; min = max(−60, min − pad); max = min(60, max + pad)` | **Confirmed.** Matches v4 exactly in effect (v4: `c=(u-l)*.12; Yl=Math.max(-60,l-c); Yr=Math.min(60,u+c)` — the fix's pre-clamp of min/max to ±60 before padding is equivalent, since it re-clamps after padding). The padding is genuinely needed, not cosmetic: without it `sin(x)` min/max ≈ ±0.9999 collapses the y-tick range to `[0]` (wA's 28/29 intermediate run). |
| Stepped ticks | Lines 2504–2514: `yStep = [1,2,5,10,20,25,50,100].find(s => (max−min)/s <= 8) ?? 100`, `xStep = [1,2,5,10,20].find(s => 2*xRange/s <= 12) ?? 20`, integer `xIntegers`/`yIntegers` ranges | **Confirmed, identical to v4** (v4 uses `|| 100` / `|| 20`; `??` is equivalent here since `find` returns `undefined`, never `0`). |
| Grid groups + point dots | Lines 2569–2588 (one `<g>` per integer x/y, `graph-axes` on the 0 line, `graph-grid-lines` otherwise, tick `<text>` only when stepped); lines 2591–2595 (`<circle className="graph-selected" r={5}>` for the 5 table points, finite and in range) | **Confirmed.** Structure is the v4 structure, line for line. |
| Parser / values table / lesson content unchanged | `src/lib/graphParser.ts` mtime 2026-12-02 04:52 (hours before the fix); `parseGraphFunction` call site untouched; values table still `values-table`, 5 rows, same values (asserted by the test for all 3 functions) | **Confirmed.** |
| No new CSS added | `src/styles/index.css` mtime 2026-12-02 14:59 (before the fix); built CSS hash `index-BDXvuXof.css` unchanged from the W-C baseline | **Confirmed.** |
| Nothing outside GraphLab touched | `find src tools -newermt '2026-12-02 22:00'` returns only `src/components/MathLab.tsx` and `tools/test-graphlab-render.mjs` (plus report/log files). The only other `graph-` hit outside GraphLab in `MathLab.tsx` is an unrelated `data-testid="graph-point"` at line 1183 (LinearGraph tool, untouched). | **Confirmed.** |

**Known v4 difference deliberately left (asymptote jump for `1/x`) — confirmed out of scope and recorded, not silently dropped.**
v4 breaks the curve path when consecutive samples jump by more than 90% of the inner height
(`if(c!==null&&Math.abs(m-c)>(H-T-B)*.9)c=null;` in `graphlab.js`); the fixed code's path
builder (`MathLab.tsx` lines ~2495–2503) breaks only on non-finite / out-of-range samples, so
`1/x` still draws the near-vertical jump across the asymptote. This is a different,
pre-existing reconstruction difference from the live failure (`x^2`, `2*x+1` blank graph),
no failing test covers it, and it is recorded in `work-graphlab-wA.md` §5 as a flagged
follow-up. Leaving it out of this fix is the right scope call; see O2.

## 2. Test — `tools/test-graphlab-render.mjs`

Genuine rendering-level test, not a string check on source. I read it end to end:

- Builds the real app (`vite build`, `PYMATH_BASE=/`, into `dist-graphlab-test`), serves it on
  port 8904, executes the real bundle in jsdom via `vm.SourceTextModule` (same approach as
  the project's own `tools/test-phase-a-jsdom.mjs`), loads `/math-lab?operation=graphing`,
  and clicks the real preset buttons for `x^2`, `2*x+1`, `sin(x)`.
- Per function it asserts: (a) curve path `d` non-empty with ≥50 numeric M/L segments;
  (b) `.graph-axes line` ≥ 2 and `.graph-grid-lines line` ≥ 4; (c) every class used by the
  rendered SVG has a matching rule in the **built** CSS; (d) tick labels stepped (1–8 y, 1–12 x);
  (e) exactly 5 `circle.graph-selected` dots; (f) values table still 5 rows.
- The CSS-coverage check (c) is correctly strict: the regex requires a selector boundary
  after the class name (`\.classname(?=[{,.:[\s])`), so `.graph-axis` cannot false-match
  `.graph-axes` and `.graph-label` cannot false-match `.axis-label` — the exact confusion
  that would have hidden this bug.

**Fails on unfixed code — verified from the actual log, not taken on trust.**
`work-graphlab-wA-unfixed.log`: **11 passed, 18 failed** (exit 1). Per function the path `d`
was present and numeric (247 segments `x^2`, 321 the others — parser/path never broken),
while axis lines 0, grid lines 0, SVG classes `[graph-axis, graph-label, graph-line, graph-svg]`
with **all 4 missing from built CSS**, y-ticks 0, x-ticks 0, dots 0, table 5 rows. That is
exactly the live symptom and proves the mechanism.

**My own re-run (reviewer, fixed code): `node tools/test-graphlab-render.mjs` → exit 0,
29 passed, 0 failed.** Per-function stats identical to wA/wC:

| Function | path segs | axis lines | grid lines | y-ticks | x-ticks | dots | SVG classes |
|---|---|---|---|---|---|---|---|
| `x^2` | 247 | 2 | 87 | 6 | 10 | 5 | `axis-label, coordinate-graph, graph-axes, graph-function, graph-grid-lines, graph-selected` |
| `2*x+1` | 321 | 2 | 68 | 4 | 10 | 5 | same 6, all with CSS rules |
| `sin(x)` | 321 | 2 | 22 | 2 | 10 | 5 | same 6, all with CSS rules |

Full output saved at `/tmp/reviewer-graphlab-rerun.log` (29 `PASS:` lines, 0 `FAIL:` lines).
Note: my first re-run attempt crashed with `ENOENT .../dist-graphlab-test/404.html` — that was
a harness race, not a source failure: two other agents were concurrently running the same
test, sharing the same `dist-graphlab-test/` dir and port 8904, and another agent's `vite build`
emptied the shared outDir mid-run. See O3. The clean re-run above was done after those
processes finished and passed 29/29.

## 3. Prerequisites — CSS rules pre-exist, no bilingual/content impact

Every class the fixed SVG uses has a rule in **both** the source CSS and the built CSS.
(`src/styles/index.css` is minified to one line, so rules are cited by selector, not line number.)

| Class used by fixed SVG | Rule in `src/styles/index.css` | Rule in built `dist/assets/index-BDXvuXof.css` |
|---|---|---|
| `coordinate-graph` (`<svg>`) | `.coordinate-graph{width:100%;max-width:400px;…}`, `.coordinate-graph text{…font-size:10px}`, `.coordinate-graph .axis-label{font-size:13px;font-weight:700}` | yes (3 occurrences) |
| `graph-axes` | `.graph-axes line{stroke:var(--muted-strong);stroke-width:1.2}` | yes |
| `graph-grid-lines` | `.graph-grid-lines line{stroke:var(--line)}` | yes |
| `graph-function` | `.graph-function{stroke:var(--accent);stroke-width:2.4}` | yes |
| `graph-selected` | `.graph-selected{fill:var(--accent-strong);stroke:var(--surface);stroke-width:1.2}` | yes |
| `axis-label` | `.coordinate-graph .axis-label{font-size:13px;font-weight:700}` — scoped under `.coordinate-graph`, which the `<svg>` now carries, so it applies | yes |

The fix depends on nothing not in place: no new CSS, no new dependency, no config change.
The built CSS hash is unchanged from baseline, confirming the fix reuses existing rules.

**Lesson content / bilingual: no impact.** No `label()` string, lesson file, or data file was
touched (no data/lesson file has an mtime after 22:00 on 2026-12-02). The only user-facing
text that changes is the figcaption's dynamic numbers — it now shows the padded y-range
actually drawn (e.g. `x^2`: y −7.2 to 60), which is the v4 behaviour. No English or Punjabi
(Gurmukhi) string changed. See O1 for a cosmetic note on how those numbers are formatted.

## 4. Originality

The restored structure is the project's own earlier code, not copied from an outside source.
I compared it directly against `~/workspace/your_files/pymath-v4/graphlab.js` (the project's
own v4 Graphing tool, minified bundle source): the 12% padding formula, the `[1,2,5,10,20,25,50,100]`
/ `[1,2,5,10,20]` step arrays with the ≤8 / ≤12 caps, the per-integer `<g>` with
`graph-axes` on 0 and `graph-grid-lines` otherwise, the `graph-function` path, the
`graph-selected` `r={5}` dots filtered to finite/in-range table points, and the `axis-label`
"x"/"y" texts all match v4. Where the fix deliberately differs from v4 it differs in the
minimal direction: it keeps the reconstruction's `values-table` (v4 used `polynomial-table`
with a caption) and plain preset labels (v4 used `y = x²` labels) — i.e. it restores only
what the live failure needs and does not re-import v4 wholesale. The test file is original
work written for this failure (it reuses the project's own jsdom-harness pattern from
`test-phase-a-jsdom.mjs`, which is the established in-project approach, not an outside copy).

## 5. Regression risk

Low. The change is scoped to `GraphLab()`, one operation among many in `MathLab.tsx`;
no shared helper, parser, state, or other tool function was touched. Corroboration:

- My own re-runs: `npx tsc --noEmit --strict` → exit 0, 0 errors;
  `node tools/test-graph-parser.mjs` → **152 passed, 0 failed**; render test 29/29 (above).
- W-C Pass 2 (post-fix, independent of wA): state tests 44/0, jsdom tests 116/0,
  `validate-data.mjs` ALL CHECKS PASSED (160 lessons, 67 modules), extraction check passed,
  `verify-fixes.sh` **11 PASS / 4 FAIL / 1 MANUAL — identical to the pre-fix baseline**
  (same known failures 05b/09/12/13, same MANUAL 14). No regression in any suite.

## 6. Defects

None. **0 defects.**

## 7. Observations (non-blocking)

- **O1 — Figcaption prints raw JS floats.** The padded range is interpolated unformatted
  (`MathLab.tsx` figcaption, `points.min`/`points.max`), so `sin(x)` shows
  "y from −1.2399025518259648 to 1.2399025518259648" (verified by recomputing the scan).
  This formatting predates the fix — the unpadded values were interpolated the same way —
  so the fix introduces no new defect class; it only changes the numbers. Cosmetic
  follow-up only (e.g. `toFixed(2)` on the caption), not blocking.
- **O2 — `1/x` asymptote jump left for a follow-up.** See §1. It is recorded in
  `work-graphlab-wA.md` §5. A follow-up should add a failing test for `1/x` first (path must
  break at the asymptote) and restore v4's 90%-of-inner-height jump check; do not fold it
  into this fix.
- **O3 — The render test is not safe to run concurrently.** It hard-codes `dist-graphlab-test/`
  and port 8904; two agents running it at once corrupt each other's build (my first re-run
  died on a missing `404.html` for exactly this reason). Give the test a per-run outDir/port
  (or run it serially) before the next multi-agent round. Not a source defect.
- **O4 — No live-browser visual confirmation yet.** jsdom asserts rendered SVG structure and
  CSS-rule coverage, not pixels. The coordinator still needs a live check on the deployed
  site that the graph is visibly drawn (already noted by wA §5 and wC; nothing the reviewer
  can do — no subagent has live-browser access).
- **O5 — Secondary check (wB) needs no action from this review.** I read
  `work-graphlab-wB.md`: the Progress-page reset nuance is BY-DESIGN (single click only arms
  the two-step confirm; the existing jsdom suite asserts this, 89 PASS / 0 FAIL for the A6
  groups). No code was changed for it and nothing in this fix interacts with it.

## 8. Reviewer commands run (all in `~/workspace/your_files/pymath-source/`)

| Command | Result |
|---|---|
| `node tools/test-graphlab-render.mjs` (reviewer re-run) | exit 0 — **29 passed, 0 failed** |
| `npx tsc --noEmit --strict` | exit 0 — 0 errors |
| `node tools/test-graph-parser.mjs` | exit 0 — **152 passed, 0 failed (152 checks)** |
| `grep` old classes in `src/` | 0 occurrences |
| `grep` 6 new classes in source CSS + built `dist` CSS | all present in both |
| `find src tools -newermt '2026-12-02 22:00'` | only `MathLab.tsx` + new test changed |
| Read `work-graphlab-wA-unfixed.log` | 11 passed, 18 failed — matches wA's claim |

**Verdict: READY, 0 defects.** The fix may proceed to the coordinator's live-browser check
and push step. No source files were edited by the reviewer; this review file is the only
file written.
