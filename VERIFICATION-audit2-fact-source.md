# PyMath Academy — Second-Audit Triage & Fix: Fact-and-Source Verification

**Role:** dedicated fact-and-source verifier (no fixes made, no files changed
except this report). **Date:** 2026-12-02. **Scope:**
`~/workspace/your_files/pymath-source/` (clean TS + React + Vite source).
**Verdict: SOURCES FAIL** — the seaborn correction, the five answer
shortenings, all four triage verdicts, the counts, the fonts and the loader
checks are confirmed with independent evidence, but two items fail:
(D1) one NEW string Worker B introduced has no Punjabi half at all — its
"PA" half is English in Title Case; (D2) the headline 12/12 real-Pyodide
run has no surviving evidence (script and scratch deleted), so it cannot
be verified. Details in the defect list (§3). Everything else checked
passed; the FAIL is scoped to the defects listed, not a rejection of the
workers' work as a whole.

## 1. Commands I ran myself (all from `~/workspace/your_files/pymath-source/` unless stated)

| Command | Result |
|---|---|
| `curl` Pyodide 0.27.7 lock (`https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide-lock.json`) + parsed with Python | HTTP 200, 351 packages; seaborn absent, tensorflow absent; sqlite3 1.0.0, matplotlib 3.8.4, pillow 10.2.0, numpy 2.0.2, pandas 2.2.3, scipy 1.14.1, scikit-learn 1.6.1 present; requests 2.31.0, beautifulsoup4 4.12.3 present; openpyxl, pypdf, python-docx, ezsheets, pyautogui, pyperclip absent |
| `curl -I` seaborn wheel `…/full/seaborn-0.13.2-py3-none-any.whl` | HTTP 404 |
| `node tools/test-audit2-wb.mjs` | 82 PASS / 0 FAIL, exit 0 |
| `node tools/p1-1-test/check-imports.mjs` | ALL P1-1 TABLE CHECKS PASSED, exit 0 (A1 29/29, A5 24/29 loadable, 5 blocked) |
| `node tools/p1-1-test/check-static.mjs` | ALL STATIC CHECKS PASSED, exit 0 (35 PASS) |
| `node tools/validate-data.mjs` | ALL CHECKS PASSED, exit 0 (160 lessons, 640 answers ≤100, kind patterns 91/69) |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | ALL CHECKS PASSED, exit 0 (0 unexpected diffs, 43 accepted, 10/10 spot checks) |
| `node tools/test-graph-parser.mjs` | 152 passed / 0 failed, exit 0 |
| `node tools/test-worker-c-fixes.mjs` | 23 PASS / 0 FAIL, exit 0 |
| `node --experimental-vm-modules tools/check-audit2.mjs` | 9/9 PASS, exit 0 (first attempt blocked by EADDRINUSE on port 8902 — a parallel agent's own `check-audit2.mjs` run, pid 5056, from another workspace copy; I waited, did not kill it, and re-ran after the port freed) |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, 15.22 s; entry chunk 2,964.76 kB (matches Worker B's figure); dist CSS 19× `@5.3.0`, 0× `@latest` |
| `bash tools/verify-fixes.sh` | 11 PASS / 4 FAIL / 1 MANUAL — identical tally to the reconstruction baseline (05b check-shape artifact, 09/12/13 out-of-scope P2/P3, 14 MANUAL warm-worker) |
| Own esbuild loader over `src/data/*.ts` (`/tmp/measure-answers.mjs`) | 160 lessons, 640 questions; simpleExplanation in 23 lessons; kind patterns `guided\|independent\|assessment\|assessment`: 91, `guided\|guided\|independent\|independent`: 69 |
| Own Graph Lab payload run (esbuild-bundled `src/lib/graphParser.ts`, tripwires on `alert`/`fetch`) | 10/10 payloads → `error=invalid`, zero side effects; legit `x^2`→4, `sin(x)`→0, `2^x^2`→16 all OK |
| Font URL check (19 distinct URLs from `src/styles/index.css`, individual `curl`) | All 19 HTTP 200, 0 non-200 |
| `sha256sum` v12 bundle | `acd09272f0b39f2f1b8d15475061a0dcd91a34d72bf19c03e17323e057e7be9a` — matches the recorded live hash `acd09272…` |

Sources read: `work-audit2-wA.md`, `work-audit2-wB.md`,
`RECONSTRUCTION-REPORT.md`,
`~/workspace/your_files/pymath-audit-fix-2026-12-02/VERIFICATION-v10-audit.md`
and `FIX-PLANS-P0-P1.md`, the source tree, and the v12 bundle at
`~/workspace/your_files/pymath-v12/pages-muse-pymath/`.

## 2. Per-claim table

| # | Claim (worker) | Source checked | Verdict + evidence |
|---|---|---|---|
| 1a | Worker B headline: "Seaborn is NOT in Pyodide 0.27.7" — contradicts reconstruction report / P1-1 test (26/29) | Published Pyodide 0.27.7 lock, fetched live 2026-12-02 (`cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide-lock.json`, 351 packages); seaborn wheel URL | **CONFIRMED.** Lock has no `seaborn` key; `seaborn-0.13.2-py3-none-any.whl` returns HTTP 404. TensorFlow likewise absent. The reconstruction report's "26/29 loadable" (§4, P1-1) and its `check-imports` census were therefore wrong, as Worker B says. |
| 1b | Corrected census is 24/29 loadable, 5 blocked (3 TensorFlow + 2 seaborn) | `tools/p1-1-test/check-imports.mjs` (re-run) + `tools/p1-1-test/data.json` | **CONFIRMED.** Re-run: `A5 loadable via loadPackagesFromImports: 24/29; blocked: 5/29`, exit 0. Blocked composition checks out: TF in `ml-cnn`, `ml-neural-networks`, `ml-rnn-lstm` (3); seaborn in `ml-setup`, `ml-seaborn-plots` (2) — `data.json` lines 57–58. |
| 1c | Correction applied consistently in P1-1 test, Lab footer, lesson texts | `check-imports.mjs` lines 79–87, 135–137 (`seaborn: "NOT-IN-PYODIDE"`, A5 expects 24/5); `src/components/PythonLab.tsx` lines 698–699 (footer: loadable "NumPy, pandas, scikit-learn, SciPy, Matplotlib and Pillow"; outside "Interactive input, TensorFlow, Seaborn and desktop-only packages"); `check-static.mjs` re-run 35/35 incl. "footer does not list Seaborn as loadable"; `lessons-ml.ts` line 2247 Seaborn note + `PythonLab.tsx` lines 605–613 Seaborn Hint note | **CONFIRMED.** All three places carry the correction; no remaining claim in source that Seaborn loads (grep for Seaborn-as-loadable: none found). |
| 2a | Worker B: node-side suites support the work | `tools/test-audit2-wb.mjs`, `check-imports.mjs`, `check-static.mjs` (re-run by me) | **CONFIRMED.** 82/0, ALL P1-1 PASSED, 35/35 static — all exit 0, re-run independently. |
| 2b | Worker B: real-Pyodide end-to-end 12/12 (7 originally-failing lessons pass; seaborn ×2 and TF ×1 fail as expected; real exception still fails; logging-only passes) | `~/workspace/tmp-pyodide-check/run3.mjs` + any run log (searched repo + filesystem) | **UNVERIFIED — see D2.** The scratch dir does not exist (`ls: cannot access`); no `run3.mjs`, no log, no output file survives anywhere in the repo (only mentions in `work-audit2-wB.md` itself). The 12-item arithmetic is internally consistent (7 pass + 3 expected-fail + 1 exception + 1 logging-only = 12), and the node unit tests do cover the worker helpers the run used (`extractTopLevelImports`, `assembleResult`), but real-Pyodide execution itself cannot be re-checked from surviving evidence. The worker's report states the scratch (57 MB) was deliberately removed at task end. |
| 3 | Worker A: five over-long answers shortened, each ≤100 chars, meaning unchanged, dropped detail kept in solution | Measured myself from `src/data/` via my own loader; old strings searched in the v12 bundle | **CONFIRMED, all five.** Measured lengths: `python-style-refactoring` q3 = 89; `python-gui-automation` q0 = 72; `ml-ensembles` q3 = 96; `ml-unsupervised-learning` q1 = 97; `ml-neural-networks` q3 = 88. All five old strings are present verbatim in the v12 bundle and all five new strings are absent from it (source-only change, as claimed). Dropped detail retained in each solution: refactoring — "changing the shape of working code… old and new versions"; gui — "the top-left corner, x 0 and y 0, is the easiest to remember"; ensembles — "independently", "predictors in sequence"; unsupervised — "√24.5, about 4.95 each way"; neural — "the older input_shape argument on the first Dense layer belongs to the TensorFlow 2.0 era". `validate-data.mjs` check (a) passes: all 640 answers ≤100. |
| 4a | Worker A item 3 (Quiz/OOP wiring): FIXED already — shared PROJECTS, all consumers, `?project=` | `src/lib/catalog.ts`, `src/components/PythonLab.tsx:441`, `ProgressPage.tsx:74`, `ProjectsWorkshop.tsx:130`, `PythonLab.tsx:156–160`; `tools/check-audit2.mjs` re-run 9/9 | **CONFIRMED.** `PROJECTS.map` in all three consumers; `?project=quiz-oop-project` resolves via `QUIZ_PROJECT.id`. Line numbers drifted from Worker A's report (PythonLab 413→441, `?project` handling 135–139→156–160) because Worker B's later edits shifted lines — same code, not a refutation. jsdom re-run: lab select offers both projects, `?project=quiz-oop-project` → select value matches, progress/projects list both titles. Observation: the Lab select actually offers 3 options (`python-game-project`, `ml-end-to-end-project`, `quiz-oop-project`) — lesson-linked projects as well as the 2 shared PROJECTS; Worker A's "both projects" check still passes. |
| 4b | Worker A item 5 (Graph Lab arbitrary JS): FIXED already — 0 `new Function` / `eval(`, incl. `x.constructor.constructor(...)()` payloads | `grep -rn` over `src/`; own payload run against the real parser (see §1) | **CONFIRMED.** `new Function` 0, `eval(` 0 in `src/`. My independent payload run: all 10 payloads (incl. both `x.constructor.constructor(...)()` shapes) → `error=invalid`, zero side effects; legit `x^2`/`sin(x)`/`2^x^2` evaluate correctly. `test-graph-parser.mjs` re-run: 152/152. |
| 4c | Worker A item 6 first half (import UI + sanitizer): FIXED already | `src/components/SettingsPage.tsx` lines 148/243 ("Import data"), 60–69 (`invalid-json` / `wrong-shape` / `sanitizeState`); `test-worker-c-fixes.mjs` re-run 23/23; `check-audit2.mjs` settings check | **CONFIRMED.** Import UI, `FileReader` + `readAsText`, shape check then sanitizer, all statuses present; malformed-input tests pass; jsdom settings check passes. |
| 4d | Worker A item 9 (hand-patched build output): FIXED already — extraction re-verified, 0 unexpected diffs, five slugs | `tools/verify-extraction.mjs` re-run (0 unexpected diffs, 43 accepted, 10/10 spot checks); slug search in `src/data/` | **CONFIRMED, with a wording nit (see D4).** Extraction passes. All five slugs exist as lesson ids exactly once each (`hcf-lcm-divisibility`, `quadratic-formula-discriminant`, `python-matplotlib`, `python-push-notifications`, `gradient-descent-one-variable`). Nit: Worker A's "each slug exists exactly once in `src/data/`" is imprecise for `python-matplotlib` and `python-push-notifications` — each also names a module id in `modules.ts` (one extra occurrence each). Lesson-id uniqueness itself holds. |
| 5a | Worker B item 4(b): loader call exists before exec in `pyodideWorker.ts` | `src/workers/pyodideWorker.ts` lines 298 (`await activePyodide.loadPackagesFromImports(data.source)`) vs 321 (`postMessage({ kind: "started" })`); `check-static.mjs` re-run | **CONFIRMED.** Loader precedes `started`; exec runs after `started` (check-static: "worker posts 'started' AFTER the loader call" PASS, "worker executes student code AFTER 'started'" PASS). |
| 5b | Worker B item 4(b): three lessons' imports (sqlite3, matplotlib, PIL) are in the import table; Pyodide 0.27.7 list includes sqlite3, matplotlib, pillow | `tools/p1-1-test/data.json` lines 47–49 (`python-sqlite-sql: [sqlite3]`, `python-matplotlib: [matplotlib]`, `python-pillow-images: [PIL, os]`); `check-imports.mjs` A1 29/29 re-run; published 0.27.7 lock | **CONFIRMED.** All three in the table; lock has sqlite3 1.0.0 (a `cpython_module` loadable package, not stdlib zip), matplotlib 3.8.4, pillow 10.2.0. |
| 6 | Font pinning: every font URL pinned to a version (claimed `@5.3.0`), none `@latest`; pinned version exists | `src/styles/index.css`, `index.html`, built `dist/assets/index-*.css`; live HTTP checks of all 19 URLs | **CONFIRMED, with a premise correction.** Fonts live in `src/styles/index.css`, not in `index.html` (the root `index.html` contains no font URLs at all). In the CSS: 19 font URLs, all `@5.3.0` (7 `inter:vf` + 12 `noto-sans-gurmukhi`), 0 `@latest`; all 19 distinct URLs returned HTTP 200 individually. Built CSS likewise 19× `@5.3.0`, 0× `@latest`. No `@fontsource` npm package is installed (fonts are CDN CSS, not bundled), so the "installed packages" alternative does not apply — HTTP 200 is the existence proof. |
| 7a | Worker B: "69 lessons, not 43" for `guided\|guided` | Own loader over `src/data/` + `validate-data.mjs` re-run | **CONFIRMED.** My count: 69 lessons with kind pattern `guided\|guided\|independent\|independent`; 91 with `guided\|independent\|assessment\|assessment`. (Worker B's "audit's 43 was the v10 count" is consistent with the v10→v12 growth; the audit doc itself does not state 43 in the files I searched — see check 9 note.) |
| 7b | Worker A: "23 lessons have simpleExplanation" | Own loader + grep over `src/data/` | **CONFIRMED.** 23 lessons, all in `lessons-python.ts` (0 in math/ML): `python-setup`, `python-matplotlib`, `python-dice-random-walk`, `python-csv-data`, `python-json-apis-2`, `python-django-intro`, `python-game-project`, `python-style-refactoring`, `python-web-scraping`, `python-excel`, `python-regex-2`, `python-organizing-files`, `python-cli-programs`, `python-google-sheets`, `python-pdf-word`, `python-time-scheduling`, `python-email-notifications`, `python-pillow-images`, `python-ocr`, `python-gui-automation`, `python-speech`, `python-xml`, `python-push-notifications`. The old type comment saying 24 was indeed wrong; rendering confirmed by jsdom (2/2 lessons) and `grep -c "In simple words" dist/assets/LessonPage-*.js` → 1. |
| 7c | 160-lesson / 640-question totals still hold after all data edits | `validate-data.mjs` + `verify-extraction.mjs` re-run | **CONFIRMED.** Both exit 0: 160 lessons (72 math / 62 python / 26 ML), 640 questions, 2,472 minutes, 67 modules, 2 projects; 0 unexpected diffs. |
| 8a | Bilingual: every NEW Punjabi string present in Gurmukhi, marked draft where claimed, no placeholder/machine text | Grep over `src/components/LessonPage.tsx`, `PythonLab.tsx`, `src/data/lessons-python.ts`, `lessons-ml.ts`; bundle comparison for newness | **MOSTLY CONFIRMED — one failure (D1) and one gap (D3).** Present in Gurmukhi with EN halves: "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ" heading; TF + Seaborn Hint notes (EN + PA, identical wording in `PythonLab.tsx:600–613` and `lessons-ml.ts:2247`); footer PA (line 699); shelve note PA (`lessons-python.ts:3796`); matplotlib/pillow note rewrites; practice headings "ਸੁਤੰਤਰ ਅਭਿਆਸ" / "ਮਾਰਗਦਰਸ਼ਿਤ ਅਭਿਆਸ"; `ml-setup` solution PA (line 2302); "Packages took too long to load." → "Packages ਲੋਡ ਹੋਣ ਵਿੱਚ ਬਹੁਤ ਸਮਾਂ ਲੱਗਾ।". No placeholder or machine-garbled text spotted; Gurmukhi reads as fluent Punjabi with English technical terms preserved, matching house style. **Failure:** the NEW stderr heading (§3 D1). **Gap:** in-file draft marking exists only for the "In simple words" heading (`LessonPage.tsx:378` comment); the other new PA strings are marked draft only in the workers' reports, not in code (D3). |
| 8b | No new string is missing its Punjabi half | Same grep sweep | **REFUTED for one string — D1.** `PythonLab.tsx:547`: `label("Standard error output", "Standard Error Output")` — the PA half is English in Title Case, not Gurmukhi. It is new (absent from every v12 bundle asset). Pre-existing lookalikes ("Output Console", "Monaco Editor" — present in v12 `PythonLab-BypsIQ5y.js`) are NOT the workers' strings and are out of scope here, though they show the same pattern predates this task. |
| 9a | Audit said 134 lessons / 536 questions; source has 160/640 | `VERIFICATION-v10-audit.md` lines 330–331; arithmetic; `validate-data.mjs` | **CONFIRMED with a sourcing note.** The audit doc confirms "134 lessons (v10)" and "160 lessons (v12)" (line 330–331, triangulated via `questions:[` counts). The literal figure "536" does not appear in the audit-fix docs I searched; 536 = 134 × 4 (every lesson has exactly 4 questions — confirmed by validator check (b)), and 640 = 160 × 4, confirmed by my own run. The 26 added lessons are exactly the ML file: math 72 + python 62 = 134 pre-ML, and `lessons-ml.ts` holds 26 lessons (v11's 9 ML lessons + v12's 17 AI-track lessons per the project record). |
| 9b | Audit findings triaged against the full 160 (e.g. item 2's 3 extra ML answers) | The five shortened answers (§3 above) | **CONFIRMED.** The audit named 2 over-long answers; the full-160 scan found 3 more, all in ML lessons (`ml-ensembles`, `ml-unsupervised-learning`, `ml-neural-networks`), all shortened and verified in §3. |
| 10a | Nothing outside `~/workspace/your_files/pymath-source/` edited; v12 pages copy / live bundle untouched | `sha256sum` of v12 bundle; v12 file mtimes | **CONFIRMED.** Bundle sha256 `acd09272f0b39f2f1b8d15475061a0dcd91a34d72bf19c03e17323e057e7be9a` matches the recorded live hash `acd09272…`; v12 files last modified 2026-12-01 16:10 (before this task). The only files I changed during verification are build outputs: I ran `npm run build` once, regenerating git-ignored `dist/` (verification artifact, not a source edit). |
| 10b | Nothing pushed; no new branch/commit beyond `source-reconstruction` `915cd6bb` | Git history of the pymath-source copies | **UNVERIFIED — see D5.** There is no git repository in either workspace copy of the source (`~/workspace/your_files/pymath-source/` and `~/workspace/goals/pymath-academy-clean-source-rebuild/files/pymath-source/` both report "not a git repository"), so branch/commit/push state cannot be checked from this environment. Not refuted — the claim rests solely on the reconstruction report. |
| — | Worker B observation: `python-web-scraping`'s "requests and Beautiful Soup are NOT loaded in the lab" is now imprecise | Published 0.27.7 lock; `src/data/lessons-python.ts` lines 11633, 11725 | **CONFIRMED as an observation.** Lock has requests 2.31.0 and beautifulsoup4 4.12.3; the lesson text says both are "NOT loaded in the lab". Worker B is right that the wording is imprecise and right that the conclusion still holds (no network for Python sockets). `openpyxl`, `pypdf`, `python-docx`, `ezsheets`, `pyautogui`, `pyperclip` are absent from the lock, so those "NOT loaded" claims remain true. No fix was claimed for this; none is needed for this verdict. |
| — | Worker B: `ml-setup` can never pass Check exactly (version-dependent documented output) | `lessons-ml.ts` output string vs lock versions | **CONFIRMED.** Lesson documents NumPy 1.26.4 / pandas 2.1.4; Pyodide 0.27.7 ships NumPy 2.0.2 / pandas 2.2.3. Recorded honestly, not papered over. |

## 3. Defect list

- **D1 — NEW string missing its Punjabi half (Worker B, item 4c).**
  `src/components/PythonLab.tsx:547`:
  `label("Standard error output", "Standard Error Output")` — the second
  argument is English in Title Case, not Gurmukhi. The string is new
  (absent from every asset in the v12 bundle). It needs a real Punjabi
  translation, drafted for owner confirmation like the other new strings
  (e.g. following the existing "Output console" pattern is not a fix —
  that one is itself English-as-Punjabi from the bundle era). Severity:
  minor (one UI heading), but it directly contradicts the task's
  bilingual rule for new strings.
- **D2 — 12/12 real-Pyodide evidence does not survive (Worker B, item
  4b/4c).** `~/workspace/tmp-pyodide-check/run3.mjs` and the local Pyodide
  install + 20 wheels were deleted at task end (stated in Worker B's own
  report, open item 5). No script, log or output file remains in the
  repo. The claim is therefore **UNVERIFIED**, not refuted: the node-side
  helpers it exercised (`extractTopLevelImports`, `assembleResult`) are
  covered by the re-run 82/82 suite, and the expected-failure
  composition is consistent with the independently confirmed lock
  (seaborn/TF absent), but the real-Pyodide run itself cannot be
  re-checked. A re-run against live Pyodide (or keeping the run script
  and its output in the repo) is needed before this claim is relied on.
- **D3 — Draft marking is report-only for most new Punjabi strings
  (both workers).** Only the "In simple words" heading carries an
  in-file draft comment (`LessonPage.tsx:378`). The Seaborn/TF Hint
  notes, the Lab footer PA, the `ml-setup`/matplotlib/pillow/shelve PA
  rewrites and the practice-heading PA have no in-file "draft for owner
  confirmation" marking — the draft status exists only in
  `work-audit2-wA.md` / `work-audit2-wB.md`. Minor: add the in-file
  comments (or accept report-level marking as sufficient).
- **D4 — Two wording imprecisions in Worker A's report (no code impact).**
  (a) Line numbers cited for `PythonLab.tsx` (413; `?project` handling
  135–139) no longer match the file after Worker B's edits (now 441;
  156–160) — the code is present and correct. (b) "Each slug exists
  exactly once in `src/data/`" is imprecise for `python-matplotlib` and
  `python-push-notifications`, which also name module ids in
  `modules.ts`; lesson-id uniqueness itself holds.
- **D5 — Push/branch state unverifiable here.** No git repository exists
  in either workspace copy of the source, so the claim "no push beyond
  `source-reconstruction` `915cd6bb`" could not be checked. Not a
  refutation; needs a git checkout to confirm.

## 4. Items NOT verified (honest limits, carried from the workers)

- Real Pyodide loads, warm second run, 60 s allowance by measurement,
  and the 12/12 run (D2) — need a live browser / live Pyodide run.
- Two-tab `storage` sync, OS-theme behaviour, focus/screen-reader
  announcement on route change, pinned-font glyph rendering — need a
  real browser (workers state the same; jsdom re-runs here pass but
  cannot show glyphs or announce).
- Pre-fix baselines quoted by the workers (`test-audit2-wb.mjs` 19/41
  before fixes; `check-audit2.mjs` 6/9 before fixes) cannot be re-run —
  the pre-fix state no longer exists. Post-fix results were re-run
  independently and match the workers' figures.
- The rendered practice-heading strings were verified at source level
  (kind-based logic, census 69) and by clean jsdom renders, but were not
  string-extracted from rendered output (Worker B notes the same limit).

## 5. Bottom line for the parent agent

- **Seaborn correction: true.** The published Pyodide 0.27.7 lock
  (351 packages, fetched live) has no seaborn and no tensorflow; the
  seaborn wheel URL 404s. The 24/29 census and its application in the
  test, footer and lesson texts are all confirmed.
- **All five answers, all four triage verdicts, all counts, fonts and
  loader checks: confirmed** with independent re-runs (test suites,
  extraction, jsdom 9/9, payload suite 10/10, build, harness 11/4/1).
- **To clear the FAIL:** (1) give the stderr heading a real Punjabi
  half (D1); (2) re-run the real-Pyodide 12-case flow with the script
  and output kept in the repo, or downgrade the claim to UNVERIFIED
  (D2); (3) add in-file draft comments to the new Punjabi strings
  (D3, minor); (4) confirm push/branch state from a git checkout (D5).
