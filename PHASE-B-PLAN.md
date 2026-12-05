# PyMath Academy — Phase B Plan: Auto-save + Exact-position Restore

**Date:** 2026-12-04 · **Status:** PLAN — written by the Phase B coordinator from the Master Instructions inspection + Phase A plan/report. Implementation workers build to this plan, test-first.
**Scope (literal):** auto-save of learner position + exact-position restore ONLY. Everything else (Phases C–G) is explicitly out of scope.
**Companion documents:** `~/workspace/your_files/pymath-master/INSPECTION-REPORT.md` (§3, §14), `~/workspace/your_files/pymath-master/PHASE-A-PLAN.md`, `~/workspace/your_files/pymath-source/PHASE-A-REPORT.md`.
**Source:** `~/workspace/your_files/pymath-source/` (clean TS+React+Vite, branch `source-reconstruction`, last pushed `69210588`). Live site main is at `4d1e586e` (Graph Lab deploy). Both heads confirmed via the sync records — see `PHASE-B-PUSH-PREP.md` §1. Rollback target remains `ee67a3f` (see §7).

## 1. The gap Phase B closes (evidence)

- Nothing is stored beyond the bare lesson id (`state.last`). No section, no reading/scroll position, no last-completed exercise, no unfinished-work pointer, no last-activity time (INSPECTION-REPORT §3).
- Navigation actively resets scroll: `Layout.tsx` scrolls to top on every route change without a hash (`window.scrollTo(0, 0)`); the only position behaviour is the `#practice` deep link (LessonPage scrolls the Practice section into view).
- A half-typed exercise answer is local React state and is discarded on leaving the lesson (out of scope for Phase B — position only, not draft answers; exercise drafts are Phase F territory).
- Cross-device resume is **NOT FEASIBLE** statically (no auth/backend) and is explicitly out of scope.
- Auto-save of *state* already exists (every state change is written immediately). Phase B's "auto-save" is specifically about **position**: the reading position is saved automatically as the learner scrolls/works, with no manual save step.

## 2. Design decisions (coordinator's, recorded as defaults — never present as user-confirmed)

1. **Stay static** (no backend). **Chapter = module.** No nav restructure. AI deferred. CDN Pyodide. Open mastery. Punjabi strings draft-marked.
2. **Position model** — one new field in the same localStorage key `py-math-academy.v1`:
   ```ts
   positions: Record<string, { section: string; y: number; at: number }>
   ```
   - `section`: stable section id where the learner stopped (see §3).
   - `y`: `window.scrollY` at save time (absolute scroll offset).
   - `at`: `Date.now()` — last-activity timestamp for this lesson.
   - No new key, no new storage technology. Per-browser, per-origin — position does **not** follow the learner to another device (same honest limit as all Phase A state).
3. **Sanitization (the Phase A D-A1 lesson, do not repeat it):** adding `positions: {}` to `DEFAULT_STATE` alone is NOT sufficient. `sanitizeState` must gain an explicit `positions:` entry in its returned object: keep only known lesson ids (`LESSON_MAP.has(id)`), keep an entry only if `section` is a non-empty string, `y` is a finite number ≥ 0 (else 0), `at` is a finite number (else 0); absent/non-object → `{}`. `PROGRESS_KEYS` gains `"completed"`-style treatment: add `"positions"` so import-guard + whole-state export include it.
4. **Section ids** — add stable `id`s to the lesson sections in `LessonPage.tsx` (render order, confirmed by reading the file: `simple` renders first — `LessonPage.tsx:602` `id="simple"` precedes `:607` `id="learn"`; `SECTION_IDS` `:88-98` is `[simple, learn, …]`): `simple` (In simple words, when rendered), `learn` (What you'll learn), `understand` (Understand the idea), `worked` (Worked example), `try-python` (Try the idea in Python), `practice` (already exists — keep it), `assessment`, `connection-ai` (Connection to AI), `revision` (Revision summary). The saved `section` is the id of the section whose top is nearest above the viewport midpoint at save time; `top` (lesson header, before the first section) when nothing is above the midpoint. If a stored section id no longer exists, restore still uses the stored `y` (position is approximate but harmless).
5. **Auto-save triggers** — all automatic, no manual step:
   - (a) **Scroll, throttled:** while scrolling, save at most once per **1000 ms**, plus a trailing save when scrolling stops. Never write localStorage on every scroll event.
   - (b) **Section change:** when the nearest section above the viewport midpoint changes, it goes through the same throttled writer as (a) — no separate immediate write; the throttle governs.
   - (c) **Leaving:** on lesson unmount / route change / `pagehide` / `visibilitychange` to hidden — flush the latest position immediately.
   - All saves go through the existing provider `update()` (whole-state write, same as every other state change). No new storage mechanism.
6. **Restore rules** (LessonPage mount, after content renders):
   - URL has a hash → **hash wins** (existing `#practice` behaviour untouched).
   - Else a saved position exists for this lesson → scroll to it: `window.scrollTo(0, clamp(y, 0, maxScroll))`, `behavior: "auto"` (instant — never smooth on restore; respects reduced motion by not animating). Run once per mount (e.g. in a mount effect after a `requestAnimationFrame` so KaTeX/layout has settled; in jsdom, immediate is fine).
   - Else no saved position → top (existing behaviour).
   - Restore must not fight the user: after the one mount-time restore, later scrolling is the learner's own and gets auto-saved.
   - **Layout coordination:** `Layout.tsx`'s route-change effect keeps moving keyboard focus to `#main-content` with `preventScroll: true` (audit-2 item 4d — focus behaviour unchanged), but it must **skip `scrollTo(0, 0)`** when the route is `/lessons/:id` AND a saved position exists for that lesson (it can read state via `useAcademy` and the lesson id from the pathname). For all other routes, and for lessons with no saved position, it scrolls to top exactly as today.
7. **Reset clears position:** `resetLesson` also deletes `positions[lessonId]`. Un-marking "Completed" does NOT clear position — only reset does. Other lessons' positions are untouched by a reset.
8. **Dashboard "where you stopped":** the Continue Learning hero already targets `state.last`. Phase B adds the stopped position to it: show the section name the learner stopped in plus the last-activity date (e.g. "Stopped in Worked example · 3 Dec" — section via `label()`, date via `new Date(at)` short date). Keep it to the Continue area only; do NOT add position display to Progress-page rows in Phase B.
9. **Storage failure:** if `storageAvailable` is false, position saving silently doesn't happen (same as all other state); the existing banner already covers it. No new failure UI.
10. **No new routes, no nav changes, no lesson content changes, no parser / values-table / Pyodide changes, mastery rule untouched, Phase A behaviour untouched.**

## 3. Files that change (implementation surface — ownership to avoid edit conflicts)

| File | Change | Owner |
|---|---|---|
| `src/data/types.ts` | `AcademyState` gains `positions: Record<string, { section: string; y: number; at: number }>` (+ a `LessonPosition` type). | Worker A |
| `src/lib/progress.tsx` | `DEFAULT_STATE` gains `positions: {}`; `sanitizeState` gains explicit `positions:` entry (§2.3); `PROGRESS_KEYS` gains `"positions"`; new helpers `recordPosition(state, lessonId, section, y, at)` (returns a patch for `update()`), `positionFor(state, lessonId)`; `resetLesson` deletes `positions[lessonId]`. | Worker A |
| `src/lib/position.ts` | NEW (optional, only if Worker A finds a home is needed for pure helpers, e.g. `nearestSectionId` DOM helper or the throttle) — if created, Worker A owns it; Worker B must not create a second one. | Worker A |
| `tools/test-phase-b-state.mjs` | NEW — state tests for the position model (sanitize/migration, recordPosition, reset clears position, export includes positions). Follows the `test-phase-a-state.mjs` esbuild-bundle pattern. | Worker A |
| `src/components/LessonPage.tsx` | Stable section `id`s (§2.4); scroll listener + throttle + section tracking + flush on unmount/pagehide/visibilitychange (uses Worker A's `recordPosition` via `update()`); restore-on-mount effect (§2.6); per-lesson reset already calls `resetLesson` (no change needed beyond A's). | Worker B |
| `src/components/Layout.tsx` | Route-change effect skips `scrollTo(0,0)` for a lesson route with a saved position (§2.6); focus move unchanged. | Worker B |
| `src/components/Dashboard.tsx` | Continue hero shows stopped section + last-activity date for `state.last` (§2.8). | Worker B |
| `tools/test-phase-b-jsdom.mjs` | NEW — jsdom checks for restore/auto-save (builds with `PYMATH_BASE=/`, serves like GitHub Pages, executes the real bundle, seeds localStorage, simulates scroll, reloads). Follows `test-phase-a-jsdom.mjs`. Read that file FIRST — note how it handles jsdom's unimplemented `scrollTo` (stub it the same way; do not claim a pass for scrolling jsdom cannot do). | Worker B |
| `src/styles/index.css` | Only if a new style is genuinely needed for the dashboard stopped-position line; reuse existing classes otherwise. | Worker B (only if needed) |

**No other files change.** In particular: no `src/data/*` (lesson content byte-identical), no `graphParser.ts`, no `MathLab.tsx`, no `PythonLab.tsx`, no `CoursePage.tsx` / `Roadmap.tsx` / `ProgressPage.tsx` / `SettingsPage.tsx`.

## 4. Test-first discipline

- Write the **failing** tests first (state tests + jsdom tests), run them against the unfixed source, confirm they fail for the right reason (no `positions` field, no restore), then implement until green. Record the failing-before / passing-after runs with exact commands and exit codes.
- Re-run, do not trust earlier runs: Phase A state tests 44/44 (`tools/test-phase-a-state.mjs`), reset-fix jsdom 116/116, `tools/test-worker-c-fixes.mjs`, `tools/validate-data.mjs`, `tools/verify-extraction.mjs` (with explicit `--bundle` — the source dir is a symlink, the script's default relative bundle path resolves wrongly), `npx tsc --noEmit --strict`, `npm run build`.
- New Punjabi strings: via `label(en, pa)`, hand-written, marked `// DRAFT Punjabi — owner to confirm` (Phase A convention).

## 5. Acceptance criteria (the gate for Phase C)

Every criterion must pass in **jsdom first**, then in a **live browser** (cloud browser, Environment 1 — the main agent's job after deployment). No criterion is passed on code reading alone. A criterion that cannot be tested is marked NOT VERIFIED, not passed.

| # | Criterion | Test |
|---|---|---|
| B1 | Fresh learner, no saved position → lesson opens at top (scrollY 0); Continue behaves exactly as before. | jsdom: load a lesson deep link with empty localStorage; assert scrollY 0. Live: same, fresh profile. |
| B2 | Scrolling a lesson auto-saves position (section + y + timestamp) with NO manual action; the state persists in localStorage under the same key; no write storm — throttled to at most one position write per 1000 ms while scrolling, plus a trailing/leaving flush (assert total `setItem` call count over a 30-event scroll burst + 1.8 s settle is ≤ 8). | jsdom: simulate scroll events, assert `positions[lessonId]` in localStorage + call-count bound. Live: scroll, reload, assert position kept (via B3). |
| B3 | Leaving a lesson mid-way and returning (via Continue, course page, roadmap, or direct link) restores the exact position: scrollY within ±40 px of the saved value, and the stopped section is the saved one. Survives a page reload; browser-restart persistence is LIVE-ONLY. | jsdom: scroll to a known point, navigate away, return, assert scrollY within tolerance + section. Live: same + close/reopen tab. |
| B4 | URL hash wins over saved position: opening `lessons/<id>#practice` goes to the Practice section, not the saved position. | jsdom + live: saved position exists, open with `#practice`, assert Practice section in view. |
| B5 | Resetting a lesson clears its saved position; returning to it opens at top; other lessons' positions untouched. | jsdom + live: reset one lesson with a saved position, assert `positions` entry gone + top on return + another lesson's entry intact. |
| B6 | Dashboard Continue shows where the learner stopped: section name + last-activity date for the last lesson. | jsdom: seed a position, load `/`, assert the stopped section + date render. Live: same. |
| B7 | Existing learner data preserved: a stored v1 state (no `positions` field, with `completed` present) loads with `positions: {}` and all old fields intact; export JSON includes `positions`. | jsdom: seed a real pre-Phase-B state snapshot, load, assert all old fields intact + `positions: {}`; trigger export, assert JSON contains `"positions"` (B7 block in `tools/test-phase-b-jsdom.mjs`). |
| B8 | No regression: `tsc` exit 0; `npm run build` exit 0; Phase A state tests 44/44, reset-fix jsdom 116/116 all green on re-run; extraction/counts unchanged (160 lessons / 67 modules / 640 questions / 2,472 min); Phase A behaviours (Mark as completed, Mastered, dashboard counts, per-lesson reset) all still pass in jsdom. | Exact commands + exit codes, re-run. Live: spot-check one lesson deep link + dashboard. |
| B9 | All new UI strings bilingual (EN + Punjabi, hand-written, draft-marked); restore does not steal keyboard focus (after restore, focus is where Layout puts it — `#main-content` — and scrollY is at the saved position). | Code check for `label(en, pa)` on every new string + jsdom render; live keyboard Tab walkthrough is live-only. |

**Pass bar:** all of B1–B9 pass in jsdom **and** live (except B3's restart part and B9's keyboard walkthrough, which are live-only by nature). Any failure is reported with evidence and fixed before the phase is called complete; a failed live check blocks the push. Pushes need the user's approval (approval card), as with all previous versions.

## 6. Rollout (for Worker C, after reviewer + fact-source verifier pass)

1. Implement in the source tree (never edit the live bundle in place); `tsc` + build after every step.
2. jsdom verification (B1–B9 except live-only parts); independent reviewer re-check (READY, 0 defects); fact-and-source verifier (SOURCES PASS).
3. Push source → `source-reconstruction` (all changed source files + reports); rebuild `dist`; push main in THREE split pushes — M1 main bundle + small/medium assets (15 files, 3,684,646 bytes ≈ 3.68 MB), M2 Monaco bundle (3 files, 2,535,112 bytes ≈ 2.54 MB), M3 entry points LAST (`index.html`/`404.html`/`manifest.json`/`favicon.svg`/`.nojekyll`, 5 files, 2,730 bytes ≈ 2.7 KB); append the sync record after each push (`.tmp-*` then atomic replace). Payload limit: ~6.1 MB fails HTTP 413, ~4.24 MB works — `dist/` excluding PNGs measured 6,222,488 bytes, so a single all-assets push would exceed both limits. If a restart kills a push, CHECK what landed before retrying; never re-push blindly. PNG files are NOT in any push (text-only snapshot tool) — they are already on main from commit `ee67a3f`; do not re-add them. (Source: `PHASE-B-PUSH-PREP.md` §1 for the confirmed heads — main `4d1e586e`, source `69210588` — and §4 for the measured `dist/` size and the M1/M2/M3 split; re-verify asset hashes from a fresh `dist/` at push time per that report's §4.3.)
4. Hand back to the main agent with the live checklist (see §7). On fail: fix, re-verify, do not push.

## 7. Live-verification checklist (for the main agent — after deployment)

- [ ] Leave a lesson mid-way (scroll well down, e.g. into Worked example) and return via Continue / course page / direct link — lands at the exact position, not the top.
- [ ] Auto-save survives reload; and survives closing/reopening the tab.
- [ ] Dashboard Continue shows the stopped section + date.
- [ ] `#practice` deep link still goes to Practice, ignoring the saved position.
- [ ] Reset a lesson → returns to top on next visit; other lessons keep their positions.
- [ ] Mark as completed / Mastered / dashboard counts / per-lesson reset still work as before (Phase A regression spot-check).
- [ ] Homepage and one lesson page show no regression.
- [ ] If anything fails: restore `ee67a3f` by pushing the known-good pages copy back to `main`, and report.
