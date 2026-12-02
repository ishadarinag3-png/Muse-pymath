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
  `verify-fixes.sh` (the adapted 16-check harness).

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

## Tests

```sh
npx tsc --noEmit --strict                 # typecheck (must exit 0)
npm run build                             # production build (must exit 0)
node tools/verify-extraction.mjs          # extraction vs the v12 bundle
node tools/test-graph-parser.mjs          # 152 parser tests (P0-1)
node tools/test-worker-c-fixes.mjs        # 23 P1-3/P1-4/D1 tests
node tools/p1-1-test/check-imports.mjs   # 29-lesson import table (P1-1)
node tools/p1-1-test/check-static.mjs    # 33 loader/lifecycle checks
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
  editing, real Pyodide package loads and the 29-lesson runner check, Graph
  Lab interaction, 404 deep-link boot in a real browser, dark-mode
  rendering, and the 60 s package-load allowance by measurement. These need
  the main agent's live-browser check before deployment.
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
- `EXTRACTION-REPORT.md`, `SCAFFOLD-REPORT.md`, `REVIEW-phase1.md`,
  `VERIFICATION-phase1.md` — Phase 1 evidence.
- `~/workspace/your_files/pymath-audit-fix-2026-12-02/` — the audit
  verification, P0/P1 fix plans, P2/P3 outlines and the original harness.
- `~/workspace/your_files/pymath-master/` — Master Instructions inspection
  and Phase A plan (Phase A is implemented AFTER this reconstruction, in
  this source — not in this task).
