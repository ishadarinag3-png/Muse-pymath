# PyMath Academy — Phase A Fact-and-Source Verification

**Role:** Dedicated fact-and-source verifier (no implementation edits, no Wolfram calls).
**Date:** 2026-12-02.
**Status:** §0 BASELINE written and CORRECTED (see §0.4 correction, 2026-12-02
~20:39 IST). Verification work is PENDING — Worker B is complete (coordinator:
tsc exit 0; shared jsdom file 47 PASS / 0 FAIL) but its file paths have not
yet been sent; Worker C is still running. No verdict yet. Nothing in this file
is a pass/fail on the implementation.

---

## §0 Baseline (pre-implementation, independently recomputed 2026-12-02)

### 0.1 Counts — recomputed from the source data by my own loader

Method: a fresh script (`/tmp/baseline-count.mjs`, Node v24.22.1) that imports
`src/data/lessons-math.ts`, `lessons-python.ts`, `lessons-ml.ts`, `modules.ts`,
`projects.ts` directly and counts — not the extractor's own script, not a
worker's number. Command: `node /tmp/baseline-count.mjs`.

| Count | Recomputed | Plan / reconstruction claim | Match |
| --- | --- | --- | --- |
| Lessons total | **160** | 160 | ✓ |
| Maths / Python / ML | **72 / 62 / 26** | 72 / 62 / 26 | ✓ |
| Minutes total | **2,472** (math 1,086 / python 970 / ML 416) | 2,472 | ✓ |
| Questions total | **640** (guided 229 / independent 229 / assessment 182) | 640 (229 / 229 / 182) | ✓ |
| Modules total | **67** (math 20 / python 41 / ML 6) | 67 (20 / 41 / 6) | ✓ |
| Projects | **2** (`csv-expense-report`, `quiz-oop-project`) | 2 | ✓ |
| Duplicate lesson ids | **0** | 0 | ✓ |
| Modules with 0 lessons | **0**; every lesson's module id is in the catalogue | — | ✓ |

Cross-check: `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js`
run 2026-12-02 in `~/workspace/your_files/pymath-source/` → **RESULT: ALL CHECKS PASSED**,
exit 0 (8 count checks, 10/10 spot-checks, leaf audit, 4 referential checks,
`node --check` on all 5 data files). CORRECTION to my first baseline note: the
script does run — the default bundle path fails only because
`~/workspace/your_files/pymath-source` is a symlink into
`~/workspace/goals/pymath-academy-clean-source-rebuild/files/` and Node
resolves it; the `--bundle` flag (confirmed by the coordinator, who ran it
with the same result) is the correct invocation. Use that flag for the
no-content-change check. My independent recompute above stands on its own and
agrees with the script.

Baseline data-file hashes (for the later before/after byte-compare):
- `src/data/lessons-math.ts` — `dff6fe58945ebbf8a89e7ab48bab16f9631227fc2ef2d1da3ed837b6f6d38c0a`
- `src/data/lessons-ml.ts` — `45a13c711ea3eb8d2ec83ae7776f916bc23e78d9e8f4f02cc7f6fed0fbe2e639`
- `src/data/lessons-python.ts` — `110595844bbdafb7efe780eed40e31a4bc5aeef5f9a620275cebc7e7d321aff2`
- `src/data/modules.ts` — `0016147e0b8e2fdd518e28f5373a278dffb433b72b18e78c3a809cfb891dc89d`
- `src/data/projects.ts` — `da3e81499ff16b8d26e907d4cd37071f8003aef5f14410007f97518cb4f63975`
- `src/data/types.ts` — `f1e72ec882969557121833e2ad8f53750e09e23f2c7df2311282671871281544`
  (recorded AFTER Worker A's write — this is a POST-Worker-A hash, NOT a
  pre-Phase-A hash; see §0.4. Current hash at correction time, 2026-12-02
  ~20:39 IST, is `47ad9c99f9658091fd157c7e981d0e95d61abf994d964745231e1cb86b21e76b`
  — i.e. `types.ts` changed AGAIN after my baseline read, most likely by
  Worker B (lesson/course/roadmap UI, completed before this correction);
  to be confirmed against Worker B's report when its paths arrive. Do NOT
  use either `types.ts` hash as a pre-Phase-A baseline.)
- Combined sha256 of the three lesson files:
  `dd7a517786a92c93a5e2512058269736c0c7fb12ab77eab295f65223cb89987d`
  (also saved in `/tmp/baseline-data-hashes.txt`).
- The five data-file hashes above (lessons-*, modules, projects) were
  re-checked at correction time (~20:39 IST) and are UNCHANGED — Worker A
  did not touch `src/data/*`, so these remain the valid pre-Phase-A
  byte baseline for the no-content-change check.
- `src/lib/progress.tsx` post-Worker-A hash (recorded at correction time):
  `47c2cb45bc52c2998e77302d49610eb4cf0a00db050209401be1f2c7531aa8c1`.
  No pre-Worker-A hash of this file was recorded by this verifier; the true
  pre-Phase-A baseline for it is the independent reviewer's grep (§0.4).

### 0.2 Modules with exactly 2 lessons (A4 test candidates) — recomputed

Exactly **6** modules have 2 lessons each (from my own per-module count):
`control-flow`, `discrete-logic`, `number-theory`, `strings`, `testing`,
`tools`. This is the complete set — the plan (§9, A4) names all six
(`control-flow`, `testing`, `strings`, `tools`, `number-theory`,
`discrete-logic`). 36 modules have exactly 1 lesson; no module has 0.
A4 tests must therefore use one of these six; a 1-lesson module cannot
satisfy A4's "at least 2 lessons" condition.

### 0.3 Pre-Phase-A facts — confirmed from plan, inspection report, AND the source

| Pre-Phase-A fact | Plan source | Inspection source | Source-code confirmation (this repo) |
| --- | --- | --- | --- |
| Dashboard "Lessons completed" = mastered count | PHASE-A-PLAN.md §3 ("'Lessons completed' counts mastered lessons") | INSPECTION-REPORT.md §2, §10, §12 | `src/components/Dashboard.tsx:25`: `const completed = lessons.filter((lesson) => masteryCount(state, lesson.id) === 2).length;` rendered at line 179 as `label("Lessons completed", "ਪੂਰੇ ਪਾਠ")`. Same mastered-only count drives "Overall progress %" (line 201). |
| No chapter level | PHASE-A-PLAN.md §2 ("there is no chapter entity") | INSPECTION-REPORT.md §2 ("no chapter level at all"), §8, §10 | `grep -rni "chapter" src/` hits only lesson prose (book chapters, e.g. "Chapter 6.5 of Mathematics for Machine Learning"). No chapter entity, status, or UI in code. |
| No manual completion | PHASE-A-PLAN.md §3, §5 | INSPECTION-REPORT.md §2 ("`markComplete` occurs 0 times"), §6 part 15 | `grep -rn "markComplete\|Mark as completed" src/` — 0 hits. No "Mark as completed" button, no per-lesson reset control. |
| No `completed` field in stored state (bundle) | PHASE-A-PLAN.md §4 (adds `completed`; loader must gain `completed:u(s.completed)`, defaults alone NOT sufficient) | INSPECTION-REPORT.md §2 (state fields listed: `ui, reading, theme, last, started, bookmarked, answers, drafts, coding, projects` — no `completed`) | True pre-Phase-A baseline is the independent reviewer's grep (14:56:21Z, ZERO matches for `completed` in `src/lib/progress.tsx` and `src/data/types.ts`). The field, the loader migration and the status helpers are Worker A's new work (completed 14:56:56Z; test-first proof: 11 failures, "lessonStatus is not a function", on old code). See §0.4. |
| Statuses are New / In progress / Mastered only | PHASE-A-PLAN.md §3 | INSPECTION-REPORT.md §2 | `src/components/ProgressPage.tsx:51-57`: status is Mastered / In progress / New only. |
| Mastery rule `Ea` = questions 2–3 correct, unchanged by Phase A | PHASE-A-PLAN.md §7 | INSPECTION-REPORT.md §2 | `src/lib/progress.tsx:247-249`: `masteryCount` counts `answers[2]` + `answers[3]` only. |
| 69 lessons have no `kind:"assessment"` questions | PHASE-A-PLAN.md §3, §7, §11 | INSPECTION-REPORT.md §2, §6 part 12, §12 | Not re-counted in this baseline (reconstruction report §2 confirms 640-question kind split 229/229/182, consistent with 91 lessons having assessment questions). |
| No per-lesson reset (global "Clear local data" only) | PHASE-A-PLAN.md §5 (Settings) | INSPECTION-REPORT.md §2 | `src/components/SettingsPage.tsx:133`: "Progress, bookmarks, preferences and drafts are saved in this browser. Export a copy before clearing data." — no mention of completed marks. No per-lesson reset in any component. |
| Roadmap shows no status of any kind | PHASE-A-PLAN.md §5 (Roadmap) | INSPECTION-REPORT.md §2, §8, §10 | `src/components/Roadmap.tsx`: only status-adjacent UI is a "Start here" pill (line 45). |
| Course pages show no per-module completion totals | PHASE-A-PLAN.md §5 (Course pages) | INSPECTION-REPORT.md §2, §10 | `src/components/CoursePage.tsx:34-37`: module section is just `<h2>{module.title}</h2>` + `LessonList`. No counts, bars, or checkmarks. |

### 0.4 CORRECTION — §0.4 as first written was WRONG (race artifact, corrected 2026-12-02 ~20:39 IST)

The first version of this section claimed Phase A scaffolding was "ALREADY
present in the source" before Phase A work. That was a race artifact: this
verifier's baseline read completed **14:57:06Z**, AFTER Worker A had written
the state layer. The true timeline (coordinator, with evidence):

- **14:56:21Z** — independent reviewer's baseline completed: grep confirmed
  **ZERO matches** for `completed` in `src/lib/progress.tsx` and
  `src/data/types.ts`. This is the true pre-Phase-A baseline.
- **14:56:56Z** — Worker A (state layer) completed. Its test-first run
  proved the helpers did not exist before: its tests failed on the old code
  with "lessonStatus is not a function" (11 failures).
- **14:57:06Z** — this verifier's baseline read, i.e. AFTER Worker A's write.

CORRECTED position: the `completed` field, the `sanitizeState` loader
migration, and all status helpers ARE Worker A's new work — credit them as
such. The original §0.4 claim is withdrawn in full; the "Consequence"
paragraph from the first version is void.

Worker A's new work (read by this verifier at 14:57:06Z, post-Worker-A):

1. `src/data/types.ts:260-261` — `AcademyState.completed: string[]`, comment:
   "Lesson ids the learner manually marked as completed (Phase A)."
2. `src/lib/progress.tsx` — `DEFAULT_STATE.completed: []` AND `sanitizeState`
   returns `completed: asStringArray(raw.completed).filter((id) =>
   LESSON_MAP.has(id))` (line 161) — i.e. the plan §4 reviewer-caught loader
   requirement (defaults alone NOT sufficient) is satisfied by Worker A's
   loader change.
3. `src/lib/progress.tsx:260-353` — the full plan §3 status model:
   - `LessonStatus = "not-started" | "in-progress" | "completed" | "mastered"`,
     `lessonStatus()` (mastered wins over completed; completed wins over
     in-progress; started-but-neither is in-progress),
   - `isLessonCompleted()` (manual OR mastered),
   - `ChapterStatus`, `chapterCounts()` (completed = completed-or-mastered;
     mastered counted separately), `chapterStatus()` (all → completed;
     some → in-progress; none → not-started; `total > 0` guard),
   - `toggleCompleted()` (returns a `{ completed: [...] }` patch),
   - `resetLesson()` (clears completed mark, deletes `answers[id]`, removes
     from `started`, clears `last` if it points at the lesson; drafts untouched).

Provenance UNRESOLVED: `src/components/ProgressPage.tsx:37` — a "Lessons
mastered" metric on My Progress, present in this verifier's 14:57:06Z read.
Whether it predates Phase A (reconstruction) or was added by Worker A is NOT
established by the timeline above; check it against Worker A's report when
verifying. Either way it is not Phase A UI work to be built — it already
exists.

UI state at this verifier's 14:57:06Z read (pre-Worker-B; Worker B has since
completed — see §0.7, and these absences must be re-checked, not assumed):

- No component imported or called `lessonStatus`, `chapterStatus`,
  `chapterCounts`, `toggleCompleted`, `resetLesson`, or `isLessonCompleted`
  (grep across `src/` excluding `progress.tsx` returned only pre-existing
  `isMastered`/`masteryCount` uses).
- No "Mark as completed" / "Mark as not completed" button or string anywhere.
- No "Chapters completed" / "Chapters remaining" strings anywhere.
- No chapter section on My Progress, no module-header status/bars/counts on
  course pages, no status pills on the Roadmap, no "Lesson n of m" indicator
  on the lesson page, no per-lesson reset control, no Settings warning-text
  mention of completed marks.
- The Dashboard still showed the conflated number (mastered count as
  "Lessons completed", `Dashboard.tsx:25,179`).

### 0.5 Sources cited for each A1–A9 criterion

(Plan = `~/workspace/your_files/pymath-master/PHASE-A-PLAN.md`;
Inspection = `~/workspace/your_files/pymath-master/INSPECTION-REPORT.md`;
Reconstruction = `~/workspace/your_files/pymath-source/RECONSTRUCTION-REPORT.md`.)

| Criterion | Plan source (§9 table) | Underlying inspection / reconstruction source |
| --- | --- | --- |
| A1 — fresh learner: all Not started; dashboard 0/67 chapters, 0 lessons completed | Plan §9 A1; §3 status model; §5 Dashboard | Inspection §2 (no chapter level; statuses New/In progress/Mastered); Reconstruction §2 (67 modules, 160 lessons) |
| A2 — opening a lesson marks In progress (chapter In progress), not Completed | Plan §9 A2; §3 ("In progress — opened, and neither Completed nor Mastered") | Inspection §2 ("'In progress' means 'opened once'"); source `progress.tsx` `lessonStatus` (Worker A's new work, §0.4) |
| A3 — Mark as completed persists across refresh/restart; `completed` contains id | Plan §9 A3; §4 (storage, whole-state serialisation); §5 Lesson page | Inspection §2, §14 (localStorage key `py-math-academy.v1`, written on every change) |
| A4 — completing every lesson of a ≥2-lesson module marks chapter Completed + green checkmark everywhere; dashboard increments | Plan §9 A4 (names the six 2-lesson modules); §3 chapter status; §5 course/roadmap/progress/dashboard | Inspection §2 (no green-checkmark convention for chapters); Reconstruction §2 (67 modules); baseline §0.2 (the six modules, recomputed) |
| A5 — mastered counts toward chapter completion but displays Mastered; dashboard numbers differ | Plan §9 A5; §3 edge case (mastered-but-never-marked counts as Completed for chapter, badge reads Mastered); §5 Dashboard split | Inspection §2, §12 (conflation defect); source `progress.tsx` `lessonStatus`/`chapterCounts` (Worker A's new work, §0.4) |
| A6 — per-lesson reset returns lesson to Not started, recomputes chapter, others untouched | Plan §9 A6; §3 edge case (reset removes from `started`, clears mark + answers, clears `last`); §5 Lesson page + Progress page | Inspection §2 (no per-lesson reset; global clear only); source `progress.tsx` `resetLesson` (Worker A's new work, §0.4) |
| A7 — v1 stored state (no `completed`) loads, defaults `completed: []`, old fields intact; export JSON includes `completed` | Plan §9 A7; §4 (migration — loader must gain `completed:u(s.completed)`; defaults alone NOT sufficient; export serialises whole state) | Inspection §2, §14 (loader filters stored ids; export `pymath-progress.json`, no import); source `progress.tsx` `sanitizeState` line 161 — Worker A's new work (§0.4), still to be proven with a real seeded v1 payload, not by citing its presence |
| A8 — no regression: `node --check` passes; jsdom renders 8 routes with zero errors; 404 base tag intact; content/question totals unchanged (640; 160 / 2,472 / 67) | Plan §9 A8; §6 (files that change); §7 (no `dt`/`ix`/`ox`/lesson change) | Reconstruction §2 (counts), §3 (jsdom 20/20 + 6/6; `tsc` exit 0; `npm run build` exit 0), §5 (harness 11/4/1); baseline §0.1 (recomputed totals + hashes) |
| A9 — all new UI strings bilingual (EN + Punjabi, manually written); new controls keyboard-reachable with visible focus | Plan §9 A9; §5 (bilingual labels via `i(en,pa)` / label helpers; reuse existing styles) | Inspection §9 (keyboard: native Tab/Enter/Space, `:focus-visible`, skip link; screen-reader ARIA); Reconstruction §4 P1-5 (EN/PA error-string precedent) |

### 0.6 Plan decisions recorded as PROPOSED, not user-confirmed (baseline)

- Chapter = module (67 chapters): plan §2 "Proposed" — "The user should
  confirm the module-as-chapter choice when approving this plan."
- Stay static / localStorage only, no backend: plan §4; Inspection
  Decisions Needed 1 (backend vs static) — no user decision recorded in the
  plan or inspection report.
- No nav restructure in Phase A: plan §1, §5, §8 (Phase C).
- AI assistance untouched/deferred: plan §1, §8 (Phase F/G scope; Inspection
  §13 MISSING).
- Mastery rule `Ea` unchanged: plan §7.
- No lesson-content change: plan §7, §8.
- The coordinator's decision-defaults for Phase A implementation (stay
  static, chapter = module, no nav restructure, AI deferred, CDN Pyodide,
  open mastery, Punjabi drafts) have NOT yet been supplied to this verifier
  at baseline time; they are expected in the coordinator's follow-up. None
  of the above is to be presented as user-confirmed unless the follow-up
  supplies that confirmation.

### 0.7 Status at correction time (2026-12-02 ~20:39 IST)

- Worker A (state layer): complete 14:56:56Z — `completed` field, loader
  migration, status helpers (§0.4). Credited as new work.
- Worker B (lesson/course/roadmap UI): complete, coordinator-verified
  (tsc exit 0; shared jsdom file 47 PASS / 0 FAIL). Implemented file paths
  NOT yet sent to this verifier — verification of Worker B's claims is
  pending those paths. The UI-absence findings in §0.4 predate Worker B
  and are stale until re-checked.
- Worker C: still running; paths to follow.
- This verifier's counts baseline (160 / 72-62-26 / 2,472 / 640 / 67 /
  2 projects; six 2-lesson modules) is confirmed by the coordinator as
  matching the plan.

---

*End of §0 Baseline (corrected). Awaiting the coordinator's follow-up with
the workers' implemented file paths before any verification verdict is written.*

---

## §1 Verification (implementation complete — verdict)

**Workers' paths received 2026-12-02 ~20:46 IST.** Every check below was run by
this verifier, in this session, against the implemented source in
`~/workspace/your_files/pymath-source/`. No worker's number is trusted
without an independent recomputation or re-run. Live-browser checks were NOT
possible in this subagent (no live browser access); see §1.9.

### 1.1 Commands run by this verifier (quote + result)

| Command (run by me) | Result |
| --- | --- |
| `node /tmp/baseline-count.mjs` (own loader, src/data/*) | 160 lessons (72 / 62 / 26); 2,472 min (1,086 / 970 / 416); 640 questions (229 guided / 229 independent / 182 assessment); 67 modules (20 / 41 / 6); 2 projects; 0 duplicate ids — identical to §0.1 baseline |
| `sha256sum src/data/*.ts` + combined lesson-files sha | All 5 data files byte-identical to §0.1; combined lesson sha `dd7a517786a92c93a5e2512058269736c0c7fb12ab77eab295f65223cb89987d` = baseline |
| `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | `RESULT: ALL CHECKS PASSED`, exit 0 |
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, built in 16.30 s |
| `node tools/validate-data.mjs` | `ALL CHECKS PASSED` |
| `node tools/test-phase-a-state.mjs` | `RESULT: 44 PASS / 0 FAIL` |
| `node tools/test-worker-c-fixes.mjs` | `RESULT: 23 PASS / 0 FAIL` |
| `node tools/test-phase-a-jsdom.mjs` | `RESULT: 47 PASS / 0 FAIL` |
| `node /tmp/verifier-phase-a-jsdom.mjs` (my own script, own build in /tmp/verifier-dist, own seeds/assertions) | `RESULT: 56 PASS / 0 FAIL` |
| `node /tmp/verifier-migration.mjs` + `/tmp/verifier-migration2.mjs` (own esbuild bundle of progress.tsx, real v1 payload) | All checks PASS (see §1.3) |
| `node --experimental-vm-modules ~/workspace/tools/jsdom-render/vmrender.mjs dist /Muse-pymath '[12 routes]'` | `RESULT: 12/12 PASS` (only noise: jsdom `scrollTo` unimplemented, as in reconstruction baseline) |
| `bash tools/verify-fixes.sh` | `TOTAL: 11 PASS / 4 FAIL / 1 MANUAL` — identical to reconstruction baseline (05b check-shape artifact; 09/12/13 P2/P3 out of scope; 14 MANUAL) |

Two failures appeared during MY OWN script runs and were proven to be MY
harness bugs, not app defects, then fixed and re-run green:
- `V-A3 un-mark returns button to Mark as completed` — I asserted the button
  text synchronously after the click, before React flushed; the stored-state
  check after a sleep passed. Adding `sleep(800)` fixed it.
- `V-A4 chapter pill Completed` — I queried `.chapter-status`, a class that
  exists only on the Progress page; CoursePage's pill is
  `span.pill.green` (`src/components/CoursePage.tsx:52-60`). Correcting the
  selector fixed it; the checkmark and counts checks had passed throughout.
- `edge: reset keeps last when it points elsewhere` (migration script) — my
  spread order put the `resetLesson` patch (which correctly clears `last`
  when it points at the reset lesson) after my override. Rebuilt correctly
  in `verifier-migration2.mjs`: PASS.

### 1.2 Counts, modules, no lesson-content change — PASS

- Totals recomputed from `src/data/*` by my own loader: unchanged from §0.1
  (160 / 72-62-26 / 2,472 / 640 / 67 / 2). `verify-extraction.mjs`
  (with `--bundle`) ALL CHECKS PASSED on my run; `validate-data.mjs` ALL
  CHECKS PASSED.
- A4 modules: the tests use `control-flow` (`python-conditions`,
  `python-loops`). My per-module recompute confirms `control-flow` has
  exactly 2 lessons; it is one of the six 2-lesson modules named in §0.2.
- No lesson-content change: all five data-file sha256 hashes identical to
  §0.1; combined lesson-files sha256 identical. The only data-file change
  is `src/data/types.ts` (the `completed: string[]` field — allowed surface,
  plan §4), whose hash `47ad9c99…` is unchanged since the §0.4 correction.
  `src/lib/progress.tsx` hash `47c2cb45…` likewise unchanged since the
  correction (post-Worker-A, untouched by Workers B/C).

### 1.3 Status model — PASS (plan §3, incl. edge cases)

Read in source (`src/lib/progress.tsx:260-353`, Worker A's work, credited
per §0.4 correction) and re-proven by my own Node checks
(`/tmp/verifier-migration.mjs`, esbuild bundle) and jsdom checks:

- `lessonStatus`: mastered wins over completed, completed wins over
  in-progress, started-but-neither is in-progress, else not-started.
  Verified: mastered-but-never-marked → `mastered` (display), and it counts
  as Completed for its chapter (`chapterCounts` completed = 1, mastered = 1
  for `control-flow` with only `python-conditions` mastered).
- `chapterStatus`: completed iff completed === total && total > 0; in-progress
  iff completed > 0; else not-started. Unknown module → `{total: 0}` /
  not-started (verified).
- Un-marking a Completed lesson returns it to In progress (verified in
  jsdom V-A3: id removed from `completed`, button back to "Mark as
  completed"); un-marking a mastered lesson leaves it Mastered, answers kept
  (verified in Node).
- `resetLesson` returns the lesson to Not started: completed mark cleared,
  answers deleted, id removed from `started`, `last` cleared only if it
  pointed at the lesson, drafts left alone, other lessons untouched
  (verified in Node AND in jsdom V-A6 on both the lesson page and the
  Progress page, including `last` kept when it points elsewhere).
- `toggleCompleted` adds/removes the id only (verified).
- LessonPage `skipNextRecordStarted` fix (Worker B deviation 2): verified
  end-to-end by jsdom V-A6-lesson — after reset on the lesson page itself,
  stored `started`/`last` stay cleared and the button returns to
  "Mark as completed" (the mount effect does not re-add the lesson).

### 1.4 Migration — PASS (plan §4, reviewer-caught requirement)

Loader code quoted from source (`src/lib/progress.tsx:154-161`, in
`sanitizeState` — NOT defaults alone):

```ts
started: asStringArray(raw.started).filter((id) => LESSON_MAP.has(id)),
bookmarked: asStringArray(raw.bookmarked).filter((id) => LESSON_MAP.has(id)),
answers: sanitizeAnswers(raw.answers),
drafts: sanitizeDrafts(raw.drafts),
coding: asStringArray(raw.coding).filter((id) => LESSON_MAP.has(id)),
projects: asStringArray(raw.projects).filter((id) => knownProjectIds.has(id)),
completed: asStringArray(raw.completed).filter((id) => LESSON_MAP.has(id)),
```

`DEFAULT_STATE` also carries `completed: []`, and `PROGRESS_KEYS`
(`src/lib/progress.tsx:180-191`) includes `"completed"`, so
`looksLikeProgressData` and the whole-state export include it.
Proven with a REAL seeded v1 payload (no `completed` key) in two independent
ways: my Node script (`/tmp/verifier-migration.mjs`: v1 → `completed: []`,
all old fields intact, unknown ids dropped, non-array → `[]`, export JSON
contains `"completed":[]`) and my jsdom V-A7 (same payload through the real
built app: old fields intact, `completed: []`, Settings export JSON contains
`"completed"` and keeps old fields). The coordinator's one-line Settings fix
is present: `isNonDefault()` includes `state.completed.length > 0`
(`src/components/SettingsPage.tsx:15`).

### 1.5 A1–A9 — jsdom half verified by me; live half NOT VERIFIED

"Verified" below means: asserted by a jsdom run I performed myself
(`node tools/test-phase-a-jsdom.mjs` → 47/47 AND
`node /tmp/verifier-phase-a-jsdom.mjs` → 56/56, my own seeds/assertions).
Live-browser parts are NOT VERIFIED (no live browser in this subagent) —
they were not claimed as verified by the workers either (both worker reports
list live verification under NOT VERIFIED).

| # | Verdict (jsdom) | Evidence from my own runs |
| --- | --- | --- |
| A1 | PASS | V-A1: dashboard "Chapters completed 0 / 67", "Lessons completed 0 / 160", "Chapters remaining 67", "Lessons mastered 0 / 160", "Overall progress 0%"; /progress has 67 chapter rows, all "Not started", no checkmark. |
| A2 | PASS under §3 (see §1.7.1) | V-A2: opening `/lessons/python-conditions` records it in `started`, NOT in `completed`; roadmap pill "In progress"; lesson page "Lesson 1 of 2 in Control flow"; chapter stays "Not started", counts "Completed 0 / 2 · Mastered 0 / 2". |
| A3 | PASS (jsdom; live restart NOT VERIFIED) | V-A3: click puts id in localStorage `completed`, button becomes "Completed ✓", still "Completed ✓" after reload (fresh jsdom window seeded with stored JSON); un-mark removes it. |
| A4 | PASS (jsdom; live NOT VERIFIED) | V-A4: both `control-flow` lessons completed via UI clicks → course-page pill "Completed", `svg.lucide-circle-check` in the section, counts "Completed 2 / 2 · Mastered 0 / 2"; dashboard "Chapters completed 1 / 67". |
| A5 | PASS (jsdom; live NOT VERIFIED) | V-A5: 1 manual + 1 mastered (seeded answers 2+3 correct) in `control-flow` → dashboard "Lessons completed 2 / 160" vs "Lessons mastered 1 / 160", "Chapters completed 1 / 67", "Overall progress 1%"; /progress shows one "Mastered" row and one "Completed" row, chapter "Completed 2 / 2 · Mastered 1 / 2"; mastered lesson page button shows "Completed ✓". |
| A6 | PASS (jsdom; live NOT VERIFIED) | V-A6 (Progress page): reset clears completed/answers/started, `last` kept (it pointed at the other lesson), other lesson still Completed, draft kept, confirm asked exactly once, chapter recomputed "Completed 1 / 2". V-A6-lesson (lesson page): reset clears completed+started+`last`, button back to "Mark as completed". |
| A7 | PASS (jsdom + Node) | V-A7 + migration script (§1.4): real v1 payload loads, all old fields intact, `completed: []`; clear-data warning names manually completed marks; export JSON contains `"completed"` and keeps old fields. |
| A8 | PASS (jsdom; live spot-check NOT VERIFIED) | `tsc` exit 0; `npm run build` exit 0; `validate-data` PASS; extraction PASS; counts unchanged (§1.2); `vmrender` 12/12 PASS on `/`, `/python`, `/mathematics`, `/ml`, 3 lesson deep links, `/progress`, `/practice`, `/settings`, `/math-lab?operation=graphing`, `/roadmap`; 404 `<base>` intact (verify-fixes check 04 PASS); lesson content unchanged (§1.2). |
| A9 | PARTIAL — bilingual PASS in code; keyboard live walkthrough NOT VERIFIED | Every new string goes through `label(en, pa)`; 0 single-arg `label()` calls in the 7 changed components; 24 `// DRAFT Punjabi — owner to confirm` markers; back-translations natural (§1.6). New controls are real `<button>` elements with `aria-pressed` (asserted in jsdom V-A2/V-A3) and the existing `:focus-visible` styles apply. The live Tab walkthrough is live-only by nature and NOT VERIFIED here. |

### 1.6 Bilingual — PASS in code (drafts, owner to confirm)

Every new string has both EN and PA (0 single-arg `label()` calls in the
changed components). Spot-check by back-translating each new Punjabi string
myself — all read as natural hand-written Punjabi:

- "Mark as completed" → "ਪੂਰਾ ਹੋਇਆ ਦਰਜ ਕਰੋ" ("record as completed") ✓
- "Mark as not completed" → "ਪੂਰਾ ਹੋਇਆ ਹਟਾਓ" ("remove the completed [mark]") ✓
- "Completed ✓" → "ਪੂਰਾ ਹੋਇਆ ✓" ✓; "Completed" → "ਪੂਰਾ ਹੋਇਆ" ✓
- "Not started" → "ਸ਼ੁਰੂ ਨਹੀਂ ਹੋਇਆ" ✓; "Chapters" → "ਅਧਿਆਇ" ✓
- "Chapters completed / remaining" → "ਪੂਰੇ ਅਧਿਆਇ / ਬਾਕੀ ਅਧਿਆਇ" ✓
- "Lesson n of m in <chapter>" → "<chapter> ਵਿੱਚ ਪਾਠ n / m" ✓ (natural
  postposition word order)
- "Reset progress for this lesson" → "ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰੋ" ✓;
  "Reset" → "ਮੁੜ ਸੈੱਟ ਕਰੋ" ✓
- Reset confirm (lesson page): "ਇਸ ਪਾਠ ਦੀ ਤਰੱਕੀ ਮੁੜ ਸੈੱਟ ਕਰੋ? ਇਸ ਨਾਲ ਇਸ ਪਾਠ
  ਦਾ ਪੂਰਾ ਹੋਇਆ ਦਰਜ ਅਤੇ ਜਵਾਬ ਮਿਟ ਜਾਣਗੇ।" ✓
- Clear-data warning: "ਇਸ ਨਾਲ ਇਸ Browser ਤੋਂ ਮੌਜੂਦਾ ਤਰੱਕੀ, ਹੱਥੀਂ ਪੂਰੇ ਕੀਤੇ
  ਪਾਠਾਂ ਦੇ ਨਿਸ਼ਾਨ ਸਮੇਤ, ਸੰਭਾਲੇ ਕੋਡ, ਬੁੱਕਮਾਰਕ ਅਤੇ ਪਸੰਦਾਂ ਮਿਟ ਜਾਣਗੀਆਂ।"
  ("ਹੱਥੀਂ" = manually — correct) ✓
- Counts "ਪੂਰੇ n / total · ਪਕੜ m / total" — terse count labels, understandable ✓

Two minor notes (NOT fails — all strings are explicitly marked DRAFT for
owner confirmation, which is the plan's own process):
1. Progress-page reset confirm writes "ਮੁੜ ਸੈੱਟ ਕਰਣੀ ਹੈ?" — "ਕਰਣੀ" is a
   non-standard spelling; standard written Gurmukhi is "ਕਰਨੀ".
   (`src/components/ProgressPage.tsx`, confirm text.)
2. The lesson-page and Progress-page reset confirms use two different
   Punjabi wordings for the same action (the English texts also differ
   slightly). Consistency nit only.

Reused existing Punjabi ("ਜਾਰੀ ਹੈ", "ਪਕੜ ਹੈ", "ਤਰੱਕੀ", "ਪਕੜ ਵਾਲੇ ਪਾਠ")
carries no DRAFT marker, as the workers state — correct, it predates Phase A.

### 1.7 Decisions-as-defaults — PASS

Checked against the coordinator's defaults; none is presented as
user-confirmed (0 hits for "user confirmed / user approved / user decided /
confirmed by the user / owner confirmed" in `work-phase-a-wA.md`,
`work-phase-a-wB.md`, `work-phase-a-wC.md`):

- Stay static: no new dependencies (`package.json` untouched, mtime
  2026-12-02 04:20, before Phase A work); no `fetch(`/AI/backend strings
  in any changed file.
- Chapter = module: `chapterCounts`/`chapterStatus` take a module id;
  chapter title = module title (`moduleTitle`); 67 chapters = 67 modules.
- No nav restructure: `src/App.tsx` still has the same 13 routes, no new
  route; `src/components/Layout.tsx` has no "My Learning"/"Revision"/
  "Courses" items.
- AI deferred: no AI code anywhere in the changed files.
- CDN Pyodide: `src/workers/pyodideWorker.ts` untouched (no `completed` /
  status references); `vite.config.ts` untouched.
- Open mastery: mastery rule unchanged — `masteryCount` still counts
  `answers[2]` + `answers[3]` only (`src/lib/progress.tsx:255`); Assessment
  pill unchanged (mastery-only, `src/components/LessonPage.tsx:249-258`).
- Punjabi drafts: 24 `// DRAFT Punjabi — owner to confirm` markers across
  the components; reports state "owner to confirm".
- No lesson-content change: §1.2. No route change. CourseCard progress bars
  still mastered-based (verified `src/components/Dashboard.tsx:25`); Continue
  Learning target logic unchanged (mastery-based `nextLesson` find,
  `Dashboard.tsx:73-76`).

§0.4 provenance question resolved: the "Lessons mastered" metric on My
Progress (`ProgressPage.tsx:37`) predates Phase A — Worker A states "No
component file … was touched" and Worker C states the Progress metrics row
is "UNCHANGED", so it is reconstruction-era, not Worker A work.

### 1.8 Adjudications (coordinator's two items)

**1. A2 — plan §9 vs plan §3: CONFIRM the coordinator's call (§3 wins).**
Plan §9 A2 says opening a lesson marks "its chapter 'In progress'"; plan §3
(the normative status model) defines chapter In progress as "at least one
lesson is Completed or Mastered, but not all" — merely opening a lesson
cannot satisfy it. §3 is the definition section ("Proposed model", with
derivation rules and edge cases); §9 is a test summary whose A2
parenthetical contradicts the definition it is meant to test. The
implementation follows §3 (verified in jsdom V-A2: lesson "In progress",
chapter "Not started", counts 0 / 2). Worker B flagged the contradiction
explicitly (deviation 1) and Worker C confirms the checks were revised to
plan §3 semantics. The implementation is correct; the PLAN needs a one-line
correction: §9 A2 should read 'Opening a lesson marks it "In progress"
(and its chapter stays "Not started" until a lesson is completed or
mastered)'. This is a plan-text correction, not an implementation FAIL.

**2. Overall progress + hero CTA threshold now completed-or-mastered:
CONFIRM as matching the plan.**
- Overall progress: plan §5 mandates the split redefining "Lessons
  completed" as manually-completed-or-mastered. "Overall progress" is the
  same formula fed by the same `completed` variable in both baseline
  (`Dashboard.tsx:201`, mastered count) and implementation — the plan never
  defines a separate mastered-based basis for it, and a mastered-based
  Overall progress next to a completed-or-mastered "Lessons completed"
  would contradict the split's purpose. Verified in jsdom V-A5 (2/160 → 1%).
- Hero CTA "Review lessons" threshold: plan §7 forbids changing the
  Continue Learning TARGET logic — verified unchanged (mastery-based
  `nextLesson` find). Only the label threshold follows the redefined
  `completed` variable, which §5 itself mandates; showing "Continue
  learning" when every lesson is completed would be wrong. Worker C
  disclosed both changes explicitly (`work-phase-a-wC.md`, Dashboard
  section + deviation 3). Recommend a one-line plan clarification stating
  this; no implementation change needed.

### 1.9 NOT VERIFIED (honest limits — these gate the push, they are not FAILs)

- Live-browser parts of A1–A9 (fresh profile, click + refresh, close/reopen
  tab, A4/A5/A6 live runs, A8 live spot-check): no live browser exists in
  this subagent. The workers claim none of these; both worker reports list
  live verification under NOT VERIFIED. The plan's gate ("a failed live
  check blocks the push") still applies — a live check is required before
  any push.
- A9 keyboard Tab walkthrough: live-only by nature; not performed here.
  (Button semantics — real `<button>`, `aria-pressed` — verified in jsdom.)
- Cross-tab sync of the new `completed` field, and behaviour on a real
  browser restart (vs jsdom reload with seeded JSON): not tested here.
- The two Punjabi nits in §1.6 are drafts for owner confirmation, not
  verified against the owner.

### 1.10 Sources checked (every source cited in this verdict)

- Plan: `~/workspace/your_files/pymath-master/PHASE-A-PLAN.md` §2, §3, §4,
  §5, §7, §8, §9 (A1–A9).
- Inspection: `~/workspace/your_files/pymath-master/INSPECTION-REPORT.md`
  §2, §10, §12, §14.
- Reconstruction: `~/workspace/your_files/pymath-source/RECONSTRUCTION-REPORT.md`
  §2, §3, §5.
- Worker reports: `work-phase-a-wA.md`, `work-phase-a-wB.md`,
  `work-phase-a-wC.md` (all claims re-checked, none trusted unread).
- Implemented source (read directly): `src/data/types.ts`,
  `src/lib/progress.tsx` (DEFAULT_STATE, sanitizeState:154-161, PROGRESS_KEYS:180-191,
  masteryCount:255, status model:260-353), `src/components/LessonPage.tsx`
  (mark button:370-396, n-of-m:423-431, reset:599-618, Assessment pill:249-258),
  `src/components/CoursePage.tsx:37-75`, `src/components/LessonList.tsx:21-44`,
  `src/components/Roadmap.tsx:21-58`, `src/components/ProgressPage.tsx:59-140`,
  `src/components/Dashboard.tsx:25,68-82,179-247`, `src/components/SettingsPage.tsx:15,192`,
  `src/styles/index.css` (4 appended rules), `src/App.tsx` (13 routes),
  `src/components/Layout.tsx` (no nav change).
- Test files run by me: `tools/test-phase-a-state.mjs`,
  `tools/test-phase-a-jsdom.mjs`, `tools/test-worker-c-fixes.mjs`,
  `tools/verify-extraction.mjs`, `tools/validate-data.mjs`,
  `tools/verify-fixes.sh`, `~/workspace/tools/jsdom-render/vmrender.mjs`;
  my own scripts `/tmp/baseline-count.mjs`, `/tmp/verifier-phase-a-jsdom.mjs`,
  `/tmp/verifier-migration.mjs`, `/tmp/verifier-migration2.mjs`.

---

## VERDICT: SOURCES PASS (0 FAIL items)

Every factual claim in the workers' reports that I could check against a
named source checks out: counts unchanged (recomputed), status model matches
plan §3 including all edge cases, the loader migration is present in the
SOURCE (quoted §1.4) and proven with a real seeded v1 payload, A1–A8 pass
in jsdom runs I performed myself, bilingual strings are hand-written EN+PA
(draft-marked), no lesson content changed (byte-identical data files), and
the coordinator's defaults are used with none presented as user-confirmed.
The two coordinator items are adjudicated in §1.8 (both confirmed, with
plan-text clarifications recommended, not implementation changes).

NOT VERIFIED (not fails): the live-browser halves of A1–A9 and the A9
keyboard walkthrough — no live browser in this subagent; a live check is
still required before any push, per the plan's own gate.
