# PyMath Academy — Second-Audit Fix-Pass: FOCUSED RE-CHECK

**Role:** focused re-check agent (no fixes made, no source files changed by
this re-check; only this report was written, plus `/tmp` logs and a
git-ignored `dist/` rebuild). **Date:** 2026-12-02.
**Scope:** `~/workspace/your_files/pymath-source/` only.
**Inputs read first:** `work-audit2-fixpass.md`, `REVIEW-audit2.md`,
`VERIFICATION-audit2-fact-source.md`, `work-audit2-wA.md`,
`work-audit2-wB.md`.

## Verdict: READY

Both verifiers' defects are closed. Every fix-pass claim was re-checked
independently — re-run, not taken on trust — and every one held, including
the headline D2 claim, which I reproduced twice myself (warm cache and
cold cache, both 12/12). No new defect was found. The work is ready to
hand back.

## Per-defect confirmation

### D1 — Punjabi half of the stderr heading: CONFIRMED FIXED

- `src/components/PythonLab.tsx:551` now reads:
  `<h3>{label("Standard error output", "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ")}</h3>`
  (the draft comment is at lines 547–550, immediately above it:
  "the Punjabi half below is a manually-written draft for owner
  confirmation ('standard' and 'output' kept as transliterated technical
  terms, per house style)".)
- `grep -rn "Standard Error Output" src/ dist/` → 0 hits (exit 1).
- Built chunk (after my own rebuild):
  `grep -c "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ" dist/assets/PythonLab-DBsOqHwb.js` → 1.
- Sweep: a scripted scan of every `label("EN", "PA")` call in `src/` for a
  second argument with no Gurmukhi character (U+0A00–U+0A7F) now finds
  **11** hits, not 12 — the twelfth was the stderr heading, now fixed.
  All 11 are pre-existing, confirmed present in the v12 bundle at
  `~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/`:
  `MathLab.tsx` Base / Exponent / Slope / Y-intercept / Input x /
  Function ×2 (each found in `MathLab-B_oWAt6r.js`: Base 1, Exponent 1,
  Slope 1, Y-intercept 1, Input x 1, Function 3); `ProgressPage.tsx`
  "Projects" (in `Projects-QJ5BHMpk.js`); `PythonLab.tsx:386` "Python
  Source code", `:450` "Monaco Editor", `:540` "Output Console" (each
  found in `PythonLab-BypsIQ5y.js`). The stderr heading itself is absent
  from every v12 bundle asset (0 hits for both the English and the
  Gurmukhi form), confirming it is new audit-2 work.

### D2 — 12-case real-Pyodide run: CONFIRMED, independently reproduced twice

- `tools/pyodide-e2e-audit2.mjs` and `tools/pyodide-e2e-audit2.log` both
  exist in the repo; the runner is documented in `README.md` (lines 174,
  212, 236, 263) and its header; `RUNNER_PYTHON` is exported from
  `src/workers/pyodideWorker.ts:81`.
- Kept log (`tools/pyodide-e2e-audit2.log`, 2026-12-02 12:06–12:07 UTC):
  cold cache, 25 files "downloaded", 0 "cached", `loadPyodide OK in
  2.5s; version: 0.27.7`, `RESULT: 12 PASS / 0 FAIL (12 cases)`.
- **My own re-runs** (log written to `/tmp`, repo log untouched):
  - Warm cache, 12:10 UTC: exit 0, `RESULT: 12 PASS / 0 FAIL`, all
    25 files "cached"/"cached-verified".
  - Cold cache (cache dir deleted first), 12:10–12:11 UTC: exit 0,
    `RESULT: 12 PASS / 0 FAIL`, 25 ": downloaded", 0 "cached"
    (`grep -c` verified on `/tmp/recheck-e2e-cold.log`).
  - Case lines in both my logs are identical to the kept log except for
    run timings (e.g. matplotlib 5.5s vs 11.9s vs 5.2s).
- Composition matches Worker B's claim exactly in all three runs:
  7 lessons pass (`python-matplotlib`, `python-text-files`,
  `python-sqlite-sql`, `python-pillow-images`, `python-debugging`,
  `ml-classification`, `ml-pandas-dataframes`); `ml-setup` and
  `ml-seaborn-plots` fail with `ModuleNotFoundError: No module named
  'seaborn'`; `ml-cnn` fails with `ModuleNotFoundError: No module named
  'tensorflow'`; real exception `1/0` still fails with
  `ZeroDivisionError: division by zero`; logging-only snippet passes
  with combined `"done\nINFO:root:hi\n"` and empty error. D2 is now
  evidence-backed and reproducible from the repo, not report-only.

### D3 — In-file draft comments: CONFIRMED, counts exact, coverage complete

Counts re-run by grep (fix-pass claim: 19 data + 4 PythonLab + 1 LessonPage):

- `src/data/lessons-python.ts`: **17** "Audit-2 fix-pass" lines
  (3678, 3795, 3800, 3805, 3810, 3815, 3820, 3825, 10033, 10126, 10214,
  13705, 13715, 13724, 13813, 13827, 13884).
- `src/data/lessons-ml.ts`: **2** (2245, 2301). Data total **19**. ✓
- `src/components/PythonLab.tsx`: **4** "fix-pass 2026-12-02" comments
  (547 stderr heading, 601 TF honest note, 611 Seaborn honest note,
  704 Lab footer). ✓
- `src/components/LessonPage.tsx`: **1** new draft line — the Practice
  heading comment (lines 229–236), whose final sentence reads "The
  Punjabi heading strings below are drafts for owner confirmation."
  The `simpleExplanation` heading comment (lines 374–379, "Punjabi
  heading is a draft for owner confirmation") is pre-existing and
  unchanged, as the fix-pass states. ✓
- Coverage: every one of the 19 data comments sits directly above an
  entry containing Gurmukhi (verified by a scripted 6-line window
  check — all True). The three PythonLab comments at 601/611/704 sit
  7–9 lines above their `label(...)` calls; I read both blocks and
  confirmed the Gurmukhi TF note, Seaborn note and footer note are
  directly below their comments. The one other Gurmukhi timeout string
  in `PythonLab.tsx` ("Packages ਲੋਡ ਹੋਣ ਵਿੱਚ ਬਹੁਤ ਸਮਾਂ ਲੱਗਾ।",
  lines 266/313) is pre-existing bundle content — it is present in the
  v12 `PythonLab-BypsIQ5y.js` — not an audit-2 string, so no new draft
  comment is required for it.

### D4 + polish — report wording and polish items 1–4: CONFIRMED

- **(a) `work-audit2-wB.md` "REFUTED" corrected.** `grep -i refut`
  finds only the corrected paragraph: "the audit's duplicate-React-keys
  claim was **already fixed by Worker A** … this report observed the
  post-fix source — see the correction note in §4(c)". §4(c) heading
  now reads "duplicate-keys claim FIXED (by Worker A); mislabel FIXED",
  and its body states the claim "was real, not refuted", cites the
  pre-fix evidence (Worker A's validator `[d] 69 lessons would render
  duplicate React keys…`, `key={question.kind}` → `key={i}`), and notes
  the Assessment block never had the bug. Open item 5 carries the
  fix-pass pointer note to `tools/pyodide-e2e-audit2.mjs` /
  `tools/pyodide-e2e-audit2.log` / `work-audit2-fixpass.md`.
- **(b) `work-audit2-wA.md` line numbers + slug wording.** All verified
  against current source: `PROJECTS.map` at `PythonLab.tsx:441`;
  `?project=` handling at 156–160 (`projectParam` 156, `QUIZ_PROJECT.id`
  158, `CSV_PROJECT.id` 160); `simpleExplanation?: BilingualText;` at
  `src/data/types.ts:192`. Slug sentence now reads "Each slug is defined
  once as a lesson id in `src/data/` (and, for `python-matplotlib` and
  `python-push-notifications`, referenced once more as a module id in
  `src/data/modules.ts` …)". All seven cited lines verified to contain
  their slug: `lessons-math.ts:11579` hcf-lcm-divisibility,
  `:12690` quadratic-formula-discriminant, `lessons-python.ts:9991`
  python-matplotlib, `:14842` python-push-notifications,
  `lessons-math.ts:14672` gradient-descent-one-variable,
  `modules.ts:323` python-matplotlib, `modules.ts:491`
  python-push-notifications.
- **Polish 1 — validator header.** `tools/validate-data.mjs` (d) is now
  past tense: "the Lesson page used to render Practice questions with
  `key={question.kind}`, so the first two questions of a lesson had to
  have distinct kinds; the gate below fails if that pattern reappears
  (post-fix the page keys Practice questions by index, like the
  Assessment block)".
- **Polish 2 — check log label.** `tools/check-audit2.mjs:243` filters
  to the two real project ids; my re-run output reads:
  `PASS lab-select:both-projects: select options include both projects:
  [csv-expense-report, quiz-oop-project]`.
- **Polish 3 — shelve notes past tense.** `python-text-files`
  `codeNotes[9..14]` read verbatim (EN + PA): all six now begin
  "Own-computer only: … (This line is commented out; it does not run in
  the browser lab.)" / "ਸਿਰਫ਼ ਆਪਣੇ Computer ਲਈ: … (ਇਹ ਲਾਈਨ Comment
  ਕੀਤੀ ਹੋਈ ਹੈ; ਇਹ Browser Lab ਵਿੱਚ ਨਹੀਂ ਚੱਲਦੀ।)", and [14] is past
  tense: "On your own computer, `shelf["amar"] = [72, 85, 68]` first
  stores the value … (These lines are commented out in the lab.)" /
  "ਆਪਣੇ Computer ਉੱਤੇ … (ਇਹ ਲਾਈਨਾਂ Lab ਵਿੱਚ Comment ਕੀਤੀਆਂ ਹੋਈਆਂ
  ਹਨ।)". Extraction passes with 55 accepted diffs (was 43), 0
  unexpected — the 12 new `ACCEPTED_DIFFS` entries are in effect.

### D5 — Git state: CONFIRMED as unverifiable, nothing invented

- `find ~/workspace -maxdepth 6 -name .git -not -path "*/node_modules/*"`
  returns nothing; `~/workspace/your_files/pymath-source/.git` does not
  exist. `~/workspace/your_files/pymath-source` is a symlink to
  `../goals/pymath-academy-clean-source-rebuild/files/pymath-source`
  (one copy, not two), and that tree likewise has no `.git`.
- Branch/push state is therefore unverifiable from the workspace, exactly
  as the fix-pass recorded. No git state was invented by the fix-pass
  and none is invented here. Branch/push state must still be confirmed
  from a git checkout by the main agent.

## Regression — all re-run by this re-check

All commands run in `~/workspace/your_files/pymath-source/`:

| Command | Result |
| --- | --- |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, built in 24.49 s |
| `node tools/validate-data.mjs` | exit 0, ALL CHECKS PASSED (160 lessons, 640 answers ≤100, kind patterns 91/69) |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | exit 0, ALL CHECKS PASSED (0 unexpected diffs, 55 accepted, 10/10 spot checks) |
| `bash tools/verify-fixes.sh` | **11 PASS / 4 FAIL / 1 MANUAL** — identical tally to the reconstruction baseline (same known items: 05b check-shape artifact, 09/12/13 out-of-scope P2/P3, 14 MANUAL warm-worker) |
| `node tools/test-audit2-wb.mjs` | exit 0, 82 PASS / 0 FAIL |
| `node --experimental-vm-modules tools/check-audit2.mjs` | exit 0, 9/9 PASS |
| `node tools/pyodide-e2e-audit2.mjs --log /tmp/recheck-e2e-audit2.log` (warm cache) | exit 0, 12 PASS / 0 FAIL |
| `node tools/pyodide-e2e-audit2.mjs --log /tmp/recheck-e2e-cold.log` (cache deleted first) | exit 0, 12 PASS / 0 FAIL, 25 downloaded / 0 cached |

No file outside the source repo was modified: the v12 bundle sha256 is
still `acd09272f0b39f2f1b8d15475061a0dcd91a34d72bf19c03e17323e057e7be9a`
(matching the recorded live hash), and `find` for v12 files newer than
2026-12-02 11:00 UTC returns nothing. My own writes were `/tmp`
re-check logs and the git-ignored `dist/` rebuild only.

## Remaining defects

None. No remaining defect was found in this re-check.

## NOT VERIFIED (carried forward, honestly recorded — not defects in this task)

- Live-browser behaviour (real Pyodide loads in a real browser, warm
  second run in the live Lab, two-tab sync, OS-theme, focus/screen-reader
  announcement, font glyphs, skip-link keyboard use, 404 deep-link boot
  on real GitHub Pages) — needs a live browser; the Node real-Pyodide
  runs above verify the worker flow and lesson outcomes, not the browser
  Lab around them.
- Owner confirmation still pending for all new Punjabi strings in this
  task (now marked draft in-file): the stderr heading, TF/Seaborn honest
  notes, Lab footer, Practice headings, shelve/logging/matplotlib/
  pillow/ml-setup rewrites, and the "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ" heading.
- `ml-setup` can never pass Check exactly (version-dependent documented
  output) — recorded, not papered over.
- Branch/push state (D5) — must be confirmed from a git checkout by the
  main agent.
