# PyMath Academy — Second-Audit Triage & Fix: INDEPENDENT REVIEW

**Reviewer:** independent reviewer (no fixes made, no files changed by this review
except this report). **Date:** 2026-12-02. **Scope:**
`~/workspace/your_files/pymath-source/` only, plus the two worker reports
(`work-audit2-wA.md`, `work-audit2-wB.md`), `RECONSTRUCTION-REPORT.md`, and
`~/workspace/your_files/pymath-audit-fix-2026-12-02/VERIFICATION-v10-audit.md` +
`FIX-PLANS-P0-P1.md`. Every check below was re-run by the reviewer; neither
worker's word was taken on trust.

## Verdict: READY

All 15 assigned verification points are confirmed (details per item below).
No blocking defect was found. Three non-blocking polish items are listed in
§"Non-blocking polish items" — all are comment/log-text/content wording, none
affects behaviour, and none needs to gate the push decision. The standing
live-browser limits (real Pyodide loads, warm second run, two-tab sync,
OS-theme behaviour, focus/screen-reader announcement, font rendering,
skip-link keyboard behaviour) remain NOT VERIFIED, exactly as both workers
honestly recorded; they are pre-existing limits of this environment, not new
failures, and the jsdom + unit evidence that substitutes for them was
independently re-run here.

## Commands re-run by the reviewer (all in `~/workspace/your_files/pymath-source/`)

| Command | Result (reviewer run) |
| --- | --- |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, built in ~15 s (run twice; entry chunk 2,964.76 kB, Monaco 2,283.78 kB — matches Worker B's figures) |
| `node tools/validate-data.mjs` | exit 0, ALL CHECKS PASSED (160 lessons, 67 modules, 2 projects; all 640 answers ≤ 100 chars) |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | exit 0, ALL CHECKS PASSED |
| `bash tools/verify-fixes.sh` | 11 PASS / 4 FAIL / 1 MANUAL — identical tally to the reconstruction baseline |
| `node tools/test-graph-parser.mjs` | exit 0, 152 passed / 0 failed |
| `node tools/test-worker-c-fixes.mjs` | exit 0, 23 PASS / 0 FAIL |
| `node tools/test-audit2-wb.mjs` | exit 0, 82 PASS / 0 FAIL |
| `node --experimental-vm-modules tools/check-audit2.mjs` | exit 0, 9/9 PASS |
| `node tools/p1-1-test/check-imports.mjs` | exit 0, ALL P1-1 TABLE CHECKS PASSED (A5: 24/29 loadable, 5 blocked) |
| `node tools/p1-1-test/check-static.mjs` | exit 0, ALL STATIC CHECKS PASSED |
| Independent graph-parser payload suite (own script, `/tmp/payload-test.mjs`, esbuild-bundled `src/lib/graphParser.ts`) | All 13 payloads rejected (`error=invalid`, zero side effects); 4 legit expressions evaluate correctly |
| Independent answer loader (own script, `/tmp/check-answers.mjs`) | All 5 shortened answers confirmed (see item 2) |
| Independent jsdom heading check (own script, `/tmp/check-headings.mjs`) | Practice headings correct on both kind patterns; 0 duplicate-key errors; 0 of 640 answers contain Gurmukhi |
| Live Pyodide 0.27.7 lock fetched and searched (`https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide-lock.json`, crawled 2026-12-02 11:41 UTC) | `seaborn`: 0 matches; `tensorflow`: 0 matches; `matplotlib` present (3.8.4); `beautifulsoup4` present (4.12.3) |

## Per-item confirmation / refutation

### Worker A

**1. Item 3 (Quiz OOP wiring) — CONFIRMED FIXED.** `src/lib/catalog.ts:80`
`export const PROJECTS: Project[] = projects;` is the single shared array.
`PROJECTS.map` confirmed at `PythonLab.tsx:441`, `ProgressPage.tsx:74`,
`ProjectsWorkshop.tsx:130`. `src/data/projects.ts` contains exactly two
projects, `csv-expense-report` (line 11) and `quiz-oop-project` (line 101).
Re-ran `tools/check-audit2.mjs`: `lab-select:both-projects`,
`lab-select:project-param` (`?project=quiz-oop-project` →
`select value="quiz-oop-project"`), `lab-select:quiz-title`, `progress:both-projects`,
`projects:both-titles` all PASS. Note on the check's log line: it prints the
select options filtered by `o.includes("project")` as
`[python-game-project, ml-end-to-end-project, quiz-oop-project]` — the first
two are *lesson* ids (lessons whose titles contain "project"), not projects;
the assertion itself (`options.includes("csv-expense-report") &&
options.includes("quiz-oop-project")`) is correct and passes. Cosmetic only
(see polish item 2).

**2. Item 5 (Graph Lab arbitrary JS) — CONFIRMED FIXED.**
`grep -rn "new Function" src/` → 0; `grep -rn "eval(" src/` → 0.
Re-ran `tools/test-graph-parser.mjs`: 152 passed / 0 failed. Reviewer's own
payload run against the real parser confirmed all of these return
`error=invalid` with zero side effects (tripwire on `globalThis.alert`):
`x.constructor.constructor("alert(document.cookie)")()`,
`x.constructor.constructor("return process")()`,
`(alert(document.cookie),x)`, `(fetch(location.href),x)`,
`(window.localStorage.clear(),x)`, `alert(document.cookie)`,
`window.localStorage.clear()`, `fetch(location.href)`, `sexp(x)`,
`x.constructor`, `__proto__`, `x.toString.constructor("alert(1)")()`,
`this.constructor.constructor("alert(1)")()`. Legit expressions still work:
`x^2` at 2 → 4, `sin(x)` at 0 → 0, `2^x^2` at 2 → 16, `x+1` at 3 → 4.

**3. Item 6 first half (Import Progress) — CONFIRMED FIXED.**
`src/components/SettingsPage.tsx` has the Import UI (`"Import data"` label,
lines 148 and 243; hidden file input; `FileReader` + `readAsText`), shape check
via `looksLikeProgressData()` (line 63), sanitisation via `sanitizeState(parsed)`
(line 69), statuses `success` / `invalid-json` / `wrong-shape` / `read-error`.
Re-ran `tools/test-worker-c-fixes.mjs`: 23 PASS / 0 FAIL, including
`P1-4 non-JSON file -> invalid-json` and `P1-4 valid JSON, wrong shape ->
wrong-shape`. jsdom `settings:import-ui` PASS.

**4. Item 9 (clean source) — CONFIRMED FIXED.** Re-ran
`tools/verify-extraction.mjs` against the v12 bundle: ALL CHECKS PASSED,
exit 0. Spot-check of the five named slugs (reviewer's own grep):
`hcf-lcm-divisibility` (`lessons-math.ts`), `quadratic-formula-discriminant`
(`lessons-math.ts`), `python-matplotlib` (`lessons-python.ts`),
`python-push-notifications` (`lessons-python.ts`),
`gradient-descent-one-variable` (`lessons-math.ts`) — each is *defined* once
as a lesson and *referenced* once in `src/data/modules.ts` (the module's
lesson list). Worker A's wording "exists exactly once in src/data/" is
imprecise on that point (see polish item 4); the authoritative proof is
validator check (c), re-run by the reviewer: 160 unique lesson ids, no
duplicates.

**5. Item 1 (skip link) — CONFIRMED FIXED.** `src/components/Layout.tsx:211-216`
is now a `<button type="button" className="skip-link" onClick={() =>
document.getElementById("main-content")?.focus()}>`; no `<a
href="#main-content">` remains in the file, and `dist/404.html` still carries
`<base href="/Muse-pymath/">` (verified by grep after rebuild). Re-ran
`tools/check-audit2.mjs`: `skip-link` PASS — button click gives
`activeElement=main-content`, location unchanged
(`/Muse-pymath/lessons/python-style-refactoring` → same). Real-browser
keyboard behaviour remains NOT VERIFIED (standing limit, honestly recorded
by Worker A).

**6. Item 2 (answers > 100 chars) — CONFIRMED FIXED.** Reviewer's own data
loader confirms all five, each ≤ 100 chars, meaning preserved, dropped
detail retained verbatim in the solution text:
- `python-style-refactoring` q3: 89 chars — "Changing code's shape without
  changing its answer; run both on the same input and compare". Solution
  keeps "running the old and new versions on the same input — here both give
  1230.0 for 1000".
- `python-gui-automation` q0: 72 chars — "Move the mouse to any corner of the
  screen and the program stops at once". Solution keeps "the top-left corner,
  x 0 and y 0, is the easiest to remember".
- `ml-ensembles` q3: 96 chars — "Boosting trains one after another, each
  fixing the last one's errors; bagging trains in parallel". Solution keeps
  "trains predictors in sequence" and "independently".
- `ml-unsupervised-learning` q1: 97 chars — "Cluster 0, because it is the same
  distance from both centres and the tie goes to the first centre". Solution
  keeps "√24.5, about 4.95 each way".
- `ml-neural-networks` q3: 88 chars — "The current Keras way to state the
  input shape, not input_shape on the first Dense layer". Solution keeps
  "Since Keras 3 … the older input_shape argument … belongs to the
  TensorFlow 2.0 era".
Re-ran `tools/validate-data.mjs`: check (a) PASS, "all 640 answers are <=
100 chars", exit 0. Answers are plain English strings (`Question.answer:
string`, `src/data/types.ts`); no Punjabi answer text exists, so no
translation issue arises. The five deliberate source-vs-bundle diffs are in
`ACCEPTED_DIFFS` in `tools/verify-extraction.mjs` and extraction still passes
with 0 unexpected diffs.

**7. Item 7 (`simpleExplanation`) — CONFIRMED FIXED.**
`src/components/LessonPage.tsx:380-385` renders the field under the title:
`{lesson.simpleExplanation && (<section className="panel lesson-section">
<h2>{label("In simple words", "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ")}</h2><BilingualText
text={lesson.simpleExplanation} /></section>)}`. Count confirmed: 23 lessons
carry the field (`grep -c` in `lessons-python.ts` → 23; the old type comment
saying 24 was corrected). Re-ran `tools/check-audit2.mjs`:
`simple-expl:style-refactoring` and `simple-expl:gui-automation` both PASS.
The built bundle contains the Punjabi heading (`grep -c "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ"
dist/assets/LessonPage-*.js` → 1). The heading is marked as a draft for owner
confirmation in the code comment at `LessonPage.tsx:374-379` ("Punjabi heading
is a draft for owner confirmation") and in Worker A's report; there is no
user-visible draft marking, which matches the established pattern for draft
Punjabi strings in this repo (code-comment marking, owner confirms).

**8. Bonus Practice-key fix — RECONCILED. Worker A is right; Worker B's
"REFUTED" is wrong as a claim about the pre-fix source.**
- What the code shows now: `src/components/LessonPage.tsx:227` is
  `<div key={i}>` in the Practice block (`lesson.questions.slice(0, 2)`),
  and line 269 is `<Exercise key={i} …>` in the Assessment block. No
  `key={question.kind}` remains anywhere in `src/` (reviewer's grep: 0 hits).
- The two workers examined different states, not different components.
  Worker A's report records a *pre-fix* failing validator run
  (`[d] 69 lessons would render duplicate React keys…`, exit 1) and the fix
  (`key={question.kind}` → `key={i}`) in the Practice block. Contemporaneous
  evidence in the repo supports that the defect was real: the header comment
  of `tools/validate-data.mjs` (lines 11–13, written by Worker A) states in
  the present tense that "the Lesson page renders Practice questions with
  `key={question.kind}`", and check (d) in the same file gates on that exact
  pattern reappearing. Worker B's own report concedes the point implicitly:
  its suite "asserts absence of `key={question.kind}` as a regression guard"
  (`tools/test-audit2-wb.mjs:241`).
- Worker B observed line 227 as `<div key={i}>` — the *post-fix* state
  (Worker A's report is timestamped 11:24, Worker B's 11:36; both worked
  2026-12-02 in the same repo). The Assessment block at line 269 was always
  `key={i}` and never had the bug; only the Practice block did.
- Precise statement: duplicate React keys **did** occur, in the Practice
  block only, in the 69 lessons whose first two questions are both `guided`
  (kind pattern `guided|guided|independent|independent`); Worker A's fix
  (`key={i}`) is real and verified present. Worker B's "duplicate-keys claim
  REFUTED" is therefore refuted itself and should be corrected in
  `work-audit2-wB.md` — the refutation does not survive the pre-fix evidence.
  No code change is needed for this: the fix is already in place.

### Worker B

**9. Item 4 — CONFIRMED (each sub-change verified in code; real-Pyodide run
is report-only — see limits).**
- **4(a) `python-text-files`:** shelve lines in `code` are commented out
  (`lessons-python.ts:3759`, with the comment "Own-computer only: the lines
  below are commented out because they do NOT run in the browser lab — the
  lab has no shelf store (Pyodide removed the dbm module shelve needs)").
  Documented `output` is `"ਗਣਿਤ and Python"` (confirmed via reviewer's data
  loader), `codeNotes[8]` rewritten as claimed, and the stale theory sentence
  replaced with the filesystem-starts-empty wording (lines 3679–3680, EN + PA).
  (Minor polish note: `codeNotes[9..14]` still describe the commented-out
  shelve lines in the present tense — see polish item 3.)
- **Loader chatter / discard sink / pre-import:** `src/workers/pyodideWorker.ts`
  read in full. A discard sink (`{ write: (chunk) => chunk.length }`) is
  attached via `setStdout`/`setStderr` (lines 290–295) before
  `loadPackagesFromImports(data.source)` (line 298); `extractTopLevelImports`
  (lines 225–249, exported; column-0 `import`/`from … import` only, comma
  splits, dotted paths, indented/commented lines skipped) is pre-imported
  under the same sink with failures swallowed (lines 300–314); real buffers
  attach afterwards (lines 317–318); `started` posts after the load phase
  (line 321). `assembleResult` (lines 199–217, exported) sets
  `error = parsed.error` only and carries `stderr` as a separate field, with
  `outputTruncated` OR-ing both streams. `src/components/PythonLab.tsx:361`
  confirms the Check now compares
  `data.result.output + data.result.stderr === (lesson.output ?? "") + "\n"`,
  and lines 545–549 render the stderr block
  (`<h3>Standard error output</h3>`, `data-testid="python-stderr"`).
  Coherence check: `python-debugging`'s documented output already contains
  stdout+stderr concatenated
  (`"5.0\n0\nINFO:root:Program started\nWARNING:root:Temperature file is
  empty"`, confirmed via reviewer's data loader), so the new comparison
  matches existing data with no lesson-data change needed for 4(c) — consistent
  with Worker B's report. The 60 s package-load allowance covering the
  pre-import phase is confirmed in `PythonLab.tsx` (`PACKAGE_LOAD_TIMEOUT_MS
  = 60_000`, lines 66/75; load-phase timer reset on `ready`, lines 306–315;
  8 s execution timer starts only on `started`).
- **Re-ran `tools/test-audit2-wb.mjs`: 82 PASS / 0 FAIL, exit 0** (matches
  the claim). Re-ran `tools/p1-1-test/check-imports.mjs` and
  `check-static.mjs`: both PASS.
- **Real-Pyodide evidence (run3.mjs, claimed 12 PASS / 0 FAIL): NOT
  independently reproducible from the repo.** `~/workspace/tmp-pyodide-check/`
  was removed at the end of Worker B's task (confirmed absent by the
  reviewer), so `run3.mjs` and its 20 downloaded wheels no longer exist and
  the run cannot be re-executed without re-downloading Pyodide. This is a
  record-keeping gap, not a code defect: the parts that *can* be checked
  without Pyodide were all verified — the worker code above, the 82 unit
  checks (which bundle the worker's own `extractTopLevelImports` /
  `assembleResult` / `RUNNER_PYTHON`), and, independently by the reviewer,
  the published 0.27.7 lock (see item 9 census below). Live Pyodide behaviour
  in a real browser remains NOT VERIFIED, as Worker B honestly lists.
- **Census correction (24/29 loadable, 5 blocked — not the first audit's
  26/29) — CONFIRMED independently.** The reviewer fetched the published
  Pyodide 0.27.7 lock
  (`https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide-lock.json`,
  crawled 2026-12-02 11:41 UTC) and searched it: `seaborn` → 0 matches,
  `tensorflow` → 0 matches, while `matplotlib` is present (3.8.4) and
  `beautifulsoup4` is present (4.12.3). `check-imports.mjs` A5 (re-run)
  reports 24/29 loadable, 5 blocked, as claimed. The Lab footer correction
  is present in `PythonLab.tsx:698-699` ("NumPy, pandas, scikit-learn, SciPy,
  Matplotlib and Pillow" loadable; "Interactive input, TensorFlow, Seaborn
  and desktop-only packages" outside), and the Seaborn honest note is present
  (lines 608–609, EN + PA). `ml-setup`'s answer is now `"Seaborn is not
  available in the browser lab"` (`lessons-ml.ts:2295`, confirmed). Note:
  Seaborn *is* a pure-Python package installable from PyPI via micropip in
  general Pyodide use, but that does not contradict the claim — the Lab loads
  packages only via `loadPackagesFromImports` against the Pyodide CDN lock,
  where Seaborn is absent.
- **Lesson honesty fixes** (`python-matplotlib`, `python-pillow-images`,
  `ml-setup`): present as described; new Punjabi strings are drafts for
  owner confirmation per the manual-translation rule (code comments and
  Worker B's report).
- **`ml-setup` version-dependent output:** confirmed — documented output
  (`"Python: 3.12.3\nNumPy: 1.26.4\npandas: 2.1.4\nMatplotlib: 3.6.3\nSeaborn:
  0.13.2"`) can never match a Pyodide run exactly, as Worker B records
  rather than papers over. Owner follow-up, not a defect in this task.

**10. Item 6 storage listener — CONFIRMED in source; two-tab behaviour
honestly NOT VERIFIED.** `src/lib/progress.tsx` has the `storage` listener
in `AcademyProvider` (lines 285–298, with cleanup via
`removeEventListener`), `externalStateUpdate` (lines 224–243: wrong key →
null; `newValue === null` → `defaultState()`; corrupt JSON → null;
non-progress JSON → null; otherwise `sanitizeState(parsed)`), and the
documented last-write-wins rule (comment lines 208–223). The no-op skip
(`JSON.stringify(prev) === event.newValue`) is present (line 290–293).
Unit coverage for these cases is in `tools/test-audit2-wb.mjs`, re-run 82/0
by the reviewer. Two-tab behaviour in a real browser is NOT VERIFIED, as
Worker B honestly states in the report.

**11. Item 8b font pinning — CONFIRMED.** `grep -rn "@latest" src/` → 0;
`grep -ro "@5.3.0" src/styles/index.css` → 19 occurrences (7 inter + 12
noto-sans-gurmukhi, as claimed). The fresh build still references them:
`dist/assets/index-5ZcXlgNI.css` contains the pinned URLs (e.g.
`cdn.jsdelivr.net/fontsource/fonts/inter:vf@5.3.0/…`,
`…/noto-sans-gurmukhi@5.3.0/…`) and 0 `@latest`. Actual font rendering in a
real browser remains NOT VERIFIED (jsdom cannot show glyphs), as Worker B
states.

**12. Numeric normalisation — CONFIRMED.** `src/lib/math.ts` `normalizeAnswer`
(lines 94–124) read in full: fractions reduce via BigInt gcd with sign
normalised to the numerator (`2/4`→`1/2`, `-2/4`→`-1/2`, `2/-4`→`-1/2`,
`4/2`→`2`, `0/5`→`0`, `1/0`→`1/0` unreduced — `gcdBigInt`, lines 75–80,
takes absolute values so no hang and no sign error); ratios reduce
(`2:4`→`1:2`); leading-dot decimals accepted (`.5`→`0.5`); strict Western
thousands separators stripped (`1,000`→`1000`, `1,000,000`→`1000000`,
`1,000.5`→`1000.5`); `2,3` and Indian grouping `1,00,000` are left alone,
as documented in code. `checkAnswer` (lines 131–133) is used only in
`LessonPage.tsx` Exercise; strict (`output`) mode is an unchanged plain
trim-compare. 25 normalisation/check cases pass inside the re-run 82/0
`test-audit2-wb.mjs`. No Gurmukhi answers were invented: reviewer's scan of
all 640 answers found **0** containing Gurmukhi characters.

**13. Mislabel fix (69 lessons, not the audit's 43) — CONFIRMED.**
`src/components/LessonPage.tsx:233-239` derives the Practice heading from
`question.kind` (`independent` → "Independent practice" / "ਸੁਤੰਤਰ ਅਭਿਆਸ",
else "Guided exercise" / "ਮਾਰਗਦਰਸ਼ਿਤ ਅਭਿਆਸ"), with a comment citing the
69-lesson census. The census was independently reproduced by the reviewer:
`tools/validate-data.mjs` (re-run) prints kind patterns
`{"guided|independent|assessment|assessment":91,
"guided|guided|independent|independent":69}`. The reviewer additionally
closed Worker B's own NOT VERIFIED gap: rendering two lessons in jsdom
(own script, `/tmp/check-headings.mjs`) extracted the actual Practice
headings — `quadratic-formula-discriminant` (guided|guided) renders
`["Guided exercise", "Guided exercise"]` (previously the second would have
read "Independent practice"), and `understanding-numbers`
(guided|independent) renders `["Guided exercise", "Independent practice"]`,
with 0 duplicate-key console errors on both renders.

**14. Focus on route change + OS-theme default — CONFIRMED in source;
browser behaviour NOT VERIFIED (honestly listed).**
`src/components/Layout.tsx:175-185`: the route-change effect scrolls to top
and focuses `#main-content` with `preventScroll: true` when there is no hash,
and leaves focus alone with a hash (e.g. `#practice` focuses the practice
section); it also runs on first load. Same element as the skip link — no
second focus mechanism. `src/lib/progress.tsx:67-80`: `preferredTheme()`
reads `matchMedia("(prefers-color-scheme: dark)")`, guarded for non-browser
→ `"light"`; `defaultState()` applies it. `loadStoredState()` (lines
193–205) returns `defaultState()` only when `raw === null` (no stored
payload); any stored payload keeps its own theme via `sanitizeState`. Parse
failure still returns `DEFAULT_STATE` (light). `reset()` uses
`defaultState()` (line 311). Unit tests for stored-dark-stays-dark,
stored-light-stays-light, and no-stored-state-follows-OS pass inside the
re-run 82/0 suite. Real-browser OS-theme and screen-reader announcement
remain NOT VERIFIED, as Worker B states.

**15. Overall builds, harness, scope — CONFIRMED.**
- `npx tsc --noEmit --strict`: exit 0 (reviewer run).
- `npm run build`: exit 0 (reviewer run, twice).
- `tools/verify-fixes.sh`: 11 PASS / 4 FAIL / 1 MANUAL (reviewer run) —
  identical tally to the reconstruction baseline. The four FAILs are the
  known items, none a regression from this task: 05b is a check-shape
  artifact — the reviewer disproved it independently at source level
  (`ProgressPage.tsx:74` has `PROJECTS.map`) and at runtime (jsdom
  `progress:both-projects` PASS in the re-run `check-audit2.mjs`); 09 (CSP
  meta), 12 (service worker + manifest) and 13 (SVG fills) are out-of-scope
  P2/P3 items, unchanged. 14 MANUAL (warm worker) needs a live-browser
  second Run, as before.
- `tools/validate-data.mjs`: exit 0 (reviewer run).
- **No file outside the source repo was edited by this task, as far as can
  be checked:** `find pymath-v12 pymath-audit-fix-2026-12-02 -newermt
  "2026-12-02 11:00 UTC" -type f` returns nothing — the live v12 bundle
  copy and the audit-fix docs are untouched. **Nothing was pushed:** both
  worker reports state no push, and there is no `.git` directory in the
  workspace copy of `pymath-source` (checked: `pymath-source/.git` and
  `your_files/.git` both absent), so there is no git remote here to push
  from; push status cannot be verified via git and no push is evidenced.
- `tools/.audit2-tmp/` (Worker B's temp bundle dir) is absent — cleaned up
  as claimed. `README.md` documents the new tools (`validate-data.mjs`,
  `check-audit2.mjs`) and the second-audit section.

## Environment note (not a defect)

During the review, `dist/404.html` was transiently absent in one `ls` and
one jsdom run (ENOENT), then present again with the correct
`<base href="/Muse-pymath/">` (703 bytes) — consistent with another agent
rebuilding `dist/` concurrently (Vite empties the output directory at build
start and the 404 plugin writes `404.html` last, in `closeBundle`). The
reviewer's own rebuild regenerated it correctly. `dist/` is git-ignored
build output; this is an environment race, not a defect in either worker's
work. It is worth knowing for future reviews: do not treat a mid-rebuild
`dist/` listing as the state of the build.

## Non-blocking polish items

These do not affect behaviour and do not gate READY. Each lists file,
quoted evidence, and the exact fix.

1. **Stale header comment in the new validator — `tools/validate-data.mjs`,
   lines 11–13.** Quoted: `//       page renders Practice questions with
   key={question.kind}, so the` (and line 12: `//       first two questions of
   a lesson must have distinct kinds;`). This still describes the pre-fix
   behaviour as current, contradicting line 105's own comment ("used to
   render Practice questions with `key={question.kind}`"). Exact fix: rewrite
   the (d) header comment in the past tense, e.g. "the Lesson page used to
   render Practice questions with `key={question.kind}`; the gate below fails
   if that pattern reappears".
2. **Misleading log text in the jsdom check — `tools/check-audit2.mjs`,
   lines 241–244.** Quoted: `` `select options include both projects:
   [${options.filter((o) => o.includes("project")).join(", ")}]` `` — the
   printed list includes lesson ids (`python-game-project`,
   `ml-end-to-end-project`) that are not projects, which misled the reading
   of the check output. Exact fix: filter the display list to the two real
   project ids (`csv-expense-report`, `quiz-oop-project`) or to
   `PROJECTS`-derived ids; the assertion itself needs no change.
3. **Present-tense notes for commented-out shelve lines —
   `src/data/lessons-python.ts`, `python-text-files` `codeNotes[9..14]`.**
   Quoted: `"en": "Import the shelve module."`, `"en": "Open the shelf named
   scores."`, `"en": "Store the list of marks under the key amar."` (and
   notes 12–14 similarly). These describe lines that do not run; only note 8
   carries the "commented out … do not run in the browser lab" caveat.
   Exact fix: qualify notes 9–14 as own-computer/commented-out code (e.g.
   prefix "Own-computer only: …"), EN + PA, or leave as-is if the owner
   prefers the notes to read as annotations of the shown lines. If the
   wording changes, add the exact diff strings to `ACCEPTED_DIFFS` in
   `tools/verify-extraction.mjs` as the workers did for other deliberate
   diffs.
4. **Report wording — `work-audit2-wA.md` §4 (item 9 table).** Quoted:
   "Each slug exists exactly once in `src/data/`". Precisely, each slug is
   *defined* once as a lesson and *referenced* once in `src/data/modules.ts`.
   No code fix; correct the sentence if the report is revised. The
   authoritative proof (validator check (c), 160 unique ids) is unaffected.

## Correction required in Worker B's report (no code change)

`work-audit2-wB.md` §4(c) states the audit's duplicate-React-keys claim is
"REFUTED" because "the source renders practice questions with `<div key={i}>`
(`LessonPage.tsx` line 227) — keys are already unique". That observation was
made on the post-fix source (see item 8 above): the pre-fix Practice block
used `key={question.kind}`, the defect was real in 69 lessons, and Worker A's
fix is real. The "REFUTED" verdict should be corrected to "FIXED (by Worker
A's Practice-key fix); the Assessment block never had the bug". No code
change is needed.

## NOT VERIFIED (carried forward, all honestly recorded by the workers)

- Live Pyodide loads in a real browser (first load, package loads, 60 s
  allowance under real network conditions); warm second run in the live Lab.
- Two-tab `storage` sync behaviour; OS-theme behaviour in a real browser;
  focus movement / screen-reader announcement on route change; pinned-font
  rendering (glyphs on screen); skip-link keyboard behaviour in a real
  browser; 404 deep-link boot on real GitHub Pages.
- Worker B's real-Pyodide end-to-end run (`run3.mjs`, claimed 12 PASS / 0
  FAIL): its scratch directory was deleted, so the run is report-only and
  cannot be re-executed from the repo. The reviewer independently confirmed
  the lock census behind it (Seaborn/TensorFlow absent from the published
  0.27.7 lock), the worker code, and all 82 unit checks — but not the live
  Pyodide runs themselves.
- Owner-confirmation items, unchanged from the workers' reports: all new
  Punjabi strings (matplotlib/pillow/ml-setup notes, Seaborn Hint note,
  footer, "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ" heading) are drafts for owner confirmation;
  `ml-setup` can never pass Check exactly (version-dependent documented
  output); mastery-gaming (4(a)) and self-hosting + service worker (8(c))
  are decisions awaiting owner approval; `python-web-scraping`'s "requests
  and Beautiful Soup are NOT loaded in the lab" is now imprecise (both are
  in the 0.27.7 lock — confirmed by the reviewer in the fetched lock file)
  though its conclusion still holds (no network for Python sockets).
