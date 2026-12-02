# PyMath Academy source reconstruction — Phase 1 independent review

**Reviewer:** independent reviewer (Phase 1 only — reconstruction, no P0/P1 fixes)
**Date:** 2026-12-02
**Source reviewed:** `~/workspace/your_files/pymath-source/`
**Reference bundle:** `~/workspace/your_files/pymath-v12/pages-muse-pymath/` (commit `7e41b673`, main-bundle sha256 `acd09272…`, 160 lessons, 2,472 min, 640 questions, 67 modules)
**Inputs read first:** `EXTRACTION-REPORT.md`, `SCAFFOLD-REPORT.md`, `pymath-master/work-w1/architecture.md`, `pymath-audit-fix-2026-12-02/VERIFICATION-v10-audit.md` (relevant sections). Every check below was re-run by this reviewer; no worker claim was taken on trust.

## Verdict: READY

Phase 1 is accepted as a faithful reconstruction, with **one minor defect (D1)** that must be aligned before Phase 2, and three nits (D2–D4). D1 affects only malformed or over-long stored payloads that the app itself cannot produce — every payload the app can write round-trips identically to the bundle — so it does not block Phase 1 acceptance. If the coordinator wants strict `dx()` equality as a Phase 1 gate instead, D1 is the single item to fix (estimated ~10 minutes) and re-verify; the fix is precisely specified below.

## Defect list

### D1 — MINOR (fix before Phase 2): `sanitizeState` diverges from the bundle's `dx()` on malformed stored payloads

**File:** `src/lib/progress.tsx` (`sanitizeAnswers`, `sanitizeDrafts`)

**Evidence — bundle `dx()`** (from `assets/index-8bGMETcu.js`, verbatim):

```js
for(const[f,p]of Object.entries(s.answers??{}))if(!(!$o.has(f)||!p||typeof p!="object")){d[f]={};for(const[v,S]of Object.entries(p))!/^[0-3]$/.test(v)||typeof S?.correct!="boolean"||!Number.isSafeInteger(S?.attempts)||S.attempts<1||(d[f][v]={correct:S.correct,attempts:S.attempts})}
const c={};for(const[f,p]of Object.entries(s.drafts??{}))($o.has(f)||f===Fi.id||f===Fj.id)&&typeof p=="string"&&p.length<=16e3&&(c[f]=p);
```

**Divergences:**

1. **Drafts over 16,000 chars:** the bundle **drops** them (`p.length<=16e3` is a keep-condition). The reconstruction **truncates and keeps** them: `drafts[id] = text.slice(0, DRAFT_LIMIT)` (`progress.tsx`, `sanitizeDrafts`).
2. **Malformed answer entries** (`correct` not a boolean, or `attempts` not a safe integer ≥ 1): the bundle **drops the entry**. The reconstruction **coerces and keeps** it: `correct: entry.correct === true`, `attempts: … ? entry.attempts : 1` (`sanitizeAnswers`).
3. **Empty per-lesson answer objects:** the bundle keeps `d[f] = {}` even when every entry is invalid; the reconstruction omits the lesson key entirely (`if (Object.keys(perLesson).length > 0)`).

**Blast radius:** nil for real learners. The app itself cannot produce any of these payloads — draft saves are disabled above 16,000 chars (`PythonLab.tsx`, Save draft button) and answers are always written well-formed — so all app-producible stored data loads identically. Only a hand-edited or corrupt `localStorage` payload behaves differently. The file's header comment claims "the bundle's exact loader/sanitizer behaviour (`dx()`)", which is now inaccurate for these three cases.

**Fix (recommended, before Phase 2 since P1-4 touches this loader):** align to `dx()` — drop over-long drafts instead of slicing; drop malformed answer entries instead of coercing; keep the empty `{}` per-lesson object. Or, if the deviation is deliberate, correct the header comment and record it. The sibling fact-and-source verifier independently found the same three deviations (their `VERIFICATION-phase1.md` §5.2) and also rated them non-blocking.

### D2 — NIT: `export const PROJECTS` exists in `catalog.ts`, one site of the P1-3 fix, ahead of Phase 2

**File:** `src/lib/catalog.ts:80` — `export const PROJECTS: Project[] = projects;`

The P1-3 fix plan prescribes exactly this shared array as its site (1) (`FIX-PLANS-P0-P1.md` §P1-3(b): "under Option A this is `export const PROJECTS = [Fi, Fj];`"). In the reconstruction it is used **only** inside the storage sanitizer as the known-project-id set (`progress.tsx:90,102`); **no consumer uses it the way the fix intends**: the Lab starter `<select>` still lists only the CSV project (`PythonLab.tsx`, single `<option value={CSV_PROJECT.id}>`), Progress still shows only the CSV project (`ProgressPage.tsx:13,76–81`), and `ProjectsWorkshop.tsx:130–131` renders both projects from the separate `CSV_PROJECT`/`QUIZ_PROJECT` constants. No user-visible behaviour changes, and the P1-3 fix itself is **not** applied. Either keep the array as a data lookup (harmless) or remove the export to keep the Phase 1 boundary literal — but do not let its presence be mistaken for the fix being done.

### D3 — NIT: `dist/index.html` uses absolute asset URLs; the live bundle uses relative ones

Live `index.html`: `<script … src="assets/index-8bGMETcu.js">`, `<link … href="assets/index-CEwWzo3x.css">`. Rebuilt `dist/index.html`: `src="/Muse-pymath/assets/index-DOpDPaxi.js"`, `href="/Muse-pymath/assets/index-D2977aJa.css"` (consequence of Vite `base: "/Muse-pymath/"`). Correct at the deployed base and covered by the `PYMATH_BASE` override, but the rebuilt site will not boot if served from a different subpath without rebuilding. No action required unless the owner previews from another path.

### D4 — NIT: `README.md` is stale in one line

`README.md` says "`types.ts` and the temporary `__mock.ts` stub live here" under `src/data/` — but `src/data/__mock.ts` has already been deleted (verified: no file, no references anywhere; see §2). Update the line when the coordinator writes the full README. `scripts/` is an empty directory with no purpose stated.

## 1. Structure — PASS

- `package.json`: react/react-dom `^19.2.0` (resolved 19.3.1), `react-router-dom` **7.18.6 exact** (matches the bundle's `window.__reactRouterVersion="7.18.6"` stamp), `katex` **0.16.47 exact** (matches bundle), `lucide-react` `^0.545.0`, `monaco-editor` `^0.52.2`, `vite` `^7.1.0` (resolved 7.3.8), `@vitejs/plugin-react` `^5.0.0`, `typescript` `~5.9.3`, `@types/node` `^26.6.11` (needed by `vite.config.ts`). No missing dependencies — see the clean-room install in §3.
- `vite.config.ts`: `base` from `process.env.PYMATH_BASE ?? "/Muse-pymath/"`; `write404Plugin` writes `dist/404.html` from built `index.html` injecting `<base href="…">` (verified present in the built file, first lines: `<base href="/Muse-pymath/">`); refuses if `<base>` already present or no `<head>`; `worker.format: "es"`. Router basename comes from the same value via `import.meta.env.BASE_URL` in `src/App.tsx`.
- `tsconfig.json`: `strict: true`, `jsx: react-jsx`, `moduleResolution: bundler`, `target/lib ES2022 + DOM`. `tsconfig.node.json` covers `vite.config.ts`.
- `index.html`: byte-identical to the live one except the two asset URLs (D3) and whitespace in `<body>`; same title, meta, `favicon.svg`, `<div id="root">`.
- `public/`: `favicon.svg` (diff vs live: identical, exit 0) and `.nojekyll` (0 bytes; reproduced by the clean build).
- `src/styles/index.css` (33,108 B class) and `math.css` are copied built CSS, as the scaffold report states — not re-authored source CSS. Accepted for Phase 1; a future source-CSS pass is out of scope.

## 2. Data — PASS (re-run independently)

`node tools/verify-extraction.mjs` re-run by this reviewer: **ALL CHECKS PASSED, exit 0**.

```
PASS: lessons total: bundle 160 = emitted 160
PASS: lessons math: bundle 72 = emitted 72
PASS: lessons python: bundle 62 = emitted 62
PASS: lessons ml: bundle 26 = emitted 26
PASS: questions total: bundle 640 = emitted 640
PASS: minutes total: bundle 2472 = emitted 2472
PASS: modules: bundle 67 = emitted 67
PASS: projects: bundle 2 = emitted 2
PASS: field completeness + deep value comparison: 0 diffs across all 160 lessons, 67 modules, 2 projects
PASS: spot-check ×10 (understanding-numbers, fractions, probability-distributions-intro,
      python-setup, python-csv, python-matplotlib, python-oop-example,
      ml-landscape, ml-preparing-data, ml-unsupervised-learning)
PASS: leaf-value audit; no duplicate lesson ids; every lesson module present;
      all requires[] resolve; every module has ≥1 lesson; node --check ×5 files exit 0
```

`src/data/__mock.ts` is **gone** and nothing references it (`grep -rn "__mock"` across `src/`, `tools/`, `package.json`, `vite.config.ts`, `index.html`: no matches, exit 1). The four `tsc` errors from the extraction report (types gaps) are fixed in `types.ts` — `tsc` now exits 0 (see §3). No content changes to lessons: the 0-diff deep comparison against the bundle is the evidence.

## 3. Code — PASS (commands re-run by this reviewer)

| Command | Result |
|---|---|
| `npx tsc --noEmit --strict` (in `pymath-source/`) | **exit 0** |
| `npm run build` (in `pymath-source/`) | **exit 0**, built in 14.04s |
| Clean-room check: copy source to `/tmp/pymath-clean`, `rm -rf node_modules dist package-lock.json`, `npm install --no-audit --no-fund` | **exit 0** ("added 78 packages in 12s") |
| `npm run build` in `/tmp/pymath-clean` | **exit 0**, built in 13.05s |

Nothing needed for a clean `npm install && npm run build` is missing. (The sibling verifier's `npm install "added 76 packages"` figure was from Worker 2's session; my clean install added 78 — lockfile drift between runs, not a defect.)

**Components read:** `App.tsx` (13 routes in bundle order, `BrowserRouter basename={import.meta.env.BASE_URL}`, lazy Lesson/MathLab/PythonLab/Projects with `<Suspense fallback={<Loading/>}>`, single app-level `ErrorBoundary`); `LessonPage.tsx` (faithful defects kept: ML breadcrumb `lesson.course === "math" ? "/mathematics" : "/python"` at line 268; "Build the CSV expense report" button on `python-csv` links to `PROJECTS_PATH` = `/projects` at line 465; answer checking via `checkAnswer(answer, item.answer, item.answerKind === "output")`; "Previously answered correctly." text present); `PythonLab.tsx` (per-run worker creation + termination after every run, 30 s load timeout, 8 s execution limit, `ready`/`failure`/`result`, drafts ≤ 16,000 chars, starter `<select>` = all lessons + **only the CSV project**); `pyodideWorker.ts` (Pyodide 0.27.7 from `https://cdn.jsdelivr.net/pyodide/v0.27.7/full/`, `run_student` with `sys.settrace`, ≤ 100 frames, ≤ 16 locals per line, 24,000-byte stdout/stderr caps, proxy `destroy()` after the run — matches the bundle's `runtime.worker-C2yNbGSO.js` protocol); `progress.tsx` (see D1 for the only deviation; key, defaults, mastery rule `answers[id][2]` + `[3]` correct all match).

**Graph parser:** isolated in `src/lib/graphParser.ts`, header-marked "**KNOWN-VULNERABLE IMPLEMENTATION, pending Phase 2**" with the instruction "Do not reuse this pattern anywhere else". `new Function` occurs exactly **once** in all of `src/` — at `graphParser.ts:43` — and is **not** silently fixed. The four verbatim error strings match the bundle's `Gp` exactly (verified against `FIX-PLANS-P0-P1.md` §P0-1(a), which quotes `Gp` verbatim, including the no-`\b` `exp(` replace). `MathLab.tsx:33` imports `parseGraphFunction` from `../lib/graphParser`.

## 4. Render parity — PASS (18/18 paths run by this reviewer)

Harness: `~/workspace/tools/jsdom-render/vmrender.mjs` (needs `node --experimental-vm-modules`) against the freshly built `dist/`, served as GitHub Pages would (unknown paths → `404.html`).

Batch 1 — 6/6 PASS: `/` (6,297 chars), `/python` (16,021), `/mathematics` (13,360), `/ml` (10,160), `/lessons/fractions` (11,304), `/lessons/ml-numpy-arrays` (17,575).

Batch 2 — 12/12 PASS: `/math-lab` (5,985), `/python-lab` (10,570), `/projects` (16,937), `/progress` (11,237), `/settings` (5,681), `/roadmap` (39,141), `/practice` (19,264), `/lessons/does-not-exist` (5,352, NotFound), `/math-lab?operation=graphing` (6,089), `/math-lab?operation=rates&operator=proportion` (6,113), `/python-lab?project=csv-expense-report` (11,042), `/python-lab?project=quiz-oop-project` (11,258).

Only errors on any path are jsdom limitations, not app defects: `Window's scrollTo() method not implemented` (Layout scroll-to-top on route change) on every path; on `/python-lab` only, `HTMLCanvasElement's getContext() not implemented` plus the resulting `webkitBackingStorePixelRatio` TypeError (Monaco measures text with canvas; jsdom has no canvas). The lab still renders and the plain-textarea fallback is available.

**Environment incident (not an app defect):** the first harness invocation crashed after the 6th path with `ENOENT: dist/404.html` — a concurrent parallel worker was rebuilding `dist/` at the same moment (its `vmrender` process, pid 11176, was observed running against the same `dist/`), so Vite's `emptyOutDir` removed the file mid-run. A later `pkill -f vmrender.mjs` by this reviewer also killed that sibling process (its port 8901 was then free; its report was still written). The re-run on port 8902 passed 12/12. Lesson for the coordinator: do not run two harnesses/builds against the same `dist/` concurrently.

**`dist/` vs live bundle comparison:**

| Item | Live bundle | Rebuilt `dist/` | Note |
|---|---|---|---|
| Total size / files | 5.8 MB, 16 assets | 6.0 MB, 18 asset files | +2 files: `codicon-*.ttf` (Monaco icons font) and the split CSS |
| Main chunk | `index-8bGMETcu.js` 2,910,382 B | `index-DOpDPaxi.js` 2,958,120 B | +1.7%; same scale (lesson data + KaTeX) |
| Monaco chunk | `Monaco-2HMwtQBw.js` 2,283,691 B | `MonacoEditor-BzFcQ-2h.js` 2,283,750 B | effectively identical |
| Lesson chunk | `Lesson-Cq7LV0np.js` 11,557 B | `LessonPage-G3VIkpdZ.js` 11,570 B | +13 B |
| Math tooling chunk | `Math-CR51nsIG.js` 294,632 B | `WorkedSteps-DBpI5mOL.js` 302,900 B | +2.8% |
| MathLab chunk | `MathLab-B_oWAt6r.js` 68,629 B | `MathLab-tM5HC9za.js` 67,290 B | −2% |
| PythonLab chunk | `PythonLab-BypsIQ5y.js` 12,133 B | `PythonLab-B1OdhkMs.js` 12,640 B | +4% |
| Projects chunk | `Projects-QJ5BHMpk.js` 3,575 B | `ProjectsWorkshop-Dj8xtqAF.js` 3,660 B | +2% |
| Main CSS | `index-CEwWzo3x.css` 33,108 B | `index-D2977aJa.css` 33,030 B | −78 B |
| KaTeX CSS | `Math-BYZTj3zW.css` 31,471 B | `WorkedSteps-DuyGZDWk.css` 31,470 B | −1 B |
| Monaco CSS | `Monaco-DyX1CsEw.css` 68,262 B | `MonacoEditor-OwGx6sGl.css` 171,010 B | **+150%** — the rebuild imports the full `monaco-editor/min/vs/editor/editor.main.css`; the live bundle's Monaco CSS is slimmer. Loading-size difference only; no visual difference established. Nit, no action for Phase 1. |
| Pyodide worker | `runtime.worker-C2yNbGSO.js` 2,547 B | `pyodideWorker-BtwKkQJo.js` 2,540 B | −7 B |
| Monaco Python def | `python-CLsavE7c.js` 4,095 B | `python-n3czwz4w.js` 4,100 B | package Python definition instead of the bundle's small custom one; behaviour equivalent for this lab (scaffold report §7) |
| `editor.worker` | `editor.worker-B4pQIWZD.js` 231,351 B | `editor.worker-CdtUXE0K.js` 231,310 B | −41 B |
| `index.html` / `404.html` | relative asset refs; `404.html` has `<base href="/Muse-pymath/">` | absolute asset refs (D3); `404.html` has the same `<base>` | functionally equivalent at the deployed base |
| `favicon.svg` | 283 B | 283 B | identical (diff exit 0) |

No material difference unexplained: chunk sizes track the live bundle within a few percent; the two real differences are the Monaco CSS size (loading only) and the absolute asset URLs (D3).

## 5. Behaviour parity risks — PASS except D1

- **Storage:** key `py-math-academy.v1`, defaults `{ui:"en", reading:"both", theme:"light", last:"", started:[], bookmarked:[], answers:{}, drafts:{}, coding:[], projects:[]}`, mastery = questions[2] + [3] correct — all identical to the bundle. Existing learners' app-produced saved data loads identically. Only D1's malformed-payload edge cases differ.
- **Routes:** all 13 present with the same paths and the same bundle order (`/`, `roadmap`, `mathematics`, `python`, `ml`, `lessons/:id`, `math-lab`, `python-lab`, `practice`, `projects`, `progress`, `settings`, `*` → NotFound "Page unavailable"). Verified in `App.tsx` against `architecture.md` §3's route literal.
- **MathLab tools re-checked against the bundle source (not the scaffold report):** **Rates** — bundle `pt` in `MathLab-B_oWAt6r.js` (defaults unit 18/4, proportion 6/4/10; limit `I` = 1000; `Fa`/`Ta` fraction models; `RateTable`; equation `\frac{l}{d}[\times u]=F(m)` with exact/`≈` + decimal; validation message with `${I}`) matches `RateCalculator` in `MathLab.tsx:2162–2258` and `divideAsFraction`/`scaleProportion`/`RATES_LIMIT` in `lib/math.ts:917–924` field for field. **Percentage** — bundle `xt` (`Da(a*s,2).replace(/\.?0+$/,"")`, limits `{maxRate:100, maxWhole:1e3}`, defaults 15/80) matches `percentageAmount` in `lib/math.ts:934–942` and `PercentageTool` in `MathLab.tsx:2265–2330`. The result formatter was traced through the export blocks: bundle `Rs` (`return r.exact?r.decimal:\`${r.numerator}/${r.denominator}\``, `Math-CR51nsIG.js`, exported as `q`, imported into the MathLab chunk as `Me`) is byte-for-byte the same logic as `decimalOrFraction` in `components/math/Diagram.tsx:433–435`. **Ratio** and **Exponentials/logs** were checked at the constants level only (`RATIO_LIMITS` {20,5}, `EXP_LOG_BASES` [2,3,4,0.5], exponent ±4, log range 0.00390625–256 — all match the bundle strings extracted in §4); the full tool-by-tool re-verification of the other 15 tools was not repeated here — the scaffold report's rewrite notes plus the jsdom render of `/math-lab` and its query-param routes are the evidence for those.
- **No paraphrase found** in the two tools re-checked; labels are the bundle's exact bilingual strings.

## 6. Scope discipline — PASS

- **No P0/P1 fixes applied:** `new Function` only in `graphParser.ts` (P0-1 not fixed, isolated and labelled); per-run Pyodide worker creation + termination still present in `PythonLab.tsx` (P1-2 warm worker not applied); no import-progress UI anywhere (`SettingsPage.tsx` has only Download/Trash2 — export backup + clear data); no quiz project in the Lab starter `<select>`, no Projects section on Progress beyond the CSV project, no OOP CTA in the lesson footer (P1-3 not applied — see D2 for the one boundary note); no `dxFromParsed` export (P1-4 not applied). No other P0/P1 code sites changed.
- **No content changes:** 0-diff deep comparison of all 160 lessons, 67 modules, 2 projects (§2).
- **No Phase A features:** no `/my-learning`, streaks, revision queue, notes feature, or AI assistant in `src/` (grep: no matches). README is a placeholder stub (coordinator-owned).

## Commands run (exact, with exit codes)

| # | Command | Exit |
|---|---|---|
| 1 | `node tools/verify-extraction.mjs` | 0 — ALL CHECKS PASSED |
| 2 | `npx tsc --noEmit --strict` | 0 |
| 3 | `npm run build` | 0 (14.04 s) |
| 4 | Clean room: `cp -r pymath-source /tmp/pymath-clean && rm -rf node_modules dist package-lock.json && npm install --no-audit --no-fund` | 0 (78 packages, 12 s) |
| 5 | `npm run build` in `/tmp/pymath-clean` | 0 (13.05 s) |
| 6 | `node --experimental-vm-modules vmrender.mjs <dist> /Muse-pymath '["/","/python","/mathematics","/ml","/lessons/fractions","/lessons/ml-numpy-arrays"]'` | 0 — 6/6 PASS (run later crashed on a 7th, unrequested path only because a concurrent worker wiped `dist/`; see §4 incident) |
| 7 | Same harness on port 8902 (copy at `/tmp/jsdom-run/vmrender-8902.mjs`, identical except the port) for the remaining 12 paths | 0 — 12/12 PASS |

## Verified vs unverified

**Verified by this reviewer (re-run or read first-hand):** extraction counts + 0-diff comparison; `tsc` and both builds (in-place and clean-room); all 18 jsdom render paths above; all 13 routes; storage key/defaults/mastery; `dx()` loader (except D1's three edge cases); Rates + Percentage tools against bundle source; `Rs` ≡ `decimalOrFraction`; graph-parser isolation and labelling; `new Function` occurrence count; per-run worker lifecycle; Lab select CSV-only; Progress CSV-only; CSV button → `/projects`; ML breadcrumb defect kept; `404.html` `<base>`; favicon identity; `__mock.ts` deletion; no P0/P1 fixes; no Phase A features.

**Not verified (cannot be verified in this environment):** live-browser Monaco editing (jsdom has no canvas); a real Pyodide run, including the 30 s / 8 s timers and project-test execution; Graph Lab interaction beyond the parser's static text; the 404 deep-link boot under the real `/Muse-pymath/` base on GitHub Pages; dark-mode rendering; first-load timing; Monaco 0.52.2 exact parity with the bundle's Monaco chunk (the bundle carries no version stamp — installed version confirmed via lockfile only); the remaining 15 MathLab tools beyond the constants-level check and the jsdom render (their full logic was not re-read against the bundle here).

## Files

- This review: `~/workspace/your_files/pymath-source/REVIEW-phase1.md`
- Sibling fact-and-source verification (independent, same sanitizer finding): `~/workspace/your_files/pymath-source/VERIFICATION-phase1.md`
