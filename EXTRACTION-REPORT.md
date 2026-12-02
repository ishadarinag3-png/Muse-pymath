# PyMath Academy source reconstruction (Option A) — Worker 1: lesson-data extraction report

**Date:** 2026-12-02 · **Source:** live v12 bundle `~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js`
(commit 7e41b673, 2,217,752 bytes as read here) · **Output:** `~/workspace/your_files/pymath-source/`

## What was delivered

| File | Contents | Size |
|---|---|---|
| `src/data/lessons-math.ts` | 72 maths lessons (`mathLessons`) | 1,151,910 B |
| `src/data/lessons-python.ts` | 62 Python lessons (`pythonLessons`) | 1,187,265 B |
| `src/data/lessons-ml.ts` | 26 ML lessons (`mlLessons`) | 703,203 B |
| `src/data/modules.ts` | 67 modules (`modules`, bundle display order per course) | 11,910 B |
| `src/data/projects.ts` | Both projects (`projects`) | 21,577 B |
| `tools/extract-data.mjs` | Reproducible extraction script (+ `tools/package.json`, acorn dep) | — |
| `tools/verify-extraction.mjs` | Independent verification script | — |
| `EXTRACTION-REPORT.md` | This report | — |

No components were built, the bundle was not edited, and no P0/P1 fixes were
implemented. No content was changed, re-worded, re-translated or "fixed":
every string (English + Punjabi/Gurmukhi) is reproduced byte-for-byte.

## Method

The bundle is minified JS, but the lesson data is plain JS evaluated in place:

1. **Parse** the bundle with acorn.
2. **Anchor** the data region: the helpers declaration
   (`i=(s,u)=>({en:s,pa:u})`, plus question helper `x`, worked-step helper `w`,
   term helper `E`, shared-defaults object `Jo`, reference helper `Po`) through
   the single statement declaring `dt`, `ix`, `ox`, `Fi`, `Fj`.
3. **Dependency closure:** starting from the roots `dt` (160-lesson array),
   `ix` (module ids per course, in display order), `ox` (module id →
   bilingual title), `Fi` (`csv-expense-report`) and `Fj`
   (`quiz-oop-project`), follow all free-identifier references over the
   top-level declarations in that region (203 declarations, including a few
   pure MathLab helper functions interleaved with the data and referenced by
   some initialisers). Unrelated declarators in the same statements are left
   out — notably the Lucide icon `C2 = ve(...)`, which needs the icon library.
   Free-variable analysis is scope-aware (function params, `let`/`const`
   block sequencing, `var` hoisting, `for`-loop variables); any genuinely
   unexplained external identifier aborts the run instead of being stubbed.
   Two real bugs in that analysis were found and fixed during this task and
   are documented in the script comments: a dangling-`else` that silently
   dropped spread-element references, and an Identifier case that ignored the
   bound-names set.
4. **Evaluate** only those declarations, in original source order, in a Node
   `vm` sandbox (no DOM, no network, no file access at eval time). Array-form
   starter code (`code:[...].join("\n")`, 12 lessons + 2 projects) evaluates
   to the joined string, exactly as the bundle value is at runtime.
5. **Emit** TypeScript with a small exact emitter: every string/key goes
   through `JSON.stringify` (Unicode preserved as UTF-8, escapes verbatim);
   `undefined` values are emitted explicitly (615 questions carry
   `answerKind: undefined`, from the `x()` helper's 6th parameter; 25 carry
   `answerKind: "output"`). Key order is preserved from the bundle objects.
   Each lesson file does `import type { Lesson } from './types'`;
   `modules.ts` imports `Module`, `projects.ts` imports `Project`.

Re-run with `node tools/extract-data.mjs` (defaults resolve the bundle and
output relative to the script). Dependency: `acorn`, installed under
`tools/` (`cd tools && npm i acorn`; see `tools/package.json`).

## Counts — bundle vs emitted (both recomputed)

| | Bundle | Emitted | Match |
|---|---|---|---|
| Lessons total | 160 | 160 | ✓ |
| — maths | 72 | 72 | ✓ |
| — Python | 62 | 62 | ✓ |
| — ML | 26 | 26 | ✓ |
| Modules total | 67 | 67 | ✓ |
| — maths / Python / ML | 20 / 41 / 6 | 20 / 41 / 6 | ✓ |
| Questions total | 640 | 640 | ✓ |
| Minutes total | 2,472 | 2,472 | ✓ |
| Projects | 2 (`csv-expense-report`, `quiz-oop-project`) | 2 | ✓ |

Cross-checks against `VERIFICATION-v10-audit.md` §5 and
`pymath-master/work-w2/state-rendering.md`: 640 questions (229 guided /
229 independent / 182 assessment by kind — the emitted files preserve the
bundle kinds), 92 lessons with `visual` SVG, 31 with `equation`, 15 with
`furtherReading`, 26 diagram kinds (`flow` 123, `types` 6, the rest 1–2 each).
One correction to the earlier reports: `simpleExplanation` is present on **23**
lessons, not 24 — the 24th occurrence of the string in the bundle is inside a
code comment (`// SIMPLE EXPLANATION: every lesson has a simpleExplanation
field …` at bundle offset ~1,457,213), not a lesson field.

## Field completeness (programmatic, field by field)

`tools/verify-extraction.mjs` re-extracts from the bundle, reads the emitted
`.ts` files back from disk, evaluates their array literals in a fresh `vm`
context, and deep-compares every value recursively (missing/extra keys and
value diffs reported by JSON path). Result: **0 diffs across all 160 lessons,
67 modules and 2 projects**; lesson order within each course matches the
bundle. Full lesson field inventory (count of lessons carrying the field):
`version, course, module, difficulty, reviewer, id, minutes, title,
description, requires, objectives, intro, analogy, theory, terms, diagram,
steps, code, output, codeNotes, mistake, questions, connection, summary,
reference` — all 160; `visual` 92; `equation` 31; `furtherReading` 15;
`simpleExplanation` 23. Question fields are uniformly
`kind, prompt, answer, hint, solution, answerKind`. Reference fields are
`title, url, edition` except one lesson (see §tsc below). Project fields
(both projects, identical set): `id, title, description, requires, sample,
output, requirements, guidance, code, solution, walkthrough, cases, checks`.
Leaf-value audit: every leaf is a string / finite number / boolean / null /
`undefined` — no functions or exotic values anywhere in the emitted data.
Referential checks: no duplicate lesson ids; every lesson's module is in
`modules.ts`; every `requires[]` entry resolves to a known lesson id; every
module has at least one lesson.

## Content spot-check (10 lessons, JSON serialisation vs bundle)

| Lesson | Course | Notes | Result |
|---|---|---|---|
| `understanding-numbers` | math | visual SVG + equation | PASS |
| `fractions` | math | equation + visual | PASS |
| `probability-distributions-intro` | math | format-model lesson (V5M05) | PASS |
| `python-setup` | python | has `simpleExplanation` | PASS |
| `python-csv` | python | array-form `code`, project link | PASS |
| `python-matplotlib` | python | `simpleExplanation`, non-stdlib import | PASS |
| `python-oop-example` | python | | PASS |
| `ml-landscape` | ml | v11 | PASS |
| `ml-preparing-data` | ml | v12 (V12M09) | PASS |
| `ml-unsupervised-learning` | ml | v11 | PASS |

10/10 PASS — serialisations identical after normalisation (key order
preserved by the emitter, so the JSON strings match exactly).

## Syntax / type checks (all actually run)

- `node --check` on type-stripped copies of all 5 emitted files: **exit 0 on
  all 5** (run by `verify-extraction.mjs`, step 6).
- `node tools/verify-extraction.mjs`: **ALL CHECKS PASSED, exit 0** (final run
  2026-12-02 ~04:05 IST; full output: 8 count checks, 0-diff deep comparison,
  10/10 spot-checks, leaf audit, 4 referential checks, 5× `node --check`).
- `tsc --noEmit --strict` (TypeScript 5.9.3 via npx, run against the 5 data
  files + `src/data/types.ts`): **exit 2, 4 errors — all gaps in `types.ts`,
  none in the data.** The data is verbatim bundle data (0-diff verified
  above), so these are type-definition corrections for the owner of
  `types.ts` (Worker 2 / app-shell worker — I did not edit that file):
  1. `lessons-math.ts(6362,7)` — lesson `completing-the-square`: its
     `quadratic` diagram carries an extra field `method: "square"`
     (`{kind:"quadratic", coefficients:[1,6,5], method:"square"}`); the
     `Diagram` union's quadratic member has no `method`. (The other
     quadratic lesson, `quadratic-equations`, has no `method` — so the
     field is optional, not required.)
  2. `lessons-python.ts(496,7)` and `(497,7)` — lesson `python-variables`:
     its `binding` diagram has `before: 10, after: 11` (numbers); the
     `Diagram` union declares `before`/`after` as `string`.
  3. `lessons-python.ts(15049,5)` — lesson `python-push-notifications`: its
     `reference` is `{title, url}` with no `edition`; `Reference.edition`
     is required in the type. This is the only 1 of 160 references without
     an edition.
  4. (Fixed during this task by the types owner) `modules.ts` originally
     failed with `Module '"./types"' has no exported member 'Module'`; the
     owner has since added `export interface Module { id: string; course:
     CourseId; title: BilingualText; }`, which matches the emitted shape
     exactly — the latest `tsc` run shows no error on `modules.ts`.
- Two `types.ts` comments were found to be inaccurate against the bundle
  (for the types owner, not blocking): it says `simpleExplanation` is on 24
  Python lessons (actual: 23; see above) and that `python-text-files` has
  no `code` field (actual: it has a full `code` string; `code` is present
  on all 160 lessons).

## Determinism

Re-running `node tools/extract-data.mjs` produces byte-identical files
(sha256 compared before/after a re-run: identical).

## Incidents / open items

- **Parallel-worker overwrite (resolved by re-run, needs coordinator
  awareness):** at 04:04:16 IST, while this extraction was running, another
  worker overwrote my `modules.ts` and `projects.ts` with temporary build
  stubs (headers: "TEMPORARY BUILD STUB — NOT Worker 1's real data …
  Delete from src/data/ before handing over; Worker 1 owns modules.ts /
  projects.ts"). My `lessons-*.ts` files were untouched. I re-ran the
  extractor, which restored the real data, and re-ran verification to a
  full pass afterwards. The stubs are gone from those two files. The
  coordinator should make sure no integration build still depends on the
  stub shapes (`COURSE_MODULES` / `MODULE_TITLES` / stub `projects.ts`),
  since the real files now export `modules` / `projects`.
- **Files I did not touch (other workers' files in the same directory):**
  `types.ts` (Worker 2 / app-shell worker), `__mock.ts`,
  `lessons.ts` — all left as found.
- **Open:** the 4 `tsc` errors above are `types.ts` gaps, for its owner to
  fix; nothing in my data files needs to change for them. No live-browser
  check was done (none required for extraction; content fidelity is
  established by the byte-level comparison against the bundle).
- **Not verified:** nothing in this task's verification list is unrun. The
  one thing not checked here is how the app consumes the data (components,
  routing) — that belongs to the shell/integration workers, not extraction.
