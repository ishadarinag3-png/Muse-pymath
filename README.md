# PyMath Academy — source (reconstructed, Option A)

Clean TypeScript + React + Vite source reconstructed from the live v12
bundle (commit `7e41b673`, 160 lessons, 2,472 minutes, 640 questions,
67 modules), with the P0/P1 audit fixes applied in source.

The live site (https://ishadarinag3-png.github.io/Muse-pymath/) still runs
the hand-patched v12 bundle on `main`. This source lives on the
`source-reconstruction` branch; deploying it is a separate decision for the
owner. Nothing here has been pushed to `main` and nothing on the live site
has changed.

## Status

- Reconstruction (Phase 1): complete — all 160 lessons extracted
  faithfully, `npx tsc --noEmit --strict` exit 0, `npm run build` exit 0,
  jsdom 20/20 PASS under `/Muse-pymath/` and 6/6 PASS under `/`.
- P0/P1 fixes (Phase 2): applied — see the table below.
- Live-browser verification still pending (Monaco editing, real Pyodide
  runs, Graph Lab interaction, 404 deep-link boot, dark-mode rendering).
  See `RECONSTRUCTION-REPORT.md` for the full evidence and honest limits.

## Requirements

- Node.js v24.22.1 and npm 10.9.4 (the versions this was built and verified
  with; the npm registry is reachable from the build machine).
- No other services. The app is fully static: no backend, no database.

## Install, develop, build

```sh
npm install
npm run dev        # local dev server (base "/")
npm run typecheck  # tsc --noEmit --strict
npm run build      # vite build -> dist/ (+ dist/404.html)
```

GitHub Pages build (default base `/Muse-pymath/`):

```sh
npm run build
```

Root-served preview build (same source, different base — the base is a
single build-time parameter, `PYMATH_BASE`):

```sh
PYMATH_BASE=/ npx vite build --outDir dist-root
```

The build also writes `404.html` next to `index.html` (same file plus a
`<base href="…">` tag) so GitHub Pages serves deep links. The 404 writer
uses the resolved output directory, so a build with a different `--outDir`
never overwrites another build's `404.html`.

## Deploy to GitHub Pages

Deploying means publishing the **built output** (`dist/`) to the `main`
branch of the `ishadarinag3-png/Muse-pymath` repository — the same
`push-files` flow used for the live bundle. This repo (the source) is kept
on the `source-reconstruction` branch; do not deploy from it until the
owner decides. The deployment steps are:

1. `npm run build` (Pages base, the default).
2. Push the contents of `dist/` to `main` (20 files: `index.html`,
   `404.html`, `favicon.svg`, `.nojekyll`, `assets/*`).
3. Verify in a live browser: homepage, a lesson deep link, Math Lab,
   PythonLab (Run executes via Pyodide).

The live site currently serves commit `7e41b673` (v11+v12 bundle).

## Lesson data — how it maps to the old bundle

The old site had no source tree: every lesson lived inside the minified
bundle `assets/index-8bGMETcu.js`. The data here was extracted from that
bundle by a reproducible script and is stored as clean TypeScript:

| Old bundle (v12) | This source |
| --- | --- |
| Lesson objects in the minified bundle | `src/data/lessons-math.ts` (72), `src/data/lessons-python.ts` (62), `src/data/lessons-ml.ts` (26) |
| Module catalogue (`ix.*`) | `src/data/modules.ts` (67 modules) |
| Projects (CSV expense report, OOP quiz) | `src/data/projects.ts` (also re-exported as the single shared `PROJECTS` array in `src/lib/catalog.ts`) |
| Shared types | `src/data/types.ts` |

- Extraction: `tools/extract-data.mjs` (acorn parse → dependency closure →
  vm evaluation → exact TS emitter). Re-running it is byte-identical.
- Verification: `tools/verify-extraction.mjs` — counts per course/module,
  field completeness, byte-level spot-checks, 0 diffs vs the bundle.
  Run it after any re-extraction.
- No lesson content was changed in the reconstruction. The only
  lesson-text changes in the whole repo are the four honest-note edits the
  P0/P1 fix plans explicitly require (3 TensorFlow lab notes + 1
  python-csv-data file-system note — see `RECONSTRUCTION-REPORT.md`).

## Layout

- `src/main.tsx`, `src/App.tsx` — entry point, router (13 routes;
  basename from `import.meta.env.BASE_URL`).
- `src/components/` — pages (Home, course pages, Lesson page, Roadmap,
  Practice, Progress, Settings, Dashboard), MathLab incl. Graph Lab,
  PythonLab, Projects Workshop.
- `src/components/math/` — KaTeX equation, diagram renderer, worked steps.
- `src/lib/` — progress storage (same key `py-math-academy.v1` and schema
  as the live bundle, so existing learners' data survives), bilingual
  labels, maths core, graph parser.
- `src/lib/graphParser.ts` — the strict recursive-descent function parser
  (P0-1; no `eval`, no `new Function` anywhere in `src/`).
- `src/lib/catalog.ts` — the single shared `PROJECTS` array (P1-3).
- `src/workers/pyodideWorker.ts` — Pyodide runner: one warm worker reused
  across runs, fresh namespace per run, `loadPackagesFromImports` before
  every exec (P1-1, P1-2).
- `src/data/` — lesson/module/project data (see above).
- `src/styles/` — CSS copied from the built bundle (byte-identical).
- `tools/` — `extract-data.mjs`, `verify-extraction.mjs`,
  `test-graph-parser.mjs`, `test-worker-c-fixes.mjs`, `p1-1-test/`,
  `verify-fixes.sh` (the adapted 16-check harness),
  `validate-data.mjs` (CI data-integrity gate — see below),
  `check-audit2.mjs` (jsdom DOM assertions for the second audit).

## P0/P1 audit fixes applied in source

| Item | Fix | Status |
| --- | --- | --- |
| P0-1 | Unsafe `new Function()` graph parser replaced with a strict recursive-descent parser (`src/lib/graphParser.ts`); 152 parser tests pass, 3 attack payloads error with zero side effects | Done, verified in Node |
| P0-3 | Base URL from one build-time parameter (`PYMATH_BASE` → Vite `base` → `import.meta.env.BASE_URL` router basename); `404.html` generated on every build; deep links verified under `/Muse-pymath/` and under `/` | Done, jsdom-verified |
| P1-1 | `loadPackagesFromImports` before exec; 29-lesson import table verified 29/29; TensorFlow is NOT in Pyodide — the 3 TF lessons carry the plan's honest-note disclosure (in `codeNotes` and in the Lab Hint panel) | Done; live Pyodide run still to verify in a browser |
| P1-2 | Warm Pyodide worker reused across runs (fresh namespace per run; terminate only on Stop/timeout/unmount); 60 s package-load allowance | Done; live Run still to verify in a browser |
| P1-3 | Single shared `PROJECTS` array drives Workshop, Lab starter select and My Progress; quiz-oop-project wired everywhere; OOP lesson CTAs on 4 lessons | Done, jsdom-verified |
| P1-4 | Import Progress in Settings, validated through the existing sanitizer (which now also drops malformed answers/drafts per reviewer defect D1) | Done, unit-tested (23/23) |
| P1-5 | Graph Lab linking allowlist (7 lessons) + four distinct EN/PA error strings | Done; Graph Lab interaction still to verify in a browser |

P2/P3 items (lazy-loading, dark-mode SVG variables, PWA/offline, CSP, file
viewer, comment stripping, CI gates, progress visibility) are NOT in this
repo — outlines exist in
`~/workspace/your_files/pymath-audit-fix-2026-12-02/FIX-OUTLINE-P2-P3.md`.

## Second audit (2026-12-02) — triage and fixes (Worker A)

The second audit (of the v10 build, 134 lessons, Chromium + Pyodide 0.27.7)
was triaged against this source; each claim was re-verified, not taken on
trust. Full evidence in `work-audit2-wA.md`.

| Audit item | Verdict | What was done |
| --- | --- | --- |
| 3 — Quiz (OOP) project wiring | FIXED (already) | Shared `PROJECTS` drives Lab select, Workshop, Progress; jsdom confirms both projects offered, `?project=quiz-oop-project` matches the dropdown, Progress lists both |
| 5 — Graph Lab arbitrary JS | FIXED (already) | `new Function` / `eval(` occur 0 times in `src/`; parser tests 152/152; `x.constructor.constructor(...)()` payloads error with zero side effects |
| 6 — Export without import | FIXED (already) | Import Progress UI in Settings, validated through `sanitizeState`; malformed input rejected (23/23 Worker C tests) |
| 9 — Hand-patched build output | FIXED (already) | Clean source is the fix; `verify-extraction.mjs` re-run: 0 unexpected diffs across all 160 lessons (10 accepted diffs, 5 of them the audit-2 answer shortenings) |
| 1 — Skip link throws users to the dashboard | FIXED | Skip link is now a `<button>` that focuses `<main>` in place (Layout.tsx); the `<base href>` in 404.html is untouched — P0-3 depends on it. jsdom-verified on a deep-linked lesson URL; real-browser behaviour still NOT VERIFIED |
| 2 — Answers longer than the 100-char input | FIXED | 5 answers over 100 chars found across all 160 lessons (audit named 2; v11/v12 added 3) and shortened without changing the checked meaning; dropped detail stays in each question's solution text. `validate-data.mjs` check (a) now gates this |
| 7 — `simpleExplanation` never renders | FIXED | Rendered under the lesson title as "In simple words" / "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ" (LessonPage.tsx); jsdom-verified on two lessons. Punjabi heading is a draft for owner confirmation |

`validate-data.mjs` also caught a real defect the audit had not named: the
Practice block keyed its two exercises by `question.kind`, and 69 lessons
open with two `guided` questions, so the two exercises shared one React
key. LessonPage.tsx now keys by index (as the Assessment block already
did); check (d) gates the source against a return of `key={question.kind}`.

## Fix-pass (2026-12-02) — both second-audit verifiers' defects

The independent reviewer returned READY and the fact-and-source verifier
returned SOURCES FAIL (scoped to five defects). The fix-pass closed all
five; full evidence in `work-audit2-fixpass.md`.

- **D1** — the new stderr heading in the Lab had an English "Punjabi"
  half (`label("Standard error output", "Standard Error Output")`). It
  now reads `label("Standard error output", "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ")`,
  a hand-written draft for owner confirmation. A sweep of the audit-2
  changes found no other new string with an English PA half (the
  remaining English-PA lookalikes — "Output Console", "Monaco Editor" —
  predate this task and are in the v12 bundle).
- **D2** — the 12-case real-Pyodide run was report-only (its script and
  scratch were deleted). Re-run with the runner and its log kept in the
  repo: `tools/pyodide-e2e-audit2.mjs` + `tools/pyodide-e2e-audit2.log`
  — **12 PASS / 0 FAIL** against real Pyodide 0.27.7 (7 lessons pass,
  seaborn ×2 and TensorFlow ×1 fail with the expected
  `ModuleNotFoundError`, a real exception still fails, logging-only
  passes), using the worker's own `extractTopLevelImports` /
  `assembleResult` / `RUNNER_PYTHON` (the runner is now exported from
  `pyodideWorker.ts` for this check). Downloads use curl, not Node
  fetch, which hangs against this environment's egress proxy; the
  Pyodide cache lives in `os.tmpdir()` and re-downloads when deleted.
- **D3** — in-file draft comments now mark every new Punjabi string
  from the audit-2 fixes (stderr heading, TF/Seaborn honest notes, Lab
  footer, Practice headings, shelve/logging/matplotlib/pillow/ml-setup
  note rewrites); the simpleExplanation heading already had one.
- **D4 + polish** — Worker B's report no longer calls the duplicate-keys
  claim "REFUTED" (it was FIXED by Worker A; this report had observed
  the post-fix source); Worker A's stale line numbers (413→441,
  135–139→156–160, types.ts 190→192) and the "each slug exists exactly
  once in `src/data/`" wording are corrected; the validator header
  comment (d) is past tense; the `check-audit2.mjs` log line lists only
  the two real project ids; `python-text-files` codeNotes[9..14] are
  reworded to past tense (12 new `ACCEPTED_DIFFS` entries).
- **D5** — there is no `.git` in this workspace copy (checked: no `.git`
  anywhere under `~/workspace`), so branch/push state cannot be verified
  here; it must be confirmed from a git checkout by the main agent. No
  git state was invented and no push was made.

## Tests

```sh
npx tsc --noEmit --strict                 # typecheck (must exit 0)
npm run build                             # production build (must exit 0)
node tools/validate-data.mjs              # data-integrity gate: answers ≤100 chars, 4 questions/lesson, no duplicate ids, no kind-keys, prerequisites + modules resolve (must exit 0)
node --experimental-vm-modules tools/check-audit2.mjs  # jsdom DOM assertions: skip link, simpleExplanation, project wiring, import UI (must exit 0, 9/9)
node tools/verify-extraction.mjs          # extraction vs the v12 bundle
node tools/test-graph-parser.mjs          # 152 parser tests (P0-1)
node tools/test-worker-c-fixes.mjs        # 23 P1-3/P1-4/D1 tests
node tools/p1-1-test/check-imports.mjs   # 29-lesson import table (P1-1)
node tools/p1-1-test/check-static.mjs    # 33 loader/lifecycle checks
node tools/pyodide-e2e-audit2.mjs        # real-Pyodide 0.27.7 end-to-end, 12 cases (needs network on a cold cache; log: tools/pyodide-e2e-audit2.log)
bash tools/verify-fixes.sh                # 16-check harness vs dist/
```

The jsdom render harness lives at
`~/workspace/tools/jsdom-render/vmrender.mjs`:

```sh
node --experimental-vm-modules vmrender.mjs <pages-dir> /Muse-pymath \
  '["/","/python","/mathematics","/ml","/lessons/<slug>","/math-lab","/python-lab","/projects","/progress","/settings"]'
```

(The only expected noise in passing runs is jsdom's unimplemented
`Window.scrollTo()` and, on `/python-lab`, the unimplemented canvas
`getContext()` — both are jsdom limitations, not app errors.)

## Honest limits

- Live-browser behaviour is NOT verified in this environment: Monaco
  editing, real Pyodide package loads in a real browser and the 29-lesson
  runner check, Graph Lab interaction, 404 deep-link boot in a real
  browser, dark-mode rendering, and the 60 s package-load allowance by
  measurement. These need the main agent's live-browser check before
  deployment. (The worker's Pyodide flow itself IS verified outside the
  browser: `tools/pyodide-e2e-audit2.mjs` runs the 12-case flow against
  real Pyodide 0.27.7 in Node, 12/12 PASS — see the fix-pass section.)
- The entry script in `dist/index.html` still uses an absolute asset URL
  (`/Muse-pymath/assets/…`) — Vite's HTML handling, not the
  `renderBuiltUrl` setting (which makes JS chunk and worker URLs relative).
  A build is portable to another base only by rebuilding with a different
  `PYMATH_BASE`, as the fix plan documents.
- Owner-to-confirm items (plan values used, not blocked on): the 7-lesson
  graphing allowlist, the 4 OOP CTA lessons and their target, all Punjabi
  strings added by the fixes, the 60 s package-load allowance, the
  TensorFlow honest-note wording. Full list in `RECONSTRUCTION-REPORT.md`.

## Reports

- `RECONSTRUCTION-REPORT.md` — what was reconstructed, verification
  counts, build status with exact commands and exit codes, P0/P1 status per
  item, harness results, honest limits, owner-confirmation list.
- `work-audit2-wA.md` — second-audit triage (Worker A): per-item verdicts
  with file + quoted-code/test evidence, the three fixes, the CI data
  validator, exact commands with exit codes, and honest limits.
- `work-audit2-wB.md` — second-audit triage (Worker B): items 4, 6 (second
  half), 8, the Seaborn census correction, the loader/stderr fixes.
- `REVIEW-audit2.md` — independent review of both workers: READY.
- `VERIFICATION-audit2-fact-source.md` — fact-and-source verification:
  SOURCES FAIL (scoped to defects D1–D5, all closed by the fix-pass).
- `work-audit2-fixpass.md` — fix-pass: every verifier defect (D1–D5) and
  polish item, file + quoted old/new, and verification results.
- `tools/pyodide-e2e-audit2.mjs` + `tools/pyodide-e2e-audit2.log` —
  real-Pyodide 0.27.7 end-to-end runner and its 12/12 PASS log.
- `EXTRACTION-REPORT.md`, `SCAFFOLD-REPORT.md`, `REVIEW-phase1.md`,
  `VERIFICATION-phase1.md` — Phase 1 evidence.
- `~/workspace/your_files/pymath-audit-fix-2026-12-02/` — the audit
  verification, P0/P1 fix plans, P2/P3 outlines and the original harness.
- `~/workspace/your_files/pymath-master/` — Master Instructions inspection
  and Phase A plan (Phase A is implemented AFTER this reconstruction, in
  this source — not in this task).
