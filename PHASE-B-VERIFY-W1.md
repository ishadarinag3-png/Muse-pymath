# PyMath Academy — Phase B Verification Worker 1 Report

**Date:** 2026-12-04 · **Worker:** Verification Worker 1 (re-run from scratch) · **Plan:** `PHASE-B-PLAN.md` (§5 acceptance criteria B1–B9, §4 test-first discipline)
**Scope (literal):** Phase B only — `positions` field in localStorage key `py-math-academy.v1`, auto-save while scrolling, exact-position restore, hash wins, reset clears position, Dashboard Continue shows stopped section + date. No parser / values-table / lesson-content / Pyodide changes; no Phase C work.
**Working directory for every command:** `~/workspace/your_files/pymath-source/` (a symlink to `~/workspace/goals/pymath-academy-clean-source-rebuild/files/pymath-source/`; all commands run from inside it).
**Inputs read first:** `PHASE-B-PLAN.md`, `PHASE-B-WORKER-A-REPORT.md`. Note: no Worker B report file exists in this tree (only the Worker A report); Worker B's implementation was verified purely by re-running its tests, not by trusting a report.

## Verdict

**All 9 checks pass on re-run. Zero defects found; nothing was fixed, nothing was rewritten.**
jsdom parts of B1–B9: all PASS (see §3). Live-only parts (B3 browser-restart persistence, B9 keyboard Tab walkthrough, live spot-checks) remain the main agent's job and are marked NOT VERIFIED (live), not passed.

## 1. Check results (exact commands, exit codes, counts)

| # | Command (from `~/workspace/your_files/pymath-source/`) | Exit | Result |
|---|---|---|---|
| 1 | `npx tsc --noEmit --strict` | 0 | no output, zero errors |
| 2 | `npm run build` | 0 | 2303 modules transformed, built in 16.03 s; `dist/index.html` 0.99 kB, `index-C_wRIOt2.js` 2,972.67 kB (chunk-size warning only, pre-existing) |
| 3 | `node tools/test-phase-b-state.mjs` | 0 | **42 PASS / 0 FAIL** |
| 4 | `node tools/test-phase-b-jsdom.mjs` | 0 | **33 PASS / 0 FAIL** (clean re-run; first attempt crashed mid-run for an environment reason — see §2) |
| 5 | `node tools/test-phase-a-state.mjs` | 0 | **44 PASS / 0 FAIL** (no Phase A regression) |
| 6 | `node tools/test-phase-a-jsdom.mjs` (the reset-fix jsdom suite — see §4) | 0 | **116 PASS / 0 FAIL** |
| 7 | `node tools/test-worker-c-fixes.mjs` | 0 | **23 PASS / 0 FAIL** |
| 8 | `node tools/validate-data.mjs` | 0 | **ALL CHECKS PASSED** (160 lessons, 67 modules, 2 projects; all 160 lessons have exactly 4 questions; no duplicate ids) |
| 9 | `node tools/verify-extraction.mjs --bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` | 0 | **ALL CHECKS PASSED** — lessons total bundle 160 = emitted 160 (math 72, python 62, ml 26); questions 640 = 640; minutes 2472 = 2472; modules 67 = 67; 0 unexpected diffs across 160 lessons / 67 modules / 2 projects (55 accepted plan-mandated note diffs); 10/10 spot checks |

## 2. The one incident: first Phase B jsdom attempt crashed (environment race, not a product defect)

- **First attempt:** `node tools/test-phase-b-jsdom.mjs` — 16 checks PASSED (all of B1, all of B2, B3 direct-link + instant-restore + focus + reload), then the whole Node process crashed with `Error: ENOENT: no such file or directory, open '.../dist-phase-b-test/404.html'` (unhandled `error` event on the harness's fallback `ReadStream`), exit 1. The crash happened at the B3 "returning via Continue" step, the first step that loads a deep link served via the harness's `404.html` fallback.
- **Cause established, not guessed:** at the time, sibling verification workers were running the same suites concurrently in this shared workspace. `ps` showed another `test-phase-b-jsdom.mjs` (PID 8562) building with `vite build --outDir dist-phase-b-test` — the same outDir my server was serving from. A Vite build empties its outDir at start, so the sibling's build removed the `404.html` my run's build had written. Evidence: (a) post-crash `ls` of `dist-phase-b-test/` showed a fresh build with no `404.html`; (b) a manual `PYMATH_BASE=/ ./node_modules/.bin/vite build --outDir dist-phase-b-test` immediately afterwards DID write `404.html` (984 bytes) — the plugin works; (c) the two suites use different ports (phase-a 8903, phase-b 8904) and different outDirs, so only a same-suite sibling could do this.
- **Resolution:** waited for the sibling phase-b run to finish, re-ran cleanly with no phase-b sibling running: **33 PASS / 0 FAIL, exit 0** (full output in §1, check 4). No source or test file was changed. The harness has no defence against a concurrent build emptying its outDir (a pre-existing fragility shared with the phase-a suite, cf. the reset work's documented port collisions) — noted for the coordinator, not fixed here: fixing the harness was not in this verification scope and the failure mode is concurrent-runner-only.
- The phase-a jsdom re-run (check 6) was likewise delayed until a quiet window on its port/outDir; it then passed 116/0.

## 3. Acceptance criteria B1–B9 (jsdom parts only)

| # | Criterion | Verdict | Evidence |
|---|---|---|---|
| B1 | Fresh learner, no saved position → lesson opens at top (scrollY 0); Continue behaves as before | **PASS** | Phase-B jsdom: "B1 fresh learner lesson opens at top (scrollY 0)", "issues no restore scroll", "no saved position in storage", "dashboard Continue still reads 'Start learning'" |
| B2 | Scrolling auto-saves position (section + y + timestamp), same key, throttled ≤ 1 write/1000 ms (≤ 8 writes over 30-event burst + settle) | **PASS** | Phase-B jsdom: "scrolling auto-saves a position with NO manual action", "saved position y is the scrolled offset (1200)", "saved section is the section above the viewport midpoint", "carries a recent timestamp", "no write storm: 30-event scroll burst costs <= 8 storage writes"; stable section ids present in render order |
| B3 | Leaving mid-way and returning restores exact position (±40 px) + stopped section; survives reload | **PASS** (jsdom) | Phase-B jsdom: "direct deep link restores scrollY within +/-40 px", "restore scrolls instantly (behavior auto)", "saved position survives a page reload", "returning via Continue restores scrollY within +/-40 px". Browser-restart persistence is live-only → **NOT VERIFIED (live)** |
| B4 | URL hash wins over saved position (`#practice` → Practice section) | **PASS** | Phase-B jsdom: "#practice deep link scrolls the Practice section into view (not the saved position)", "does NOT restore the saved scroll position", "#practice focuses the Practice section" |
| B5 | Reset clears the lesson's position; return opens at top; other lessons untouched | **PASS** | Phase-B jsdom: "reset clears the lesson's saved position", "reset leaves the other lesson's saved position untouched", "returning to a reset lesson opens at top (scrollY 0)", "reset lesson still has no saved position after return"; state tests (h) confirm the `resetLesson` patch deletes only that lesson's position |
| B6 | Dashboard Continue shows stopped section + last-activity date | **PASS** | Phase-B jsdom: "dashboard Continue shows the stopped section name (Worked example)", "shows the last-activity date (3 Dec)", "still targets the last lesson" |
| B7 | Existing v1 data preserved (no `positions` → `positions: {}`, old fields intact); export JSON includes `positions` | **PASS** | Phase-B state tests: "(b) v1 state loads with positions: {}", "(b) v1 old fields intact", "(b) v1 started/answers/drafts intact", "(i) export JSON contains positions", "(j) looksLikeProgressData true for positions-only payload"; phase-a jsdom A7 checks also green (export keeps old fields) |
| B8 | No regression: tsc 0; build 0; Phase A state 44/44; reset-fix jsdom 116/116; extraction counts unchanged; Phase A behaviours still pass | **PASS** | Checks 1, 2, 5, 6, 9 above all green. Note on the plan's "Phase A jsdom 54/54": that suite is `tools/test-phase-a-jsdom.mjs`, which grew to 116 checks when the reset fix landed (42 pre-existing + 74 reset two-step checks); the 116/116 run IS that suite, so it covers the 54. Live spot-check is the main agent's job |
| B9 | New UI strings bilingual (EN + Punjabi, hand-written, draft-marked); restore does not steal keyboard focus | **PASS** (jsdom parts) | Phase-B jsdom: "stopped-section name renders in Punjabi with ui 'pa' (ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ)", "after restore, keyboard focus is on #main-content (not stolen by restore)", "restore does not steal keyboard focus (focus stays on #main-content)". Live keyboard Tab walkthrough → **NOT VERIFIED (live)** |

## 4. File locations established during this run

- **Worker B jsdom checks:** `tools/test-phase-b-jsdom.mjs` — exists, 33 checks (B1–B6, B9). Port 8904, outDir `dist-phase-b-test/`.
- **Reset-fix jsdom suite:** `tools/test-phase-a-jsdom.mjs` — this is the suite the reset fix expanded to 116 checks (FIX-REPORT-reset.md: "Fixed code: 116 PASS / 0 FAIL … all 74 two-step checks + all 42 pre-existing"). Port 8903, outDir `dist-phase-a-test/`. There is no separate reset-named jsdom file.
- **Worker C fixes suite:** `tools/test-worker-c-fixes.mjs` — 23 checks, all pass.
- **Extraction bundle:** explicit `--bundle ~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js` is required; the script's default relative path resolves wrongly because the source dir is a symlink (confirmed by EXTRACTION-REPORT.md / PHASE-A-REPORT.md).

## 5. Defects found and fixed

**None.** No genuine defect was found in the implementation, the state layer, or the tests. No file was edited, no test was added, no code was rewritten. The only failure observed (first jsdom attempt, §2) was a concurrent-runner environment race, reproduced as absent on a clean re-run with no source change.

## 6. Notes / caveats for the coordinator

- **Concurrent runners:** at least two other verification workers ran the same jsdom suites in this shared workspace during this run (observed PIDs 8273/8274, 8481/8482, 8562, 9014, 9481 running `test-phase-a-jsdom.mjs` / `test-phase-b-jsdom.mjs`). Same-suite concurrency can crash a run by emptying the shared outDir or taking the shared port. Cross-suite runs are safe (different ports/outDirs). If future verifications flake the same way, check `ps` for a sibling before treating it as a product failure.
- **No Worker B report** exists in the tree to cross-check; verification rests on the re-run tests themselves.
- **No `.git` directory** in this working copy (as Worker A already noted), so branch/commit state could not be verified from here. Nothing was pushed by this worker.
- **Live-only items outstanding (main agent's job):** B3 browser-restart persistence, B9 keyboard Tab walkthrough, and the §7 live checklist (Continue/return, reload, tab close/reopen, `#practice`, reset, Phase A spot-check, homepage + one lesson page). No live-browser verification is claimed in this report.
