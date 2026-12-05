# PyMath Academy — Phase B Fix Report: fact-and-source corrections C1–C7 + B7 jsdom coverage

**Date:** 2026-12-04 · **Worker:** Fix Worker (Phase B only) · **Source of the corrections:** `VERIFICATION-phase-b-fact-source.md` §6 (dedicated fact-and-source verifier, verdict SOURCES FAIL scoped to the plan document)
**Scope (literal):** apply corrections C1–C7 and add one B7 jsdom test block. No change to the parser, values table, lesson content, Pyodide loading, or any app behaviour except what these corrections require. No push was run; no sync record was touched.

## Summary

All seven corrections applied. The only test addition (C5, B7 jsdom block) **passed on its first run against the unchanged code** — the migration and export behaviour was already correct; the gap was coverage only, so **no app change was needed** and none was made. Re-verification after the fixes: `tsc` exit 0, `npm run build` exit 0, Phase B state 42/42, Phase B jsdom **38/38** (33 + 5 new B7 checks), Phase A state 44/44.

## C1 — Plan §2.4 section order (plan contradicted the code)

**File:** `PHASE-B-PLAN.md:28`
**What changed:** the section list now reads "`simple` (In simple words, when rendered), `learn` (What you'll learn), `understand` …" — `simple` first, matching the code. The parenthetical now states the order is confirmed by reading the file: "`simple` renders first — `LessonPage.tsx:602` `id="simple"` precedes `:607` `id="learn"`; `SECTION_IDS` `:88-99` is `[simple, learn, …]". The old "to be confirmed by reading the file" hedge is gone; the file was read and the plan now matches it.
**App change:** none (plan text only).

## C2 — Plan §5 B8 self-contradiction (54/54 vs 116/116 from one file)

**File:** `PHASE-B-PLAN.md:80` (B8 row)
**What changed:** deleted ", Phase A jsdom 54/54". B8 now reads "… Phase A state tests 44/44, reset-fix jsdom 116/116 all green on re-run …". 54/54 was the pre-reset-fix count for the same file (`tools/test-phase-a-jsdom.mjs`); the suite now runs 116 checks.
**App change:** none (plan text only).

## C3 — Plan §5 B2 "5 s scroll burst" did not match the test

**File:** `PHASE-B-PLAN.md:74` (B2 row)
**What changed:** the bound now reads "(assert total `setItem` call count over a 30-event scroll burst + 1.8 s settle is ≤ 8)" — exactly what `tools/test-phase-b-jsdom.mjs:483-487` implements (30 events, 1.8 s settle, counts **all** `setItem` calls, not positions-only writes). The "5 s scroll burst" wording is gone.
**App change:** none (plan text only; the test was left as-is — the plan was aligned to the test, per the verifier's first option).

## C4 — Plan §2.5(b) "save immediately" contradicted its own throttle

**File:** `PHASE-B-PLAN.md:31`
**What changed:** §2.5(b) now reads "when the nearest section above the viewport midpoint changes, it goes through the same throttled writer as (a) — no separate immediate write; the throttle governs." The code has no separate immediate path (`LessonPage.tsx:465` routes every scroll event through `saveThrottled`, `:431-455`, which may defer up to 1000 ms); the plan now says so.
**App change:** none (plan text only).

## C5 — B7 had no jsdom coverage (TEST-FIRST)

**File:** `tools/test-phase-b-jsdom.mjs` (test file only — no app file changed)

**What was added:**
- Header line 1: coverage now "(B1–B7, B9)"; header comment lines 53–55 summarise B7.
- Export-capture harness in `loadPage` (lines 223–230: `URL.createObjectURL` stub keeping the blob, `revokeObjectURL` no-op) and `exportedText()` on the returned page object (lines 341–356) — the same pattern as the Phase A file's A7 block.
- B7 block (lines 690–767, 5 checks on the success path): seeds a real pre-Phase-B state snapshot (no `positions` field, `completed` present, mirroring state-test section (b)); loads a lesson and asserts all old fields intact + `positions: {}`; loads `/settings`, clicks "Export data", captures the blob and asserts the JSON contains `"positions"` and keeps the old fields.

**Test-first record — run against the CURRENT (unchanged) code, before any app change:**
`node tools/test-phase-b-jsdom.mjs` → **38 PASS / 0 FAIL, exit 0** (log: `/tmp/phase-b-jsdom-b7-first-run.log`). All 5 new B7 checks passed on the first run:
- "B7 pre-Phase-B state loads: old fields intact, positions defaults to {}" PASS
- "B7 settings Export button exists" PASS
- "B7 export JSON was captured" PASS
- "B7 export JSON contains \"positions\"" PASS
- "B7 export JSON keeps the old fields" PASS

**Why it passed (evidence, not assumption):** the behaviour was already correct — `sanitizeState` has the explicit `positions:` entry (`src/lib/progress.tsx:202`, `DEFAULT_STATE.positions: {}` at `:72`), and export is whole-state serialisation (`src/components/SettingsPage.tsx:84-93`, `JSON.stringify(state, null, 2)`), so `positions` is included automatically. The verifier's C5 was a coverage gap, not a behaviour defect. **No app change was needed and none was made** — the smallest change that makes the test pass is zero app lines, because the test already passes.

**Plan update:** `PHASE-B-PLAN.md` B7 row now ends "(B7 block in `tools/test-phase-b-jsdom.mjs`)", stating the jsdom coverage exists.

## C6 — Worker A "failing-before 24 FAIL / 2 PASS" has no log artifact

**File:** `PHASE-B-WORKER-A-REPORT.md:24` (new note under the failing-before bullet)
**What changed:** added an explicit note: "no log artifact for this failing-before run exists on disk. The 24 FAIL / 2 PASS figure above is the worker's own record and is not independently re-runnable or verified; do not present it as a verified run. The passing-after figure (42/42) has been independently re-run and confirmed." The figure itself was **not** deleted and no log was invented.
**App change:** none.

## C7 — Plan §6 rollout SHAs / payload figures were unverifiable from this copy

**File:** `PHASE-B-PLAN.md:6` (header) and `:89` (§6 step 3)
**What changed:**
- Header: live site main is now stated as `4d1e586e` (Graph Lab deploy), with both heads confirmed via the sync records (source: `PHASE-B-PUSH-PREP.md` §1). The `ee67a3f` reference in §7 (rollback target) was intentionally left unchanged — the push-prep report §5 confirms it as the known-good restore point.
- §6 step 3 now states the verified facts, quoting `PHASE-B-PUSH-PREP.md` as the source: main head `4d1e586e`, source head `69210588`; `dist/` excluding PNGs measured **6,222,488 bytes**; the main push needs **THREE split pushes, not two** — M1 main bundle + small/medium assets (15 files, 3,684,646 bytes ≈ 3.68 MB), M2 Monaco bundle (3 files, 2,535,112 bytes ≈ 2.54 MB), M3 entry points last (5 files, 2,730 bytes ≈ 2.7 KB) — because all assets alone (6,219,758 bytes) exceed both the ~4.24 MB working limit and the ~6.1 MB HTTP 413 threshold. The step also notes asset hashes must be re-verified from a fresh `dist/` at push time (push-prep §4.3).
**App change:** none. No push was run; no sync record was touched.

## Re-verification (all run after the fixes, from `~/workspace/your_files/pymath-source/`)

| Command | Result |
|---|---|
| `npx tsc --noEmit --strict` | exit 0 |
| `npm run build` | exit 0, built in 13.91 s |
| `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL**, exit 0 |
| `node tools/test-phase-b-jsdom.mjs` | **38 PASS / 0 FAIL**, exit 0 — 33 previous + 5 new B7 checks (B1×4, B2×7, B3×6, B4×3, B5×7, B6×3, B7×5, B9×3) |
| `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL**, exit 0 |

## Files changed (3)

| File | Change |
|---|---|
| `PHASE-B-PLAN.md` | C1 (§2.4 order), C2 (B8), C3 (B2), C4 (§2.5(b)), C5 (B7 row), C7 (header + §6) |
| `PHASE-B-WORKER-A-REPORT.md` | C6 (failing-before annotation, :24) |
| `tools/test-phase-b-jsdom.mjs` | C5 (B7 block + export-capture harness; header coverage note) |

No app source file (`src/*`) was changed. No push was run. No sync record was touched.
