# PyMath Academy — Reset button fix (Phase A follow-up)

**Date:** 2026-12-02 (UTC evening) / 2026-12-03 IST
**Scope:** the per-lesson reset fix only. No other Phase A changes, no lesson-content changes, no PNG work.
**Verdicts:** independent reviewer **READY, 0 defects** · fact-and-source verifier **SOURCES PASS, 0 FAIL items**.

## 1. The live failure

The live-browser check of the Phase A deployment (main `2ce48e00`) failed on one item:
the per-lesson **"Reset progress for this lesson"** button did nothing. Clicked twice
(ordinary click + scripted click), no confirmation dialog appeared, no visible change,
and after a full page reload the lesson still showed "Completed ✓", "Lesson mastered",
and both assessment answers as "Previously answered correctly."

## 2. Mechanism (proven, not assumed)

Both reset paths gated the reset on a native dialog that never appears:

- `src/components/LessonPage.tsx:613` (unfixed `7facf1f`):
  `const confirmed = window.confirm(...)`, with `update(resetLesson(...))` only inside
  `if (confirmed)`.
- `src/components/ProgressPage.tsx:124` (unfixed): the identical `window.confirm(...)` gate.

jsdom probe (no stub): native `window.confirm()` returns `undefined` and logs
`jsdomError: Not implemented: Window's confirm() method`. `Boolean(undefined) === false`,
so the reset never runs — exactly the live failure. The old suite missed it because
`loadPage()` stubs `window.confirm` to return `true`; the stub supplied the `true` a
real browser never does.

Verified correct and unchanged: `resetLesson` (`src/lib/progress.tsx:343` — clears
completed, answers, started, last; drafts untouched; byte-identical to `7facf1f`) and
the `skipNextRecordStarted` re-record guard (`LessonPage.tsx:305–309`).

## 3. The fix

Native confirm replaced with an **in-app two-step confirm on the button itself**, on
both reset paths. No native dialog anywhere on either path.

- **Lesson page** (`src/components/LessonPage.tsx`): `resetArmed` useState + a
  disarm-on-lesson-change effect; first click arms ("Click again to confirm" + Cancel),
  second click performs `skipNextRecordStarted.current = true; update(resetLesson(state, lesson.id))`.
  Cancel disarms with nothing cleared.
- **Progress page** (`src/components/ProgressPage.tsx`): `armedLessonId: string | null`
  — one armed lesson at a time across the 160 per-lesson buttons. Same two-step flow,
  same reset semantics. No `skipNextRecordStarted` guard needed here (the re-record
  mount effect lives in `LessonReader`, not this page).
- `grep -rn "window.confirm" src/` now returns **zero code hits** — only two
  explanatory comments (`LessonPage.tsx:306`, `ProgressPage.tsx:28`).
- New Punjabi strings draft-marked ("DRAFT Punjabi — owner to confirm"):
  "ਦੁਬਾਰਾ ਕਲਿੱਕ ਕਰਕੇ ਪੁਸ਼ਟੀ ਕਰੋ", "ਰੱਦ ਕਰੋ" (both pages).
- Files changed: `src/components/LessonPage.tsx`, `src/components/ProgressPage.tsx`,
  `tools/test-phase-a-jsdom.mjs` (568 insertions / 11 deletions vs `7facf1f`). No
  lesson-content changes, no `src/data/`/`src/lib/` changes, no PNG/binary files.

## 4. Tests (test-first)

New regression blocks in `tools/test-phase-a-jsdom.mjs`:

- **A6-two-step** (20 checks) — lesson page, completed+mastered seed, native-confirm
  override: single click arms only, Cancel disarms, second click clears
  completed/answers/started/last, mount effect does not re-record, reload persistence.
- **A6-progress-two-step** (24 checks) — Progress page, same contract, with a
  `python-loops` control lesson, mastered seed, draft preservation, settle/no-re-record
  check, reload persistence.
- Rewritten **A6-progress** (16 checks) — no assertion weakened; the old
  `__confirmCalls === 1` assertion (which asserted the buggy mechanism itself) now
  asserts `=== 0`, plus arming/Cancel/re-arm/other-row checks.

**Reproduction on unfixed code** (scratch clone at pristine Phase A commit `7facf1f`,
test file copied in verbatim): **70 PASS / 46 FAIL, exit 1** — all 46 failures are
the two-step checks; every pre-existing check passed; state byte-for-byte intact after
both clicks and reload. Full log: `work-reset-wA-unfixed.log`.

**Fixed code: 116 PASS / 0 FAIL, exit 0** (all 74 two-step checks + all 42 pre-existing).
Full log: `work-reset-wA-fixed.log`.

## 5. Verification (exact commands, exit codes, counts)

| Check | Command | Exit | Count |
|---|---|---|---|
| Typecheck | `npx tsc --noEmit --strict` | 0 | 0 errors |
| Build | `npm run build` | 0 | ~14–21 s |
| State tests | `node tools/test-phase-a-state.mjs` | 0 | 44 PASS / 0 FAIL |
| jsdom tests | `node tools/test-phase-a-jsdom.mjs` | 0 | 116 PASS / 0 FAIL |
| Data validation | `node tools/validate-data.mjs` | 0 | 6 PASS / 0 FAIL |
| Extraction check | `node tools/verify-extraction.mjs --bundle <v12 bundle>` | 0 | 29 PASS, ALL CHECKS PASSED |
| `window.confirm` in `src/` | `grep -rn "window.confirm" src/` | — | 0 code hits, 2 comments |

Re-run independently by the reviewer (tsc 0, state 44/44, jsdom 116/0) and by the
fact-and-source verifier (all of the above, plus the 70/46 unfixed log and the
scratch-clone commit check).

**Caveats, stated honestly:**
- No true pre-fix baseline exists for the LessonPage path: the fix landed ~20 s after
  the task arrived, while Worker C's Pass 1 was running, so Pass 1 numbers are
  effectively post-fix. The genuine pre-fix evidence is the scratch-clone 70/46 run.
- The jsdom harness uses a fixed port (8903) and a shared `dist-phase-a-test/` dir;
  parallel runs collided twice (EADDRINUSE / ENOENT). Every final run was clean after
  waiting. Harness fragility, not a product defect.
- `loadPage()` still stubs `window.confirm` to return `true` — now deliberate
  instrumentation; both regression blocks override it to native behaviour.
- No live-browser result is claimed anywhere in this fix — no subagent has
  live-browser access.

## 6. Pushes

- Phase 3 (source → `source-reconstruction`): commit
  `71a6b1a7e9ac1be0cf1d679835014a95cdc12e8b` (97 files, 4,362,854 bytes, all UTF-8).
  Sync record: 4 entries.
- Phase 4a (main, main bundle `assets/index-Ck_zeWMg.js` alone): commit
  `68079c205d5171651ac689dcdba7e76ee42bdf22` (1 file, 2,970,927 bytes).
- Phase 4b (main, remaining 21 text files incl. `index.html` + `404.html`): commit
  `a163113661f995c3c46e6fcd09718086be244ecf` (21 files, 3,166,946 bytes).
  Sync record: 14 entries. Main head verified via connector: `a1631136`.
- The single 6.14 MB push was split in two as planned (HTTP 413); assets first,
  HTML last, so the live site never served a page pointing at missing assets.
- No push approval timed out; no service restart interrupted a push call.
- Still pending (separate upload route, unchanged): the three logo PNGs + codicon
  ttf cannot ride the snapshot push (UTF-8 text only) — icon links still 404 on
  main until those files land another way.

## 7. Live-verification checklist (for the main agent, after deployment)

- [ ] Reset re-test live: mark a lesson complete + master it (answer both assessment
      questions), click Reset → button arms; click again → lesson returns to Not started;
      reload → still Not started; completed/answers cleared.
- [ ] Same reset re-test on the Progress page (per-lesson Reset on a completed row).
- [ ] Keyboard Tab walkthrough + skip-link button (Phase A A9, still open).
- [ ] Graph Lab parabola + `x.constructor.constructor(...)()` rejection.
- [ ] PythonLab plain + numpy lesson runs.
- [ ] Settings export → import round-trip (incl. completed marks).
- [ ] manifest.json 200 / icon-512.png 404 (expected until the PNGs land via the
      separate upload route).
- [ ] Dark mode.
- [ ] If anything fails: restore `7e41b673` by pushing the v12 pages copy
      (`~/workspace/your_files/pymath-v12/pages-muse-pymath/`) back to `main`, and report.

## 8. Reports

- `work-reset-wA.md` — diagnosis + test-first reproduction (mechanism, both runs)
- `work-reset-wB.md` — fix implementation (both pages, verification counts)
- `work-reset-wC.md` — verification Pass 1 + Pass 2 (full tables, collision notes)
- `REVIEW-reset.md` — independent reviewer, READY 0 defects
- `VERIFICATION-reset-fact-source.md` — fact-and-source verifier, SOURCES PASS
