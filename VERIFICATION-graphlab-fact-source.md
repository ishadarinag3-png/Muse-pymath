# Fact-and-source verification — PyMath Academy Graph Lab fix

**Role:** Dedicated fact-and-source verifier (read-only; no source files edited, nothing pushed).
**Reports checked:** `work-graphlab-wA.md`, `work-graphlab-wB.md`, `work-graphlab-wC.md` (all in `~/workspace/your_files/pymath-source/`).
**Date of this verification:** 2026-12-03 (IST). All commands run in `~/workspace/your_files/pymath-source/` unless stated.
**Verdict: SOURCES PASS** — every material claim verified against its named source. One item is flagged UNCONFIRMED-by-reobservation (see S-note under Claim 1): the live-browser observation itself was not re-observed by this verifier (no subagent has live-browser access, a limit the three reports state themselves); it was matched verbatim against its named source (the live-check record in the parent context) and corroborated at code/render-test level. Two minor, non-material line-number drifts are noted under Claim 5. No failing items (no S1, S2, …).

## Claim 1 — LIVE FAILURE: PASS (description matches its named source; live re-observation UNCONFIRMED)

**Claim as stated in the task:** live 2026-12-03, cloud browser, main `a1631136`: values table correct for `x^2` and `2x+1`, SVG area completely blank (no curve, axes, grid; only oversized scattered labels); injection payload `x.constructor.constructor("alert(1)")()` rejected.

**Named source checked:** the live-check record in the parent context (MEMORY.md, PyMath live re-verification 2026-12-03 ~03:46–03:53 IST, main `a1631136`): "Graph Lab draws a blank graph — values table correct for x^2 and 2x+1 but the SVG area shows no curve, axes or grid, only scattered oversized labels; the injection payload is still correctly rejected." The reports' description matches this record exactly, including the commit `a1631136`, the two functions, and the injection rejection.

**Independent corroboration I performed:**
- `work-graphlab-wA-unfixed.log` (the unfixed render-test run) reproduces the exact symptom pattern at rendering level: values-table check PASS ("values table still renders 5 rows") for all three functions, axis lines 0, grid lines 0, y-ticks 0, x-ticks 0, point dots 0, and all 4 SVG classes missing from built CSS. Log totals confirmed by my own count: 11 `PASS` lines, 18 `FAIL` lines, summary line "GraphLab render: 11 passed, 18 failed."
- Injection payload tested directly by me against the real parser (esbuild-compiled `src/lib/graphParser.ts` to `/tmp/graphParser-check.mjs`): `parseGraphFunction('x.constructor.constructor("alert(1)")()')` returned `{"error":"invalid"}`, no `fn`, and a trapped `globalThis.alert` never fired. (Note: this exact payload is *not* in the parser test's own payload list — `tools/test-graph-parser.mjs` lines 40–47 test `alert(document.cookie)`, `window.localStorage.clear()`, `fetch(location.href)` and comma-wrapped forms — so my direct run is the evidence for this exact string, and it passes.)
- **UNCONFIRMED (not a failure of the reports):** I did not re-observe the live site on main `a1631136` — no live-browser access exists for this verifier, and the live deployment has since been superseded by fix work in any case. W-A §5 and W-C ("What was NOT verified") state this same limit honestly. The claim is therefore PASS against its named source, with live re-observation outstanding for the coordinator's live-browser check.

## Claim 2 — MECHANISM: PASS

**Claim:** GraphLab used classes `graph-svg` / `graph-axis` / `graph-line` / `graph-label` with NO CSS rule anywhere; SVG `line`/`path` have no default stroke; text renders at browser default size. The styled classes (`coordinate-graph`, `graph-axes`, `graph-grid-lines`, `graph-function`, `graph-selected`, `axis-label`) all have rules.

**Sources checked — my own greps:**
- `src/styles/index.css`: old classes — `grep -c 'graph-svg|graph-axis|graph-line|graph-label'` = **0**; no old-class rules. (Note: `index.css` is a single minified line, so line counts are 1 for any present class; occurrence checks below are the meaningful numbers.)
- Built CSS `dist/assets/index-BDXvuXof.css`: `graph-svg` 0, `graph-axis` 0, `graph-line` 0, `graph-label` 0; `coordinate-graph` 3 occurrences, `graph-axes` 1, `graph-grid-lines` 1, `graph-function` 1, `graph-selected` 1, `axis-label` 1.
- Rules quoted verbatim from `src/styles/index.css`: `.graph-function{stroke:var(--accent);stroke-width:2.4}`, `.graph-axes line{stroke:var(--muted-strong);stroke-width:1.2}`, `.graph-grid-lines line{stroke:var(--line)}`, `.coordinate-graph .axis-label{font-size:13px;font-weight:700}`, `.coordinate-graph text{fill:var(--muted-strong);font-size:10px}`. W-A's quoted rules match exactly.
- Current `src/`: `grep -rn 'graph-svg|graph-axis|graph-line|graph-label' src/` = **0 remaining uses**; the fixed GraphLab uses only the styled classes (`src/components/MathLab.tsx:2565` `coordinate-graph`, `:2570`/`:2580` `graph-axes`/`graph-grid-lines`, `:2589` `graph-function`, `:2594` `graph-selected`, `:2596`/`:2599` `axis-label`).
- Current built bundle `dist/assets/MathLab-ComlW3GQ.js`: 0 old-class occurrences.
- The "no default stroke / default text size" half is standard SVG behaviour (default `stroke` is `none`; unstyled `<text>` uses the inherited/default font size) and is consistent with the unfixed log (axes/curve absent from the styled DOM, labels present but unstyled). It is an inference from the verified absence of rules, not a separately grep-able fact; no source contradicts it.

## Claim 3 — V4 ORIGIN: PASS

**Claim:** the original v4 Graphing tool used the styled classes and the grid/step/padding structure.

**Source checked — `~/workspace/your_files/pymath-v4/graphlab.js` (read in full, single minified line 6):**
- Class occurrences: `coordinate-graph` 1, `graph-axes` 2, `graph-grid-lines` 2, `graph-function` 1, `graph-selected` 1, `axis-label` 2; old classes (`graph-svg`/`graph-axis`/`graph-line`/`graph-label`) 0.
- 12% padding: `const c=(u-l)*.12; Yl=Math.max(-60,l-c); Yr=Math.min(60,u+c)` — exactly the ±60 clamp and 12% pad restored in `MathLab.tsx:2476–2478` (`const pad = (max - min) * 0.12; min = Math.max(-60, min - pad); max = Math.min(60, max + pad)`).
- Stepped ticks: `yStep=[1,2,5,10,20,25,50,100].find(c=>(Yr-Yl)/c<=8)||100, xStep=[1,2,5,10,20].find(c=>2*o/c<=12)||20` — matches `MathLab.tsx:2504–2507` verbatim in structure and thresholds (≤8 y, ≤12 x).
- Structure: one `<g>` per integer x/y with `r===0 ? "graph-axes" : "graph-grid-lines"`, curve `<path className="graph-function" fill="none">`, point dots `<circle className="graph-selected" r={5}>`, `axis-label` x/y texts — all present in v4 and mirrored in `MathLab.tsx:2565–2602`.
- Also confirmed: v4's asymptote break (`Math.abs(m-c)>(H-T-B)*.9` resets the path) exists in v4 and is *not* in the fix — W-A §5 flags this as a deliberate non-fix, accurately.

## Claim 4 — TEST COUNTS: PASS (re-run by me where required; the rest cross-checked against logs)

**My own runs (source dir, exit codes recorded):**
| Test | My result | Claimed |
|---|---|---|
| `node tools/test-graphlab-render.mjs` | **29 passed, 0 failed, exit 0** | 29/29 fixed |
| `node tools/test-graph-parser.mjs` | **152 passed, 0 failed (152 checks), exit 0** | 152/152 |

**Render-test stats from my run match the reports exactly:** `x^2` path 247 segs, axis 2, grid 87, y-ticks 6, x-ticks 10, dots 5; `2*x+1` path 321, axis 2, grid 68, y-ticks 4, x-ticks 10, dots 5; `sin(x)` path 321, axis 2, grid 22, y-ticks 2, x-ticks 10, dots 5; SVG class set `[axis-label, coordinate-graph, graph-axes, graph-function, graph-grid-lines, graph-selected]` for all three.

**Unfixed counts cross-checked against `work-graphlab-wA-unfixed.log`:** my counts of the log file — 11 `PASS` lines, 18 `FAIL` lines, summary "GraphLab render: 11 passed, 18 failed." Path-segment lines in the log confirm 247 (`x^2`) and 321 (`2*x+1`, `sin(x)`), as W-A §2 states. `work-graphlab-wA-fixed.log` summary: "GraphLab render: 29 passed, 0 failed."

**Other counts cross-checked against W-C's command logs (`~/workspace/work-graphlab-wC-baseline.log`, `~/workspace/work-graphlab-wC-pass2.log`) — all present as quoted:**
- Baseline: `tsc` EXIT=0 (no output, zero errors); build EXIT=0 (2303 modules, 15.50s, hashes `index-BDXvuXof.css`, `index-Ck_zeWMg.js`, `MathLab-B1wN1xeV.js`); state "RESULT: 44 PASS / 0 FAIL"; jsdom "RESULT: 116 PASS / 0 FAIL"; validate-data "ALL CHECKS PASSED" with "Loaded 160 lessons, 67 modules, 2 projects" (640 answers, 4 questions/lesson); parser "RESULT: 152 passed, 0 failed (152 checks)"; verify-fixes "TOTAL: 11 PASS / 4 FAIL / 1 MANUAL" with the same failing checks 05b/09/12/13 and MANUAL 14.
- Pass 2: `tsc` EXIT=0; build EXIT=0 (2303 modules, 20.67s, `MathLab-ComlW3GQ.js`, `index-BOEZQ0Dz.js`, CSS hash unchanged `index-BDXvuXof.css`); state 44/0; jsdom 116/0; validate-data ALL CHECKS PASSED (160/67/2); parser 152/152; verify-fixes 11/4/1 identical; render test 29/0. My current `dist/` contains `MathLab-ComlW3GQ.js` and `index-BDXvuXof.css`, matching W-C's pass-2 hashes.
- I did not re-run the full build suite (per task instruction); no count looked wrong, so no re-run was needed. Note W-C's own record that its first baseline attempt failed three checks purely on `/tmp` full (ENOSPC) and was re-run cleanly — those first-run failures are environmental, not source results, and are not quoted as source results anywhere in the reports.

## Claim 5 — SECONDARY CHECK (BY-DESIGN): PASS

**Claim:** after a Progress-page reset the row stays "In progress" / "Lessons started" doesn't drop only when the reset did not run — a single click merely arms the two-step confirm; `resetLesson` clears `started`.

**Code lines checked (all present as quoted in substance):**
- `src/lib/progress.tsx`: `lessonStatus` — mastered > completed > `state.started.includes(lessonId)` → `"in-progress"` (line 283) > `"not-started"`; `chapterCounts` (295–312) counts only completed-or-mastered; `chapterStatus` (314–319) derives only from those counts, never from `started` — so a started-but-never-completed lesson correctly reads chapter "Not started 0/2" with row "In progress". ✓
- `resetLesson` — clears the manual `completed` mark, deletes the lesson's `answers`, removes the id from `started`, clears `last` when it points at the lesson; drafts left alone. ✓ (Minor drift, see below.)
- `src/components/ProgressPage.tsx`: "Lessons started" metric = `state.started.length` (48–49); row status via `lessonStatus(state, lesson.id)` with "In progress"/"New" labels (105–114); reset button first click sets `armedLessonId` and returns, second click runs `update(resetLesson(state, lesson.id))` (134–140 region). ✓
- `src/components/LessonPage.tsx`: the only writer of `started` is the mount effect (323–328) with the `skipNextRecordStarted` guard (305, 319–320, set at 630); ProgressPage has no mount effect and never writes `started`. ✓

**A6 assertions re-run by me:** `node tools/test-phase-a-jsdom.mjs . A6-progress A6-progress-two-step` → **89 PASS / 0 FAIL, exit 0**, including verbatim "a single click alone does NOT reset (completed/answers/started/last intact)", "second click performs the reset (completed/answers/started/last cleared)", "reset lesson row shows New again", "no re-record while staying on the page", and "lesson row still shows New after reload". (My first attempt at this run crashed with a Node/port error — a concurrent jsdom run on the shared port, the same transient conflict W-C noted in Pass 2 — and the clean re-run passed; the first failure was environmental, not a source defect.)

**Minor, non-material drifts (not failures):** W-B cites `resetLesson` as lines 343–351 with the `started` removal at "line 349"; in the file as read, the function spans ~344–352 and the `started:` line is 350 (the doc comment occupies 341–343). W-B's ProgressPage 134–140 citation is off by ~2 lines for the button block. Substance is exact in every case; no correction to any report is needed beyond, at most, a line-number touch-up.

## Claim 6 — SCOPE: PASS (with one stated limitation)

**Claim:** parser, values table, lesson content unchanged; no CSS added; only `MathLab.tsx` GraphLab + the new test file changed; no `new Function`/`eval` in `src`; old classes 0 uses.

**Sources checked:**
- `grep -rn 'new Function|eval(' src/` → none. (Also corroborated by W-C's harness check 01: new Function occurrences 0.)
- Old classes in `src/` → 0 uses (see Claim 2); old classes in built `dist` MathLab chunk and in the fresh `dist-graphlab-test` bundle → 0.
- `src/lib/graphParser.ts` mtime Dec 2 04:52 — predates the fix window (W-A logs 22:29–22:33 Dec 2); parser untouched by the fix. Values table still `values-table` (`MathLab.tsx:2611`), 5 rows asserted by the render test for all three functions.
- No CSS added: `src/styles/index.css` mtime Dec 2 14:59 (before the fix window); built CSS hash `index-BDXvuXof.css` is identical in W-C's baseline and pass-2 logs, and is the hash in the current `dist/`.
- Changed files in the fix window (mtimes Dec 2 ~22:26–22:37): only `src/components/MathLab.tsx` (22:30) and the new `tools/test-graphlab-render.mjs` (22:32), plus the W-A/W-C logs and reports themselves. `dist/` and `dist-graphlab-test/` were regenerated as build/test side effects.
- **Limitation:** the source tree is not a git repository (`git status` → "not a git repository"), so I could not produce a diff against the last pushed source state. The scope claim therefore rests on mtimes, the unchanged CSS hash, and the reports' logs rather than a git diff. Other files with Dec 2 mtimes outside the fix window (e.g. `LessonPage.tsx` 21:48, `ProgressPage.tsx` 21:53, `test-phase-a-jsdom.mjs` 21:54) are Phase A work, not GraphLab-fix changes, and W-B confirms it changed nothing.

## Verdict

**SOURCES PASS.** Every material claim in `work-graphlab-wA.md`, `work-graphlab-wB.md` and `work-graphlab-wC.md` was verified against its named source: the live-failure description matches the parent-context live-check record (with live re-observation outstanding, as the reports themselves state); the missing-CSS mechanism, the v4 origin (classes, 12% pad, stepped ticks), all test counts (render 29/29 and parser 152/152 re-run by me with exit 0; unfixed 11/18 and all other counts confirmed in the logs), the BY-DESIGN secondary verdict (code lines + A6 89/0 re-run), and the scope (no CSS added, parser untouched, no `new Function`/`eval`, old classes 0) all check out. No failing items. Remaining work for the coordinator: the live-browser visual confirmation on the deployed site, which no subagent can perform.
