# PyMath Academy — Phase B Independent Review: Auto-save + Exact-position Restore

**Date:** 2026-12-04 · **Reviewer:** independent reviewer (no code changes made, no installs, no builds for production, no pushes)
**Plan:** `PHASE-B-PLAN.md` (§2 design decisions, §3 file ownership, §5 acceptance criteria B1–B9)
**Reports read:** `PHASE-B-WORKER-A-REPORT.md` (Worker A, state & storage); no separate Worker B report file exists on disk — Worker B's scope was reconstructed from the plan (§2.4–§2.8, §3) and from the code in `src/components/LessonPage.tsx`, `src/components/Layout.tsx`, `src/components/Dashboard.tsx`.
**Phase A baseline read:** `~/workspace/your_files/pymath-master/PHASE-A-PLAN.md`, `PHASE-A-REPORT.md`.

## Verdict: READY — 0 blocking defects

Phase B is complete against the plan in jsdom. All acceptance criteria B1–B9 pass in jsdom except the parts the plan itself marks live-only (B3 browser-restart persistence, B9 keyboard Tab walkthrough, live spot-checks), which are **NOT VERIFIED here** and remain the main agent's live-browser job after deployment. The coordinator may proceed to the push step (subject to the user's push approval, as always).

## 1. Code — verified by reading the code myself

### State layer (`src/data/types.ts`, `src/lib/progress.tsx`)
- `LessonPosition { section: string; y: number; at: number }` and `AcademyState.positions: Record<string, LessonPosition>` present (`types.ts`).
- `DEFAULT_STATE` gains `positions: {}` **and** `sanitizeState` has an explicit `positions:` entry via `sanitizePositions()` (the Phase A D-A1 lesson, applied correctly). Rules match plan §2.3 exactly: known lesson id only (`LESSON_MAP.has(id)`), non-empty string `section`, `y` finite ≥ 0 else 0, `at` finite else 0, extra fields stripped, absent/non-object → `{}`.
- `PROGRESS_KEYS` gains `"positions"` — import guard and whole-state export include it. Export serialises the whole state (`SettingsPage.tsx:85-86`, unchanged), so export JSON contains `"positions"`.
- `recordPosition(state, lessonId, section, y, at)` returns a patch, does not mutate its input, reads no DOM (pure). `positionFor` returns the entry or `undefined`. Both confirmed by state tests including non-mutation checks.
- `resetLesson` deletes `positions[lessonId]` and only that lesson's position; the patch includes `positions` only when the lesson actually has one (keeps the Phase A patch shape unchanged otherwise). Un-marking "Completed" does not clear position — only reset does, as specified.

### Lesson page (`src/components/LessonPage.tsx`)
- All 9 stable section ids present in **render** order: `simple` (renders before `learn` when present — the file's comment records this correctly), `learn`, `understand`, `worked`, `try-python`, `practice` (pre-existing, kept), `assessment`, `connection-ai`, `revision` (an `<h3>` inside the Connection section; `getElementById` works for it).
- `nearestSectionId()`: last section whose top is at or above the viewport midpoint, else `"top"` — matches the plan rule.
- Throttle: at most one write per 1000 ms while scrolling, plus a trailing save when scrolling stops; identical positions are never re-written. Flush on unmount (effect cleanup), `pagehide`, and `visibilitychange` to hidden. All saves go through the provider `update()` with `recordPosition()` — no new storage mechanism.
- Restore-on-mount: runs once per lesson mount (remount per lesson via `key={lesson.id}`), after `requestAnimationFrame`, `window.scrollTo({ top: clamp(y, 0, maxScroll), behavior: "auto" })` — instant, never smooth. A URL hash returns early (hash wins; `#practice` is owned by the existing effect, which scrolls into view and focuses the section). No saved position → no scroll (top, as before). Restore calls no focus API — no focus stealing.
- Per-lesson reset needs no change beyond Worker A's `resetLesson` — correct, none was made.

### Layout (`src/components/Layout.tsx`)
- Route-change effect skips `scrollTo(0, 0)` only when the route is `/lessons/:id` **and** a saved position exists for that lesson (`positionFor(state, lessonId)`). All other routes, and lessons with no saved position, scroll to top exactly as before.
- Focus move unchanged: `#main-content`.focus with `preventScroll: true` still runs in all cases. The `prevRouteRef` guard correctly prevents the effect (which depends on `state`) from re-running scroll/focus logic on state-only re-renders.

### Dashboard (`src/components/Dashboard.tsx`)
- Continue hero shows the stopped section + last-activity date for `state.last` only, only when a position is saved (`"Stopped in Worked example · 3 Dec"` shape; date via `toLocaleDateString("en-GB", …, timeZone: "UTC")`). No position display added to Progress-page rows or anywhere else. Unknown section ids render no stopped line rather than a raw id.

## 2. Tests — re-run by the reviewer (not trusted from the workers)

| Command (from `~/workspace/your_files/pymath-source/`) | Result |
|---|---|
| `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-b-jsdom.mjs` | **33 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-jsdom.mjs` | **116 PASS / 0 FAIL**, exit 0 (see note below) |
| `node tools/test-worker-c-fixes.mjs` | **23 PASS / 0 FAIL**, exit 0 |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0 (built in ~14 s; only the pre-existing chunk-size warning) |
| `node tools/validate-data.mjs` | ALL CHECKS PASSED |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | ALL CHECKS PASSED |

- The Phase B jsdom suite covers B1–B6 and B9 (33 checks): fresh learner at top, throttled auto-save with write bound (≤ 8 setItem over a 30-event burst), restore within ±40 px via deep link / Continue / reload, hash wins, reset clears only that lesson's position, dashboard stopped section + date, Punjabi rendering, focus stays on `#main-content` after restore. The fake-layout geometry is derived from the same DOM rects the implementation reads, so a hardcoded answer cannot pass it.
- The Phase B state suite covers B7 (migration of a pre-Phase-B v1 state with old fields intact, export JSON contains `"positions"`, positions-only payload passes the import guard) plus the full sanitizer matrix (NaN/Infinity/negative/string `y`, non-string/missing `section`, extra fields stripped, non-object payloads).
- **Failing-before record:** Worker A's report records `node tools/test-phase-b-state.mjs` against the unfixed source as **24 FAIL / 2 PASS, then abort with `TypeError: recordPosition is not a function`**. The record exists in the report and the numbers are internally consistent (26 checks ran before the abort, at the point the file first uses the not-yet-existing helper). It was **not** independently re-run — there is no git repository in this working copy to revert against — see O5.
- **Phase A jsdom note:** my first two runs of `test-phase-a-jsdom.mjs` crashed **after 105 PASS / 0 FAIL** with an unhandled `ENOENT` from the harness server streaming `dist-phase-a-test/404.html` (see O2). A third run completed cleanly: **116 PASS / 0 FAIL**, exit 0. The crash is a harness robustness issue under concurrent runs, not a Phase B defect (Phase B touches nothing in that harness or in the Settings/export path, and the crashed runs had zero failing checks).

## 3. Prerequisites — Phase A behaviour preserved
- Phase A jsdom 116/116 covers Mark as completed, Mastered display, dashboard counts (completed vs mastered, chapters 0/67 fresh), per-lesson reset (lesson page + Progress page, two-step, no native confirm), and A7 migration/export — all green on re-run.
- Extraction counts unchanged: `validate-data` and `verify-extraction` both ALL CHECKS PASSED (160 lessons / 67 modules / 640 questions / 2,472 min per the plan's B8).
- `tsc` 0, `npm run build` 0 (see table above).

## 4. Scope — no file outside plan §3 changed
- Files containing Phase B markers: exactly `src/data/types.ts`, `src/lib/progress.tsx`, `src/components/LessonPage.tsx`, `src/components/Layout.tsx`, `src/components/Dashboard.tsx`, `tools/test-phase-b-state.mjs`, `tools/test-phase-b-jsdom.mjs` — all listed in plan §3.
- `src/lib/position.ts` was **not** created (optional in the plan; no helper needed a home). `src/styles/index.css` was **not** changed (Dashboard reuses the existing `.muted` class — allowed, "only if needed").
- No lesson content, parser, values-table, Pyodide, MathLab, PythonLab, CoursePage, Roadmap, ProgressPage or SettingsPage changes; no `src/data/*` content changes (only the `types.ts` shape addition the plan requires); no Phase C work.

## 5. Bilingual
- Every new user-facing string goes through `label(en, pa)` and is hand-written Punjabi (Gurmukhi), draft-marked `// DRAFT Punjabi — owner to confirm`: Dashboard `"Stopped in"` / `"ਰੁਕੇ ਹੋਏ"` and the 10 `SECTION_LABELS` entries, which reuse the exact Punjabi strings already used as the lesson-page section headings (e.g. `"ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ"` for Worked example) — consistent, not auto-translated.
- LessonPage and Layout add no new visible strings (section ids are attributes, not text). No English-only new string found. B9's Punjabi render is jsdom-verified (dashboard shows `ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ` with `ui: "pa"`).
- Minor: the date stays English (`3 Dec`) even in Punjabi UI — see O1.

## 6. Originality
- The position/restore implementation (nearest-section tracking, throttle + trailing save + leaving flush, mount-time restore, Layout skip logic, Dashboard stopped line) is original implementation code written for this phase. No text, figures, diagrams or code copied from any book or other source; no lesson content was reproduced. Nothing in this phase required a source citation.

## Acceptance criteria B1–B9 (jsdom; live parts excluded)
| # | Verdict |
|---|---|
| B1 Fresh learner → top; Continue as before | PASS (jsdom) |
| B2 Throttled auto-save, no write storm (≤ 8 writes / burst) | PASS (jsdom) |
| B3 Restore within ±40 px via Continue / link / reload | PASS (jsdom; browser-restart persistence is LIVE-ONLY — not verified) |
| B4 Hash wins over saved position | PASS (jsdom) |
| B5 Reset clears only that lesson's position; return to top | PASS (jsdom) |
| B6 Dashboard Continue shows stopped section + date | PASS (jsdom) |
| B7 Pre-Phase-B state migrates losslessly; export includes `positions` | PASS (state tests + A7 jsdom) |
| B8 No regression (tsc/build/state/jsdom/extraction) | PASS (see §2 table) |
| B9 Bilingual strings; restore does not steal focus | PASS (jsdom; live keyboard Tab walkthrough is LIVE-ONLY — not verified) |

## Blocking defects
None. **0 defects.**

## Non-blocking observations
- **O1 — Stopped-line date stays English in Punjabi UI.** `Dashboard.tsx` formats the last-activity date with `toLocaleDateString("en-GB", …)`, so in `pa` UI the line reads e.g. `ਰੁਕੇ ਹੋਏ ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ · 3 Dec`. This matches the plan §2.8 example (`"3 Dec"`), so it is plan-conformant; consider a Punjabi-locale date when `ui` is `"pa"` in a later polish pass. Not a gate.
- **O2 — Phase A jsdom harness server crashes on a transiently missing `404.html`.** The static server does `fs.createReadStream(…/404.html)` with no error handler, so an unhandled `ENOENT` kills the whole run if the file disappears mid-run (my first two runs crashed at 105 PASS / 0 FAIL while another agent was running test suites concurrently in the same tree, rebuilding output dirs). Pre-existing harness robustness issue, unrelated to Phase B code. Suggest adding an error handler / 500 fallback to the harness; not a gate.
- **O3 — `pagehide` flush is best-effort.** The leaving flush on full tab close relies on React flushing the provider's save-on-change effect before the page is discarded; the in-app route-change/unmount and `visibilitychange`-to-hidden paths are reliable. Close-tab persistence is already on the live checklist (B3), which is the right place to confirm it.
- **O4 — `recordPosition` stores caller-supplied values unvalidated.** A negative `y` or empty `section` would persist in-session until the next load's sanitizer corrects it. No live path produces such values (the only caller passes `nearestSectionId()` output and `window.scrollY`), so this is defensive-only. Not a gate.
- **O5 — Failing-before not independently re-run.** Worker A's failing-before record (24 FAIL / 2 PASS, abort on missing `recordPosition`) is recorded in their report and consistent, but I did not re-run it because this working copy has no git repository to revert against. The passing-after runs (42/42, 33/33) were re-run by me.

## Live-verification checklist (for the main agent — after deployment, per plan §7)
- [ ] Leave a lesson mid-way and return via Continue / course page / direct link — lands at the exact position, not the top.
- [ ] Auto-save survives reload; and survives closing/reopening the tab.
- [ ] Dashboard Continue shows the stopped section + date.
- [ ] `#practice` deep link still goes to Practice, ignoring the saved position.
- [ ] Reset a lesson → returns to top on next visit; other lessons keep their positions.
- [ ] Mark as completed / Mastered / dashboard counts / per-lesson reset still work as before.
- [ ] Homepage and one lesson page show no regression.
- [ ] If anything fails: restore `ee67a3f` by pushing the known-good pages copy back to `main`, and report.
