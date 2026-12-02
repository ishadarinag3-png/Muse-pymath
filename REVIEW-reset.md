# Independent review — per-lesson reset two-step fix (Phase A)

Date: 2026-12-03. Reviewer: independent (not involved in building the fix).
Scope: `~/workspace/your_files/pymath-source/` only. No `src/` or test file
was edited by the reviewer, nothing was pushed, nothing was fixed here.
No live-browser access in this session — no live-browser result is claimed;
jsdom evidence is reported as jsdom evidence.

## Verdict: READY — 0 defects

The fix does exactly what the brief claims, on both reset paths, with
regression coverage that fails on unfixed code and passes on fixed code.
All three checks I re-ran myself pass (see §3).

## 1. What I checked, in the code itself

### (a) No `window.confirm` remains in any code path in `src/`

`grep -rn "window.confirm" src/` — two hits, both comments only:

- `src/components/LessonPage.tsx:306` — comment explaining the replacement
- `src/components/ProgressPage.tsx:28` — comment explaining the replacement

Zero code calls. Confirmed by my own grep, not by the workers' word.
(The jsdom harness still stubs `window.confirm` in
`tools/test-phase-a-jsdom.mjs:184-187` — test instrumentation, not app
code; see observation O1.)

### (b) Armed state cannot leak across lessons

- **Lesson page** (`LessonPage.tsx:312-317`): `resetArmed` is local
  `useState(false)`; `useEffect(() => { setResetArmed(false); }, [lesson.id])`
  disarms explicitly on lesson change. Belt and braces: `LessonRoute`
  (`LessonPage.tsx:663`) renders `<LessonReader key={lesson.id} ... />`,
  so the component remounts per lesson and the state is discarded anyway.
  Both mechanisms verified in the code.
- **Progress page** (`ProgressPage.tsx:33`): `armedLessonId` is a single
  `string | null`; arming one row sets that one id, so at most one row is
  armed at a time. The row button renders the armed label only when
  `armedLessonId === lesson.id` (`:147`), and the Cancel button only when
  the same condition holds (`:155`). Verified.

### (c) Reset semantics preserved exactly

`resetLesson` (`src/lib/progress.tsx:343-355`) is unchanged and reads
correctly: `completed` filtered, `answers[lessonId]` deleted,
`started` filtered, `last` cleared only when it points at this lesson,
drafts untouched (no `drafts` key in the returned patch).

Both call sites pass the same patch through the same `update()`:

- `LessonPage.tsx:631-635`: `update(resetLesson(state, lesson.id))`
- `ProgressPage.tsx:142-144`: `update(resetLesson(state, lesson.id))`

No semantic change anywhere on either path.

### (d) `skipNextRecordStarted` guard still works

`LessonPage.tsx:300-309` — the ref is declared with a comment explaining
its purpose; the mount effect (`:318-331`) checks it first, consumes it
(`skipNextRecordStarted.current = false`) and returns before re-recording.
The reset handler sets the ref **synchronously before** calling `update()`
(`:633-634`), so the effect run triggered by the state change sees it set.
The jsdom run confirms it: "A6 lesson stays Not started after reset (not
re-recorded)" and "A6-two-step mount effect does NOT re-record the lesson"
both pass after a 1.5 s settle, and the reset persists across reload.
No guard change was needed and none was made.

### (e) No weakened assertions in the rewritten A6-progress block

Compared against the old block as recorded in `work-phase-a-wC.md:90-92`
and `work-reset-wC.md` (the old block asserted: completed/started/answers/
`last` cleared, other lesson still Completed, chapter recomputed to
"Completed 1 / 2", row back to "New", and `__confirmCalls.length === 1`).
The rewritten block (`tools/test-phase-a-jsdom.mjs:932-1043`) keeps every
one of those except the `=== 1` confirm expectation — which asserted the
buggy native-dialog mechanism itself, not a product behaviour — and
replaces it with `__confirmCalls.length === 0` (twice, before and after
the reset). It additionally asserts: arming alone clears nothing, Cancel
disarms with nothing cleared, re-arming works, arming one lesson does not
arm another, button back to "Reset" after reset. 16 checks on the passing
path (18 `check()` call sites incl. 2 else-fallbacks). Nothing weakened;
coverage strictly increased. The same holds for the rewritten A6 block
(`:439-563`): all old assertions kept (cleared fields, draft left alone,
button back to "Mark as completed") plus arming/Cancel/no-confirm/
no-re-record checks.

The two new regression blocks were read in full:

- `A6-two-step` (`:565-~930`, 20 checks): overrides the stub with
  jsdom-native confirm behaviour (returns `undefined`, calls recorded),
  seeds completed + mastered, asserts single click does not reset and
  never calls native confirm, Cancel disarms with nothing cleared,
  second click resets all four fields with `last === ""`, draft kept,
  pill no longer "Lesson mastered", no re-record after 1.5 s settle,
  reload persistence.
- `A6-progress-two-step` (`:1044-1330`, 24 checks): same structure on the
  Progress page with a mastered seed, an untouched control lesson, the
  settle/no-re-record check and reload persistence. Runs unconditionally
  (not behind the `runMine` filter); the rewritten `A6-progress` block
  runs behind the filter but executes on every full run.

### (f) Scope discipline

There is no git repo in this directory, so scope was checked by mtime:
every file modified in the fix window (after 2026-12-02 21:30 UTC) is one
of: `src/components/LessonPage.tsx`, `src/components/ProgressPage.tsx`,
`tools/test-phase-a-jsdom.mjs`, the three worker reports/logs, and build
outputs (`dist/`, `dist-phase-a-test/`). No lesson-content file, no
`src/data/` or `src/lib/` file, no PNG/binary in `public/` or `src/`
changed in the window (the icon PNGs under `dist*/` are build-output
copies). `validate-data` was not re-run by me, but no data file changed,
so there is nothing for it to catch from this fix.

### (g) New Punjabi strings are draft-marked

Both new strings on both pages carry a `DRAFT Punjabi — owner to confirm`
comment directly above the `label(...)` call:

- Lesson page: "ਦੁਬਾਰਾ ਕਲਿੱਕ ਕਰਕੇ ਪੁਸ਼ਟੀ ਕਰੋ" (`LessonPage.tsx:640-641`),
  "ਰੱਦ ਕਰੋ" (`:653`).
- Progress page: same two strings (`ProgressPage.tsx:148`, `:159`).

Verified in the code, not just in the worker report.

### (h) Cancel path genuinely disarms with nothing cleared

- Lesson page: Cancel `onClick={() => setResetArmed(false)}`
  (`LessonPage.tsx:648-651`) — no `update()` call, no state write.
- Progress page: Cancel `onClick={() => setArmedLessonId(null)}`
  (`ProgressPage.tsx:160-163`) — same, no `update()` call.
- Both are covered by tests asserting the full state (completed/answers/
  started/last) is intact after Cancel, on both pages, and both pass.

## 2. Worker claims — spot-check results

- Worker A's unfixed-code reproduction (70 PASS / 46 FAIL) was not
  re-run by me (the unfixed tree no longer exists here); its fixed-code
  claim (116/0) is confirmed by my own run below.
- Worker B's claim that `tsc` is 0 and the state suite is 44/0 —
  confirmed by my own runs.
- Worker C's Pass 1 flag (ProgressPage still native confirm) is
  **resolved**: the ProgressPage path is now two-step, confirmed in code
  and in tests.
- One correction to Worker B's report: its jsdom run is quoted as 92/0
  ("was 83/0 after Fix 1 alone"); the current suite is 116/0 because
  Worker A's two new blocks (20 + 24 checks) landed in parallel. Not a
  defect — the count difference is explained by the added blocks.

## 3. Checks re-run by the reviewer (own runs, exact results)

All from `~/workspace/your_files/pymath-source/`.

| Check | Command | Exit | Result |
|---|---|---|---|
| Typecheck | `npx tsc --noEmit --strict` | 0 | 0 errors |
| State tests | `node tools/test-phase-a-state.mjs` | 0 | **44 PASS / 0 FAIL** |
| jsdom tests | `node tools/test-phase-a-jsdom.mjs` | 0 | **116 PASS / 0 FAIL** |

- Port 8903 was free at the start of the typecheck run. My first jsdom
  attempt crashed with `ENOENT .../dist-phase-a-test/404.html` because a
  sibling agent was concurrently running the same suite (pid 8740,
  holding port 8903, rebuilding the shared `dist-phase-a-test/` dir).
  Per the brief I waited for the port to free and retried once: the
  retry passed cleanly, **116 PASS / 0 FAIL**, exit 0, log at
  `/tmp/review-reset-jsdom.log` (116 `PASS:` lines, 0 `FAIL:` lines).
  The crash is a shared-harness collision (see O2), not a product defect.
- Built bundle spot-check: `dist/assets/LessonPage-*.js` contains
  "Click again to confirm" ×1; `window.confirm` occurs 0 times across
  `dist/assets/*`. (Note: `dist/` was last built by another agent's run
  at ~21:54 UTC; the reviewer did not rebuild it — the jsdom run builds
  its own `dist-phase-a-test/` copy, which is the bundle actually
  exercised.)

## 4. Defects

None. **0 defects.**

## 5. Observations (non-blocking)

- **O1 — `loadPage()` still stubs `window.confirm` to return `true`**
  (`tools/test-phase-a-jsdom.mjs:183-187`). This is now deliberate
  instrumentation: the rewritten A6/A6-progress blocks assert
  `__confirmCalls.length === 0` against it. The masking risk is
  addressed for the reset paths because both new regression blocks
  override the stub with jsdom-native behaviour (returns `undefined`).
  A future reset-path test written against the stub without the override
  would re-mask the same failure mode. No change required now; worth
  remembering if more confirm-adjacent tests are added.
- **O2 — Shared jsdom harness collides under parallel runs.** The suite
  binds fixed port 8903 and rebuilds the shared `dist-phase-a-test/`
  directory, so two agents running it at once crash each other
  (`EADDRINUSE` / `ENOENT 404.html`). This hit my first attempt and the
  workers' runs too. Not a product defect; a harness fragility worth
  fixing (per-run port / out-dir) before the next parallel verification.
