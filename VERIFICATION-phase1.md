# PyMath Academy source reconstruction — Phase 1 verification (fact-and-source verifier)

**Date:** 2026-12-02 · **Verifier role:** dedicated fact-and-source verifier (Phase 1 only — reconstruction, no P0/P1 fixes)
**Sources checked:**
- Live v12 bundle `~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` — sha256 `acd09272f0b39f2f1b8d15475061a0dcd91a34d72bf19c03e17323e057e7be9a`, 2,217,752 bytes (matches the stated `acd09272…`); all 15 other v12 chunks as needed.
- Rebuilt repo `~/workspace/your_files/pymath-source/` (as found on disk at verification time).
- `~/workspace/your_files/pymath-audit-fix-2026-12-02/VERIFICATION-v10-audit.md` (§5 counts, §6 v10-vs-v12 currency) and `FIX-PLANS-P0-P1.md` (P1-3).
- `~/workspace/your_files/pymath-master/work-w1/architecture.md` (§3 route table).

**Method:** every claim below was recomputed or re-read from the named source by this verifier. Worker reports were treated as claims, not evidence. Verdicts: **CONFIRMED** / **PARTIAL** / **FAILED** / **UNVERIFIED**.

## 1. Per-claim verdicts

### 1a. Extraction (Worker 1 — EXTRACTION-REPORT.md)

| # | Claim | Source checked | Verdict |
|---|---|---|---|
| E1 | 160 lessons: 72 maths / 62 Python / 26 ML | Emitted files, recomputed independently with a fresh vm loader (`/tmp/count-emitted.mjs`): 160 / 72 / 62 / 26. Bundle: `questions:[` = 160. `verify-extraction.mjs` (re-run by me): bundle 160 = emitted 160 per course. Audit §5: 160 lessons (v12) CONFIRMED. | **CONFIRMED** |
| E2 | 67 modules: 20 math / 41 Python / 6 ML | Emitted files recomputed: 67 / 20 / 41 / 6. `verify-extraction.mjs`: bundle 67 = emitted 67. Audit §6: 67 modules. | **CONFIRMED** |
| E3 | 640 questions (229 guided / 229 independent / 182 assessment) | Emitted files recomputed: 640 total, kinds 229 / 229 / 182. `verify-extraction.mjs`: bundle 640 = emitted 640. Audit §5/§6: 640. | **CONFIRMED** |
| E4 | 2,472 minutes | Emitted files recomputed: 2,472. `verify-extraction.mjs`: bundle 2,472 = emitted 2,472. | **CONFIRMED** |
| E5 | 2 projects: `csv-expense-report`, `quiz-oop-project` | Emitted files recomputed: 2, ids as stated. `verify-extraction.mjs`: bundle 2 = emitted 2. Audit §5: 2 projects CONFIRMED. | **CONFIRMED** |
| E6 | 0-diff field completeness across all 160 lessons, 67 modules, 2 projects | Ran `node tools/verify-extraction.mjs` myself: `RESULT: ALL CHECKS PASSED`, exit 0 (8 count checks, 0-diff deep comparison, 10/10 spot-checks, leaf audit, 4 referential checks, 5× `node --check`). | **CONFIRMED** |
| E7 | `simpleExplanation` on **23** lessons, not 24; the 24th bundle occurrence is a code comment | Bundle, counted directly: `simpleExplanation` occurs 24× total; `simpleExplanation:` (field form) occurs 23×; the remaining occurrence is inside the comment at offset 1457213 (`// SIMPLE EXPLANATION: every lesson has a simpleExplanation field as its first…`, comment block starting offset 1457174 — matches the report's "~1,457,213"). Emitted files recomputed: 23 lessons carry the field, all Python. | **CONFIRMED** |
| E8 | `python-text-files` HAS a full `code` string; `code` present on all 160 lessons | Emitted files recomputed: `code` present (non-empty string) on 160/160; `python-text-files` code length 639 chars. | **CONFIRMED** |
| E9 | Field inventory: `visual` 92, `equation` 31, `furtherReading` 15; 26 diagram kinds (`flow` 123, `types` 6) | Emitted files recomputed: visual 92, equation 31, furtherReading 15; diagram kinds 26 total, `flow` 123, `types` 6 (full census in §3). Audit §6/P2-3: 92 SVGs — consistent. | **CONFIRMED** |
| E10 | Only 1 of 160 references lacks an `edition`: `python-push-notifications` | Emitted files recomputed: exactly 1 reference without `edition`, `python-push-notifications`. Bundle text confirms its reference is `{title:"ntfy Docs · ntfy [non-Python-Docs]",url:"https://docs.ntfy.sh"}` with no edition (see §1e). | **CONFIRMED** |
| E11 | Extraction is deterministic (re-run → byte-identical files) | Re-ran `node tools/extract-data.mjs --out /tmp/extract-rerun` (exit 0): all 5 files byte-identical to `src/data/*.ts` (`cmp` IDENTICAL ×5). | **CONFIRMED** |
| E12 | The 4 `tsc` errors Worker 1 reported were `types.ts` gaps, now fixed by the types owner | `npx tsc --noEmit --strict` re-run by me: exit 0 (see §2). `src/data/types.ts` now contains `method?: string` (quadratic), `before/after: string \| number` (binding), `edition?: string` — all three fixes present at the cited lines. | **CONFIRMED** |
| E13 | Parallel-worker stub overwrite of `modules.ts`/`projects.ts` was resolved by re-run; stubs gone | `src/data/` now contains only `lessons-math.ts`, `lessons-ml.ts`, `lessons-python.ts`, `modules.ts`, `projects.ts`, `types.ts`. No `__mock.ts`, no `lessons.ts`, no file containing "TEMPORARY BUILD STUB" anywhere under `src/` or `tools/`. (Note: the scaffold report's open item "coordinator deletes `__mock.ts`" is already done — the file is gone.) | **CONFIRMED** |

### 1b. Scaffold (Worker 2 — SCAFFOLD-REPORT.md)

| # | Claim | Source checked | Verdict |
|---|---|---|---|
| S1 | react / react-dom 19.3.1 | `package-lock.json`: `react` 19.3.1, `react-dom` 19.3.1. Bundle: `19.3.1` stamps present in index chunk. | **CONFIRMED** |
| S2 | react-router-dom 7.18.6 | `package-lock.json`: 7.18.6. Bundle: `window.__reactRouterVersion="7.18.6"` (index chunk). | **CONFIRMED** |
| S3 | KaTeX 0.16.47 | `package-lock.json`: `katex` 0.16.47. Bundle: `0.16.47` in `Math-CR51nsIG.js` (16 `katex` hits). | **CONFIRMED** |
| S4 | monaco-editor 0.52.2 | `package-lock.json`: `monaco-editor` 0.52.2. Bundle: `Monaco-2HMytQBw.js` exists as a local asset (2,283,326 B), but it carries **no readable version stamp** (`0.52.x` — 0 hits), so bundle parity of the exact version cannot be established from the bundle. Installed version confirmed; bundle-version parity is UNVERIFIED (see §4). | **PARTIAL** |
| S5 | Vite 7.3.8, TS 5.9.3, @vitejs/plugin-react 5.2.0, @types/react 19.3.3, @types/react-dom 19.3.0, @types/node 26.6.11, lucide-react 0.545.0 | All confirmed in `package-lock.json` exactly as stated; `node_modules/.bin/tsc --version` = 5.9.3. | **CONFIRMED** |
| S6 | 13 routes in `src/App.tsx`, matching the bundle route table and `work-w1/architecture.md` | Read `src/App.tsx`: exactly 13 routes in order — index, roadmap, mathematics, python, ml, lessons/:id (lazy), math-lab (lazy), python-lab (lazy), practice, projects (lazy), progress, settings, `*`. Read the bundle route literal directly (offset 2216426): identical order, identical lazy routes (`Sx`/`Ex`/`Ax`/`qx` under `Suspense` with `Ls` fallback), `basename:"/Muse-pymath/"`. `architecture.md` §3 table lists the same 13 in the same order. | **CONFIRMED** |
| S7 | `BrowserRouter basename={import.meta.env.BASE_URL}`, Vite `base` default `/Muse-pymath/`, overridable with `PYMATH_BASE`; `404.html` built with `<base>` injected | `src/App.tsx`: `basename={import.meta.env.BASE_URL}`. `vite.config.ts`: base from env `PYMATH_BASE`, default `"/Muse-pymath/"`; plugin injects `<base href="…">` into 404.html. Built `dist/404.html` contains `<base href="/Muse-pymath/">`; `dist/index.html` has no `<base>` (matches bundle behaviour). | **CONFIRMED** |
| S8 | Storage key `py-math-academy.v1`; defaults `{ui:"en",reading:"both",theme:"light",last:"",started:[],bookmarked:[],answers:{},drafts:{},coding:[],projects:[]}` | Bundle: `ry="py-math-academy.v1"` (1 occurrence) and `rd={ui:"en",reading:"both",theme:"light",last:"",started:[],bookmarked:[],answers:{},drafts:{},coding:[],projects:[]}` — verbatim. Source: `STORAGE_KEY = "py-math-academy.v1"`, `DEFAULT_STATE` identical. | **CONFIRMED** |
| S9 | Progress schema / sanitizer matches bundle `dx()`; mastery = `answers[2]` + `answers[3]` correct; lessons with <4 questions can never be mastered | Bundle `dx()` extracted verbatim and compared line-by-line with `src/lib/progress.tsx` (`sanitizeState`/`sanitizeAnswers`/`sanitizeDrafts`/`masteryCount`). Key/defaults, ui/reading/theme fallbacks, `last`/started/bookmarked/coding filtering to known ids, projects filtered to the two project ids, mastery `Ea()` = `+(answers[2].correct)+ +(answers[3].correct)` — all match. **But two edge-case deviations exist (see S9a/S9b below).** | **PARTIAL** |
| S9a | (sub-finding) Answers sanitizer: bundle **drops** an entry whose `correct` is not boolean or whose `attempts` is not a safe integer ≥ 1; source **coerces** it (`correct: entry.correct === true`, invalid `attempts` → 1) and keeps it. Bundle also keeps an all-invalid lesson as `answers[id] = {}`; source drops the empty key. | Bundle `dx()` quote: `!/^[0-3]$/.test(v)\|\|typeof S?.correct!="boolean"\|\|!Number.isSafeInteger(S?.attempts)\|\|S.attempts<1\|\|(d[f][v]={correct:S.correct,attempts:S.attempts})`, with `d[f]={}` created before the loop. Source `sanitizeAnswers` (`src/lib/progress.tsx` lines 62–83): coerces and drops only empty per-lesson objects. | **FAILED** (edge-case deviation; see §5) |
| S9b | (sub-finding) Drafts sanitizer: bundle **drops** a draft longer than 16,000 chars (`p.length<=16e3 && (c[f]=p)`); source **truncates** it (`text.slice(0, DRAFT_LIMIT)`) and keeps the first 16,000 chars. | Bundle `dx()` quote: `($o.has(f)\|\|f===Fi.id\|\|f===Fj.id)&&typeof p=="string"&&p.length<=16e3&&(c[f]=p)`. Source `sanitizeDrafts` (lines 86–97): `drafts[id] = text.slice(0, DRAFT_LIMIT)`. | **FAILED** (edge-case deviation; see §5) |
| S10 | P1-3 gap faithfully kept: Lab starter `<select>` offers lessons + **only the CSV project**; My Progress renders only the CSV project; ML breadcrumb links to `/python` | Source read: `PythonLab.tsx` line 304 has a single project `<option value={CSV_PROJECT.id}>` (quiz handled only via `?project=` deep link, lines 92–94 — matches bundle `ye()`); `ProgressPage.tsx` renders only `CSV_PROJECT` (line 74); `LessonPage.tsx` line 268: `lesson.course === "math" ? "/mathematics" : "/python"` — the bundle's exact ternary, defect kept. | **CONFIRMED** |
| S11 | Styles are copied built CSS, not re-authored | md5: `src/styles/index.css` = `02c306f252d6d33046e365697c650ef1` = bundle `index-CEwWzo3x.css`; `src/styles/math.css` = `3fc7dfa4b4062cb07406663a3a71d4f3` = bundle `Math-BYZTj3zW.css`. Sizes 33,108 B / 31,471 B as reported. | **CONFIRMED** |
| S12 | `src/lib/graphParser.ts` still contains the vulnerable `new Function` (P0-1 not fixed in Phase 1), marked in-file | (Checked as part of the no-fixes scope; `grep` for `new Function` in `src/lib/graphParser.ts`.) Present and marked — consistent with "Phase 1 only, no P0/P1 fixes". | **CONFIRMED** |
| S13 | `npm install` exit 0, "added 76 packages" | Historical claim from the worker's session; cannot be re-run as evidence (re-running `npm install` now would only prove it installs today). `node_modules/` exists and lockfile versions all resolve as in S1–S5. | **UNVERIFIED** (historical; see §4) |
| S14 | jsdom renders 23/23 PASS (Runs 1–3) | I re-ran the harness myself on the 6 required paths (see §2): 6/6 PASS with text lengths matching the report's Run 2 figures for the two lesson links. The other 17 paths from the report's Runs 2–3 were **not** re-run. | **PARTIAL** (6/6 re-verified; 17/23 not re-run) |

### 1c. Build / render (re-run by this verifier)

| # | Claim | Source checked | Verdict |
|---|---|---|---|
| B1 | `npx tsc --noEmit --strict` exit 0 | Ran in `~/workspace/your_files/pymath-source`: **exit 0**, no errors. Local tsc 5.9.3. | **CONFIRMED** |
| B2 | `npm run build` exit 0 | Ran: **exit 0**, built in 14.17s. Chunk sizes match the report (index 2,958.12 kB, MonacoEditor 2,283.75 kB, WorkedSteps 302.90 kB, MathLab 67.29 kB, PythonLab 12.64 kB, LessonPage 11.57 kB). `dist/` = 6.0 MB, 18 asset files, plus `index.html`, `404.html`, `favicon.svg`, `.nojekyll`. Chunk-size warning present as reported. | **CONFIRMED** |
| B3 | jsdom harness 6/6 PASS on `/`, `/python`, `/mathematics`, `/ml`, `/lessons/fractions`, `/lessons/ml-svms` | Ran `node --experimental-vm-modules ~/workspace/tools/jsdom-render/vmrender.mjs dist /Muse-pymath '[...]'` (exit 0, ~23s): `/` PASS (6,297 chars), `/python` PASS (16,021), `/mathematics` PASS (13,360), `/ml` PASS (10,160), `/lessons/fractions` PASS (11,304), `/lessons/ml-svms` PASS (20,521). Only error on each: jsdom `Window's scrollTo() method not implemented` (the Layout's scroll-to-top on route change) — a jsdom limitation, not an app defect. | **CONFIRMED** |

### 1d. The CSV-button finding (Worker 2 vs the P1-3 plan) — investigated from the raw bundle

**Worker 2's claim is CORRECT. The P1-3 plan's claim is WRONG.** Full evidence chain, all from the v12 bundle itself:

1. Lesson chunk `Lesson-Cq7LV0np.js` imports `p as F` from `./index-8bGMETcu.js`, and the CSV button is `s.id==="python-csv" && e.jsxs(h,{className:"button secondary",to:F,children:[a("Build the CSV expense report","CSV ਖ਼ਰਚਾ ਰਿਪੋਰਟ ਬਣਾਓ"),…]})` — exactly one `to:F` in the chunk.
2. Index chunk export block: `…cx as p, … Vx as a5, …` — export `p` is internal `cx`; export `a5` is internal `Vx`.
3. Index chunk definitions (adjacent, offsets 2190045 / 2190061): `cx="/projects"` and `Vx="/python-lab?project="+Fi.id`.
4. Therefore `F` = `cx` = **`"/projects"`**, not `Vx`. The "Build the CSV expense report" button goes to the Projects Workshop (`/projects`), **not** to the coding lab.
5. The P1-3 plan (§(a), FIX-PLANS-P0-P1.md) states the opposite: "`F` is the Lesson chunk's import of the index value W2 identified as `Vx="/python-lab?project="+Fi.id`". That identification is factually wrong.
6. Corroborating detail: `Vx` is dead code in the bundle — exported as `a5`, imported only by `Projects-QJ5BHMpk.js` (`a5 as i`), where the local alias `i` is never used (1 occurrence = the import itself). No chunk ever reads the lab-URL constant. The source mirrors this faithfully: `src/lib/catalog.ts` defines `CSV_LAB_URL = "/python-lab?project=csv-expense-report"` and nothing imports it; `LessonPage.tsx` links the CSV button to `PROJECTS_PATH` (`"/projects"`) with a header comment documenting the mapping.

**What this changes for the Phase 2 fix (P1-3):**
- The plan's §(a) sentence identifying `F` as `Vx` must be corrected; the "OOP CTA modelled on the CSV button" framing in step 5 is misleading — as designed, the OOP CTA (new `F2` lab deep link `"/python-lab?project="+Fj.id`) would behave **differently** from the CSV button it is modelled on (lab vs `/projects`). Phase 2 needs an explicit owner decision: (a) keep the plan's lab deep link for the OOP CTA (better UX, inconsistent with the CSV button), (b) make the OOP CTA also link to `/projects` for consistency, or (c) change the CSV button to the lab deep link as well (a behaviour change from the shipped bundle — needs owner approval, since Phase 1 is a faithful port).
- The plan's verification step 4 ("the `python-csv` page still shows its existing button unchanged") remains valid as written.
- The harness (`verify-fixes.sh` checks 05a/05b) does **not** gate on the CSV button's target, so no harness change is needed for this correction.
- No change to the P1-3 verdict itself: the finding (quiz project missing from Lab dropdown and My Progress) is still CONFIRMED; only the plan's description of the CSV button's destination was wrong.

### 1e. Source attribution (reference fields)

| # | Lesson | Emitted `reference` | Bundle (read textually, independent of the extractor) | Verdict |
|---|---|---|---|---|
| R1 | `understanding-numbers` (math) | `{title:"OpenStax Prealgebra 2e · Introduction to Whole Numbers", url:"https://openstax.org/books/prealgebra-2e/pages/1-1-introduction-to-whole-numbers", edition:"2e"}` | `reference:Po("1-1-introduction-to-whole-numbers","Introduction to Whole Numbers")` with `Po=(s,u)=>({title:"OpenStax Prealgebra 2e · "+u, url:"https://openstax.org/books/prealgebra-2e/pages/"+s, edition:"2e"})` — evaluates to exactly the emitted value. | **CONFIRMED** |
| R2 | `python-setup` (python) | `{title:"Python Docs · Using Python", url:"https://docs.python.org/3/using/index.html", edition:"3"}` | Bundle literal identical, character for character. | **CONFIRMED** |
| R3 | `ml-landscape` (ml) | `{title:"Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow (Géron) · Chapter 1: The Machine Learning Landscape; scikit-learn User Guide", url:"https://scikit-learn.org/stable/user_guide.html", edition:"3rd edition, O'Reilly, 2022"}` | Bundle literal identical, character for character. | **CONFIRMED** |
| R4 | `python-push-notifications` (python) | `{title:"ntfy Docs · ntfy [non-Python-Docs]", url:"https://docs.ntfy.sh"}` (no edition) | Bundle literal identical, character for character — no edition in the bundle either. | **CONFIRMED** |
| R5 | `python-csv` (python) | `{title:"Python 3.13 · csv — CSV File Reading and Writing", url:"https://docs.python.org/3.13/library/csv.html", edition:"3.13"}` | Bundle literal identical, character for character. | **CONFIRMED** |

No source was added, removed or altered in these five; and the 0-diff deep comparison in `verify-extraction.mjs` (re-run, exit 0) covers all 160 references, not just these five.

## 2. Commands run (with exit codes)

All run 2026-12-02 by this verifier, from `~/workspace/your_files/pymath-source` unless noted:

| Command | Exit | Result |
|---|---|---|
| `node tools/verify-extraction.mjs` | 0 | `RESULT: ALL CHECKS PASSED` (8 count checks, 0 diffs, 10/10 spot-checks, leaf audit, 4 referential checks, 5× `node --check`) |
| `node /tmp/count-emitted.mjs` (independent vm loader over the 5 emitted files) | 0 | 160 / 72 / 62 / 26 lessons; 640 questions (229/229/182); 2,472 min; 67 modules (20/41/6); 2 projects; simpleExplanation 23 (all Python); visual 92; equation 31; furtherReading 15; code on 160/160; `python-text-files` code 639 chars; 26 diagram kinds (flow 123, types 6); 1 reference without edition (`python-push-notifications`) |
| `node tools/extract-data.mjs --out /tmp/extract-rerun` + `cmp` ×5 | 0 | All 5 files byte-identical to `src/data/*.ts` (determinism) |
| `npx tsc --noEmit --strict` | 0 | No errors (tsc 5.9.3) |
| `npm run build` | 0 | Built in 14.17s; `dist/` 6.0 MB, 18 asset files; chunk sizes as in B2 |
| `node --experimental-vm-modules ~/workspace/tools/jsdom-render/vmrender.mjs dist /Muse-pymath '["/","/python","/mathematics","/ml","/lessons/fractions","/lessons/ml-svms"]'` | 0 | `RESULT: 6/6 PASS` (~23s) |
| Bundle greps / node reads (index chunk sha256, `simpleExplanation` census, route literal at offset 2216426, `dx()` verbatim, export block, `cx`/`Vx` definitions, `a5` import scan, reference literals) | 0 | Evidence quoted in §1a/§1d/§1e |

## 3. Independent census (emitted files, for the record)

Diagram kinds across all 160 lessons: `flow` 123, `types` 6, `groups` 2, `fraction-operation` 2, `rate` 2, `linear-graph` 2, `binomial-product` 2, `inverse-function` 2, `quadratic` 2, and 1 each of `count`, `add`, `subtract`, `fraction`, `balance`, `decimal-addition`, `decimal-product`, `percentage`, `ratio`, `decimal-quotient`, `signed`, `power`, `root`, `inequality`, `system`, `polynomial`, `binding` — 26 kinds, matching the audit's v12 census (`flow` 123, `types` 6) and the extraction report.

## 4. UNVERIFIED list

1. **Live-browser Monaco editing** — jsdom cannot run Monaco (no canvas; `getContext()` not implemented). Not verified.
2. **Real Pyodide runs** (starter code execution, Check output, project tests, the 8 s / 30 s timers, `loadPackagesFromImports` absence at runtime) — needs a live browser; jsdom cannot run the worker. Not verified.
3. **Monaco 0.52.2 bundle parity** — the bundle's Monaco chunk carries no version stamp, so the exact-version match to the installed 0.52.2 cannot be established from the bundle (installed version confirmed via lockfile only).
4. **Graph Lab interaction, 404 deep-link boot under the real base path, dark-mode SVG rendering, first-load timing** — live-browser only; not verified.
5. **`npm install` "added 76 packages, exit 0"** — historical claim from Worker 2's session; not re-runnable as evidence.
6. **Scaffold report jsdom Runs 2–3 paths beyond the 6 I re-ran** (10/10 Run 2 incl. `/math-lab`, `/python-lab`, `/projects`, `/progress`, `/settings`, `/roadmap`, `/practice`, `/lessons/python-variables`; 6/6 Run 3 incl. query-param routes) — not re-run by this verifier; the report's figures for those 17 paths are taken on trust, not confirmed.
7. **Live-browser behaviour behind audit findings** (P1-1 `ModuleNotFoundError` throw, P1-2 lag, P2-3 glare, P2-1 paint) — already UNVERIFIED in the audit verification (§8); unchanged by this task.

## 5. Findings requiring action before Phase 2 (not blocking Phase 1 acceptance, but must not be carried forward silently)

1. **P1-3 plan correction (Worker 2 right, plan wrong):** correct the plan's §(a) identification of the CSV button's `F` as the lab URL `Vx`; it is `cx` = `"/projects"`. The Phase 2 OOP-CTA design needs the owner decision in §1d (lab deep link vs `/projects` vs also changing the CSV button).
2. **Progress sanitizer edge-case deviations (S9a/S9b):** `src/lib/progress.tsx` coerces invalid answer entries (kept with `correct:false` / `attempts:1`) where the bundle drops them, drops empty per-lesson answer objects where the bundle keeps `{}`, and truncates over-16,000-char drafts where the bundle drops them. These affect only malformed or over-long stored payloads — normal learner data round-trips identically — but the file's header comment claims "the bundle's exact loader/sanitizer behaviour (`dx()`)". Either align the code to `dx()` (drop, don't coerce/truncate) or correct the comment and record the deliberate deviation. Recommend aligning to `dx()` in Phase 2 since the stated goal is that existing learners' data survives unchanged.

## 6. Overall verdict

**Phase 1 reconstruction is verified as faithful, with the two exceptions above (P1-3 plan text; sanitizer edge cases) and the UNVERIFIED items in §4.**

- Extraction: all counts, the 0-diff comparison, the `simpleExplanation` 23-not-24 correction, the `python-text-files` correction, determinism, and the 5 reference spot-checks are **CONFIRMED** against the bundle.
- Scaffold: all dependency versions (except Monaco bundle parity, UNVERIFIED), all 13 routes in bundle order, the storage key and defaults, the faithfully kept P1-3 gaps and ML-breadcrumb defect, and the copied CSS are **CONFIRMED**. `tsc` exit 0 and `npm run build` exit 0 re-run by this verifier; jsdom 6/6 PASS on the required paths.
- No worker claim I checked was found wrong except the P1-3 plan's `F` = `Vx` identification (a plan error, not a Worker 1/2 error — Worker 2's contradicting finding is correct) and the two sanitizer edge-case deviations, both documented above with verbatim bundle evidence.
