# PyMath Academy — Source Reconstruction Report (Option A)

Rebuilt a clean TypeScript + React + Vite source repository from the live
v12 bundle and applied the P0/P1 audit fixes in source. Five agents
(coordinator + 2 extraction/scaffold workers + 3 fix workers + independent
reviewer + dedicated fact-and-source verifier) following the Superpowers
workflow. Both verifiers passed: **independent reviewer READY, 0 defects;
fact-and-source verifier SOURCES PASS, 0 FAIL items.**

- Source repo: `~/workspace/your_files/pymath-source/` (also the pushed
  branch, see below)
- Live site (unchanged): https://ishadarinag3-png.github.io/Muse-pymath/,
  `main` branch, commit `7e41b673` (v11+v12 bundle, sha `acd09272…`)
- Branch for this source: **`source-reconstruction`** (new branch — not
  `main`, not the live site; commit sha recorded in the delivery handover)
- Dates: 2026-12-02. Environment: Node v24.22.1, npm 10.9.4, npm registry
  reachable (unlike the Legal Academy case, a real build works here).

## 1. What was reconstructed

A complete source repo from the live v12 bundle (which had no source tree —
every lesson lived inside the minified bundle):

- `package.json` — React 19.3.1, react-router-dom 7.18.6, KaTeX 0.16.47,
  monaco-editor 0.52.2, Vite 7.3.8, TypeScript 5.9.3 (+ lockfile).
- `vite.config.ts` — base from one build-time parameter `PYMATH_BASE`
  (default `/Muse-pymath/`), `renderBuiltUrl` relative, `write404Plugin`
  generating `404.html` on every build.
- `src/` — 13 routes (same set and order as the bundle), Home, course
  pages, Lesson page, Roadmap, Practice, My Progress, Settings, Dashboard,
  all 19 MathLab tools + Graph Lab, PythonLab with Pyodide worker, Projects
  Workshop, Monaco editor, `py-math-academy.v1` storage provider.
- `src/data/` — all lesson data as clean TypeScript (NOT minified, NOT
  hand-patched): `lessons-math.ts`, `lessons-python.ts`, `lessons-ml.ts`,
  `modules.ts`, `projects.ts`, `types.ts`.
- `tools/` — reproducible extractor, extraction verifier, parser tests,
  P1-1 import-table tests, Worker C fix tests, adapted 16-check harness.

Behaviour preserved exactly: same routes, same storage key
(`py-math-academy.v1`) and schema (so existing learners' data survives),
same lesson content. No new lessons, no Phase A features, no P2/P3 work.

## 2. Extraction verification (counts)

Recomputed independently by the fact-and-source verifier with its own
loader (not just the extractor's own script):

| Count | Bundle (v12) | Source | Match |
| --- | --- | --- | --- |
| Lessons total | 160 | 160 | ✓ |
| Maths / Python / ML | 72 / 62 / 26 | 72 / 62 / 26 | ✓ |
| Minutes total | 2,472 | 2,472 | ✓ |
| Questions total | 640 (229 guided / 229 independent / 182 assessment) | 640 | ✓ |
| Modules | 67 (20 / 41 / 6) | 67 | ✓ |
| Projects | 2 | 2 | ✓ |
| Duplicate lesson ids | 0 | 0 | ✓ |
| `visual` / `equation` / `furtherReading` / `simpleExplanation` | 92 / 31 / 15 / 23 | same | ✓ |
| `code` present | 160/160 | 160/160 | ✓ |

- `node tools/verify-extraction.mjs` — **ALL CHECKS PASSED** (8 count
  checks, 10/10 spot-checks, leaf audit, 4 referential checks,
  `node --check` on all 5 data files). Deep value comparison: **0
  unexpected diffs**; the only 5 diffs are the plan-mandated note edits
  (§4), recorded as an exact-string allowlist in the script so a future
  real drift is not hidden inside an always-red check.
- Byte-level: a fresh extraction from the bundle to a scratch dir is
  byte-identical to `lessons-math.ts`, `modules.ts`, `projects.ts`;
  `lessons-ml.ts` differs only by the 3 TF notes, `lessons-python.ts`
  only by the csv-data note.
- Extractor is deterministic: re-runs are byte-identical (sha256-verified).

## 3. Build status (exact commands, exit codes)

All run in `~/workspace/your_files/pymath-source/`:

| Command | Result |
| --- | --- |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, ~14 s, `dist/` 6.0 MB / 18 assets |
| `npm run build` (reviewer, own outDir `/tmp/review-dist`) | exit 0, 14.81 s; chunk hashes identical to `dist/` (deterministic rebuild) |
| Clean-room check (`/tmp/pymath-clean`, fresh `npm install`, `npm run build`) | exit 0 both steps (Phase 1 reviewer) |
| `PYMATH_BASE=/ npx vite build --outDir dist-root` | exit 0, 13.87 s (root-served build) |

jsdom harness (`~/workspace/tools/jsdom-render/vmrender.mjs`):

| Run | Result |
| --- | --- |
| Pages build, 20 routes (/, /python, /mathematics, /ml, 6 lesson deep links incl. ml-cnn and python-csv-data, /math-lab, /math-lab?operation=graphing, /python-lab, both project lab URLs, /projects, /progress, /settings, /roadmap, /practice) | **20/20 PASS** |
| Root build, 6 routes | **6/6 PASS** |
| Reviewer, 11 required routes + 6 targeted extras + href checks | **11/11, 6/6 PASS**; trig-ratios renders `/Muse-pymath/math-lab?operation=graphing`; parity vs live bundle confirmed (no regression) |

Only noise in passing runs: jsdom's unimplemented `Window.scrollTo()` and,
on `/python-lab`, unimplemented canvas `getContext()` — both jsdom limits,
not app errors.

## 4. P0/P1 fix status per item

| Item | Fix | Evidence | Status |
| --- | --- | --- | --- |
| P0-1 | Unsafe `new Function()` graph parser → strict recursive-descent parser (`src/lib/graphParser.ts`); stable error codes, same exported shape | `node tools/test-graph-parser.mjs` **152/152, exit 0** (6 attack payloads bare + comma-wrapped → `invalid`, zero side effects; 24 legitimate inputs exact); `new Function` 0 and `eval(` 0 in all of `src/` | Done |
| P0-3 | Base from one build-time parameter (`PYMATH_BASE` → Vite `base` → `import.meta.env.BASE_URL` router basename); `404.html` generated every build | Pages build jsdom 20/20 under `/Muse-pymath/`; root build jsdom 6/6 under `/`; `dist/404.html` `<base href="/Muse-pymath/">`, `dist-root/404.html` `<base href="/">`; built index chunk contains `Muse-pymath` exactly once (router basename); root build 0 occurrences | Done |
| P1-1 | `loadPackagesFromImports` before exec (`src/workers/pyodideWorker.ts:186`); 29-lesson import table; TensorFlow NOT in Pyodide — honest-note disclosure, no fake fix | `node tools/p1-1-test/check-imports.mjs` **ALL PASSED, exit 0** — 29/29 exact; census numpy 8, pandas 8, sklearn 14, scipy 1, matplotlib 6, seaborn 2, PIL 1, sqlite3 1, tensorflow 3; 26/29 loadable, 3 TF-blocked (`ml-cnn`, `ml-neural-networks`, `ml-rnn-lstm`); `check-static.mjs` **33/33 PASS** | Done; live Pyodide run pending (see §6) |
| P1-2 | Warm Pyodide worker reused across runs (fresh namespace per run; terminate only on Stop/timeout/unmount); 60 s package-load / 30 s load / 8 s execution timers | Source-level review: `run()` reuses `workerRef.current`, `new Worker` only when none exists, `onmessage` re-attached every run, result branch keeps worker | Done; live warm Run pending (see §6) |
| P1-3 | Single shared `PROJECTS` array (`src/lib/catalog.ts`) drives Workshop, Lab starter select and My Progress; quiz-oop-project wired everywhere; OOP CTAs on 4 lessons | `node tools/test-worker-c-fixes.mjs` **23/23, exit 0**; `PROJECTS.map` in all 3 consumers; jsdom: /progress renders "Interactive quiz with OOP", /projects renders both titles, Lab select offers both projects | Done |
| P1-4 | Import Progress in Settings, validated through the existing sanitizer (`sanitizeState()` + `looksLikeProgressData()`); export untouched | Harness 06a/06b PASS; 23/23 Worker C tests incl. malformed answers, drafts >16,000 chars, shape guard | Done |
| P1-5 | Graph Lab linking allowlist (7 lessons) + four distinct EN/PA error strings (`GRAPH_ERROR_MESSAGES`) | Harness 07/08 PASS (4/4 English errors, 4 distinct Punjabi strings paired); jsdom: trig-ratios renders `/Muse-pymath/math-lab?operation=graphing` | Done; Graph Lab interaction pending (see §6) |
| D1 (Phase 1 reviewer) | Sanitizer edge cases: drops invalid answer entries, drops over-long drafts, keeps all-invalid lesson as `answers[id] = {}` | 23/23 Worker C tests; fact verifier compared `sanitizeState` clause-by-clause against bundle `dx()` — matches | Done |
| D2 (Phase 1 reviewer) | `PROJECTS` export now used as the shared array | `PROJECTS.map` in all 3 consumers | Done |
| D3 (Phase 1 reviewer) | Absolute asset URLs in rebuilt `index.html` | JS chunk/worker URLs now relative (`renderBuiltUrl`); the HTML entry script is still absolute — Vite HTML behaviour, documented in `vite.config.ts` (see §6) | Done (with documented limit) |
| D4 (Phase 1 reviewer) | README stale `__mock.ts` mention | Removed; full README written | Done |

### Lesson-data edits (the ONLY ones the plans allow)

The plans explicitly permit exactly four lesson-text changes
(`FIX-PLANS-P0-P1.md` line 946); all four are applied, character-for-
character against the plan, and verified by both verifiers:

1. TensorFlow honest note added as the 4th `codeNotes` entry of `ml-cnn`,
   `ml-neural-networks`, `ml-rnn-lstm` (EN + PA draft from the plan).
   The same note is ALSO hardcoded in the Lab Hint panel
   (`PythonLab.tsx:557–565`) because the panel renders only
   `codeNotes[0]` — a deliberate duplicate; the comment there says to
   edit both copies together.
2. `python-csv-data` `codeNotes[0]` updated (EN + PA) for the warm-worker
   file-system behaviour (file survives across runs until Stop/refresh).

No other lesson content differs from the bundle anywhere (byte-diff over
all 160 lessons).

### Defects found and fixed during integration (coordinator)

1. **Double-comma syntax error** in the coordinator's own TF-note append
   (the last `codeNotes` entry already ended with a trailing comma):
   `tsc` failed with 3 errors (TS2322, `undefined` array elements); fixed
   by removing the 3 extra commas; `tsc` exit 0 after.
2. **`write404Plugin` hardcoded `dist`**: a root test build
   (`--outDir dist-root`) overwrote the Pages build's `dist/404.html`
   with `<base href="/">`. Fixed to use the resolved `config.build.outDir`;
   both builds re-run and verified (Pages `/Muse-pymath/`, root `/`).
3. **`vite.config.ts` comment overstated `renderBuiltUrl`**: it claimed
   `index.html` asset URLs become relative; the real build emits an
   absolute entry `src`. Comment corrected to the truth (JS chunk/worker
   URLs relative; entry script absolute; portable to another base only by
   rebuilding — as the plan documents).

## 5. Harness results

Adapted harness `tools/verify-fixes.sh` (adapted for the source build:
source-level BASE_URL confirmation for check 04, index-chunk fallback for
06a, `pyodideWorker-*.js` chunk resolution) run against `dist/`:

**11 PASS / 4 FAIL / 1 MANUAL** (baseline on the unfixed bundle was
1 PASS / 15 FAIL). Identical tally on the reviewer's independent build.

- PASS: 01, 02 (P0-1), 03 (P1-1), 04 (P0-3), 05a (P1-3 Lab select), 06a,
  06b (P1-4), 07, 08 (P1-5), 10, 11.
- FAIL 05b (P1-3 Progress): **check-shape artifact, not a defect** — the
  check looks for literal `PROJECTS.map` after `s("Projects","Projects")`
  in the minified index chunk; neither literal survives the source
  build's minification. Verified PASS by jsdom: `/progress` renders
  "Interactive quiz with OOP" and `/projects` renders both project titles.
- FAIL 09 (CSP), 12 (service worker/manifest), 13 (SVG theme fills):
  **P2/P3 items, explicitly out of scope** for this task (outlines exist,
  no work done).
- MANUAL 14 (P1-2 warm worker): the harness heuristic cannot recognise
  the reuse guard in the minified source build. Resolved at source level
  by the independent reviewer (read `PythonLab.tsx:225–276`); a live
  warm Run in a real browser is still the definitive check (see §6).

## 6. Honest limits — NOT verified in this environment

Do not claim these; they need the main agent's live-browser check before
any deployment:

- Real Pyodide package loads and the 29-lesson runner check (26 pass /
  3 TF `ModuleNotFoundError` expected); warm second-run behaviour and
  timing; the 60 s package-load allowance by measurement (heaviest first
  load is `ml-setup`).
- Monaco editing in a real browser; Graph Lab interaction and the four
  distinct Punjabi error strings rendering live.
- 404 deep-link boot/refresh in a real browser under `/Muse-pymath/`.
- Dark-mode rendering (incl. the 92 SVGs with `#ffffff` fills — P2-3,
  out of scope).
- First-load timing.
- The plan's `python-csv-data` behaviour change is real and disclosed:
  under the warm worker a file written in run 1 survives into run 2
  (until Stop/timeout/refresh); the updated code note says so.

Other documented limits:

- The entry script in `dist/index.html` is absolute
  (`/Muse-pymath/assets/…`); a build is portable to another base only by
  rebuilding with a different `PYMATH_BASE` (plan Route 1, documented).
- `fill="#ffffff"` count is 230 in the source build vs 138 in the bundle
  (source stores SVGs unescaped; bundle double-escapes) — P2-3, out of
  scope.
- On corrupt stored JSON, source `loadStoredState` returns
  `storageAvailable: false` (storage-unavailable banner), while the
  bundle's `dx()` catch returns defaults without touching that flag —
  edge-case-only behavioural difference; schema/key unaffected.

## 7. Owner-confirmation list (plan values used, not blocked on)

1. **Graphing allowlist — 7 lessons** (`trig-graphs-identities`,
   `trig-graphs-identities-2`, `trig-ratios`, `trig-sine-cosine-rules`,
   `second-derivatives-turning-points`, `quadratic-formula-discriminant`,
   `polynomial-basics`). The plan lists 6; the 7th
   (`trig-graphs-identities`) was added per the plan's own pre-patch-scan
   instruction (§P1-5(b)). The fact verifier's own scan found 3 other
   arguably-graphable `flow` lessons with no recorded decision:
   `normal-distribution-gaussian`, `least-squares-fitting-line`,
   `gradient-descent-one-variable` — owner to judge.
2. **OOP CTA lessons — 4** (`python-classes-objects`,
   `python-inheritance`, `python-inheritance-2`, `python-oop-example`).
   The plan names all 4 as "the full OOP sequence" with an owner choice
   to reduce to the 2 prose-mentioning lessons. Target is the lab deep
   link (`/python-lab?project=quiz-oop-project`); the CSV button it was
   modelled on links to `/projects` instead — the two project buttons
   therefore behave differently (lab vs workshop), which is
   bundle-correct but the owner should be aware.
3. **All Punjabi strings added by the fixes** (manual-translation rule):
   four Graph Lab error strings, the TensorFlow honest note, the csv-data
   note, the OOP CTA label, the Import Progress strings, the new Lab
   footer. All are plan drafts; the OOP CTA Punjabi and the graph-error
   Punjabi are marked draft in-file.
4. **60 s package-load allowance** (`PACKAGE_LOAD_TIMEOUT_MS`) — starting
   value only; confirm by measuring the heaviest first load (`ml-setup`).
   While packages load the status line shows "Running…" (the 8 s timer
   only starts on `started`).
5. **TensorFlow honest-note wording** (EN as in the plan; PA draft).
6. **"7 places where the audit's fix did not fit"** — the plan file's
   summary table lists 6 rows; the 7th is plausibly the CSV-button
   `F`-identification error the Phase 1 verifier found (plan said the
   CSV button links to the lab; it actually links to `/projects`). The
   source implements the correct `/projects` target. Brief-vs-plan count
   mismatch only.

## 8. What was NOT done (scope, kept literally)

- No Phase A (Master Instructions) implementation — it follows in this
  source after reconstruction, as a separate task.
- No P2/P3 fixes (CSP, service worker/manifest, SVG theme variables,
  lazy-loading, file viewer, comment stripping, CI gates, progress
  visibility) — outlines exist in `FIX-OUTLINE-P2-P3.md`.
- No new lessons, no content changes beyond the 4 plan-specified notes,
  no push to `main`, no live-site change.
- The `dist/` and `dist-root/` build outputs are local verification
  artifacts only; they are git-ignored and NOT part of the pushed branch
  (the branch carries source + lockfile + reports + tools only: 67 files,
  ~7.7 MB).

## 9. Verification summary

- Independent reviewer: **READY, 0 defects** (re-ran tsc, own-outDir
  build, extraction, parser 152/152, import table 29/29, static 33/33,
  Worker C tests 23/23, harness 11/4/1 on two builds, jsdom 21 renders).
- Fact-and-source verifier: **SOURCES PASS, 0 FAIL items** (all counts
  recomputed from the bundle, byte-diff over all 160 lessons, import
  table, note strings character-for-character, routes, storage key/schema
  vs bundle offsets).
- Coordinator: tsc exit 0, build exit 0, jsdom 20/20 + 6/6, harness
  11/4/1, extraction ALL CHECKS PASSED.

## 10. Next steps (for the parent agent / owner)

1. Spot-check this report against the repo.
2. User decision: deploy this source to the live site or keep the v12
   bundle live. (The branch push needs the user's approval-card tap;
   approvals time out quickly — ask them to tap promptly.)
3. Live-browser verification before any deployment: Monaco editing, real
   Pyodide runs (incl. the 29-lesson check and warm second run), Graph
   Lab interaction, 404 deep-link boot, dark mode.
4. Owner confirmations (§7) — especially the graphing allowlist and the
   4-vs-2 OOP CTA choice.
5. Phase A (Master Instructions) implementation in this source — separate
   task, needs the still-open Master decisions (backend vs static,
   chapter = module?, navigation restructure, AI assistance).
