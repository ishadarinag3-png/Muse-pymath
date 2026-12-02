# PyMath Academy — Second-Audit Fix-Pass

**Role:** fix-pass agent (fixes only; no new audit claims). **Date:** 2026-12-02.
**Scope:** `~/workspace/your_files/pymath-source/` only. No edit to the live
bundle, the v12 pages copy, or any zip. **No push to GitHub.**
**Inputs read first:** `REVIEW-audit2.md` (independent reviewer: READY),
`VERIFICATION-audit2-fact-source.md` (fact-and-source verifier: SOURCES FAIL,
defects D1–D5), `work-audit2-wA.md`, `work-audit2-wB.md`.

**Verdict: all defects fixed.** D1 (real Punjabi heading), D2 (12/12
real-Pyodide run re-run with script + log kept in-repo), D3 (in-file draft
comments), D4 + reviewer polish 1–4 (report wording, stale line numbers,
validator header, check log label, shelve-note tense) and D5 (git state —
recorded as unverifiable, nothing invented). Verification below was all
re-run by this agent; nothing is claimed that was not run.

## D1 — Missing Punjabi half (stderr heading)

**Defect** (fact verifier §3 D1): `src/components/PythonLab.tsx:547` had
`label("Standard error output", "Standard Error Output")` — the PA half
was English in Title Case, not Gurmukhi. The string is new (absent from
every v12 bundle asset).

**Fix** (`src/components/PythonLab.tsx`, stderr block):

```diff
-              <h3>{label("Standard error output", "Standard Error Output")}</h3>
+              {/* Audit-2 item 4(c), fix-pass 2026-12-02: the Punjabi half
+                  below is a manually-written draft for owner confirmation
+                  ("standard" and "output" kept as transliterated technical
+                  terms, per house style). */}
+              <h3>{label("Standard error output", "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ")}</h3>
```

"ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ" = "standard error output", hand-written (no
auto-translation); "standard" and "output" kept as transliterated
technical terms, per the project rule. Draft-marked in-file for owner
confirmation.

**Sweep for other new English-PA strings** (task requirement): a scripted
grep over every `label("EN", "PA")` call in `src/` for a second argument
with no Gurmukhi characters (U+0A00–U+0A7F) found 12 hits. Eleven are
pre-existing, not audit-2 work — all present in the v12 bundle
(`MathLab.tsx` Base/Exponent/Slope/Y-intercept/Input x/Function ×2,
`ProgressPage.tsx` "Projects", `PythonLab.tsx:386` "Python Source code",
`:450` "Monaco Editor", `:540` "Output Console"; "Output Console" and
"Monaco Editor" confirmed in
`pymath-v12/pages-muse-pymath/assets/PythonLab-BypsIQ5y.js`). The twelfth
was the stderr heading above — the only new audit-2 string with an
English PA half, now fixed. No other audit-2 label/string was found
missing its Punjabi half.

**Checked in the build:** `grep -c "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ"
dist/assets/PythonLab-*.js` → 1; `grep -rl "Standard Error Output"
dist/ src/` → nothing (exit 1).

## D2 — 12/12 real-Pyodide run is now evidence-backed in-repo

**Defect** (fact verifier §3 D2): Worker B's `~/workspace/tmp-pyodide-check/run3.mjs`
and scratch were deleted, so the headline 12/12 claim could not be
re-checked. The claim was UNVERIFIED, not refuted.

**Fix — new files (nothing faked):**

- `tools/pyodide-e2e-audit2.mjs` — runner script, kept in the repo.
- `tools/pyodide-e2e-audit2.log` — its output log, kept in the repo.
- Both documented in `README.md` (fix-pass section, Tests list, Reports
  list) and in the script header.

The runner downloads Pyodide 0.27.7 core files + the 20-wheel lesson
closure (transitive deps of sqlite3/matplotlib/pillow/numpy/pandas/scipy/
scikit-learn, computed from the published `pyodide-lock.json`) into a
cache dir (default `os.tmpdir()/pymath-pyodide-e2e-0.27.7` — a download
cache, deletable, re-downloads on the next run; wheels are sha256-verified
against the lock), loads Pyodide from that cache, bundles
`src/workers/pyodideWorker.ts` with esbuild and uses the worker's OWN
exported helpers (`extractTopLevelImports`, `assembleResult`,
`RUNNER_PYTHON` — the last is now exported from the worker for this
check, see below) to replicate the worker's `onmessage` flow exactly:
discard sink during `loadPackagesFromImports` + pre-import, real buffers
after, `runStudent`, `assembleResult`. It loads lesson code/output from
`src/data/*.ts` and runs the 12 cases in ONE warm Pyodide instance
(matplotlib first, so the font-cache pre-import is exercised in a fresh
instance, as Worker B did).

**Supporting change** (`src/workers/pyodideWorker.ts`, no behaviour change):

```diff
-const RUNNER_PYTHON = `
+/** The embedded runner, exported so the real-Pyodide end-to-end check
+ *  (`tools/pyodide-e2e-audit2.mjs`) can run the exact same code the worker
+ *  runs, instead of a copy that could drift. */
+export const RUNNER_PYTHON = `
```

**Result — re-run from a cold cache, 2026-12-02 12:06–12:07 UTC**
(`tools/pyodide-e2e-audit2.log`, 25 files "downloaded", 0 "cached"):

```
loadPyodide OK in 2.5s; version: 0.27.7
PASS lesson python-matplotlib (check PASS) — output+stderr matches documented output (5.5s)
PASS lesson python-text-files (check PASS) — output+stderr matches documented output (0.0s)
PASS lesson python-sqlite-sql (check PASS) — output+stderr matches documented output (0.2s)
PASS lesson python-pillow-images (check PASS) — output+stderr matches documented output (0.0s)
PASS lesson python-debugging (check PASS) — output+stderr matches documented output (0.0s)
PASS lesson ml-classification (check PASS) — output+stderr matches documented output (5.7s)
PASS lesson ml-pandas-dataframes (check PASS) — output+stderr matches documented output (3.5s)
PASS lesson ml-setup (expected fail, seaborn absent) — exec raised: ModuleNotFoundError: No module named 'seaborn'
PASS lesson ml-seaborn-plots (expected fail, seaborn absent) — exec raised: ModuleNotFoundError: No module named 'seaborn'
PASS lesson ml-cnn (expected fail, tensorflow absent) — exec raised: ModuleNotFoundError: No module named 'tensorflow'
PASS real exception 1/0 still fails — error=ZeroDivisionError: division by zero
PASS logging-only snippet passes — combined="done\nINFO:root:hi\n" error=""
RESULT: 12 PASS / 0 FAIL (12 cases)
```

The composition matches Worker B's claim exactly (7 pass; seaborn ×2 and
TF ×1 fail as expected, via exec raising `ModuleNotFoundError`, not via a
load-phase throw; real exception still fails; logging-only passes) — and
the run is now re-runnable from the repo (`node
tools/pyodide-e2e-audit2.mjs`, exit 0). An earlier warm-cache run
(12:03 UTC) gave the same 12/12. **D2 is evidence-backed, not
downgraded.**

**Two environment findings recorded for future runs** (both hit during
this fix-pass, both handled in the runner):

1. Node's `fetch` hangs against this environment's egress proxy
   (verified: a plain `fetch` of the lock file never returned in 30 s,
   while `curl` fetched it in under a second). The runner downloads
   with `curl -fsSL` (to a `.part` file, renamed on success so a failed
   run never leaves a partial file that looks cached). Pyodide's own
   in-Node loading does not use the proxy — it reads core files and
   wheels from disk.
2. In Node, `loadPyodide` resolves `indexURL` with `path.resolve`, so
   an `http://127.0.0.1:…/` indexURL is mangled into a relative path
   (`<repo>/http:/127.0.0.1:…/pyodide.asm.js`, verified in the first
   run's fatal error). The runner therefore passes the cache directory
   as a filesystem path; the first version's local HTTP server was
   removed as unnecessary.

## D3 — Draft marking is now in-file, not report-only

**Defect** (fact verifier §3 D3): only the "In simple words" heading
carried an in-file draft comment; the other new Punjabi strings were
marked draft only in the worker reports.

**Fix:** an in-file draft comment was added next to every new Punjabi
string the audit-2 fixes introduced or rewrote (19 comments in the data
files + 5 in components; the simpleExplanation heading already had one):

| Where | Strings marked |
| --- | --- |
| `src/components/PythonLab.tsx:547` (D1, above) | stderr heading |
| `src/components/PythonLab.tsx:601, 611` | TF + Seaborn honest-note labels |
| `src/components/PythonLab.tsx:704` | Lab footer (loadable-package list) |
| `src/components/LessonPage.tsx:229–236` | Practice headings "ਸੁਤੰਤਰ ਅਭਿਆਸ" / "ਮਾਰਗਦਰਸ਼ਿਤ ਅਭਿਆਸ" (line added to the existing audit-2 comment) |
| `src/components/LessonPage.tsx:374–379` | simpleExplanation heading (pre-existing — unchanged) |
| `src/data/lessons-python.ts` — `python-text-files` theory + codeNotes[8..14] (8 comments) | shelve/logging note updates (incl. the reworded [9..14]) |
| `src/data/lessons-python.ts` — `python-matplotlib` theory, codeNotes[1], summary (3) | matplotlib honesty rewrites |
| `src/data/lessons-python.ts` — `python-pillow-images` objectives[1], intro, theory, codeNotes[0], mistake, questions[3] (6) | Pillow honesty rewrites |
| `src/data/lessons-ml.ts` — `ml-setup` codeNotes Seaborn note + questions[2] solution (2) | Seaborn honesty note + solution rewrite |

Comment text (data files): `// Audit-2 fix-pass 2026-12-02: the Punjabi
text in this entry was rewritten by hand; it is a draft for owner
confirmation.` (codeNotes[9..14] carry the past-tense variant). Verified
by grep: 17 "Audit-2 fix-pass" lines in `lessons-python.ts`, 2 in
`lessons-ml.ts`, 4 "fix-pass 2026-12-02" lines in `PythonLab.tsx`, 1
draft line in `LessonPage.tsx`.

## D4 + reviewer polish 1–4

### (a) Worker B's "REFUTED" — corrected (`work-audit2-wB.md`)

Old (Method paragraph + §4(c) heading/body):

> "the audit's duplicate-React-keys claim is **refuted** in source"
> "### 4(c) duplicate keys / mislabel — duplicate-keys claim REFUTED; mislabel FIXED"
> "**Duplicate keys refuted.** The audit claimed duplicate React keys. The source renders practice questions with `<div key={i}>` (`LessonPage.tsx` line 227) — keys are already unique."

New:

> "the audit's duplicate-React-keys claim was **already fixed by Worker A** (the Practice block's `key={question.kind}` → `key={i}`; this report observed the post-fix source — see the correction note in §4(c), added by the fix-pass on 2026-12-02)"
> "### 4(c) duplicate keys / mislabel — duplicate-keys claim FIXED (by Worker A); mislabel FIXED"
> "**Duplicate keys — FIXED by Worker A (correction added by the fix-pass, 2026-12-02).** The audit's duplicate-keys claim was real, not refuted: the pre-fix Practice block rendered its two exercises with `key={question.kind}`, so the 69 lessons opening with two `guided` questions rendered duplicate keys (Worker A's validator reproduced this before the fix: `[d] 69 lessons would render duplicate React keys…`). Worker A fixed it (`key={question.kind}` → `key={i}`) before this report was written, so this report observed the post-fix state — `<div key={i}>` (`LessonPage.tsx` line 227) with keys already unique. The Assessment block (`<Exercise key={i} …>`, line 270) never had the bug."

No code change (the fix was already in place). A pointer note was also
added to Worker B's open item 5 (scratch removed) recording that the
fix-pass re-ran the 12-case flow with script + log kept in the repo.
Worker B's report cites almost no other line numbers (only
`LessonPage.tsx` line 227, verified still correct), so no further
line-number fixes were needed there.

### (b) Worker A's slug wording + stale line numbers (`work-audit2-wA.md`)

- Old: "`src/components/PythonLab.tsx:413`" → new: "`441`" (verified by
  grep: `PROJECTS.map` at `PythonLab.tsx:441`).
- Old: "`?project=` handling, `PythonLab.tsx:135-139`" → new: "`156-160`"
  (verified: `projectParam` at 156, `QUIZ_PROJECT.id` at 158,
  `CSV_PROJECT.id` at 160).
- Old: "`src/data/types.ts:190` declares" → new: "`192`" (verified:
  `simpleExplanation?: BilingualText;` at line 192).
- Old (§4): "Each slug exists exactly once in `src/data/`:" with table
  entries `lessons-math.ts:1` / `lessons-python.ts:1` → new: "Each slug is
  defined once as a lesson id in `src/data/` (and, for
  `python-matplotlib` and `python-push-notifications`, referenced once
  more as a module id in `src/data/modules.ts` — the fix-pass correction,
  2026-12-02; lesson-id uniqueness itself is what validator check (c)
  proves):" with real lines — `hcf-lcm-divisibility`
  `lessons-math.ts:11579`, `quadratic-formula-discriminant`
  `lessons-math.ts:12690`, `python-matplotlib`
  `lessons-python.ts:9991` (module ref. `modules.ts:323`),
  `python-push-notifications` `lessons-python.ts:14842` (module ref.
  `modules.ts:491`), `gradient-descent-one-variable`
  `lessons-math.ts:14672`.

### Polish 1 — validator header comment (`tools/validate-data.mjs`)

Old (lines 10–12):

```js
//   (d) no duplicate React keys arising from question kinds — the Lesson
//       page renders Practice questions with key={question.kind}, so the
//       first two questions of a lesson must have distinct kinds;
```

New (past tense / post-fix):

```js
//   (d) no duplicate React keys arising from question kinds — the Lesson
//       page used to render Practice questions with key={question.kind}, so
//       the first two questions of a lesson had to have distinct kinds;
//       the gate below fails if that pattern reappears (post-fix the page
//       keys Practice questions by index, like the Assessment block);
```

### Polish 2 — check log label (`tools/check-audit2.mjs`)

Old:

```js
`select options include both projects: [${options.filter((o) => o.includes("project")).join(", ")}]`,
```

New (assertion unchanged — only the display list is filtered to the two
real project ids):

```js
`select options include both projects: [${options.filter((o) => o === "csv-expense-report" || o === "quiz-oop-project").join(", ")}]`,
```

Verified in the re-run output: `PASS lab-select:both-projects: select
options include both projects: [csv-expense-report, quiz-oop-project]`.

### Polish 3 — shelve notes, present → past tense (`src/data/lessons-python.ts`, `python-text-files` codeNotes[9..14])

Old → new (EN + PA, all six; PA hand-written drafts, marked in-file per D3):

| # | Old EN | New EN |
| --- | --- | --- |
| 9 | "Import the shelve module." | "Own-computer only: import the shelve module. (This line is commented out; it does not run in the browser lab.)" |
| 10 | "Open the shelf named scores." | "Own-computer only: open the shelf named scores. (This line is commented out; it does not run in the browser lab.)" |
| 11 | "Store the list of marks under the key amar." | "Own-computer only: store the list of marks under the key amar. (This line is commented out; it does not run in the browser lab.)" |
| 12 | "Open the same shelf again." | "Own-computer only: open the same shelf again. (This line is commented out; it does not run in the browser lab.)" |
| 13 | "Read and display the list stored under amar." | "Own-computer only: read and display the list stored under amar. (This line is commented out; it does not run in the browser lab.)" |
| 14 | "In the code above, `shelf["amar"] = [72, 85, 68]` first stores the value, then opening the shelf a second time, `print(shelf["amar"])` prints the same list `[72, 85, 68]`." | "On your own computer, `shelf["amar"] = [72, 85, 68]` first stores the value, then opening the shelf a second time, `print(shelf["amar"])` prints the same list `[72, 85, 68]`. (These lines are commented out in the lab.)" |

PA halves (old → new): "shelve Module Import ਕਰੋ।" →
"ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: shelve Module Import ਕਰੋ। (ਇਹ ਲਾਈਨ Comment
ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"; "scores ਨਾਮ ਵਾਲੀ Shelf
ਖੋਲ੍ਹੋ।" → "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: scores ਨਾਮ ਵਾਲੀ Shelf ਖੋਲ੍ਹੋ। (ਇਹ
ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"; "amar Key
ਹੇਠ ਅੰਕਾਂ ਦੀ List ਰੱਖੋ।" → "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: amar Key ਹੇਠ
ਅੰਕਾਂ ਦੀ List ਰੱਖੋ। (ਇਹ ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ
ਨਹੀਂ ਚੱਲਦੀ।)"; "ਉਹੀ Shelf ਮੁੜ ਖੋਲ੍ਹੋ।" → "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: ਉਹੀ
Shelf ਮੁੜ ਖੋਲ੍ਹੋ। (ਇਹ ਲਾਈਨ Comment ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ
ਨਹੀਂ ਚੱਲਦੀ।)"; "amar ਹੇਠ ਰੱਖੀ List ਪੜ੍ਹੋ ਅਤੇ ਦਿਖਾਓ।" → "ਸਿਰਫ਼ ਆਪਣੇ
Computer ਲਈ: amar ਹੇਠ ਰੱਖੀ List ਪੜ੍ਹੋ ਅਤੇ ਦਿਖਾਓ। (ਇਹ ਲਾਈਨ Comment
ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)"; "ਉਪਰੋਲੇ Code ਵਿੱਚ
ਪਹਿਲਾਂ `shelf["amar"] = [72, 85, 68]` ਮੁੱਲ ਸੰਭਾਲਦਾ ਹੈ, ਫਿਰ ਦੂਜੀ ਵਾਰ
Shelf ਖੋਲ੍ਹਣ ਉੱਤੇ `print(shelf["amar"])` ਉਹੀ List `[72, 85, 68]`
ਛਾਪਦਾ ਹੈ।" → "ਆਪਣੇ Computer ਉੱਤੇ ਪਹਿਲਾਂ `shelf["amar"] = [72, 85, 68]`
ਮੁੱਲ ਸੰਭਾਲਦਾ ਹੈ, ਫਿਰ ਦੂਜੀ ਵਾਰ Shelf ਖੋਲ੍ਹਣ ਉੱਤੇ `print(shelf["amar"])`
ਉਹੀ List `[72, 85, 68]` ਛਾਪਦਾ ਹੈ। (ਇਹ ਲਾਈਨਾਂ Lab ਵਿੱਚ Comment ਕੀਤੀਆਂ
ਹੋਈਆਂ ਹਨ।)"

As the reviewer required, the 12 exact diff strings (6 EN + 6 PA) were
added to `ACCEPTED_DIFFS` in `tools/verify-extraction.mjs` (generated
from the tool's own output, with backticks and quotes escaped for the
template literal) — the extraction check initially failed with exactly
those 12 unexpected diffs, and passes after the allowlist update (55
accepted, 0 unexpected).

## D5 — Git state: unverifiable here, nothing invented

Checked: `~/workspace/your_files/pymath-source/.git`,
`~/workspace/goals/pymath-academy-clean-source-rebuild/files/pymath-source/.git`
and `~/workspace/your_files/.git` are all absent, and a search for any
`.git` directory under `~/workspace` (maxdepth 6, excluding
`node_modules`) returned nothing. There is no git checkout anywhere in
the workspace, so branch/push state cannot be verified via git from
here. **No git state was invented and no push was made** (none was
attempted). Branch/push state must be confirmed from a checkout by the
main agent. Note: `~/workspace/your_files/pymath-source` is a symlink
to `~/workspace/goals/pymath-academy-clean-source-rebuild/files/pymath-source`
(same inode) — one copy, not two.

## Files changed

| File | Change |
| --- | --- |
| `src/components/PythonLab.tsx` | D1 stderr heading EN→Gurmukhi + draft comment; D3 draft comments (TF/Seaborn notes, footer) |
| `src/components/LessonPage.tsx` | D3 draft line added to the Practice-heading comment |
| `src/workers/pyodideWorker.ts` | `RUNNER_PYTHON` exported (D2; no behaviour change) |
| `src/data/lessons-python.ts` | Polish 3: codeNotes[9..14] reword; D3: 17 draft comments |
| `src/data/lessons-ml.ts` | D3: 2 draft comments (ml-setup Seaborn note, q2 solution) |
| `tools/validate-data.mjs` | Polish 1: header comment (d) past tense |
| `tools/check-audit2.mjs` | Polish 2: log line lists only real project ids |
| `tools/verify-extraction.mjs` | Polish 3: 12 new `ACCEPTED_DIFFS` entries |
| `tools/pyodide-e2e-audit2.mjs` | **New.** D2 real-Pyodide runner (curl downloads, sha256-verified wheels, worker's own helpers) |
| `tools/pyodide-e2e-audit2.log` | **New.** D2 log: cold-cache run, 12 PASS / 0 FAIL |
| `README.md` | Fix-pass section, e2e command + report links, honest-limits update |
| `work-audit2-wA.md` | D4(b): line numbers + slug wording corrected |
| `work-audit2-wB.md` | D4(a): "REFUTED" corrected to FIXED (by Worker A); D2 pointer note in open item 5 |
| `work-audit2-fixpass.md` | This report |

`dist/` was rebuilt for verification only (git-ignored build output).
No other files touched. No file outside `pymath-source` was edited.

## Verification — exact commands, exit codes, counts

All run in `~/workspace/your_files/pymath-source/` (final round, after
all fixes; Node v24.22.1):

| Command | Result |
| --- | --- |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, built in 15.34 s |
| `node tools/validate-data.mjs` | exit 0, ALL CHECKS PASSED (160 lessons, 640 answers ≤100, kind patterns 91/69) |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | exit 0, ALL CHECKS PASSED (0 unexpected diffs, 55 accepted, 10/10 spot checks) |
| `node tools/test-graph-parser.mjs` | exit 0, 152 passed / 0 failed |
| `node tools/test-worker-c-fixes.mjs` | exit 0, 23 PASS / 0 FAIL |
| `node tools/test-audit2-wb.mjs` | exit 0, 82 PASS / 0 FAIL |
| `node --experimental-vm-modules tools/check-audit2.mjs` | exit 0, 9/9 PASS (log line now shows `[csv-expense-report, quiz-oop-project]`) |
| `node tools/p1-1-test/check-imports.mjs` | exit 0, ALL P1-1 TABLE CHECKS PASSED (A5: 24/29 loadable, 5 blocked) |
| `node tools/p1-1-test/check-static.mjs` | exit 0, ALL STATIC CHECKS PASSED |
| `bash tools/verify-fixes.sh` | 11 PASS / 4 FAIL / 1 MANUAL — identical tally to the reconstruction baseline (same known items: 05b check-shape artifact, 09/12/13 out-of-scope P2/P3, 14 MANUAL warm-worker) |
| `node tools/pyodide-e2e-audit2.mjs --log tools/pyodide-e2e-audit2.log` | exit 0, **12 PASS / 0 FAIL** (cold cache; 25 files downloaded, wheels sha256-verified; log kept in repo) |
| `grep -rl "Standard Error Output" dist/ src/` | nothing (exit 1) — D1 gone from source and build |
| `grep -c "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ" dist/assets/PythonLab-*.js` | 1 |

## Honest limits — NOT VERIFIED (carried forward)

- Live-browser behaviour (real Pyodide loads in a real browser, warm
  second run in the live Lab, two-tab sync, OS-theme, focus/screen-reader
  announcement, font glyphs, skip-link keyboard use, 404 deep-link boot
  on real GitHub Pages) — needs a live browser; the Node real-Pyodide
  run above verifies the worker flow and lesson outcomes, not the
  browser Lab around them.
- Owner confirmation still pending for all new Punjabi strings in this
  task (now marked draft in-file): the stderr heading, TF/Seaborn honest
  notes, Lab footer, Practice headings, shelve/logging/matplotlib/
  pillow/ml-setup rewrites, and the "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ" heading.
- `ml-setup` can never pass Check exactly (version-dependent documented
  output) — recorded, not papered over (unchanged from Worker B).
- Branch/push state (D5) — must be confirmed from a git checkout by the
  main agent.
