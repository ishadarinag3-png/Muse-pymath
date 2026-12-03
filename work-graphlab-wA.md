# Graph Lab blank-graph fix — Worker A report

**Task:** reproduce + fix the blank Graph Lab SVG (live failure 2026-12-03, cloud browser, main `a1631136`: values table correct for `x^2` and `2*x+1`, graph SVG area completely blank — no curve, no axes, no grid, only oversized scattered labels).
**Source:** `~/workspace/your_files/pymath-source/` (PyMath Academy only; Legal Practice Academy untouched).
**Status: FIXED, all verification green. Nothing pushed.**

## 1. Proven mechanism (not assumed)

Grep + the failing test agree. GraphLab in `src/components/MathLab.tsx` rendered the SVG with classes that have **no CSS rule anywhere**:

| Class used by unfixed GraphLab | Rule in `src/styles/index.css` / built CSS? |
|---|---|
| `graph-svg` | NO |
| `graph-axis` | NO (note: `.graph-axes` exists — a different class) |
| `graph-line` | NO |
| `graph-label` | NO |

SVG `<line>` and `<path fill="none">` have no default stroke, so the unstyled axes and curve are invisible; `<text>` renders at the browser default size, hence oversized scattered labels. The curve path itself was fine all along (see below), so this is purely a missing-stroke/missing-style failure — exactly the live symptom.

The original v4 Graphing tool (`~/workspace/your_files/pymath-v4/graphlab.js`) used the styled classes `coordinate-graph`, `graph-grid-lines`, `graph-axes`, `graph-function`, `graph-selected`, `axis-label` — all of whose rules exist in `src/styles/index.css` (e.g. `.graph-function{stroke:var(--accent);stroke-width:2.4}`, `.graph-axes line{stroke:var(--muted-strong)}`, `.graph-grid-lines line{stroke:var(--line)}`, `.coordinate-graph .axis-label{font-size:13px;font-weight:700}`). The reconstruction also drew **no grid lines at all** and **no point dots**.

## 2. Failing-test-first evidence

New test: `tools/test-graphlab-render.mjs` (builds the real app with `PYMATH_BASE=/` into `dist-graphlab-test`, serves it, executes the real bundle in jsdom via `vm.SourceTextModule` — same approach as `tools/test-phase-a-jsdom.mjs`). It loads `/math-lab?operation=graphing`, renders `x^2`, `2*x+1`, `sin(x)` via the preset buttons, and asserts per function: (a) curve path `d` non-empty with numeric M/L segments; (b) `.graph-axes` lines ≥ 2 and `.graph-grid-lines` lines ≥ 4; (c) every class used by the rendered SVG has a matching rule in the **built** CSS; (d) tick labels stepped (1–8 y, 1–12 x); (e) 5 `circle.graph-selected` point dots; (f) values table still 5 rows.

**Unfixed run** (`work-graphlab-wA-unfixed.log`, exit 1): **11 passed, 18 failed.**
Per function, unfixed: path `d` present and numeric (247 segments for `x^2`, 321 for `2*x+1`/`sin(x)`) — parser and path computation were never broken; axis lines 0, grid lines 0, SVG classes used `[graph-axis, graph-label, graph-line, graph-svg]` with **all 4 missing from built CSS**, y-ticks 0, x-ticks 0, point dots 0, values table 5 rows (correct, as in the live report).

**Fixed run** (`work-graphlab-wA-fixed.log`, exit 0): **29 passed, 0 failed.**
Measured stats per function (printed by the test):

| Function | path segs | axis lines | grid lines | y-ticks | x-ticks | dots | SVG classes |
|---|---|---|---|---|---|---|---|
| `x^2` | 247 | 2 | 87 | 6 | 10 | 5 | `axis-label, coordinate-graph, graph-axes, graph-function, graph-grid-lines, graph-selected` |
| `2*x+1` | 321 | 2 | 68 | 4 | 10 | 5 | same 6, all with CSS rules |
| `sin(x)` | 321 | 2 | 22 | 2 | 10 | 5 | same 6, all with CSS rules |

## 3. What changed (2 files, no new CSS)

**`src/components/MathLab.tsx` — GraphLab only:**
- **Lines 2476–2478** (`points` memo): restored the v4 12% y-padding (`pad = (max − min) * 0.12; min = max(−60, min − pad); max = min(60, max + pad)`). This was required by the failing test, not assumed: without it, `sin(x)` has min/max ≈ ±0.9999, so `ceil(min)..floor(max)` collapses to just `[0]` — zero y tick labels (the one failure left after the first fix pass, 28/29). The scan, the ±60 clamp, the `< 1` range expansion, `toX`/`toY`, and the path builder are otherwise untouched. Side effect: the figcaption now shows the padded y-range (e.g. `x^2` shows y −7.2 to 60), which is the range actually drawn — same as v4's `Yl`/`Yr`.
- **Lines 2504–2514:** stepped-tick computation restored from v4: `yStep = [1,2,5,10,20,25,50,100].find(s => (max−min)/s <= 8) ?? 100`, `xStep = [1,2,5,10,20].find(s => 2*xRange/s <= 12) ?? 20`, plus the integer `xIntegers`/`yIntegers` ranges.
- **Lines 2565–2602:** the SVG rewritten to the original v4 structure with the existing styled classes: svg `coordinate-graph`; one `<g>` per integer x and y, class `graph-axes` for the 0 line and `graph-grid-lines` otherwise, each with its `<line>` and (when stepped) its tick `<text>`; curve `<path className="graph-function" fill="none" d={points.path}>`; point dots `<circle className="graph-selected" r={5}>` for the 5 table points that are finite and in range; axis texts `axis-label` ("x", "y"). The old unstyled classes `graph-svg` / `graph-axis` / `graph-line` / `graph-label` are gone (grep: 0 remaining uses).

**`tools/test-graphlab-render.mjs`** (new): the rendering-level test described in §2, including a per-function stats line.

**Not changed, as instructed:** `src/lib/graphParser.ts` (parser untouched), the `parseGraphFunction` call, the values table (still `values-table`, 5 rows, same values), lesson content, any other feature. **No CSS added** — every class the fixed SVG uses already had a rule; the fix is purely using the right class names plus the v4 grid/step/padding structure.

## 4. Verification (all commands run in `~/workspace/your_files/pymath-source/`)

| Command | Result |
|---|---|
| `node tools/test-graphlab-render.mjs` (unfixed) | exit 1 — 11 passed, 18 failed (proof of mechanism) |
| `node tools/test-graphlab-render.mjs` (fixed) | exit 0 — **29 passed, 0 failed** |
| `npx tsc --noEmit --strict` | exit 0 — 0 errors |
| `npm run build` | exit 0 — built in 16.33s (chunk-size warning only, pre-existing) |
| `node tools/test-graph-parser.mjs` | exit 0 — **152 passed, 0 failed (152 checks)** |
| `node tools/test-phase-a-jsdom.mjs` | exit 0 — **116 PASS / 0 FAIL** |
| `node tools/test-phase-a-state.mjs` | exit 0 — **44 PASS / 0 FAIL** |
| `node tools/validate-data.mjs` | exit 0 — ALL CHECKS PASSED |

## 5. Notes for the coordinator / reviewer

- **No live-browser claim:** no subagent has live-browser access. The fix is proven at the rendering-structure level (styled classes present in built CSS, axes/grid/curve/dots/ticks all in the DOM). A live check on the deployed site is still needed to confirm the graph is visibly drawn.
- **Known remaining v4 difference (deliberately not fixed):** v4 also broke the curve path when consecutive samples jumped by more than 90% of the inner height (asymptote handling for `1/x`); the reconstruction draws the near-vertical jump across the asymptote instead. No failing test covers it and it is outside the live failure (`x^2`, `2*x+1`); flagging for a follow-up, not fixing here.
- **Nothing pushed.** Changed files: `src/components/MathLab.tsx`, `tools/test-graphlab-render.mjs`, plus logs `work-graphlab-wA-unfixed.log`, `work-graphlab-wA-fixed.log` and this report in the source root. Build output dirs `dist-graphlab-test/` (test) and `dist/` (rebuild) were regenerated as a side effect of the test/build runs.
