# PyMath Academy — Phase A Independent Review

**Reviewer role:** independent reviewer — no implementation edits made.
**Plan:** `~/workspace/your_files/pymath-master/PHASE-A-PLAN.md` (§9, criteria A1–A9, is the checklist).
**Source under review:** `~/workspace/your_files/pymath-source/` (reconstructed source; see `RECONSTRUCTION-REPORT.md`).
**Date:** 2026-12-02.

## §0 Baseline (pre-implementation, recorded before any worker files arrived)

All checks below were run by the reviewer directly against the unmodified reconstructed source.

### §0.1 No `completed` field exists in the state model — CONFIRMED

- `grep -rn "completed" src/lib/progress.tsx src/data/types.ts` → **no matches (exit 1)**.
- `AcademyState` (`src/data/types.ts`) has exactly these fields: `ui, reading, theme, last, started, bookmarked, answers, drafts, coding, projects`. No `completed`.
- `DEFAULT_STATE` and `sanitizeState()` (`src/lib/progress.tsx`) list the same ten fields; neither mentions `completed`. The loader therefore cannot round-trip a `completed` field today, and a stored v1 state has nowhere for manual completion marks to live.
- The only occurrences of the word "completed" in `src/` are unrelated: lesson-content prose in `src/data/lessons-*.ts` (e.g. "Decode the completed file…"), `ProjectsWorkshop.tsx` ("Project completed"), and the Dashboard mastery counts (§0.2). None is a lesson-completion state field.

### §0.2 Dashboard "Lessons completed" counts mastered lessons only (conflation defect) — CONFIRMED

- `src/components/Dashboard.tsx:68`: `const completed = LESSONS.filter((lesson) => masteryCount(state, lesson.id) === 2).length;` — this mastery-only count is rendered at line 179 as `label("Lessons completed", "ਪੂਰੇ ਪਾਠ")`.
- Same pattern in `CourseCard` (`Dashboard.tsx:25`): per-course progress bar value is the mastery count.
- "Overall progress" (`Dashboard.tsx:201`) is derived from the same mastery count.
- There is no separate "Lessons mastered" metric on the Dashboard, and no chapter metric at all. A learner who has opened lessons but mastered none therefore sees 0 "Lessons completed" even though the plan's model would call opened lessons "In progress", and a mastered lesson is indistinguishable from a manually completed one. This is exactly the defect Phase A §3 is specified to fix.

### §0.3 No Phase A UI exists yet — CONFIRMED

- `grep -rn "Mark as\|Reset progress\|Chapters" src/components/ src/lib/` → **no matches**.
- No "Mark as completed" button, no "Completed ✓" toggle, no per-lesson reset control, no "Chapters" section on the Progress page (`src/components/ProgressPage.tsx` has only "Lessons mastered" + per-lesson list + Bookmarks + "Lesson assessment results").
- `src/components/SettingsPage.tsx:185-192` — the "Clear local data?" warning reads only: "This removes your current progress, saved code, bookmarks and preferences from this browser." / "ਇਸ ਨਾਲ ਇਸ Browser ਤੋਂ ਮੌਜੂਦਾ ਤਰੱਕੀ, ਸੰਭਾਲੇ ਕੋਡ, ਬੁੱਕਮਾਰਕ ਅਤੇ ਪਸੰਦਾਂ ਮਿਟ ਜਾਣਗੀਆਂ।" — it does **not** name manually completed marks (the plan §5 Settings change).
- Mastery rule as found (for the §(f) re-check): `masteryCount` / `isMastered` in `src/lib/progress.tsx:241-253` — assessment questions 2 and 3 both correct (`Ea==2`); LessonPage Assessment pill "Lesson mastered" / "n of 2" unchanged baseline.

### §0.4 TypeScript baseline — PASS (exit 0)

- `npx tsc --noEmit --strict` in `~/workspace/your_files/pymath-source/` → **exit 0**, no errors. (Node v24.22.1.)

### §0.5 Lesson-data baseline (for the §(e) byte-diff re-check)

- `node tools/validate-data.mjs` → **ALL CHECKS PASSED** (160 lessons, exactly 4 questions each, 160 unique ids, 67 modules, all prerequisites/modules resolve).
- sha256 of the pre-Phase-A data/state files (recorded for byte-diffing after implementation):
  - `src/data/lessons-math.ts` `dff6fe58945ebbf8a89e7ab48bab16f9631227fc2ef2d1da3ed837b6f6d38c0a`
  - `src/data/lessons-ml.ts` `45a13c711ea3eb8d2ec83ae7776f916bc23e78d9e8f4f02cc7f6fed0fbe2e639`
  - `src/data/lessons-python.ts` `110595844bbdafb7efe780eed40e31a4bc5aeef5f9a620275cebc7e7d321aff2`
  - `src/data/modules.ts` `0016147e0b8e2fdd518e28f5373a278dffb433b72b18e78c3a809cfb891dc89d`
  - `src/data/projects.ts` `da3e81499ff16b8d26e907d4cd37071f8003aef5f14410007f97518cb4f63975`
  - `src/data/types.ts` `f1e72ec882969557121833e2ad8f53750e09e23f2c7df2311282671871281544`
  - `src/lib/progress.tsx` `6a1b0781f2e3c8024bc4c5e738a39d3905d027d020bb818f3de67a6d9d0b04b7`
  - `src/components/Dashboard.tsx` `1e5137d8d8a72845caa245f13f74efe5ff9b9483b1b11bc4bdfb47013e4532e4`
  - `src/components/ProgressPage.tsx` `15d327bc22f85fa44a8b70fc3d04bc6b7374a31a3a231d805d44181f0b27c16b`
  - `src/components/LessonPage.tsx` `dc75694ac2f2f4d394ec8246d03972ae359abe7cd06689712debcc5933c51c3f`
- **Correction (coordinator follow-up, 2026-12-02 20:27 IST — verified by the reviewer):** the v12 bundle DOES exist at `~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` (2,910,382 bytes). The baseline ENOENT was a symlink path-resolution quirk: `~/workspace/your_files/pymath-source` is a symlink into the goals tree, so Node resolved the script's default relative `--bundle` path into the goals tree where no `pymath-v12` dir exists. Re-run by the reviewer with the explicit flag — `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` — **exit 0, RESULT: ALL CHECKS PASSED** (8 count checks, 10/10 spot-checks, leaf audit, 4 referential checks, `node --check` on all 5 data files). The extraction-verifier leg IS usable for the §(e) post-implementation check with that flag; no NOT VERIFIED caveat remains on it.

### §0.6 Baseline status

Baseline work complete, including the corrected extraction-verifier run (§0.5). **Awaiting the coordinator's follow-up naming the implemented files** before starting the review work (a)–(j) and the A1–A9 verdict. No implementation edits made; nothing pushed.

Note (coordinator-reported, not yet reviewer-verified): Worker A (state layer) is reported complete — 44/44 state tests, 23/23 Worker C tests, tsc exit 0. I will re-run all of these myself in the review round. Workers B and C still running.

---

## §1 Review (implementation round — all checks re-run by the reviewer)

Implemented files (per coordinator handover, verified present): `src/data/types.ts`, `src/lib/progress.tsx`, `src/components/LessonPage.tsx`, `CoursePage.tsx`, `LessonList.tsx`, `Roadmap.tsx`, `ProgressPage.tsx`, `Dashboard.tsx`, `SettingsPage.tsx`, `src/styles/index.css`, `tools/test-phase-a-state.mjs`, `tools/test-phase-a-jsdom.mjs`, plus reports `work-phase-a-wA.md`, `work-phase-a-wB.md`, `work-phase-a-wC.md`. No worker claim was taken on trust; every number below is from a run I executed myself.

### §1.1 Commands re-run (exit codes observed by the reviewer)

| Check | Command | Result |
|---|---|---|
| (a) Typecheck | `npx tsc --noEmit --strict` | **exit 0** |
| (b) Build | `npm run build` | **exit 0** (13.89 s; `dist/` rebuilt) |
| (c) State tests | `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL, exit 0** |
| (c) Worker C tests (regression) | `node tools/test-worker-c-fixes.mjs` | **23 PASS / 0 FAIL, exit 0** |
| (c) jsdom tests | `node tools/test-phase-a-jsdom.mjs` | **47 PASS / 0 FAIL, exit 0** (builds `dist-phase-a-test` with `PYMATH_BASE=/`) |
| (d) jsdom renders | `node --experimental-vm-modules ~/workspace/tools/jsdom-render/vmrender.mjs <dist> /Muse-pymath/ '["/","/python","/mathematics","/ml","/lessons/python-conditions","/lessons/normal-distribution-gaussian","/lessons/ml-landscape","/progress","/practice","/settings","/math-lab?operation=graphing","/roadmap"]'` | **12/12 PASS**; only noise is jsdom's unimplemented `Window.scrollTo()`, a known jsdom limit |
| (e) Extraction verifier | `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | **exit 0, ALL CHECKS PASSED** |
| (e) Data validation | `node tools/validate-data.mjs` | **ALL CHECKS PASSED** |
| (e) Byte-diff `src/data/*` vs §0.5 sha256 | `sha256sum src/data/*.ts` | **Identical for all 5 files** (lessons-math, lessons-ml, lessons-python, modules, projects); only `src/data/types.ts` differs, as expected (the `completed: string[]` field). Lesson counts unchanged: 160 lessons / 2,472 min / 640 questions / 67 modules |
| (i) Regression harness | `bash tools/verify-fixes.sh` | **11 PASS / 4 FAIL / 1 MANUAL — identical tally to the reconstruction baseline** (same 05b check-shape artifact; FAIL 09/12/13 are the out-of-scope P2/P3 items; MANUAL 14 is the warm-worker item) |

### §1.2 Acceptance criteria A1–A9 (plan §9)

- **A1 PASS (jsdom).** Fresh learner: jsdom test asserts course-page chapter pill "Not started" and dashboard "Chapters completed 0 / 67" + "Chapters remaining 67".
- **A2 PASS under §3 (see §1.4, question 1).** Opening a lesson marks the *lesson* "In progress" (roadmap pill asserted) and does not mark it Completed; its chapter stays "Not started" until a lesson is Completed or Mastered — the §3 definition.
- **A3 PASS in jsdom; browser-restart leg NOT VERIFIED (live-only).** Click → `localStorage.completed` contains the id → reload still "Completed ✓" (jsdom test). Persistence across a real browser restart needs the live-browser check.
- **A4 PASS (jsdom).** Completing both lessons of `control-flow` → chapter pill "Completed" + green `CircleCheck` checkmark on the course page, dashboard "Chapters completed" increments.
- **A5 FAIL — see defect D1.** Dashboard split passes (completed 2/160 vs mastered 1/160 with one manual + one mastered lesson; chapter counts "Completed 2 / 2 · Mastered 1 / 2"; Progress-page rows show Mastered vs Completed correctly via `lessonStatus`, mastered-wins). But on the **lesson page itself** a mastered lesson's completion button displays "Completed ✓" instead of "Mastered", and the button's toggle misbehaves for mastered lessons (D1). A5's display rule ("Mastered lessons ... display as 'Mastered', not 'Completed'") is therefore violated on the lesson page.
- **A6 PASS (jsdom).** Per-lesson reset (lesson page and Progress page) returns the lesson to Not started: completed mark cleared, answers cleared, id removed from `started`, `last` cleared when it pointed there; other lessons untouched. The `skipNextRecordStarted` guard is in-scope and necessary — without it the mount effect would immediately re-record the lesson as started and the reset could never stick while staying on the page.
- **A7 PASS.** A real v1 state (no `completed` field) loads via `sanitizeState` with `completed: []` and all old fields intact (`started`, `bookmarked`, `answers`, `drafts`, `last`, `ui`, `theme`, `coding`, `projects`) — state test (a) and jsdom A7. Export JSON includes `completed` (state test (h) + jsdom A7 blob capture). Settings "Clear local data?" warning now names manually completed marks (SettingsPage.tsx:193).
- **A8 PASS in jsdom; live spot-check NOT VERIFIED.** tsc 0, build 0, vmrender 12/12, counts unchanged (§1.1), 404 base tag intact (verify-fixes check 04 PASS). Live spot-check needs the live browser.
- **A9 PASS in jsdom; live keyboard walkthrough NOT VERIFIED (live-only).** Every new string goes through `label(en, pa)` (verified by grep over all touched components — no English-only new string found); the Punjabi is hand-written, idiomatic and consistent with existing app vocabulary ("ਪੂਰਾ ਹੋਇਆ", "ਜਾਰੀ ਹੈ", "ਸ਼ੁਰੂ ਨਹੀਂ ਹੋਇਆ", "ਅਧਿਆਇ", "ਪਕੜ", "ਮੁੜ ਸੈੱਟ ਕਰੋ"); new strings are marked "DRAFT — owner to confirm", the same convention as the reconstruction. New controls are native `<button type="button">` elements and the stylesheet carries `:focus-visible{outline:3px solid var(--accent);outline-offset:3px}`. A live Tab walkthrough of the button still needs the live browser.

### §1.3 Other review legs (a)–(j)

- **(f) Mastery rule untouched — VERIFIED.** `masteryCount` / `isMastered` in `src/lib/progress.tsx` are byte-identical in logic to the §0 baseline (assessment questions 2 and 3 both correct); the LessonPage Assessment pill is unchanged (`LessonPage.tsx:253` "Lesson mastered", `:265` "Answer both questions correctly to mark this lesson mastered."). CourseCard progress bars still use the mastery count, per plan §5 ("course cards ... unchanged").
- **(g) Loader migration — VERIFIED.** `sanitizeState` gains `completed: asStringArray(raw.completed).filter((id) => LESSON_MAP.has(id))` (progress.tsx:164); `DEFAULT_STATE` gains `completed: []`; `PROGRESS_KEYS` gains `"completed"`. A seeded real v1 state loads with `completed: []` and all old fields intact (§1.2 A7).
- **(h) Bilingual — VERIFIED in jsdom; see O3.** All new UI strings bilingual via `label(en,pa)`; no machine-translation signs found.
- **(i) No unrelated changes — VERIFIED (with O4).** `grep -rln "Phase A" src/` lists exactly the 10 expected source files; no route, nav, theme, font or language changes; no Phase B–G work; no P2/P3 work. The `isNonDefault()` addition (`state.completed.length > 0`, SettingsPage.tsx:15) is in-scope and correct — without it, importing over completion-only progress would silently overwrite it without the replace-confirmation dialog. `src/styles/index.css` gained only the 4 Phase A additions (`.chapter-status`, `.chapter-row`, `.has-reset`, chapter-row comment block).
- **(j) Export + Settings warning — VERIFIED.** Export serialises the whole state so `completed` is included (state test (h), jsdom A7); Settings warning names completed marks (§1.2 A7).

### §1.4 Coordinator questions — answered

1. **A2 plan discrepancy — CONFIRMED: §3 is normative, the implementation is correct.** Plan §3 defines chapter status explicitly: "Not started — no lesson in the module is Completed or Mastered" / "In progress — at least one lesson is Completed or Mastered, but not all". Plan §9 A2's parenthetical "(and its chapter 'In progress')" contradicts that definition (and would make A4's chapter logic incoherent). §3 is the model definition; A2's parenthetical is a plan error. The jsdom test documents this exact conflict in its own comment (lines 333–336) and asserts the §3 behaviour. A2 therefore passes on its substantive requirement (lesson In progress, not Completed). No code change needed; the plan should be corrected at the §9 A2 parenthetical when Phase B planning starts.
2. **Dashboard "Overall progress" and hero CTA threshold — CONFIRMED as consistent with the plan's intent, not defects.** Both now follow the completed-or-mastered count instead of mastered-only (Dashboard.tsx: `completed === LESSONS.length` gates the "Review lessons" label; "Overall progress" is `completed / 160`). The plan §5 does not explicitly specify either, but neither breaks any A-criterion, and the alternative would mislabel the new state space the plan itself creates: with the split, "all completed but not all mastered" is a real, distinguishable state, and showing "Continue learning" / a mastered-only percentage there would under-report the learner's progress. The Continue Learning *target* logic (`nextLesson`, first unmastered) is unchanged, per §7. Recorded here so the owner can overrule if a mastered-only reading was intended.

### §1.5 Defects

#### D1 — Lesson-page "Mark as completed" button conflates derived completion with the manual mark: for a mastered lesson it shows "Completed ✓" / "Mark as not completed" and clicking it does the opposite of its label (or nothing visible)

- **File:** `src/components/LessonPage.tsx:283,376–395`
- **Evidence (reviewer's own jsdom probe, `/tmp/probe-mastered-button.mjs`, against the real built bundle in `dist-phase-a-test`):**
  - Case 1 — lesson mastered via assessment answers only, `completed: []`: button shows `Completed ✓`, `aria-pressed=true`, `aria-label="Mark as not completed"`. After clicking, `stored.completed` becomes `["python-conditions"]` — the click **added** the manual mark, the exact opposite of what its label promises — while the button visibly does nothing (still "Completed ✓").
  - Case 2 — lesson mastered AND manually marked, `completed: ["python-conditions"]`: clicking "Mark as not completed" removes the manual mark (`stored.completed` → `[]`), but the button still shows "Completed ✓" — no visible effect at all. The lesson can never be un-marked from the lesson page in any visible way, even though plan §3's edge case explicitly anticipates un-marking a mastered lesson ("returns it to ... Mastered, if its assessment answers are still 2/2").
- **Root cause:** `LessonPage.tsx:283` derives the button state from `isLessonCompleted(state, lesson.id)` (manual OR mastered), while `onClick` toggles only the manual `completed` array (`toggleCompleted`). The button's pressed/label state and its action therefore disagree whenever the lesson is mastered. Everywhere else the code gets this right: `lessonStatus` (mastered-wins), `LessonList` (`completed && !mastered` for the Completed pill), Roadmap and ProgressPage (both use `lessonStatus`). Only the lesson-page button uses the derived value for a manual-mark control.
- **Plan violated:** A5 ("Mastered lessons ... display as 'Mastered', not 'Completed'" — on the lesson page a mastered lesson displays "Completed ✓"); §5(a) (the button's marked state is the manual mark); §3 edge case (un-marking a mastered lesson must be possible and must return it to Mastered).
- **Exact fix:**
  1. `src/components/LessonPage.tsx:283`: change `const completed = isLessonCompleted(state, lesson.id);` to `const completed = state.completed.includes(lesson.id);` (manual mark only), and remove the now-unused `isLessonCompleted` from the import at line 38. Update the comment at lines 370–372 to note that a mastered-but-not-manually-marked lesson shows "Mark as completed" while its Assessment pill shows "Lesson mastered".
  2. Add a regression test to `tools/test-phase-a-jsdom.mjs` (new check, e.g. A5-lesson-button): seed a mastered-only lesson, load its lesson page, assert the button reads "Mark as completed"; click it, assert it reads "Completed ✓" and `stored.completed` contains the id; click again, assert it reads "Mark as completed" again and `stored.completed` is empty while the Assessment pill still reads "Lesson mastered". (A state-level check that `toggleCompleted` on a mastered lesson only touches the manual list is already implied by (f); the jsdom check is the one that matters.)
  3. Re-run: `npx tsc --noEmit --strict` (exit 0), `node tools/test-phase-a-state.mjs` (44/44), `node tools/test-phase-a-jsdom.mjs` (47/47 + new checks), and the reviewer's probe expectations above.

### §1.6 Observations (not defects)

- **O1/O2:** the two confirmed judgment calls in §1.4(2) — Overall progress and CTA threshold now completed-based. Consistent with the plan's intent; owner may overrule.
- **O3:** All new Punjabi strings are marked "DRAFT — owner to confirm" (same convention as the reconstruction report §7). The strings themselves are idiomatic hand-written Punjabi; owner confirmation is still pending, as before.
- **O4:** `tools/test-phase-a-jsdom.mjs` leaves a `dist-phase-a-test/` build directory in the repo root, and `.gitignore` lists only `dist` / `dist-root`. Clean it up or add it to `.gitignore` before any push; it is a test artifact, not app code.

### §1.7 Not verified (live-browser only — needs the main agent, not a re-check by me)

Per the plan §9 pass bar, these must still pass live before any push, even after D1 is fixed: A3 persistence across a real browser restart; A5 live (one lesson, answer both assessment questions); A8 live spot-check (one lesson deep link + dashboard); A9 live keyboard Tab walkthrough of the Mark-as-completed button. I have no live-browser access in this environment; nothing above should be read as a live pass.

## VERDICT: NOT READY — 1 defect (D1)

Everything else in Phase A passes: tsc 0, build 0, state tests 44/44, jsdom tests 47/47, vmrender 12/12, extraction verifier ALL CHECKS PASSED, lesson data byte-identical, mastery rule untouched, migration lossless, export and Settings warning correct, no unrelated changes, and the A2 plan discrepancy is resolved in favour of §3. But D1 is a real defect in the Phase A control itself — the "Mark as completed" button misleads on every mastered lesson and, in the mastered-only case, performs the opposite of what its label promises — demonstrated empirically against the built bundle, not inferred from code reading. Fix D1 per §1.5 and send it back for a focused re-check; after that, the remaining gate is the live-browser checks in §1.7.

---

## §2 Focused re-check (D1 fix)

**Reviewer role:** independent reviewer — no implementation edits made.
**Date:** 2026-12-02 (same day, after the coordinator's D1 fix).
**Scope:** verify the three fix claims from the coordinator handover, re-run the suite, and re-probe D1 with my own probe against a freshly built bundle. Nothing else was re-reviewed; §1 stands except where noted below.

### §2.1 Fix claim 1 — LessonPage button now uses the manual mark only: VERIFIED

- `src/components/LessonPage.tsx:287`: `const completed = state.completed.includes(lesson.id);` — confirmed by direct read.
- `grep -n "isLessonCompleted" src/components/LessonPage.tsx` → **no matches (exit 1)**: zero remaining uses, and the import at line 38 now reads `import { useAcademy, chapterCounts, masteryCount, resetLesson, toggleCompleted } from "../lib/progress";` — `isLessonCompleted` removed.
- Comment updated: lines 284–288 (above the state line) and lines 370–372 (above the button) both now note the D1 fix — "a mastered-but-not-manually-marked lesson shows 'Mark as completed' here while its Assessment pill shows 'Lesson mastered'".
- Derived value still correctly used where it belongs:
  - `Dashboard.tsx:17,72` — `isLessonCompleted` imported and used for the "Lessons completed" count (manual OR mastered, per plan §5). Unchanged from §1.
  - `LessonList.tsx:4,21` — derived value used for the "Completed" pill, gated by `completed && !mastered` (line 39), so a mastered lesson shows its mastery indicator, not the Completed pill. Unchanged from §1.

### §2.2 Fix claim 2 — new A5-lesson-button regression check: VERIFIED (7 checks)

- `tools/test-phase-a-jsdom.mjs:598–652` — new block after the Worker C A5 block, gated by `runMine("A5-lesson-button")`. Seeds a mastered-only lesson (`python-conditions`, answers 2+3 correct, `completed: []`), asserts button "Mark as completed" + Assessment pill "Lesson mastered", clicks → "Completed ✓" + id in `stored.completed`, clicks again → "Mark as completed" + `stored.completed` empty + pill still "Lesson mastered". The check code matches the handover description exactly.
- Filtered run (reviewer-executed): `node tools/test-phase-a-jsdom.mjs . A5-lesson-button` → **all 7 A5-lesson-button checks PASS** (27 total PASS in that run — the filter only gates the Worker C blocks, so Worker B checks also ran; 0 FAIL, exit 0).

### §2.3 Fix claim 3 — O4 test artifact: PARTLY VERIFIED (see O5)

- `.gitignore` line 8 now lists `dist-phase-a-test` — confirmed by direct read.
- BUT `dist-phase-a-test/` is **present** in the repo root right now (`drwxrws---`, rebuilt 2026-12-02 17:07 by my own test runs). The coordinator's "removed" claim does not hold as observed. Cause, verified: the jsdom test rebuilds that directory on **every** run (`tools/test-phase-a-jsdom.mjs`: `OUT = join(ROOT, "dist-phase-a-test")` + `vite build --outDir dist-phase-a-test`), so the directory can never stay absent after any verification run — including the coordinator's own. The durable half of O4 (the `.gitignore` entry, which is what stops the artifact reaching a push) is done, and this working copy is not itself a git repository (`git status` → "not a git repository"), so the entry is a convention for the eventual repo. Recorded as observation O5, not a defect: §1's O4 asked for cleanup **or** `.gitignore`, and the `.gitignore` half is satisfied.

### §2.4 Commands re-run (exit codes observed by the reviewer)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit --strict` | **exit 0** |
| State tests | `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL, exit 0** |
| jsdom tests | `node tools/test-phase-a-jsdom.mjs` | **54 PASS / 0 FAIL, exit 0** (47 previous + 7 new) |
| jsdom filtered | `node tools/test-phase-a-jsdom.mjs . A5-lesson-button` | **7/7 A5-lesson-button checks PASS** (27 PASS total in that run, 0 FAIL) |
| Worker C regression | `node tools/test-worker-c-fixes.mjs` | **23 PASS / 0 FAIL, exit 0** |
| Data validation | `node tools/validate-data.mjs` | **ALL CHECKS PASSED** |

### §2.5 D1 probe — reviewer's OWN probe, fresh bundle: PASS (17/17)

Probe: `/tmp/probe-d1-recheck.mjs` (written by me for this re-check, not the test file's code). It builds the app fresh with `PYMATH_BASE=/` into `/tmp/probe-dist-d1` (a separate out dir from `dist-phase-a-test`), serves it, and loads `/lessons/python-conditions` in jsdom with seeded localStorage. (Probe debugging note, for the record: my first two probe runs failed on my own harness gaps, not on the app — missing `window.fetch` polyfill, then a `ResizeObserver` polyfill the test harness sets and I had omitted; the page sat at "Loading…" / hit the app's error boundary until both were added. The test file's `loadPage` sets both; the 54/54 run above was never affected.)

- **Case 1 — mastered-only** (`answers` 2+3 correct, `completed: []`): button exists and reads **"Mark as completed"**, `aria-pressed=false`, `aria-label="Mark as completed"`; Assessment pill reads **"Lesson mastered"**. After clicking: button reads **"Completed ✓"**, `stored.completed` = `["python-conditions"]`, pill still "Lesson mastered". (This is the exact case that failed in §1.5 — the click previously added the mark while the label promised to remove it.)
- **Case 2 — mastered AND manually marked** (`completed: ["python-conditions"]`): button reads **"Completed ✓"**, `aria-pressed=true`, `aria-label="Mark as not completed"`. After clicking: button returns to **"Mark as completed"**, `stored.completed` = `[]`, pill still "Lesson mastered", and the assessment answers are untouched (2 and 3 still correct) — i.e. un-marking returns the lesson to Mastered, exactly as plan §3's edge case requires.
- No jsdom errors in either case. **PROBE RESULT: 17 PASS / 0 FAIL.**

### §2.6 No-regression spot-check: VERIFIED

- `sha256sum` of the five lesson-data files vs the §0.5 baseline: **byte-identical for all five** (`lessons-math`, `lessons-ml`, `lessons-python`, `modules`, `projects`). `src/data/types.ts` differs, as expected (the `completed` field from Phase A itself).
- Counts unchanged: 160 lessons / 67 modules / 640 questions (160 × 4) / 2 projects, per `validate-data.mjs` (ALL CHECKS PASSED). Minute total 2,472 min is unchanged by construction — the lesson-data files are byte-identical to baseline, so no minute value can have moved.
- A1–A7 jsdom evidence from §1 still holds: the 54/54 jsdom run covers A1–A7 (47 previous checks unchanged + 7 new), and the Worker C regression is still 23/23. A5 now passes in full: the dashboard split, Progress-page rows and lesson-page button all agree that a mastered lesson displays as "Mastered", not "Completed".

### §2.7 Observations

- **O5 (new, not a defect):** `dist-phase-a-test/` is present in the repo root despite the coordinator's removal claim, because the jsdom test rebuilds it on every run. The `.gitignore` entry (the half of O4 that matters for a push) is in place. Before any push, whoever pushes should confirm the directory is ignored in the real repo (this working copy is not a git repo, so that could not be checked here).
- O1/O2 (Overall progress / CTA threshold, §1.4) and O3 (Punjabi strings DRAFT — owner to confirm) are unchanged by the D1 fix and remain as recorded in §1.

### §2.8 Not verified (live-browser only — needs the main agent, not a re-check by me)

Unchanged from §1.7: A3 persistence across a real browser restart; A5 live (one lesson, answer both assessment questions); A8 live spot-check (one lesson deep link + dashboard); A9 live keyboard Tab walkthrough of the Mark-as-completed button. I have no live-browser access in this environment; nothing in §2 should be read as a live pass. These must still pass live before any push, per the plan §9 pass bar.

## VERDICT (re-check): READY — 0 defects

D1 is fixed and verified independently: the lesson-page button now reflects the manual mark only (source read + zero remaining `isLessonCompleted` uses in `LessonPage.tsx`), the 7-check A5-lesson-button regression passes on its own and inside the full suite, and my own probe against a freshly built bundle confirms both D1 cases — mastered-only shows "Mark as completed" and clicking adds the mark; mastered+marked un-marks visibly and returns the lesson to Mastered with answers intact. Full suite: tsc exit 0, state tests 44/44, jsdom 54/54, Worker C regression 23/23, lesson data byte-identical, counts unchanged. The only open item is O5 (test artifact directory present but gitignored — the `.gitignore` half of O4 is done; the directory is rebuilt by every test run, so its presence is expected after verification). The remaining gate before any push is the live-browser checks in §2.8.
