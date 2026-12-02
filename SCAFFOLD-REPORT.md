# PyMath Academy — Source Reconstruction: Scaffold Report (Worker 2)

Reconstruction of the app shell and all components from the live v12 bundle
(commit `7e41b673`, bundle sha `acd09272…`, 160 lessons, 2,472 min,
640 questions, 67 modules). Faithful port: same behaviour, routes and
storage. **No P0/P1 audit fixes applied** (Phase 2). **Nothing pushed;
the live site was not touched.**

## Versions chosen and why

Resolved (`npm ls --depth=0`, 2026-12-02):

| Package | Version | Why |
|---|---|---|
| react / react-dom | 19.3.1 | Bundle is React 19.x (React 19 APIs in the chunks) |
| react-router-dom | 7.18.6 (exact) | Matches the bundle's `window.__reactRouterVersion="7.18.6"` stamp |
| katex | 0.16.47 (exact) | Matches the bundle's KaTeX version |
| lucide-react | 0.545.0 | Bundle uses lucide icons; every icon used exists in this version |
| monaco-editor | 0.52.2 | Local bundle asset (not CDN), as the bundle ships it |
| vite | 7.3.8 | Build tooling |
| @vitejs/plugin-react | 5.2.0 | React fast-refresh / JSX |
| typescript | 5.9.3 | `tsc --noEmit --strict` |
| @types/react / @types/react-dom | 19.3.3 / 19.3.0 | React 19 types |
| @types/node | 26.6.11 (dev) | Added 2026-12-02: `vite.config.ts` uses `node:fs`/`node:path`/`process`; tsc failed without it |

`npm install` (2026-12-02): exit 0, "added 76 packages in 26s", no warnings.

## Route list (13, bundle order)

`BrowserRouter basename={import.meta.env.BASE_URL}` (Vite `base`,
default `/Muse-pymath/`; override with `PYMATH_BASE`).

| Path | Component | Notes |
|---|---|---|
| `/` (index) | Dashboard | |
| `roadmap` | Roadmap | |
| `mathematics` | CoursePage course="math" | |
| `python` | CoursePage course="python" | |
| `ml` | CoursePage course="ml" | |
| `lessons/:id` | LessonRoute (lazy) | Unknown id → NotFound |
| `math-lab` | MathLab (lazy) | `?operation=` + `?operator=` |
| `python-lab` | PythonLab (lazy) | `?lesson=` / `?project=` |
| `practice` | PracticePage | |
| `projects` | ProjectsWorkshop (lazy) | Both projects inline; no per-project route |
| `progress` | ProgressPage | |
| `settings` | SettingsPage | |
| `*` | NotFound | "Page unavailable" |

Lazy routes use `React.lazy` + `<Suspense fallback={<Loading/>}>`
("Loading…"). One app-level error boundary ("The academy could not
load" + Reload).

## Component inventory (`src/`, 8,520 lines total)

- `main.tsx` — `createRoot`, `StrictMode`, imports `styles/index.css`.
- `App.tsx` — router + provider + boundary (see routes above).
- `components/Layout.tsx` — AppShell: skip link, sidebar (drawer ≤830px,
  Escape closes, Tab trapped, `inert` workspace, auto-close ≥831px),
  11 nav links in 4 groups, brand, topbar (menu / search dialog /
  language select / theme toggle), storage-unavailable banner, `<Outlet/>`.
- `components/Dashboard.tsx`, `CoursePage.tsx`, `Roadmap.tsx`,
  `PracticePage.tsx`, `ProgressPage.tsx`, `SettingsPage.tsx`,
  `NotFound.tsx`, `PageHeader.tsx`, `LessonList.tsx`, `HeroDiagram.tsx`
  (exact hero SVG), `BilingualText.tsx`, `Loading.tsx`,
  `ErrorBoundary.tsx`.
- `components/LessonPage.tsx` — `mathLabOperation` diagram→lab map,
  `Exercise`, `PracticeAssessment`, `LessonReader`, `LessonRoute`.
  Faithful defects kept: ML lessons breadcrumb links to `/python`
  (bundle: `course==="math" ? "/mathematics" : "/python"`); the
  "Build the CSV expense report" button links to `/projects`.
- `components/MathLab.tsx` (2,875 lines) — 19 tools + Graph Lab + shell.
  The shell (`qt`) is URL-param driven: operation and sub-operations
  come from `?operation=`/`?operator=` via `useSearchParams` /
  `setSearchParams`; "Reset values" re-keys the active tool. Tool
  labels are the bundle's `le` labels (Addition, Subtraction, Fractions,
  Fraction calculation, Decimals, Percentages, Ratios, Rates, Integers,
  Powers and roots, Equations, Inequalities, Linear graphs, Graphing,
  Simultaneous equations, Polynomials, Products and factors, Quadratic
  equations, Exponentials and logs).
- `components/math/Diagram.tsx` (1,459 lines) — all `bi` diagram kinds
  + shared subcomponents reused by MathLab.
- `components/math/Equation.tsx` — KaTeX display, ResizeObserver
  overflow → tabIndex, `lang="en"`.
- `components/math/WorkedSteps.tsx` — explanation shown by default.
- `components/MonacoEditor.tsx` — `monaco-editor` package, `?worker`
  editor worker, `vs-dark`, Python only (see note below), `monaco-container`,
  active/error line decorations.
- `components/PythonLab.tsx` (535 lines) — per-run Worker creation +
  termination, 30s load timeout, 8s execution limit, `ready`/`failure`/
  `result`, Run/Stop/Trace/Reset/Save draft/Load draft/Check output/Run
  project tests, trace panel, drafts ≤16,000 chars, starter select with
  all lessons + **only the CSV project** (faithful P1-3 gap).
- `components/ProjectsWorkshop.tsx` — both projects, inline pages.
- `lib/catalog.ts` — aggregates Worker 1's data; `LESSONS` flat order
  math → python → ml (verified by bundle byte position); `lessonUrl`,
  `CSV_PROJECT`, `QUIZ_PROJECT` (narrowed to non-optional with a
  missing-data throw).
- `lib/progress.tsx` — storage + provider (renamed from `progress.ts`:
  the file contains JSX, which a `.ts` file cannot hold — tsc error
  found 2026-12-02).
- `lib/label.ts`, `lib/katex.ts` (KaTeX 0.16.47, display/inline,
  `throwOnError: false`, `trust: false`).
- `lib/graphParser.ts` — isolated Graph Lab parser, faithful `Gp` port
  with the four verbatim error strings. **KNOWN-VULNERABLE
  (`new Function`) — marked in the file; Phase 2 replaces it with the
  safe recursive-descent parser. The isolation is the point.**
- `lib/math.ts` (1,034 lines) — full maths core, plus helpers added
  2026-12-02 for the rewritten lab tools: `RATES_LIMIT` (1000),
  `divideAsFraction`/`scaleProportion` (= bundle `fi`/`N1`),
  `PERCENTAGE_LIMITS` {100, 1000} + `percentageAmount` (= `xt`),
  `RATIO_LIMITS` {20, 5} + `ratioModel` (= `ft`), `EXP_LOG_BASES`
  [2, 3, 4, 0.5] + `EXP_LOG_EXPONENT_LIMIT` (4) + `EXP_LOG_RANGE`
  {0.00390625, 256} + `exponentialValue`/`logarithmValue` (= `dt`/`ut`).
- `workers/pyodideWorker.ts` — exact port of `runtime.worker-C2yNbGSO.js`
  (Pyodide 0.27.7 from `https://cdn.jsdelivr.net/pyodide/v0.27.7/full/`,
  byte-capped stdout/stderr, `run_student` proxy destroyed after the run).
- `styles/index.css` (33,108 B, copied from built
  `index-CEwWzo3x.css`), `styles/math.css` (31,471 B, copied from built
  `Math-BYZTj3zW.css`). **These are copied built styles, not re-authored
  source CSS.** Monaco CSS comes with the monaco package.
- `data/types.ts` — the ONE `src/data/` file owned by Worker 2.
  `data/__mock.ts` — temporary stub, 2 sample lessons, for the
  coordinator to delete at integration. **No other stubs exist**; Worker
  1's `lessons-*.ts`, `modules.ts`, `projects.ts` are untouched
  (generated headers intact, verified 2026-12-02).

## Type fixes (Worker 1's `tsc` findings, 2026-12-02)

The extracted data is verbatim; the types were widened instead:

- (a) `completing-the-square` quadratic diagram carries `method: "square"`
  → `method?: string` added to the quadratic Diagram variant.
- (b–c) `python-variables` binding diagram has NUMERIC `before: 10,
  after: 11` → binding `before`/`after` widened to `string | number`.
- (d) `python-push-notifications` reference has NO `edition` (the only
  one of 160 lessons) → `Reference.edition` made optional.
- Correction: `python-text-files` **DOES** have a full `code` string
  (present on all 160 lessons) — the earlier claim that it has none was
  wrong; the comment in `types.ts` was corrected.

`npx tsc --noEmit --strict` after the fixes: **exit 0, no errors**
(re-run 2026-12-02 after all components were written: exit 0).

## CSV-button finding (P1-3 claim contradicted by raw code)

The Lesson chunk imports `p as F`, and `p` = `cx` = `"/projects"`. The
"Build the CSV expense report" button on `python-csv` links to
`/projects`, NOT to the coding lab. The P1-3 plan's claim that `F` is
the lab URL is contradicted by the raw import/export mapping. The
faithful port links to `/projects`; this is noted in a code comment in
`LessonPage.tsx`.

## Build status

- `npx tsc --noEmit --strict` — **exit 0** (2026-12-02, final run).
- `npm run build` — **exit 0**, built in 16.65s (final run; first build
  27.65s). Output `dist/` (6.0 MB, 18 asset files): `index.html`,
  `404.html` (written by the Vite plugin from built `index.html` with
  `<base href="/Muse-pymath/">` injected after `<head>`), `favicon.svg`,
  `.nojekyll`, assets. Chunks: `index` 2,958 kB (lesson data + KaTeX,
  same scale as the bundle), `MonacoEditor` 2,284 kB, `WorkedSteps`
  303 kB, `MathLab` 67 kB, `PythonLab` 13 kB, `LessonPage` 12 kB.
  Chunk-size warning (>500 kB) is expected: the data and Monaco are
  large by nature; the lazy routes already split Lesson/MathLab/
  PythonLab/Projects out of the main chunk.
- Monaco note: the first build imported the whole `monaco-editor`
  package (102 asset files, 7.7 MB dist, one chunk per language).
  Switched to `editor.api` + the Python contribution only — the bundle
  ships Python only — cutting dist to 6.0 MB / 18 files. tsc + build
  still exit 0 after the change.

## jsdom render results

Harness: `~/workspace/tools/jsdom-render/vmrender.mjs` against built
`dist/`, served as GitHub Pages would (unknown paths → `404.html`).
**The harness needs `node --experimental-vm-modules`** — without the
flag every path fails with `vm.SourceTextModule is not a constructor`
(0/7, harness/environment issue, not an app failure).

- Run 1 (with flag): 7/7 PASS — `/`, `/python`, `/mathematics`, `/ml`,
  `/lessons/first-python-program`, plus two invented slugs
  (`fractions-introduction`, `svm-introduction`) that rendered the
  NotFound page (textLen 5352, identical) — those two only prove the
  app boots and the router 404s.
- Run 2 (real lesson ids): 10/10 PASS — `/lessons/fractions` (11,304
  chars), `/lessons/ml-svms` (20,521), `/lessons/python-variables`
  (10,530), `/math-lab`, `/python-lab`, `/projects`, `/progress`,
  `/settings`, `/roadmap`, `/practice`.
- Run 3 (rewritten tools + projects): 6/6 PASS —
  `/math-lab?operation=graphing`,
  `/math-lab?operation=rates&operator=proportion`,
  `/math-lab?operation=inverse-functions&operator=logarithm`,
  `/python-lab?project=csv-expense-report`,
  `/python-lab?project=quiz-oop-project`, `/lessons/does-not-exist`
  (NotFound, 5352 chars).

Total: **23/23 PASS**. The only reported errors are jsdom limitations,
not app defects: `Window's scrollTo() method` not implemented (the
Layout scrolls to top on route change), and on `/python-lab` only,
`HTMLCanvasElement's getContext()` not implemented (Monaco measures
text with canvas in a real browser; jsdom has no canvas) plus the
resulting `webkitBackingStorePixelRatio` TypeError. The lab still
renders (10,570+ chars) and the plain-textarea fallback is available.
**Live-browser verification of Monaco editing and of a real Pyodide
run is still open** — jsdom cannot run them.

## Corrections made during this session (2026-12-02)

Four MathLab tools were rewritten from the exact beautified bundle
source after the earlier paraphrase proved wrong:

- **Rates** is NOT speed/unit-rate/density. It is unit rate ("Find the
  cost per notebook", defaults 18/4, limit 1000) vs proportion ("Scale
  a recipe", defaults 6/4/10), with `RateTable` + fraction equation +
  truncation note.
- **Percentage** is "Percentage of a whole" (defaults 15/80, limits
  100/1000, `xt` via `formatDecimalUnits(rate*whole, 2)` with trailing
  zeros stripped), not a −10..10 amount.
- **Ratio** is "Compare equivalent ratios" (defaults 8/12/2, limits
  20/5, `ft`: reduced terms + ORIGINAL terms scaled), with three
  `RatioStrip` rows (given / divided / multiplied).
- **Exponentials/logs** is base-selectable [2, 3, 4, 1/2] with exponent
  −4..4 and log inputs 0.00390625..256, an iff-equation display, and a
  "Use the result as the log input" button — not a fixed 2^x/log₂ tool.
- The `le` tool labels were corrected to the bundle's exact strings
  (e.g. "Addition"/"ਜੋੜ", "Equations"/"ਸਮੀਕਰਨ", "Graphing"/"Graph").
- The MathLab shell was rewritten to match `qt`: operation and
  sub-operations are read from the URL on every render (no local
  state), "Reset values" re-keys the tool; PageHeader is "Math
  Laboratory" / "ਗਣਿਤ ਲੈਬ" with the bundle's description.
- `AddSubtractTool` (`vt`) was missing and is now written faithfully
  (plain number inputs, `addSubtract` clamp model, CounterVisual,
  NumberLine, `data-testid="result"`).
- `FractionBars` (`Ga`) validation-message precedence fixed to the
  bundle's (denominator message wins when the denominator is invalid).
- Other fixes: `Equation.tsx` imported `../lib/katex` (wrong depth) →
  `../../lib/katex`; `Layout.tsx` sidebar focus narrowed with an
  `instanceof HTMLElement` check; `CSV_PROJECT`/`QUIZ_PROJECT`
  narrowed to non-optional.

## Storage-schema notes

Single localStorage key **`py-math-academy.v1`**. Defaults:
`{ui:"en", reading:"both", theme:"light", last:"", started:[],
bookmarked:[], answers:{}, drafts:{}, coding:[], projects:[]}`.
The loader sanitizes (unknown `ui`/`reading`/`theme` fall back;
`last`/`started`/`bookmarked`/`coding` filtered to known ids;
`answers` kept only for question indices 0–3 with
`{correct, attempts ≥ 1}`; `drafts` strings ≤16,000 chars for known
ids; `projects` filtered to the two project ids). Save-on-change;
also sets `<html lang>` and `dataset.theme`. Storage failure shows
"Browser storage is unavailable. Changes may be lost when you leave."
Mastery = `answers[id][2]` + `[3]` correct (2/2 = mastered); a lesson
with fewer than 4 questions can never be "mastered" — faithful bundle
behaviour, kept. **Existing learners' data survives: key, shape and
sanitizer rules are unchanged from the bundle.**

## Open items

1. **Live-browser verification** (needs the parent agent's browser):
   Monaco editing, a real Pyodide run + Check output, Graph Lab
   interaction, and the 404 deep-link boot under the real base path.
   jsdom cannot run Monaco/Pyodide.
2. **`src/data/__mock.ts`** — temporary stub; the coordinator deletes
   it at integration. Nothing imports it (verified: no matches).
3. **P0/P1 audit fixes** — explicitly NOT applied; Phase 2. Fix points
   are isolated: `src/lib/graphParser.ts` (vulnerable `new Function`,
   marked) and the per-run Pyodide worker lifecycle in
   `src/components/PythonLab.tsx` (warm worker is a drop-in).
4. **README** — stub only; the coordinator writes the full README.
5. **No push / no live-site change** — deployment decision is the
   owner's (per MEMORY.md, the fixed source goes to a new branch, not
   main, when the user says so).
6. KaTeX CSS is imported from the `Equation` component (loads with the
   main chunk); the bundle loaded it only with lazy chunks — a minor
   loading difference, no visual difference.
7. Monaco uses the package's built-in Python language instead of the
   bundle's small custom Python definition (`python-CLsavE7c.js`);
   behaviour is equivalent for this lab.
