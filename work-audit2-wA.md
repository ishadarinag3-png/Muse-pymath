# PyMath Academy — Second-Audit Triage & Fix (Worker A)

**Scope:** `~/workspace/your_files/pymath-source/` only (clean TS+React+Vite
source, 160 lessons, branch `source-reconstruction`, commit `915cd6bb`).
No edit to the live bundle, the v12 pages copy, or any zip. **No push to
GitHub.** Date: 2026-12-02. Environment: Node v24.22.1.

**Sources read first:** `RECONSTRUCTION-REPORT.md`,
`~/workspace/your_files/pymath-audit-fix-2026-12-02/VERIFICATION-v10-audit.md`
and `FIX-PLANS-P0-P1.md`, and the live v12 bundle at
`~/workspace/your_files/pymath-v12/pages-muse-pymath/` for comparison.
Every second-audit claim below was verified against the source first — none
was taken on trust (including the reconstruction report's own claims).

## Summary

| # | Audit item | Verdict |
| --- | --- | --- |
| 3 | Quiz (OOP) project wiring | **FIXED** (already — verified independently in source + jsdom) |
| 5 | Graph Lab arbitrary JS | **FIXED** (already — verified independently, incl. `x.constructor.constructor(...)()` payloads) |
| 6 | Export without import (first half) | **FIXED** (already — import UI + sanitizer verified, incl. malformed input) |
| 9 | Hand-patched build output | **FIXED** (already — clean source is the fix; extraction re-verified with 0 unexpected diffs) |
| 1 | Skip link throws users to the dashboard | **PENDING → FIXED** (button that focuses `<main>`) |
| 2 | Answers longer than the 100-char input | **PENDING → FIXED** (5 answers shortened; audit named 2, v11/v12 added 3) |
| 7 | `simpleExplanation` never renders | **PENDING → FIXED** (rendered under the lesson title) |
| — | Duplicate Practice React keys (found by the new validator, not named in the audit) | **PENDING → FIXED** (`key={question.kind}` → `key={i}`) |

## A. Triage-verify

### 1. Item 3 — Quiz (OOP) project wiring: FIXED

Source evidence (independent of the reconstruction report):

- `src/lib/catalog.ts` — single shared array drives all three consumers:
  `export const PROJECTS: Project[] = projects;` with the comment
  "Single shared PROJECTS array (P1-3 fix)".
- `src/components/PythonLab.tsx:441` — `{PROJECTS.map((entry) => (` in the
  starter `<select>`; `src/components/ProgressPage.tsx:74` —
  `{PROJECTS.map((project) => (` in the Projects section;
  `src/components/ProjectsWorkshop.tsx:130` — `{PROJECTS.map((project) => (`.
- `?project=` handling, `PythonLab.tsx:156-160`:
  `const projectParam = searchParams.get("project");` …
  `projectParam === QUIZ_PROJECT.id` → quiz project resolved.
- `src/data/projects.ts` — both projects present: `csv-expense-report`
  ("CSV expense report") and `quiz-oop-project` ("Interactive quiz with OOP").

jsdom evidence (`tools/check-audit2.mjs`, pre-fix run — these three checks
passed **before** any fix, exit 1 overall only because of items 1 and 7):

```
PASS lab-select:both-projects: select options include both projects
PASS lab-select:project-param: ?project=quiz-oop-project -> select value="quiz-oop-project"
PASS lab-select:quiz-title: quiz project title renders in the Lab
PASS progress:both-projects: CSV=true quiz=true
PASS projects:both-titles: CSV=true quiz=true
```

### 2. Item 5 — Graph Lab arbitrary JS: FIXED

- `grep -rn "new Function" src/` → **0**; `grep -rn "eval(" src/` → **0**.
- Existing suite: `node tools/test-graph-parser.mjs` →
  `RESULT: 152 passed, 0 failed (152 checks)`, exit 0.
- Independent payload run against the real parser (esbuild-bundled
  `src/lib/graphParser.ts`, tripwires on `globalThis.alert` / `fetch` /
  `document.cookie` / `window.localStorage.clear` / `location.href`).
  Every payload returned `error=invalid`, `fn=false`, zero side effects:

```
OK  "x.constructor.constructor(\"alert(document.cookie)\")()" -> error=invalid fn=false sideEffects=[]
OK  "x.constructor.constructor(\"return process\")()" -> error=invalid fn=false sideEffects=[]
OK  "(alert(document.cookie),x)" -> error=invalid fn=false sideEffects=[]
OK  "(fetch(location.href),x)" -> error=invalid fn=false sideEffects=[]
OK  "(window.localStorage.clear(),x)" -> error=invalid fn=false sideEffects=[]
OK  "alert(document.cookie)" -> error=invalid fn=false sideEffects=[]
OK  "window.localStorage.clear()" -> error=invalid fn=false sideEffects=[]
OK  "fetch(location.href)" -> error=invalid fn=false sideEffects=[]
OK  "sexp(x)" -> error=invalid fn=false sideEffects=[]
OK  "x.constructor" -> error=invalid fn=false sideEffects=[]
LEGIT x^2 fn(2)=4 want=4 OK
LEGIT sin(x) fn(0)=0 want=0 OK
LEGIT 2^x^2 fn(2)=16 want=16 OK
PAYLOAD SUITE: ALL OK, zero side effects
```

Note: the audit's own payload shape (`x.constructor.constructor(...)()`)
was **not** in the existing 152-test suite — it was tested here explicitly
and errors with zero side effects.

### 3. Item 6 first half — Export without import: FIXED

- `src/components/SettingsPage.tsx` — import UI exists: `"Import data"`
  label (lines 148, 243), hidden file input (`type:"file"`), `FileReader`
  + `readAsText`, and validation through the sanitizer:
  `const sanitized = sanitizeState(parsed);` (line 69) after a
  `looksLikeProgressData()` shape check; statuses `success` /
  `invalid-json` / `wrong-shape` / `read-error`.
- Malformed input rejected — `node tools/test-worker-c-fixes.mjs` →
  `RESULT: 23 PASS / 0 FAIL`, exit 0, including
  `PASS: P1-4 non-JSON file -> invalid-json` and
  `PASS: P1-4 valid JSON, wrong shape -> wrong-shape`.
- jsdom: `settings:import-ui` PASS (`"Import data" text=true, file input present=true`).

### 4. Item 9 — Hand-patched build output: FIXED

The reconstruction IS the fix; verified independently, not on the report's word:

- `node tools/verify-extraction.mjs --bundle
  ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js`
  → `RESULT: ALL CHECKS PASSED`, exit 0 (re-run by me, before and after
  my fixes). Deep value comparison: **0 unexpected diffs** across all 160
  lessons, 67 modules, 2 projects; counts 160 / 72 / 62 / 26, 640 questions,
  2,472 minutes; spot-checks 10/10.
- Spot-check of the named v2–v9 lesson ids. The bundle names them as
  constants (`const V3M02={id:"hcf-lcm-divisibility",…}`); the source uses
  the slug ids. Each slug is defined once as a lesson id in `src/data/`
  (and, for `python-matplotlib` and `python-push-notifications`, referenced
  once more as a module id in `src/data/modules.ts` — the fix-pass
  correction, 2026-12-02; lesson-id uniqueness itself is what validator
  check (c) proves):

| Bundle const | Slug id | In source |
| --- | --- | --- |
| V3M02 | `hcf-lcm-divisibility` | `lessons-math.ts:11579` |
| V5M01 | `quadratic-formula-discriminant` | `lessons-math.ts:12690` |
| V6P02 | `python-matplotlib` | `lessons-python.ts:9991` (lesson def.; module ref. `modules.ts:323`) |
| V8P07 | `python-push-notifications` | `lessons-python.ts:14842` (lesson def.; module ref. `modules.ts:491`) |
| V9M04 | `gradient-descent-one-variable` | `lessons-math.ts:14672` |

- Incidental finding: the 6 occurrences of the literal `V8P07` inside
  `src/data/lessons-python.ts` are in-lesson prose cross-references (the
  `python-email-notifications` lesson text refers to "V8P07" as the next
  lesson's version code) — faithful bundle content, not a defect.

## B. Fixes (test-first: each defect reproduced failing before the fix)

### 5. Item 1 — Skip link: PENDING → FIXED

**Reproduction (before fix).** `tools/check-audit2.mjs` on the pre-fix build,
deep-linked lesson `/lessons/python-style-refactoring` (served via
`dist/404.html`, which carries `<base href="/Muse-pymath/">`):

```
FAIL skip-link: anchor href="#main-content" resolves against base to
/Muse-pymath/ (current page /Muse-pymath/lessons/python-style-refactoring)
— clicking it would navigate away from the lesson
```

Root cause confirmed in source: `src/components/Layout.tsx:191` was
`<a className="skip-link" href="#main-content">` while
`<main className="main-content" id="main-content" tabIndex={-1}>` (line 316)
is the target. A fragment-only href resolves against the `<base>` URL, not
the current page, so on any refreshed/deep-linked page the link points at
the site root (the dashboard).

**Fix** (`src/components/Layout.tsx`) — the skip link is now a `<button>`
that focuses `<main>` in place and never navigates; the `<base>` tag is
untouched (P0-3 depends on it):

```tsx
<button
  type="button"
  className="skip-link"
  onClick={() => document.getElementById("main-content")?.focus()}
>
  {label("Skip to content", "ਸਮੱਗਰੀ ਉੱਤੇ ਜਾਓ")}
</button>
```

The `skip-link` class (and its `:focus` reveal styling) is unchanged, so
the control looks and behaves the same visually; `<main>` already had
`tabIndex={-1}`, so `focus()` works.

**Verification (after fix).** Same jsdom check, same deep-linked URL:

```
PASS skip-link: button click: activeElement=main-content, location
/Muse-pymath/lessons/python-style-refactoring -> /Muse-pymath/lessons/python-style-refactoring
```

Focus lands on `#main-content` and the location is unchanged.

### 6. Item 2 — Answers longer than the 100-char input: PENDING → FIXED

**Reproduction (before fix).** `node tools/validate-data.mjs` (new script,
check (a)), exit 1:

```
FAIL: 2 check(s) failed:
  [a] 5 of 640 answers exceed 100 chars:
  - python-style-refactoring q3 (independent): 103 chars: "Changing the shape of code without changing its answer; run both versions on the same input and compare"
  - python-gui-automation q0 (guided): 130 chars: "Move the mouse to any corner of the screen — the top-left corner (0, 0) is the easiest to remember — and the program stops at once"
  - ml-ensembles q3 (independent): 126 chars: "Boosting trains predictors one after another, each fixing the last one's errors; bagging trains them independently in parallel"
  - ml-unsupervised-learning q1 (guided): 134 chars: "Cluster 0, because it is exactly the same distance from both centres (√24.5, about 4.95 each way) and the tie goes to the first centre"
  - ml-neural-networks q3 (independent): 111 chars: "It is the current Keras way to state the input shape, instead of the older input_shape on the first Dense layer"
```

The audit (134 lessons) named 2; the full 160-lesson scan found **3 more**
in v11/v12 ML lessons. The input is `maxLength={100}`
(`src/components/LessonPage.tsx`, `Exercise`), and `checkAnswer` compares
the normalised typed string to the stored answer
(`src/lib/math.ts:98-99`: `normalizeAnswer(given) === normalizeAnswer(expected)`),
so a stored answer over 100 chars could never be typed and the lesson
could never be mastered.

**Fix** — shortened all five, without changing the checked meaning. The
dropped detail stays verbatim in each question's `solution` text (shown via
"Worked solution"), so nothing is lost to the learner. Answers are plain
English strings (`Question.answer: string` in `src/data/types.ts`) — there
is no Punjabi answer text, so the task's "EN + Punjabi" instruction did not
apply; no Punjabi text was touched.

| Lesson / q | Old (chars) | New (chars) | What was cut (still in solution text) |
| --- | --- | --- | --- |
| `python-style-refactoring` q3 | 103 | 89 — "Changing code's shape without changing its answer; run both on the same input and compare" | "the shape of code" → "code's shape"; "both versions" → "both" (prompt supplies "versions") |
| `python-gui-automation` q0 | 130 | 72 — "Move the mouse to any corner of the screen and the program stops at once" | the "(0, 0) easiest to remember" aside; solution keeps it verbatim ("the top-left corner, x 0 and y 0, is the easiest to remember") |
| `ml-ensembles` q3 | 126 | 96 — "Boosting trains one after another, each fixing the last one's errors; bagging trains in parallel" | "predictors" (prompt context) and "independently" (parallel implies it) |
| `ml-unsupervised-learning` q1 | 134 | 97 — "Cluster 0, because it is the same distance from both centres and the tie goes to the first centre" | parenthetical "(√24.5, about 4.95 each way)"; solution keeps the numbers |
| `ml-neural-networks` q3 | 111 | 88 — "The current Keras way to state the input shape, not input_shape on the first Dense layer" | "It is" and "the older"; "not input_shape" keeps the contrast |

No shortening changed the checked meaning, so no wording was left as a
proposal instead of a change.

**Consequence handled.** These five edits are deliberate source-vs-bundle
differences, so `tools/verify-extraction.mjs` initially reported them as
5 unexpected diffs. The five exact diff strings were added to its
`ACCEPTED_DIFFS` allowlist (same mechanism as the 4 plan-mandated note
diffs), and its spot-check was changed to compare through the same
`deepCompare` + allowlist instead of raw `JSON.stringify` (the allowlist
stays the single source of truth for deliberate differences). After that:
`RESULT: ALL CHECKS PASSED`, exit 0 — 0 unexpected diffs, 10 accepted.

**Verification (after fix).** `node tools/validate-data.mjs` →
`PASS a: all 640 answers are <= 100 chars`, `ALL CHECKS PASSED`, exit 0.

### 7. Item 7 — `simpleExplanation` never renders: PENDING → FIXED

**Reproduction (before fix).** `src/data/types.ts:192` declares
`simpleExplanation?: BilingualText;` and 23 Python lessons carry it
(`grep -c` in `lessons-python.ts`: 23; the old type comment said 24 — that
count was wrong and is corrected in the new comment), but
`grep -n simpleExplanation src/components/LessonPage.tsx` returned nothing.
jsdom, pre-fix:

```
FAIL simple-expl:style-refactoring: simpleExplanation text NOT found in rendered lesson text
FAIL simple-expl:gui-automation: simpleExplanation text NOT found in rendered lesson text
```

**Fix** (`src/components/LessonPage.tsx`) — rendered directly under the
reader header (under the title), before "What you'll learn", as the opening
explanation, bilingual via the existing `BilingualText` component and
styled as a normal `.panel.lesson-section` like every other section:

```tsx
{lesson.simpleExplanation && (
  <section className="panel lesson-section">
    <h2>{label("In simple words", "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ")}</h2>
    <BilingualText text={lesson.simpleExplanation} />
  </section>
)}
```

The Punjabi heading "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ" ("in simple words") is a draft for
owner confirmation, per the manual-translation rule. The field text itself
is bundle content, unchanged. The `dist/` build contains the new heading
(`grep -c "In simple words" dist/assets/LessonPage-*.js` → 1).

**Verification (after fix).** jsdom on two lessons that carry the field:

```
PASS simple-expl:style-refactoring: simpleExplanation text renders on python-style-refactoring
PASS simple-expl:gui-automation: simpleExplanation text renders on python-gui-automation
```

Checked substrings are from the field's English text
("can read it like a clear note", "GUI automation is a program moving your
mouse").

### Additional fix found by the new validator — duplicate Practice React keys

`validate-data.mjs` check (d) found a real defect the audit had not named:
the Practice block rendered its two exercises with `key={question.kind}`
(`LessonPage.tsx`), and **69 lessons** open with two `guided` questions
(kind pattern `guided|guided|independent|independent`; the other 91 are
`guided|independent|assessment|assessment`). Two exercises sharing one key
lets React reuse the wrong `Exercise` instance, so typed answers /
correctness state can bleed between the two Practice exercises.

**Fix** (`src/components/LessonPage.tsx`, `PracticeAssessment`): key by
index, exactly as the Assessment block already did:

```tsx
{lesson.questions.slice(0, 2).map((question, i) => (
  <div key={i}>
```

The kinds themselves are legitimate curriculum data and were not changed.
Check (d) therefore gates the **source** (fails if
`key={question.kind}` reappears in `LessonPage.tsx`) and prints the
kind-pattern census for the record, rather than failing forever on
legitimate data. Pre-fix validator run recorded this as the second failure
(`[d] 69 lessons would render duplicate React keys…`); post-fix it passes.

## C. CI data-validation script

`tools/validate-data.mjs` (documented in the source `README.md`, under
Tests and in the second-audit section). Loads `src/data/*.ts` via esbuild
(a Vite dependency — no new install) into a temp bundle, then checks:

- (a) every question/assessment answer ≤ 100 chars;
- (b) every lesson has exactly 4 questions;
- (c) no duplicate lesson ids;
- (d) no duplicate React keys from question kinds (source gate + census — see above);
- (e) every prerequisite id resolves to a real lesson;
- (f) every lesson has a module that exists.

Exits non-zero on any failure and prints counts.

**Before fixes** (run first, as the reproduction for items 2 and the key bug):

```
Loaded 160 lessons, 67 modules, 2 projects.
PASS b / PASS c / PASS e / PASS f
FAIL: 2 check(s) failed: [a] 5 answers over 100 chars; [d] 69 lessons guided|guided
exit=1
```

**After fixes:**

```
Loaded 160 lessons, 67 modules, 2 projects.
PASS a: all 640 answers are <= 100 chars
PASS b: all 160 lessons have exactly 4 questions
PASS c: no duplicate lesson ids (160 unique)
     kind patterns: {"guided|independent|assessment|assessment":91,"guided|guided|independent|independent":69} (69 lessons open with two identical kinds)
PASS d: no question-kind React keys in LessonPage.tsx (Practice keys by index; 69 guided|guided lessons safe)
PASS e: every prerequisite id resolves to a real lesson
PASS f: every lesson's module exists (67 modules)

ALL CHECKS PASSED
exit=0
```

One bug found in the script itself during development: the first version of
check (a) measured `answer.en` / `answer.pa`, but `Question.answer` is a
plain string, so it passed vacuously. The check now measures
`q.answer.length` directly. Lesson: the pre-fix failing run is what caught
it — the script was only trusted once it had failed for the right reason.

Also added: `tools/check-audit2.mjs` — jsdom DOM assertions for this task
(skip link, simpleExplanation ×2, Lab project wiring ×3, Progress, Settings
import UI, Projects). Usage:
`node --experimental-vm-modules tools/check-audit2.mjs [dist-dir] [base]`
(defaults `dist`, `/Muse-pymath`); jsdom is resolved from the repo first,
then `~/workspace/tools/jsdom-render` (the `vmrender.mjs` home).

## Files changed

| File | Change |
| --- | --- |
| `src/components/Layout.tsx` | Skip link: `<a href="#main-content">` → `<button>` focusing `#main-content` (item 1) |
| `src/components/LessonPage.tsx` | Renders `simpleExplanation` under the title (item 7); Practice key `question.kind` → index (key bug) |
| `src/data/lessons-python.ts` | 2 answers shortened (item 2) |
| `src/data/lessons-ml.ts` | 3 answers shortened (item 2) |
| `src/data/types.ts` | `simpleExplanation` comment corrected (24 → 23 lessons; now rendered) |
| `tools/validate-data.mjs` | **New** CI data-integrity gate (a)–(f) |
| `tools/check-audit2.mjs` | **New** jsdom DOM assertions, 9 checks |
| `tools/verify-extraction.mjs` | 5 answer diffs added to `ACCEPTED_DIFFS`; spot-check now uses `deepCompare` + allowlist |
| `README.md` | Second-audit section, new tools + test commands, report link |
| `work-audit2-wA.md` | This report |

`dist/` was rebuilt for verification only (git-ignored build output, not
part of any push). No other files touched.

## Verification — exact commands, exit codes, counts

All run in `~/workspace/your_files/pymath-source/` (final round, after all
fixes; pre-fix baselines noted where they matter):

| Command | Result |
| --- | --- |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, ~14 s |
| `node tools/validate-data.mjs` | exit 0, ALL CHECKS PASSED (before: exit 1, 2 failures) |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | exit 0, ALL CHECKS PASSED (0 unexpected diffs, 10 accepted) |
| `node tools/test-graph-parser.mjs` | exit 0, 152 passed / 0 failed |
| `node tools/test-worker-c-fixes.mjs` | exit 0, 23 PASS / 0 FAIL |
| `node --experimental-vm-modules tools/check-audit2.mjs` | exit 0, **9/9 PASS** (before: 6/9, exit 1 — skip-link + 2× simpleExplanation failed) |
| `node --experimental-vm-modules ~/workspace/tools/jsdom-render/vmrender.mjs dist /Muse-pymath '[21 routes]'` | exit 0, **21/21 PASS** (/, /python, /mathematics, /ml, 7 lesson deep links incl. the 5 edited-answer lessons, /math-lab, /math-lab?operation=graphing, /python-lab, both project lab URLs, /projects, /progress, /settings, /roadmap, /practice) |
| `bash tools/verify-fixes.sh` | **11 PASS / 4 FAIL / 1 MANUAL** — identical tally to the reconstruction baseline (same known items: 05b is a check-shape artifact disproven by jsdom; 09/12/13 are out-of-scope P2/P3; 14 MANUAL is the warm-worker heuristic). No regression from my changes. |
| `grep -rn "new Function" src/` / `grep -rn "eval(" src/` | 0 / 0 |
| `grep -n "base href" dist/404.html` | `<base href="/Muse-pymath/">` — untouched, as required |

Only noise in passing jsdom runs: jsdom's unimplemented `Window.scrollTo()`
and, on `/python-lab`, unimplemented canvas `getContext()` plus a Monaco
`webkitBackingStorePixelRatio` console error — all jsdom limitations, the
same noise as in the reconstruction report, not app errors.

## Honest limits — NOT VERIFIED

- **Skip-link behaviour in a real browser** (item 1): jsdom proves the
  button focuses `#main-content` without navigating on a deep-linked URL
  served via `404.html`. Whether focus scrolling behaves as expected for a
  keyboard user in a real browser is NOT VERIFIED — needs a live-browser
  check (keyboard Tab → skip link → focus visible on main, no navigation).
- **404 deep-link boot in a real browser**: not verified here (same standing
  limit as the reconstruction); jsdom mimics the Pages fallback, it is not
  Pages.
- Everything else in this report was run as stated above. No check is
  claimed that was not run.

## Owner-confirmation notes

- New Punjabi string added by these fixes (draft, per the manual-translation
  rule): the "In simple words" heading — "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ"
  (`LessonPage.tsx`). Owner to confirm or correct.
- The five shortened answers keep the checked meaning and the full detail
  in each solution; if the owner prefers different wording, the validator
  will catch any replacement that exceeds 100 chars.
- The duplicate-key fix changes no lesson content — it only stops React
  reusing one Practice exercise's state for the other.
