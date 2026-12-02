# PyMath Academy — Second-audit triage and fix (Worker B)

**Date:** 2026-12-02 · **Repo:** `~/workspace/your_files/pymath-source/` (clean TS + React + Vite source, 160 lessons, branch `source-reconstruction`, commit `915cd6bb`) · **Scope:** second-audit Items 4, 6 (second half), 8, and lower-priority items 4(a)–4(f). No push to GitHub; live bundle, v12 pages copy and zips untouched.

**Method:** every audit claim was verified against the source first, not taken blindly. Two claims were wrong in a way that changed the work: the audit's duplicate-React-keys claim was **already fixed by Worker A** (the Practice block's `key={question.kind}` → `key={i}`; this report observed the post-fix source — see the correction note in §4(c), added by the fix-pass on 2026-12-02), and the first-audit P1-1 census ("26/29 loadable") was **wrong — the true figure is 24/29**, because Seaborn is not in Pyodide 0.27.7 at all. All fixes were test-first where a defect was reproduced (baseline `tools/test-audit2-wb.mjs`: 19 PASS / 41 FAIL before fixes).

## Headline results

| Check | Result |
|---|---|
| `node tools/test-audit2-wb.mjs` (new suite, 82 checks) | **82 PASS / 0 FAIL, exit 0** |
| `node tools/p1-1-test/check-imports.mjs` | **ALL P1-1 TABLE CHECKS PASSED, exit 0** — A5 census **24/29 loadable, 5 blocked** |
| `node tools/p1-1-test/check-static.mjs` | **35 PASS, ALL STATIC CHECKS PASSED, exit 0** (2 footer checks updated to the new footer wording) |
| `npx tsc --noEmit --strict` | **exit 0** |
| `npm run build` | **exit 0** (built in 15.98 s; entry chunk 2,964.76 kB — see 4(e)) |
| `tools/verify-fixes.sh` | **11 PASS / 4 FAIL / 1 MANUAL** — identical tally to the reconstruction baseline; no regression (05b is the known check-shape artifact; 09/12/13 are out-of-scope P2/P3; 14 MANUAL warm-worker, see below) |
| `node tools/verify-extraction.mjs --bundle <v12 bundle>` | **ALL CHECKS PASSED** — 0 unexpected diffs, 43 accepted (33 new Audit-2 Worker B entries), 10/10 spot checks |
| `node tools/test-graph-parser.mjs` | 152 passed, 0 failed |
| `node tools/test-worker-c-fixes.mjs` | 23 PASS / 0 FAIL |
| Real Pyodide 0.27.7 end-to-end, fixed worker flow (`~/workspace/tmp-pyodide-check/run3.mjs`) | **12 PASS / 0 FAIL** (7 originally-failing lessons now pass; seaborn ×2 and TF ×1 fail exactly as expected) |
| jsdom renders of fresh `dist/` (`vmrender.mjs`, base `/Muse-pymath`, `--experimental-vm-modules`) | **6/6 PASS** — `/`, `/lessons/python-file-handling-2`, `/lessons/python-text-files`, `/python-lab`, `/settings`, `/progress`; no React duplicate-key console errors on any route |

## Item 4 — "Check output" can't pass (5/134 lessons in the audit; 7 in the source)

### 4(a) python-text-files — FIXED

**Verified defect.** The lesson's `code` imported `shelve` and its documented `output` included the shelve line, but the lab cannot run it: `shelve.py` is in Pyodide's `python_stdlib.zip`, but `dbm/__init__.py` and `dbm/dumb.py` are not, so `import shelve` fails with `ModuleNotFoundError: No module named 'dbm'` (confirmed by a real Pyodide run: `parsed.error = "ModuleNotFoundError: No module named 'dbm'"`, stdout only `"ਗਣਿਤ and Python\n"`).

**Fix** (`src/data/lessons-python.ts`, via `tools/edit-lessons-audit2-wb.py`, each replacement asserted exactly-once): the shelve lines in `code` are commented out (in-code comment updated to say so, and to uncomment them to run on your own computer); `output` changed from `"ਗਣਿਤ and Python\n[72, 85, 68]"` to `"ਗਣਿਤ and Python"`; the stale theory sentence "A fresh browser coding run starts with a fresh temporary filesystem for these examples." replaced (EN + PA) with the `python-csv-data` wording (filesystem starts empty when Python loads; files disappear on refresh or Stop); `codeNotes[8]` rewritten (EN + PA) so the shown output is the lab output of the runnable part. Exact old/new strings are in `tools/edit-lessons-audit2-wb.py` and in the extraction allowlist (`tools/verify-extraction.mjs`, ACCEPTED_DIFFS).

**Evidence:** real-Pyodide re-run of the fixed code — no error, stdout `"ਗਣਿਤ and Python\n"`, Lab check **PASS** (`run3.mjs`).

### 4(b) sqlite / matplotlib / Pillow + ML census — PENDING → FIXED, with a census correction

**Loader verified in place.** `src/workers/pyodideWorker.ts` calls `loadPackagesFromImports(data.source)` before `run_student` (check-static: "worker calls loadPackagesFromImports" PASS, "'started' posted AFTER the loader call" PASS). The three lessons' imports are in the P1-1 import table (check-imports A1 29/29, A2 PASS).

**Package list verified against the real Pyodide 0.27.7 lock, not from memory.** The published lock (`https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide-lock.json`, 351 packages, identical to the npm package's copy) contains sqlite3 1.0.0 (a loadable package — NOT in `python_stdlib.zip`), matplotlib 3.8.4, pillow 10.2.0, numpy 2.0.2, pandas 2.2.3, scipy 1.14.1, scikit-learn 1.6.1, micropip 0.9.0. **It contains no seaborn** (`…/full/seaborn-0.13.2-py3-none-any.whl` returns 404) **and no tensorflow**. Real runs confirmed: `ml-setup` and `ml-seaborn-plots` fail with `ModuleNotFoundError: No module named 'seaborn'`; `ml-cnn` fails with `ModuleNotFoundError: No module named 'tensorflow'`.

**Consequence — the P1-1 census was wrong.** True census is **24/29 loadable, 5 blocked (3 TensorFlow + 2 seaborn)**, not 26/29. Corrected in `tools/p1-1-test/check-imports.mjs` (`PACKAGE_OF.seaborn` → `"NOT-IN-PYODIDE"`, A5 now counts `blocked` and expects 24/5, failing the run if the counts differ) and in the Lab footer and lesson text (below). The Lab footer previously claimed Seaborn was loadable — that was wrong and is fixed.

**New defect found by real runs — loader chatter breaks "Check output" for ALL package lessons.** `loadPackagesFromImports` prints `Loading …` / `Loaded …` (first run) and `… already loaded from default channel` / `No new packages to load` (later runs) to stdout through the worker's `setStdout` handler, so measured output never equals documented output. Verified: sqlite stdout was `"Loading sqlite3\nLoaded sqlite3\n3\n82.3\n"` vs documented `"3\n82.3"`. Matplotlib additionally prints `Matplotlib is building the font cache; this may take a moment.` to stderr on the first import per worker lifetime only.

**Fix** (`src/workers/pyodideWorker.ts`, `src/components/PythonLab.tsx`):
- Fresh buffers are created but attached only **after** the load phase; a discard sink (`{ write: (chunk) => chunk.length }`) is attached before `loadPackagesFromImports(data.source)`.
- Best-effort pre-import of `extractTopLevelImports(data.source)` (new exported helper: column-0 `import X` / `from X import …` lines only, full dotted paths, skips indented/commented lines, handles `import os, sys`) still under the discard sink, so first-import side effects (matplotlib font cache) happen before measurement; failures swallowed — exec raises the real error. Pre-imports run under the existing 60 s package-load allowance by design.
- Then real buffers attach, `started` posts, exec runs, result via new exported `assembleResult(parsed, stdout, stderr, stdoutTruncated, stderrTruncated)` (`error` = `parsed.error` only; `stderr` a separate field; `outputTruncated` ORs both streams).
- Lab Check now compares `data.result.output + data.result.stderr === (lesson.output ?? "") + "\n"` (stdout first, then stderr; no current lesson interleaves the streams — documented in code).
- 8 s execution timer (from `started`) and 24,000-byte per-stream cap intact.

**Lesson-data honesty fixes** (EN + PA, all new Punjabi strings are drafts for owner confirmation per the manual-translation rule):
- `python-matplotlib`: theory honest-note paragraph, `codeNotes[1]` and summary rewritten — matplotlib now loads in the lab.
- `python-pillow-images`: `objectives[1]`, intro, theory honest note, `codeNotes[0]`, mistake, and question 3 (prompt/answer/hint/solution) rewritten — Pillow now loads in the lab; the remaining own-computer need is opening your own picture files. New Q3 answer: `"Opening your own picture files"`.
- `ml-setup` (`src/data/lessons-ml.ts`): question answer `"it has no libraries loaded and no network"` → `"Seaborn is not available in the browser lab"`; solution rewritten (EN + PA); Seaborn honest note appended as last `codeNotes` entry (TF pattern; `ml-seaborn-plots` already discloses in `codeNotes[1]`, so no append there; its theory already honestly says "Run this on your own computer with Seaborn 0.13.2 installed; the browser lab cannot run it.").
- `ml-setup`'s documented output is also version-dependent (author's machine NumPy 1.26.4 / pandas 2.1.4 vs Pyodide's 2.0.2 / 2.2.3), so it can never pass Check exactly even with Seaborn — recorded, not papered over.
- `PythonLab.tsx` footer: loadable list is now "NumPy, pandas, scikit-learn, SciPy, Matplotlib and Pillow"; outside list is "Interactive input, TensorFlow, Seaborn and desktop-only packages" (EN + PA). Seaborn Hint-panel honest note added (`SEABORN_LESSON_IDS`: `ml-setup`, `ml-seaborn-plots`), mirroring the TF note.

**Evidence:** real-Pyodide fixed-flow re-run (`run3.mjs`, uses the worker's own `extractTopLevelImports`/`assembleResult`/`RUNNER_PYTHON`): sqlite, matplotlib (first run in a fresh instance — pre-import works), pillow, sklearn (`ml-classification`), pandas (`ml-pandas-dataframes`) all **PASS**; `ml-setup` / `ml-seaborn-plots` / `ml-cnn` fail with the expected `ModuleNotFoundError` (honest limits, disclosed in the lessons and the Lab).

**Observation (not fixed — outside item scope):** `requests` 2.31.0 and `beautifulsoup4` 4.12.3 (plus `lxml`, `soupsieve`) ARE in the Pyodide 0.27.7 lock, so `python-web-scraping`'s claims "requests and Beautiful Soup are NOT loaded in the lab" are now imprecise — but the lesson's conclusion still holds because the lab has no network access for Python sockets. `openpyxl`, `pypdf`, `python-docx`, `ezsheets`, `pyautogui`, `pyperclip` are ABSENT from the lock, so those "NOT loaded" claims remain true.

### 4(c) python-debugging (stderr treated as failure) — FIXED

**Verified defect.** `python-debugging` stdout `"5.0\n0\n"`, stderr `"INFO:root:Program started\nWARNING:root:Temperature file is empty\n"`, `parsed.error = ""`. The old worker merged stderr text into the error field, so the run failed.

**Fix** (same worker/Lab change as 4(b)): `error` is exceptions only; stderr is a separate `LabResult.stderr` field, shown in its own block under the output console (`<h3>Standard error output</h3>`, `data-testid="python-stderr"`); the Check compares `output + stderr`. The Errors panel is unchanged (real exceptions only).

**Evidence:** unit tests (logging-only run passes, real exception still fails) + real Pyodide: `python-debugging` check **PASS**; extra cases in `run3.mjs`: a `1/0` snippet still errors (`ZeroDivisionError: division by zero`, check fails) and a logging-only snippet passes with combined output `'done\nINFO:root:hi\n'`.

### 4(c) duplicate keys / mislabel — duplicate-keys claim FIXED (by Worker A); mislabel FIXED

**Duplicate keys — FIXED by Worker A (correction added by the fix-pass, 2026-12-02).** The audit's duplicate-keys claim was real, not refuted: the pre-fix Practice block rendered its two exercises with `key={question.kind}`, so the 69 lessons opening with two `guided` questions rendered duplicate keys (Worker A's validator reproduced this before the fix: `[d] 69 lessons would render duplicate React keys…`). Worker A fixed it (`key={question.kind}` → `key={i}`) before this report was written, so this report observed the post-fix state — `<div key={i}>` (`LessonPage.tsx` line 227) with keys already unique. The Assessment block (`<Exercise key={i} …>`, line 270) never had the bug. No key change was made here; `tools/test-audit2-wb.mjs` asserts absence of `key={question.kind}` as a regression guard. jsdom renders of lesson pages show **no React duplicate-key console errors** on any route.

**Mislabel real, and bigger than the audit said.** The practice heading came from position (`i===0` → "Guided exercise", else "Independent practice"), but a census over all 160 lessons shows first-two-question patterns are `guided|independent`: 91, **`guided|guided`: 69** (the audit's 43 was the v10 count). So 69 lessons mislabelled Q2. All 160 lessons have exactly 4 questions; kinds overall: guided 229, independent 229, assessment 182.

**Fix** (`src/components/LessonPage.tsx`): heading now derives from `question.kind` (`independent` → "Independent practice" / "ਸੁਤੰਤਰ ਅਭਿਆਸ", else "Guided exercise" / "ਮਾਰਗਦਰਸ਼ਿਤ ਅਭਿਆਸ"), with a comment citing the 69-lesson census (2026-12-02).

**Evidence:** `tools/test-audit2-wb.mjs` (kind-based heading check + census assertions) 82/0; jsdom render of `/lessons/python-file-handling-2` (a `guided|guided` lesson) passes with no errors. The rendered heading text itself was not string-extracted from the jsdom run (the harness reports text length + expected string only) — see NOT VERIFIED.

### 4(b) answer matching — FIXED (numeric normalisation only)

**Fix** (`src/lib/math.ts`): `normalizeAnswer` now reduces fractions via BigInt gcd with sign normalised to the numerator (`2/4`→`1/2`, `-2/4`→`-1/2`, `2/-4`→`-1/2`, `4/2`→`2`, `0/5`→`0`, `1/0`→`1/0` unreduced, no hang); reduces ratios (`2:4`→`1:2`); accepts leading-dot decimals (`.5`→`0.5`) and strict Western thousands separators (`1,000`→`1000`, `1,000,000`→`1000000`, `1,000.5`→`1000.5`). Deliberate limits documented in code: commas stripped ONLY in the strict thousands pattern — `2,3` left alone (European decimal), Indian grouping `1,00,000` **not** accepted. Strict mode (`answerKind === "output"`) unchanged. `checkAnswer` is used only in `LessonPage.tsx` Exercise, so the change is contained to lesson answers.

**Evidence:** 25 normalisation/check cases in `tools/test-audit2-wb.mjs`, including existing correct answers still passing and wrong answers still failing.

**Not done:** no Gurmukhi answers invented (the audit's "none in Gurmukhi" point stands as a content gap for the owner, not something to fabricate).

### 4(d) focus on route change — FIXED in source; browser verification pending

**Fix** (`src/components/Layout.tsx`): the route-change effect now also moves focus to `#main-content` (`document.getElementById("main-content")?.focus({ preventScroll: true })`) when there is no hash; hash navigation leaves focus to the target (e.g. `#practice` focuses the practice section). Same element the skip link points at — no second focus mechanism. The effect also runs on first load.

**Evidence:** static checks in `tools/test-audit2-wb.mjs` + jsdom renders pass (6/6). Screen-reader announcement of the new page was not verified in a real browser — see NOT VERIFIED.

### 4(a) mastery gaming — DECISION (no code change)

Worked solutions revealing answers, Check passing on unedited starter code, and project reference solutions being shown are **design-level** properties of the current learning design, not defects with a mechanical fix. Changing them (e.g. gating solutions behind an attempt, or withholding reference solutions) changes what the owner teaches and how. **Recommendation:** keep the current open design for now; if the owner wants mastery to be earned, the smallest honest step is a per-lesson "attempt before solution" nudge (solution button disabled until one Check attempt or one answer submitted) plus a progress flag distinguishing "completed by attempt" from "completed after viewing solution" — a separate, owner-approved design decision, not a silent fix. No code changed for this item.

### 4(e) bundle size 2.28 MB (P2-1) — NOT done, noted only

Out of scope per the brief. For the record, the fresh build's entry chunk is now 2,964.76 kB (was ~2.91 MB in the v12 bundle; my additions are small — the bulk is Monaco at 2,283.78 kB). No code-splitting attempted.

### 4(f) theme ignores OS dark-mode — FIXED as initial default only

**Verified first:** stored preference logic in `src/lib/progress.tsx` — a stored payload was always kept as-is; the only gap was the no-stored-state path defaulting to light.

**Fix** (`src/lib/progress.tsx`): exported `preferredTheme()` (OS `prefers-color-scheme: dark` via `matchMedia`, guarded for non-browser → `"light"`) and `defaultState()` (`{...DEFAULT_STATE, theme: preferredTheme()}`). `loadStoredState()` returns `defaultState()` only when no stored payload exists (`raw === null`); any stored payload keeps its own theme, never overridden. Parse failure still returns `DEFAULT_STATE` (light). `reset()` now uses `defaultState()` (clearing the stored preference re-applies the OS default rather than forcing light).

**Evidence:** unit tests with stubbed `localStorage` + `window.matchMedia` in `tools/test-audit2-wb.mjs` (stored dark stays dark when OS is light; stored light stays light when OS is dark; no stored state follows the OS). OS-theme behaviour in a real browser is NOT VERIFIED (jsdom stubs `matchMedia` with `matches: false`).

## Item 6 second half — no `storage` event handler — FIXED in source; two-tab behaviour NOT VERIFIED

**Verified missing.** `src/lib/progress.tsx` had no `storage` event listener (only `localStorage.getItem`/`setItem`). Storage key is `py-math-academy.v1`.

**Fix** (`src/lib/progress.tsx`):
- Exported `externalStateUpdate(key, newValue)`: wrong key → null; `newValue === null` → `defaultState()` (other tab cleared storage — adopt the OS default, don't resurrect a stale copy); corrupt JSON → null; non-progress JSON → null; otherwise `sanitizeState(parsed)`.
- **Rule, documented in code:** storage is the source of truth, last write wins; this tab's in-progress work is component-local except for immediately-persisted updates, so adopting cannot discard unsaved work.
- `AcademyProvider` registers a `window.addEventListener("storage", …)` effect (with cleanup) that adopts via `externalStateUpdate` and skips the no-op case when `JSON.stringify(prev) === event.newValue`.

**Evidence:** unit tests in `tools/test-audit2-wb.mjs` cover wrong key, null, corrupt JSON, non-progress JSON, valid cross-tab state, and the no-op skip. A real two-tab test needs a browser — NOT VERIFIED.

## Item 8 — Pyodide/fonts CDN dependency

### 8(a) warm worker — FIXED in source; live warm second run NOT VERIFIED

**Verified in source.** `workerRef.current` is reused; `new Worker` only when none exists; terminate only in `stopWorker` (Stop / timeout / failure / unmount); the result branch calls `resetRunState`, not `stop()`; the worker module-scope `pyodide`/`runStudent` reuse is guarded by `if (!pyodide)`. check-static confirms all of these (35/35 PASS, including "Lab reuses worker", "Lab creates worker only when none exists", "Lab result branch keeps worker", "terminate only via stop()/fail()/unmount"). `tools/verify-fixes.sh` check 14 remains MANUAL (minified identifiers) — a live-browser second Run is still the real proof, and it needs a browser: NOT VERIFIED. Note the warm worker has a user-visible consequence fixed alongside 4(a): files now survive across runs until Stop/refresh (the `python-text-files` theory sentence was updated for this).

### 8(b) fonts — FIXED (pinned @5.3.0)

**Verified.** `src/styles/index.css` (6 lines, minified) had **19 `@latest` URLs**: 7 `inter:vf` + 12 `noto-sans-gurmukhi`. Both resolve to version **5.3.0** today (2026-12-02), proven by the jsDelivr `content-disposition` header (`inter_5.3.0_…`, `noto-sans-gurmukhi_5.3.0_…`).

**Fix:** all 19 `@latest` replaced with `@5.3.0` via sed; verified 0 `@latest` remain, 19 `@5.3.0` occurrences, all 19 distinct pinned URLs return HTTP 200. The build still emits the font CSS (jsdom renders pass; the CSS chunk is `dist/assets/index-5ZcXlgNI.css`).

**Not verified live:** actual font rendering in a real browser (a jsdom render cannot show glyphs). NOT VERIFIED.

### 8(c) offline failure / self-hosting Pyodide + service worker — DECISION (not implemented)

**Costing (measured 2026-12-02, Pyodide 0.27.7):**

| Piece | Size (measured) |
|---|---|
| Core — npm `pyodide@0.27.7` unpacked (`pyodide.asm.wasm`, `python_stdlib.zip`, `pyodide.asm.js/mjs`, `pyodide-lock.json`, types) | 14,125,709 bytes (~13.5 MB); core files alone 13,848,106 bytes |
| Lesson closure — the 19 wheels for numpy / pandas / SciPy / scikit-learn / Matplotlib / Pillow / sqlite3 + deps (downloaded from the CDN lock) | 39,156,385 bytes (~37 MB) |
| Core + lesson closure together (local dir) | 57 MB |
| Full 0.27.7 distribution (all 351 lock packages) | **Not measured exactly.** Pyodide's own docs say the full distribution is "200+ megabytes" (current versions). Do not assume 200 MB is the 0.27.7 figure. |
| Committed source tree today (excl. `node_modules`, `dist`) | 14,221,127 bytes (~14 MB) |
| Fresh `dist/` | 6.0 MB |

**What self-hosting would change.** Today the Lab loads Pyodide core + wheels from `https://cdn.jsdelivr.net/pyodide/v0.27.7/full/` on first use; if jsDelivr is unreachable the Lab cannot start at all (offline failure), and the version is pinned only by the URL. Self-hosting the core + the 19-wheel lesson closure under `public/pyodide/` (pinned 0.27.7, `indexURL` pointed at the same origin) would add ~53 MB to the repo (committed tree ~14 MB → ~67 MB), still well under GitHub's 100 MB per-file limit and the 1 GB Pages soft limit; a service worker caching those files would make the Lab work offline after the first visit. The full 351-package distribution would add 200+ MB and is not needed — no lesson imports anything outside the 19-wheel closure (TensorFlow and Seaborn aren't in Pyodide at all). Costs: one-time ~53 MB repo growth (deploy uploads the files once, then only on change); Pyodide upgrades become a manual vendor step instead of a URL change; the service worker itself is new code to maintain (cache versioning, update flow).

**Recommendation:** self-host the core + 19-wheel closure with a service worker, and keep the CDN as a fallback `indexURL` only if the same-origin load fails (a small worker-side retry). Do the service worker as its own owner-approved change — it is also the missing piece behind harness check 12 (P2-2, service worker + manifest, currently FAIL) and it interacts with the offline story, so it should land with its own review rather than being smuggled into this fix. Do **not** vendor the full 351-package distribution.

## Files changed

| File | Change |
|---|---|
| `src/lib/math.ts` | Numeric normalisation (fractions, ratios, `.5`, `1,000`) |
| `src/workers/pyodideWorker.ts` | Discard sink during load, pre-import, `extractTopLevelImports` + `assembleResult` exports, stderr separation |
| `src/components/PythonLab.tsx` | Check compares `output + stderr`; stderr block; Seaborn honest note + footer correction |
| `src/lib/progress.tsx` | `preferredTheme` / `defaultState`, OS-theme initial default, `storage` listener + `externalStateUpdate` |
| `src/components/LessonPage.tsx` | Practice heading from `question.kind` |
| `src/components/Layout.tsx` | Focus `#main-content` on route change (no hash) |
| `src/styles/index.css` | 19 font URLs pinned `@latest` → `@5.3.0` |
| `src/data/lessons-python.ts` | `python-text-files`, `python-matplotlib`, `python-pillow-images` honesty fixes |
| `src/data/lessons-ml.ts` | `ml-setup` Seaborn honesty fix |
| `tools/p1-1-test/check-imports.mjs` | Seaborn → `NOT-IN-PYODIDE`; A5 expects 24/5 |
| `tools/p1-1-test/check-static.mjs` | Footer checks updated to new wording (+ Seaborn-not-loadable guard) |
| `tools/verify-extraction.mjs` | ACCEPTED_DIFFS + 33 Audit-2 Worker B entries (verbatim, generated from verifier output) |
| `tools/test-audit2-wb.mjs` | **New.** 82 checks, no framework; bundles TS under test with esbuild into `tools/.audit2-tmp/` (removed afterwards). Test-first baseline before fixes: 19 PASS / 41 FAIL. |
| `tools/edit-lessons-audit2-wb.py` | Lesson-data edits, each replacement asserted exactly-once. Already applied — do NOT re-run blindly (assertions expect the old strings). |
| `work-audit2-wB.md` | This report. |

No changes to the live bundle, the v12 pages copy, or any zip. No push.

## Exact commands (all run from `~/workspace/your_files/pymath-source/`, 2026-12-02)

```
node tools/test-audit2-wb.mjs
# RESULT: 82 PASS / 0 FAIL, exit 0 (baseline before fixes: 19 PASS / 41 FAIL)

node tools/p1-1-test/check-imports.mjs
# RESULT: ALL P1-1 TABLE CHECKS PASSED, exit 0 (A1 29/29, A5 24/29 loadable, 5 blocked)

node tools/p1-1-test/check-static.mjs
# RESULT: ALL STATIC CHECKS PASSED, exit 0 (35 PASS)

npx tsc --noEmit --strict
# exit 0

npm run build
# exit 0 (built in 15.98 s)

./tools/verify-fixes.sh
# TOTAL: 11 PASS / 4 FAIL / 1 MANUAL — same tally as the reconstruction baseline

node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js
# RESULT: ALL CHECKS PASSED (0 unexpected diffs, 43 accepted, 10/10 spot checks)
# Note: the default bundle path resolves relative to the repo's real path and
# misses the v12 copy; the --bundle flag is required in this layout.

node tools/test-graph-parser.mjs
# RESULT: 152 passed, 0 failed (152 checks)

node tools/test-worker-c-fixes.mjs
# RESULT: 23 PASS / 0 FAIL
```

Real-Pyodide end-to-end (fixed worker flow, `~/workspace/tmp-pyodide-check/run3.mjs` — uses the worker's own exported helpers and `RUNNER_PYTHON`; Pyodide 0.27.7 loaded from a local dir with the 20 downloaded wheels):

```
node run3.mjs
# RESULT: 12 PASS / 0 FAIL
# python-text-files, python-sqlite-sql, python-matplotlib, python-pillow-images,
# python-debugging, ml-classification, ml-pandas-dataframes: check PASS
# ml-setup, ml-seaborn-plots, ml-cnn: check FAIL with the expected ModuleNotFoundError
# real exception still fails; logging-only snippet passes
```

jsdom (needs the flag; base WITHOUT trailing slash or the harness serves 404.html for assets):

```
node --experimental-vm-modules ~/workspace/tools/jsdom-render/vmrender.mjs \
  ~/workspace/your_files/pymath-source/dist /Muse-pymath \
  '["/","/lessons/python-file-handling-2","/lessons/python-text-files","/python-lab","/settings","/progress"]'
# RESULT: 6/6 PASS. Remaining console notes are jsdom stubs only
# (scrollTo not implemented; canvas getContext / webkitBackingStorePixelRatio
# on the PythonLab confetti canvas — not real-browser issues).
```

## NOT VERIFIED (needs a real browser — not claimed)

- Live Pyodide loads in the browser (first load, package loads, 60 s allowance under real network conditions).
- Warm second run in the live Lab (worker reuse across two Runs).
- Two-tab `storage` sync behaviour.
- OS-theme behaviour in a real browser (initial dark default, stored preference never overridden).
- Focus movement / screen-reader announcement on route change.
- Pinned-font rendering (glyphs on screen).
- Rendered practice-heading text extracted from a live lesson page (source logic + census + clean jsdom render verified; the exact heading strings were not string-extracted from rendered output).
- The full 0.27.7 distribution size (see 8(c) — docs figure cited, not measured).

## Open items / follow-ups for the owner or parent

1. All new Punjabi strings in this task (matplotlib/pillow/ml-setup notes, Seaborn Hint note, footer) are **drafts for owner confirmation** — manual translation rule, no auto-translation used.
2. `python-web-scraping`'s "requests and Beautiful Soup are NOT loaded in the lab" is now imprecise (both are in the Pyodide 0.27.7 lock) — a small honesty touch-up for a later pass; the lesson's conclusion still holds (no network for Python sockets).
3. `ml-setup` can never pass Check exactly (documented output is version-dependent) — owner may want its documented output re-based on Pyodide's versions or the Check waived for that lesson.
4. Mastery-gaming (4(a)) and self-hosting + service worker (8(c)) are DECISIONs above, awaiting owner approval before any implementation.
5. Scratch `~/workspace/tmp-pyodide-check/` (57 MB: local Pyodide install + 20 wheels + run scripts) was removed at the end of this task — the evidence it produced is recorded in this report and in `tools/test-audit2-wb.mjs`. (Fix-pass note, 2026-12-02: the 12-case real-Pyodide flow was re-run with the runner script and its output log kept in the repo — see `tools/pyodide-e2e-audit2.mjs`, `tools/pyodide-e2e-audit2.log` and `work-audit2-fixpass.md`.)
