# PyMath Academy — Fix Report for the Second External Audit (audit-2)

**Date:** 2026-12-02 · **Scope:** triage + fix the second external audit (v10 build, 134 lessons) against the clean source reconstruction (160 lessons, branch `source-reconstruction`, commit `915cd6bb`). **Work only in `~/workspace/your_files/pymath-source/`. No live-bundle, v12-copy or zip edits. No push.** Five agents + one fix pass + one focused re-check (coordinator + 2 workers + independent reviewer + fact-and-source verifier + fix-pass agent + re-check agent). **Both verifiers pass: independent reviewer READY (0 defects); fact-and-source verifier SOURCES FAIL → all defects closed → re-check READY.**

Per-finding triage verdicts: `TRIAGE-audit2.md`. Worker reports: `work-audit2-wA.md`, `work-audit2-wB.md`, `work-audit2-fixpass.md`. Reviews: `REVIEW-audit2.md`, `REVIEW-audit2-recheck.md`. Fact verification: `VERIFICATION-audit2-fact-source.md`.

## 1. What changed, per file

### Worker A (triage-verify + items 1, 2, 7 + CI script + Practice-key fix)
| File | Change |
|---|---|
| `src/components/Layout.tsx` | Skip link is now a `<button>` that focuses `<main>` in place (base tag untouched) |
| `src/components/LessonPage.tsx` | Renders `simpleExplanation` under the title ("In simple words" / "ਸਰਲ ਸ਼ਬਦਾਂ ਵਿੱਚ", draft-marked); Practice exercises keyed `key={i}` instead of `key={question.kind}`; Practice headings from `question.kind` |
| `src/data/lessons-python.ts` | `python-style-refactoring` q3 103→89 chars; `python-gui-automation` q0 130→72 chars |
| `src/data/lessons-ml.ts` | `ml-ensembles` q3 126→96; `ml-unsupervised-learning` q1 134→97; `ml-neural-networks` q3 111→88 (all verified meaning-preserving; dropped detail retained in solutions) |
| `src/data/types.ts` | Stale comment corrected (24 → 23 `simpleExplanation` lessons) |
| `tools/validate-data.mjs` | **New.** CI data-validation script (see §2) |
| `tools/check-audit2.mjs` | **New.** 9 jsdom DOM assertions for the audit-2 fixes |
| `tools/verify-extraction.mjs` | Extraction allowlist updated (5 answer diffs; spot-check uses the same allowlist) |
| `README.md` | Validator + check script documented |

### Worker B (items 4, 6-storage, 8, lower-priority)
| File | Change |
|---|---|
| `src/lib/math.ts` | `normalizeAnswer`: fractions via BigInt gcd, ratios, leading-dot decimals, strict Western thousands separators |
| `src/workers/pyodideWorker.ts` | Discard sink during package load, pre-import of top-level imports, `extractTopLevelImports` + `assembleResult` exports, stderr separated from real exceptions (`LabResult.stderr`) |
| `src/components/PythonLab.tsx` | Check compares `output + stderr`; stderr block (`<h3>Standard error output</h3>`, `data-testid="python-stderr"`); Seaborn honest note + footer correction |
| `src/lib/progress.tsx` | `preferredTheme` / `defaultState` (OS-theme initial default), `storage` listener + `externalStateUpdate` (last-write-wins) |
| `src/components/Layout.tsx` | Focus `#main-content` on route change (no hash) |
| `src/styles/index.css` | 19 font URLs pinned `@latest` → `@5.3.0` |
| `src/data/lessons-python.ts` | `python-text-files` shelve lines commented out + output aligned + notes rewritten (EN+PA); `python-matplotlib` / `python-pillow-images` honesty fixes |
| `src/data/lessons-ml.ts` | `ml-setup` Seaborn honesty fix |
| `tools/p1-1-test/check-imports.mjs` | Seaborn → `NOT-IN-PYODIDE`; A5 expects 24/5 (was 26/3) |
| `tools/p1-1-test/check-static.mjs` | Footer checks updated to new wording (+ Seaborn-not-loadable guard) |
| `tools/verify-extraction.mjs` | ACCEPTED_DIFFS + 33 audit-2 Worker B entries |
| `tools/test-audit2-wb.mjs` | **New.** 82 checks, no framework (test-first baseline before fixes: 19 PASS / 41 FAIL) |
| `tools/edit-lessons-audit2-wb.py` | Lesson-data edit script (already applied — do NOT re-run blindly; assertions expect the old strings) |

### Fix pass (verifier defects D1–D5 + reviewer polish)
| File | Change |
|---|---|
| `src/components/PythonLab.tsx:551` | `label("Standard error output", "ਸਟੈਂਡਰਡ ਗਲਤੀ ਆਉਟਪੁੱਟ")` — hand-written Gurmukhi half, draft-marked in-file (was English Title Case) |
| `tools/pyodide-e2e-audit2.mjs` + `tools/pyodide-e2e-audit2.log` | **New.** Real-Pyodide 12-case runner + kept cold-cache log (D2 evidence) |
| `src/data/lessons-python.ts`, `src/data/lessons-ml.ts` | 19 in-file draft comments on new Punjabi strings; `python-text-files` codeNotes[9..14] reworded to past tense (EN+PA) |
| `src/components/PythonLab.tsx` | 4 draft comments (stderr, TF/Seaborn notes, footer) |
| `src/components/LessonPage.tsx` | 1 draft comment added (Practice headings) |
| `work-audit2-wA.md`, `work-audit2-wB.md` | Wording/line-number corrections ("REFUTED" → "FIXED (by Worker A)"; slug wording; stale line numbers) |
| `tools/validate-data.mjs` | Header comment (d) now past tense |
| `tools/check-audit2.mjs` | Log line lists only the two project ids |

## 2. CI data-validation script (the audit's insight, built)

`tools/validate-data.mjs` — run with `node tools/validate-data.mjs` (documented in `README.md`). Loads `src/data/*.ts` and checks: (a) every answer ≤ 100 chars; (b) every lesson has exactly 4 questions; (c) no duplicate lesson ids; (d) no kind-keyed React keys in source (census of the `guided|guided` pattern); (e) every prerequisite id resolves; (f) every lesson's module exists. Exits non-zero on any failure with counts. **Before fixes: exit 1 (2 failures). After: exit 0, ALL CHECKS PASSED.**

## 3. Verification (exact commands, exit codes, counts — all in `~/workspace/your_files/pymath-source/`)

| Command | Result |
|---|---|
| `npx tsc --noEmit --strict` | exit 0 (re-run by reviewer and re-checker) |
| `npm run build` | exit 0 (~14–24 s; entry 2,964.76 kB) |
| `node tools/validate-data.mjs` | exit 0, ALL CHECKS PASSED |
| `node tools/verify-extraction.mjs` | exit 0, 0 unexpected diffs, 55 accepted, 10/10 spot checks |
| `node tools/test-graph-parser.mjs` | 152/152, exit 0 |
| `node tools/test-worker-c-fixes.mjs` | 23/23, exit 0 |
| `node tools/test-audit2-wb.mjs` | **82 PASS / 0 FAIL**, exit 0 (baseline before fixes: 19/41) |
| `node tools/check-audit2.mjs` | **9/9 PASS** (was 6/9 pre-fix) |
| `node tools/p1-1-test/check-imports.mjs` | ALL PASSED (29/29 table; A5 24/29 loadable, 5 blocked) |
| `node tools/p1-1-test/check-static.mjs` | 35/35 PASS |
| `node tools/pyodide-e2e-audit2.mjs` | **12 PASS / 0 FAIL** (cold cache; reproduced twice by the re-checker: warm + cold) |
| `node ~/workspace/tools/jsdom-render/vmrender.mjs <pages> /Muse-pymath '<routes>'` | Pages build 21/21 PASS (Worker A); fresh `dist/` 6/6 PASS (Worker B) |
| `tools/verify-fixes.sh` | **11 PASS / 4 FAIL / 1 MANUAL — identical to the reconstruction baseline, no regression** (05b check-shape artifact disproven by jsdom + source; 09/12/13 out-of-scope P2/P3; 14 MANUAL resolved at source level) |

## 4. Verifier verdicts

- **Independent reviewer: READY, 0 defects** (`REVIEW-audit2.md`). Re-ran tsc, build (twice), validator, extraction, harness, parser 152/152, Worker C 23/23, audit2-wb 82/0, check-audit2 9/9, import/static checks, own 13-payload suite against the real parser (all `error=invalid`, zero side effects), own data loader (5 answers ≤100, meaning preserved; 0 of 640 answers in Gurmukhi), own jsdom script (Practice headings correct, 0 duplicate-key errors). Fetched the live Pyodide 0.27.7 lock independently: seaborn 0, tensorflow 0 — confirming the 24/29 census correction. **Key reconciliation:** Worker A is right on duplicate keys; Worker B's "REFUTED" was wrong (it observed the post-fix state) — wording corrected in the fix pass, no code change needed.
- **Fact-and-source verifier: SOURCES FAIL → defects closed → re-check READY** (`VERIFICATION-audit2-fact-source.md`, `REVIEW-audit2-recheck.md`). The FAIL was scoped: D1 (English PA half — fixed with hand-written Gurmukhi), D2 (12/12 Pyodide run unverifiable — re-run cold-cache with script + log kept in-repo, reproduced twice by the re-checker), D3 (draft marking report-only — now 19 + 4 + 1 in-file comments), D4 (line-number/wording nits — corrected), D5 (no `.git` in workspace — recorded as unverifiable, nothing invented). Everything else confirmed with independent evidence (seaborn correction via live lock fetch; five answers measured; triage verdicts; loader position; fonts 19/19 HTTP 200; counts 69 / 23 / 160 / 640).

## 5. Honest limits — NOT VERIFIED here (for the main agent's live-browser check)

Real Pyodide package loads in a browser, warm second-run behaviour and the 60 s allowance by measurement, Monaco editing, Graph Lab interaction, 404 deep-link boot, skip-link keyboard use, two-tab sync, OS-theme behaviour, focus/screen-reader behaviour, font rendering, dark-mode rendering, first-load timing. `ml-setup` can never pass Check exactly (version-dependent output). Owner confirmation still pending for all new Punjabi draft strings. Branch/push state needs a git checkout (no `.git` exists in the workspace copy; the source path is a symlink to the goals-tree copy — one copy, not two).

## 6. What still needs the user's decision before a push

1. **Self-host Pyodide + service worker vs stay on the CDN** — costed ≈53 MB (core 13.5 MB + 19-wheel lesson closure), CDN as fallback; full dist not recommended. Grows the repo and changes deployment.
2. **Mastery gaming** — keep the open design, or adopt the "attempt before solution" nudge + progress flag.
3. **Owner confirmation of all new Punjabi draft strings** (all draft-marked in-file).
4. **Push/deployment itself** — nothing in this task was pushed; the source with these fixes is push-ready for the main agent to present and the user to approve. The live site remains on `main` `7e41b673` until the user decides.
