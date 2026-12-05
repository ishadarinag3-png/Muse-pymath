# PyMath Academy — Phase B Verification Worker 2 Report: scope, defect triage and Phase A preservation

**Date:** 2026-12-04 · **Worker:** W2 (scope, defect triage, Phase A preservation) · **Plan:** `PHASE-B-PLAN.md` (§2, §3, §5 B1–B9) · **Worker A report:** `PHASE-B-WORKER-A-REPORT.md` · **Phase A plan/report:** `~/workspace/your_files/pymath-master/PHASE-A-PLAN.md`, `PHASE-A-REPORT.md`
**Scope (literal):** triage and preservation checks only. The implementation was already done; **nothing was rewritten and no fix was applied** — no Phase B blocker was found (see §1).
**Method note:** every test result below is from a run I executed myself in `~/workspace/your_files/pymath-source/` (commands + exit codes in §6). Two jsdom suites were run from byte-identical copies in `/tmp/w2/` with only the port and build output directory changed (`8904→8905`, `dist-phase-b-test→dist-phase-b-test-w2`; `8903→8906`, `dist-phase-a-test→dist-phase-a-test-w2`), because sibling verification workers were concurrently running the originals on ports 8903/8904 and rebuilding the same `dist-phase-*-test/` directories — my first direct runs collided with theirs (`EADDRINUSE` on 8904; a mid-rebuild `dist-phase-a-test/404.html` ENOENT). The checks themselves are unchanged.

## Verdict (short)

- **Defect triage (§1): NO Phase B blocker.** The premise could not be confirmed: **there is no Worker B report on disk and no two Worker B defects are recorded anywhere** I searched. Stated plainly, not invented — see §1 for the searches and the three pre-existing notes found instead, all triaged as genuine out-of-scope follow-ups, none blocking.
- **Phase A preservation (§2): PASS.** Mark as completed, Mastered, dashboard counts, per-lesson reset, lossless pre-Phase-B migration and export including `positions` all verified by code reading **and** re-runs: Phase A state 44/44, Phase A jsdom 116/116, Phase B state 42/42, `test-worker-c-fixes` 23/23.
- **Bilingual (§3): PASS.** Every new Phase B user-facing string goes through `label(en, pa)` with hand-written Punjabi, draft-marked. One observation (not a failure): the stopped date renders in English format ("3 Dec") in both languages, as the plan's own example shows.
- **Scope (§4): PASS with one flagged file.** 7 files changed per plan §3, plus `tools/test-worker-c-fixes.mjs` (one-line test-expectation update, confirmed Phase B-caused — see §4.2). No lesson content, parser, lab, course/roadmap/progress/settings or CSS changes.
- **B9 focus (§5): PASS in jsdom.** After restore, focus is on `#main-content` and scrollY is at the saved position (33/33 jsdom checks, incl. B3/B9 focus checks). Live keyboard Tab walkthrough remains live-only, as the plan states.

## 1. Defect triage — the two out-of-scope defects Worker B allegedly found

### 1.1 Plain finding: they are not recorded anywhere

- **No Worker B report exists.** There is no `PHASE-B-WORKER-B-REPORT.md` in `~/workspace/your_files/pymath-source/` (nor anywhere under `~/workspace/goals/pymath-academy-clean-source-rebuild/` — `find -L` for `*worker-b*` / `*phase-b-verify*` returned nothing). `PHASE-B-PUSH-PREP.md` §3 independently confirms this: "`PHASE-B-WORKER-B-REPORT.md` — **missing** (Worker B implementation report; expected, not yet written)".
- **Worker A found none either.** `PHASE-B-WORKER-A-REPORT.md` L35–38: "Defects found — **None in my scope**", plus a "Noted, not a defect" about the missing `.git` directory.
- **Searches run (all negative for a second defect):** `grep -rn -E "TODO|FIXME|XXX|HACK|defect|Defect"` over `PHASE-B-PLAN.md`, `PHASE-B-WORKER-A-REPORT.md`, `tools/test-phase-b-jsdom.mjs`, `tools/test-phase-b-state.mjs`, `src/components/LessonPage.tsx`, `src/components/Layout.tsx`, `src/components/Dashboard.tsx`, `src/lib/progress.tsx`, `src/data/types.ts`, `src/styles/index.css`; and `grep -rn "Worker B"` over the Phase B files. The only hit for "defect" in Worker B's files is the one in §1.2(a) below. The jsdom test file records **no** defects — only harness notes (jsdom has no layout, `scrollTo` stubbed, fake 800 px section geometry, L21–43).
- **Therefore I did not invent two defects, and I fixed nothing test-first** — there is no recorded blocker to fix. If the coordinator holds a Worker B defect list from another channel (chat, not disk), it needs to be supplied; on the disk evidence alone the "two defects" premise is **NOT CONFIRMED**.

### 1.2 What *is* recorded in Worker B's files: three pre-existing notes, all non-blockers

| # | Note (file + line) | What it is | Blocker? | Recommended follow-up |
|---|---|---|---|---|
| D-W2-1 | `src/components/LessonPage.tsx` L7–9 (file header comment): breadcrumbs link ML lessons to `/python` (ternary `course === "math" ? "/mathematics" : "/python"`) — "**a known defect, kept as shipped**" | Pre-existing navigation defect in code Worker B touched only to add section ids. It predates Phase B (reconstruction-era comment, "Faithful behaviours reproduced here"). Phase B does not touch breadcrumb routing; a lesson's saved position/restore is unaffected by which course page the breadcrumb points at. | **No — out-of-scope follow-up** | File as a Phase C (navigation) item: ML breadcrumb should point at `/ml`. Do not change in Phase B; changing it now would be an unplanned behaviour change. |
| D-W2-2 | `src/components/LessonPage.tsx` L10–17 (file header comment): the "Build the CSV expense report" button on `python-csv` links to `/projects`, not the lab URL; "the P1-3 plan's claim that it is the lab URL is contradicted by the raw code" — "changing that would be a behaviour change needing owner approval (see OWNER-TO-CONFIRM)" | Pre-existing P1-3 discrepancy note, not a Worker B finding and not a defect Worker B introduced. Nothing in Phase B touches this button or the footer CTAs. | **No — out-of-scope follow-up** | Owner decision (already flagged OWNER-TO-CONFIRM in the comment): confirm whether the CSV button should link to the lab deep link like the OOP quiz CTA (L15–17, L~745). No Phase B action. |
| D-W2-3 | `src/components/LessonPage.tsx` L595–596 (comment above the `simpleExplanation` block): "simpleExplanation (present on 23 Python lessons; **never rendered in the bundle — audit-2 item 7**)" | Stale comment, not a live defect in this source: the block **is** rendered here — `<section … id="simple">` at L602, and it is one of the Phase B stable section ids (`SECTION_IDS`, L80–89) covered by the B2 jsdom check ("lesson page carries the stable section ids", PASS). The audit-2 statement describes the old v12 bundle, not this reconstruction. | **No — not a defect in this source; comment-only** | Correct the comment when the file is next touched (note that the reconstruction renders `simpleExplanation`, unlike the v12 bundle). No code change, no Phase B action. |

No other TODO/FIXME/defect note exists in any Phase B file. **No fix was applied, test-first or otherwise.**

## 2. Phase A preservation

Code references are to the current source; every row was also exercised by a re-run (§6).

| Phase A behaviour | Evidence (code) | Test evidence (re-run by W2) | Result |
|---|---|---|---|
| Mark as completed separate from Mastered | `src/components/LessonPage.tsx` L320: button state is the manual mark only, `state.completed.includes(lesson.id)` (D1 fix comment L314–319); L545: click calls `update(toggleCompleted(state, lesson.id))`; `src/lib/progress.tsx` L365 `toggleCompleted` (manual array only), L291 `masteryCount` (assessment 2/2 only) and L310 `isLessonCompleted` (manual OR mastered, derivation only) unchanged in shape | Phase A state 44/44; Phase A jsdom 116/116 incl. A3 (click → `completed` in localStorage, survives reload) and A5 (18 checks: mastered displays "Mastered", dashboard completed ≠ mastered) | **PASS** |
| Mastered (assessment 2/2 rule untouched) | `progress.tsx` L291–299 `masteryCount` / `isMastered` — question indices 2 and 3, no Phase B edit (no `positions` reference in these functions) | Phase A jsdom A5 checks (18) pass; Phase B state tests do not touch mastery | **PASS** |
| Dashboard counts (completed vs mastered vs chapters) | `src/components/Dashboard.tsx` L92–95: `completed` via `isLessonCompleted`, `mastered` via `masteryCount === 2`, `chaptersCompleted` via `chapterStatus === "completed"` — Phase B added only the stopped-position block (L110–118, L211–219); the count lines are untouched. (CourseCard L26 still uses mastered-only counts — pre-existing Phase A behaviour, "CourseCard bars unchanged (mastered-based)", not a Phase B change.) | Phase A jsdom A1 (8 checks: fresh learner 0/67, 0 completed) and A4/A5 pass; Phase B jsdom B1/B6 pass | **PASS** |
| Per-lesson reset (clears completed + answers + started + `last`, keeps drafts, recomputes chapter) | `progress.tsx` L415 `resetLesson`: clears `completed`, `answers[lessonId]`, `started`, `last` if pointing at the lesson; drafts untouched. Phase B addition only: deletes `positions[lessonId]` **and only when the lesson has one** (L424–432 comment: patch shape unchanged for lessons without a position — this is what keeps the Phase A state tests passing unmodified). `LessonPage.tsx` L773: reset button still calls `update(resetLesson(state, lesson.id))`; the `skipNextRecordStarted` guard (Phase A) is untouched. | Phase A state 44/44 (incl. reset patch-shape checks); Phase A jsdom A6 (96 checks: two-step reset incl. "no re-record while staying on the page", persists across reload); Phase B jsdom B5 (12 checks: reset clears position, other lesson untouched, returns to top) | **PASS** |
| Lossless migration of pre-Phase-B state (no `positions` → `positions: {}`, old fields intact) | `progress.tsx` L72 `DEFAULT_STATE` gains `positions: {}` **and** L186–202 `sanitizeState` has the explicit `positions: sanitizePositions(raw.positions)` entry (L202) with `sanitizePositions` at L166 (known-id + non-empty `section`, `y` finite ≥ 0 else 0, `at` finite else 0, absent/non-object → `{}`); header comment L25–32 states the D-A1 lesson. `src/data/types.ts` L242–247 `LessonPosition`, L274–278 `positions` field with migration comment. | Phase B state 42/42, incl. §(b) "v1 state loads with `positions: {}`" + "v1 old fields intact" (ui/pa, theme, last, started, answers, drafts, coding, projects, completed) | **PASS** |
| Export includes `positions` | `src/components/SettingsPage.tsx` L86: export is whole-state serialisation, `new Blob([JSON.stringify(state, null, 2)])` — no change needed and none made; `progress.tsx` L230 `"positions"` in `PROGRESS_KEYS`, so a positions-only file passes `looksLikeProgressData` | Phase B state 42/42 §(i) "export JSON contains `positions`", "export JSON keeps a valid position", §(j) import-guard checks | **PASS** |
| Un-marking "Completed" does NOT clear position (plan §2.7) | `progress.tsx` L365 `toggleCompleted` touches only `completed`; only `resetLesson` touches `positions` | Covered by construction + B5 jsdom checks (position survives until reset) | **PASS** |

**Deviation: none.** No Phase A behaviour deviated.

### Coverage gaps noted (not failures, for the reviewer/coordinator)

- **B7 in jsdom:** `tools/test-phase-b-jsdom.mjs` covers B1–B6 + B9 only (header L1; check-name census: B1×4, B2×10, B3×7, B4×3, B5×12, B6×3, B9×3 — no B7/B8 checks). B7's migration + export-shape parts are covered at state level (Phase B state §(b)/(i)/(j), re-run 42/42), and Phase A jsdom A7 does click Export in jsdom and assert the JSON contains `"completed"` — but **no jsdom check clicks Export and asserts `"positions"` in the downloaded JSON**. The export path is whole-state serialisation (`SettingsPage.tsx` L86), so this is a test-coverage gap, not a behaviour risk. Suggested follow-up: add one A7-style jsdom check asserting `"positions"` in the captured export.
- **B8 counts in the plan are stale:** the plan (§5 B8) says "Phase A jsdom 54/54" and "reset-fix jsdom 116/116" as if they were two suites. They are one file, `tools/test-phase-a-jsdom.mjs`, which has grown since the Phase A report (54 checks then) to **116 checks** today (check-name census: A1×8, A2×5, A3×6, A4×4, A5×18, A6×96, A7×8 — A8/A9 have no named checks in the file; A8 is the tsc/build/counts re-runs, A9's keyboard walkthrough is live-only). My re-run: **116/116 PASS**. The plan's "54/54" figure should be read as superseded, not as a failure.

## 3. Bilingual — new Phase B user-facing strings

New strings exist only in `src/components/Dashboard.tsx`. `LessonPage.tsx` and `Layout.tsx` introduce **no** new user-facing strings (only section `id`s, effects and comments). Every string below goes through `label(en, pa)` and is hand-written Punjabi (Gurmukhi), draft-marked per the Phase A convention.

| String (EN) | Punjabi (Gurmukhi) | File + line | Draft-marked? |
|---|---|---|---|
| "Top of the lesson" | "ਪਾਠ ਦੀ ਸ਼ੁਰੂਆਤ" | `Dashboard.tsx` L72–83 (`SECTION_LABELS`, `top` entry) | Yes — L73 `// DRAFT Punjabi — owner to confirm` covers the whole table |
| "In simple words" | "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ" | `Dashboard.tsx` L72–83 (`simple`) | Yes — L73 |
| "What you’ll learn" | "ਤੁਸੀਂ ਕੀ ਸਿੱਖੋਗੇ" | `Dashboard.tsx` L72–83 (`learn`) | Yes — L73 |
| "Understand the idea" | "ਵਿਚਾਰ ਸਮਝੋ" | `Dashboard.tsx` L72–83 (`understand`) | Yes — L73 |
| "Worked example" | "ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ" | `Dashboard.tsx` L72–83 (`worked`) | Yes — L73 |
| "Try the idea in Python" | "ਵਿਚਾਰ ਨੂੰ Python ਵਿੱਚ ਅਜ਼ਮਾਓ" | `Dashboard.tsx` L72–83 (`try-python`) | Yes — L73 |
| "Practice" | "ਅਭਿਆਸ" | `Dashboard.tsx` L72–83 (`practice`) | Yes — L73 |
| "Assessment" | "ਮੁਲਾਂਕਣ" | `Dashboard.tsx` L72–83 (`assessment`) | Yes — L73 |
| "Connection to AI" | "AI ਨਾਲ ਸੰਬੰਧ" | `Dashboard.tsx` L72–83 (`connection-ai`) | Yes — L73 |
| "Revision summary" | "ਦੁਹਰਾਈ ਦਾ ਸਾਰ" | `Dashboard.tsx` L72–83 (`revision`) | Yes — L73 |
| "Stopped in" | "ਰੁਕੇ ਹੋਏ" | `Dashboard.tsx` L214 (rendered L211–219 with `label(stoppedSection[0], stoppedSection[1])` at L215) | Yes — L213 `// DRAFT Punjabi — owner to confirm` |

**Checks:** the section-name strings deliberately duplicate the lesson-page heading strings (comment L67–69); an unknown stored section id shows no stopped line rather than a raw id (L115, L211). The B9 jsdom check confirms the Punjabi rendering with `ui: "pa"` ("ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ" renders — PASS, §6). **No English-only or auto-translated new string found.**

**Observation (not a failure):** the stopped date is formatted with `toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })` (`Dashboard.tsx` L116–121), so it reads "3 Dec" in both languages (B6 jsdom check asserts "3 Dec"). This matches the plan's own example (§2.8: "Stopped in Worked example · 3 Dec") and the in-code comment (L110–113: "a short UTC date so it renders the same in every timezone"). A Punjabi-locale date was never specified; flagging only so the owner can confirm the English-format date is acceptable in `pa` UI.

## 4. Scope check — files changed for Phase B

Determined by mtime (2026-12-04, Phase B window) + content inspection. No `.git` directory exists in this working copy, so no diff against the pushed head was possible (same limitation Worker A noted).

### 4.1 Changed, per plan §3 (7 files)

| File | Change | Plan §3 owner |
|---|---|---|
| `src/data/types.ts` (mtime 11:51) | `LessonPosition` (L242–247); `AcademyState.positions` (L274–278) | Worker A |
| `src/lib/progress.tsx` (mtime 11:52) | `DEFAULT_STATE.positions: {}` (L72); `sanitizePositions` (L166); explicit `positions:` in `sanitizeState` (L202); `"positions"` in `PROGRESS_KEYS` (L230); `recordPosition` (L383), `positionFor` (L399); `resetLesson` deletes position (L415) | Worker A |
| `tools/test-phase-b-state.mjs` (mtime 11:52) | NEW — 42 state tests | Worker A |
| `src/components/LessonPage.tsx` (mtime 11:58) | Stable section ids (L80–89 `SECTION_IDS`; `id=` at L602 `simple`, L607 `learn`, L636 `understand`, L674 `worked`, L678 `try-python`, L257 `practice`, L279 `assessment`, L704 `connection-ai`, L707 `revision`); `nearestSectionId` (L100); restore-on-mount effect (L388–408); auto-save effect incl. throttle/trailing/flush (L411+) | Worker B |
| `src/components/Layout.tsx` (mtime 11:58) | Route-change effect skips `scrollTo(0,0)` for a lesson route with a saved position (L177–199); focus move unchanged (L199) | Worker B |
| `src/components/Dashboard.tsx` (mtime 11:58) | `SECTION_LABELS` (L72–83); stopped section + date in Continue hero (L110–118, L211–219) | Worker B |
| `tools/test-phase-b-jsdom.mjs` (mtime 11:57) | NEW — 33 jsdom checks, B1–B6 + B9 | Worker B |

**Not created, per plan:** `src/lib/position.ts` (optional; Worker A: no home needed — `PHASE-B-WORKER-A-REPORT.md` L14). **No new CSS:** `src/styles/index.css` mtime still 2026-12-02; Worker B reused the existing `.muted` class for the stopped line (plan §3 allowed CSS only if needed — it wasn't).

### 4.2 Changed, NOT in plan §3 — one file, confirmed Phase B-caused

| File | Change | Assessment |
|---|---|---|
| `tools/test-worker-c-fixes.mjs` (mtime 2026-12-04 12:02) | Single `positions` reference: L152 `positions: {},` in the expected sanitised-state object of the P1-4 check | **In-scope consequential test update, not scope creep.** The `positions` field did not exist before Worker A created it (11:51–11:52); a pre-Phase-B copy of this file could not have contained L152, and the exact-equality check would fail against the new `sanitizeState` output without it. It changes no app behaviour (test file only). Suite re-run by W2: **23 PASS / 0 FAIL**. **Recommendation: add it to the source push manifest** — `PHASE-B-PUSH-PREP.md` §5 already flags it as "excluded from the manifest pending verification-worker confirmation"; this report is that confirmation (6,290 bytes). |

### 4.3 Confirmed unchanged (mtimes 2026-12-02, no Phase B content)

- `src/data/*` (lesson content byte-identical by mtime; `validate-data` ALL CHECKS PASSED, extraction counts unchanged — see §6).
- `src/lib/graphParser.ts`, `src/components/MathLab.tsx`, `src/components/PythonLab.tsx`.
- `src/components/CoursePage.tsx`, `Roadmap.tsx`, `ProgressPage.tsx`, `SettingsPage.tsx`, `LessonList.tsx`.
- `src/styles/index.css` (see §4.1).
- Build outputs `dist/`, `dist-phase-a-test/`, `dist-phase-b-test/` (plus my `dist-phase-b-test-w2/`, `dist-phase-a-test-w2/`) are regenerated test/build scratch, not source changes.

## 5. Restore-must-not-steal-focus (B9)

Verified by code reading **and** jsdom:

- **Restore never touches focus.** The restore effect (`LessonPage.tsx` L388–408) only calls `window.scrollTo({ top: y, left: 0, behavior: "auto" })` (L403); it contains no `.focus()` call. The only focus call in the lesson page is the pre-existing hash effect (L383, `el?.focus({ preventScroll: true })`), which runs only when the URL has `#practice` — and in that case the restore effect returns early (L395 `if (hash) return`).
- **Layout still owns focus, without moving scroll.** `Layout.tsx` L198–199: when a lesson route has a saved position it skips `scrollTo(0, 0)` and still runs `document.getElementById("main-content")?.focus({ preventScroll: true })`. The `preventScroll: true` is what guarantees the focus move cannot drag the scroll position away from the restored value; the `prevRouteRef` guard (L~190) keeps state-only re-renders from re-running the scroll/focus logic.
- **jsdom evidence (my run, §6):** "B3 restore does not steal keyboard focus (focus stays on #main-content)" PASS; "B9 after restore, keyboard focus is on #main-content (not stolen by restore)" PASS, with scrollY within ±40 px of the saved value in the same check. Live keyboard Tab walkthrough remains live-only per the plan.

## 6. Verification runs (all executed by W2)

All from `~/workspace/your_files/pymath-source/`, 2026-12-04 ~22:54–23:1x IST (exact commands; exit codes as observed — note the shell reports `exit:0` for the pipeline tail, the suites themselves print their own RESULT/exit code).

| Command | Result |
|---|---|
| `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL**, exit 0 |
| `node tools/test-worker-c-fixes.mjs` | **23 PASS / 0 FAIL**, exit 0 |
| `node tools/validate-data.mjs` | ALL CHECKS PASSED, exit 0 |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | ALL CHECKS PASSED, exit 0 (160 lessons / 67 modules / 640 questions / 2,472 min unchanged) |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, built in 13.76 s |
| `node /tmp/w2/test-phase-b-jsdom-w2.mjs ~/workspace/your_files/pymath-source` (port/outdir copy — see method note) | **33 PASS / 0 FAIL**, exit 0 (B1×4, B2×10, B3×7, B4×3, B5×12, B6×3, B9×3) |
| `node /tmp/w2/test-phase-a-jsdom-w2.mjs ~/workspace/your_files/pymath-source` (port/outdir copy) | **116 PASS / 0 FAIL**, exit 0 (A1–A7 incl. A6×96 two-step reset checks) |
| Direct `node tools/test-phase-b-jsdom.mjs` / `node tools/test-phase-a-jsdom.mjs` | **Not usable as W2 evidence** — collided with sibling workers running the same suites (EADDRINUSE on 8904; mid-rebuild `dist-phase-a-test/404.html` ENOENT). Replaced by the identical-check copies above; the originals were not edited. |

**Not verified here (live-only, per plan §5):** B3 browser-restart persistence; B9 keyboard Tab walkthrough; live spot-checks after deployment. No live-browser verification is claimed.

## 7. Open items for the coordinator

1. **The "two Worker B defects" premise is unconfirmed on disk** — no Worker B report exists and no two defects are recorded in the Phase B files, the jsdom test, or code comments (§1). If the coordinator has the list from another channel, supply it; otherwise treat D-W2-1–D-W2-3 above as the complete triage (all non-blockers, all out-of-scope follow-ups).
2. **Add `tools/test-worker-c-fixes.mjs` to the source push manifest** (§4.2) — confirmed Phase B-caused, one-line test-expectation update, 6,290 bytes.
3. **Consider one extra jsdom check** for B7: click Settings Export in jsdom and assert `"positions"` in the captured JSON (§2, coverage gap).
4. **Plan §5 B8 wording is stale** ("Phase A jsdom 54/54") — the file is now 116 checks, all passing (§2).
5. **Owner confirmations outstanding (not blockers):** the 11 draft Punjabi strings (§3, incl. the English-format "3 Dec" date); D-W2-2 CSV-button link decision; D-W2-1 ML breadcrumb (`/ml`) as a Phase C item.
