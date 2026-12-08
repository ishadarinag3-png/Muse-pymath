# PyMath Academy — Phase B Live-Defect Fix: Worker 3 Baseline (Pre-Fix)

**Date:** 2026-12-05 ~09:15 IST · **Status:** PHASE A COMPLETE — baseline recorded on the CURRENT un-fixed code. **Nothing has been pushed.** Phase B push awaits the coordinator's go-ahead (Worker 2 fix landed + reviewer READY + fact-source SOURCES PASS).

**The defect (confirmed live twice, 2026-12-05 ~09:01 and ~09:03 IST, cloud browser Environment 1):** on the live site (main `ac342a23`, source `64f99f50`), exact-position restore does NOT work — scroll to Worked example in the Addition lesson, wait 5s, leave via Dashboard, Continue returns to the TOP, and the Dashboard shows no stopped section/date. The jsdom suite does NOT catch this defect (see §2 — it passes 38/38 on the broken code).

## 1. Sync-record heads — CONFIRMED (no divergence)

| Branch | Sync record | Latest entry `commit_sha` | Entries |
|---|---|---|---|
| `main` | `~/workspace/your_files/pymath-v5/pages-muse-pymath.muse-github-snapshot-sync.json` | `ac342a23f823f159e12afbd94b876ccfda201598` | 19 (last entry = M3: `index.html`, `404.html`, `manifest.json`, `favicon.svg`, `.nojekyll`) |
| `source-reconstruction` | `~/workspace/your_files/pymath-source.muse-github-snapshot-sync.json` | `64f99f50950c7262a74f8bb789ee5d548cbcffe3` | 6 (19 paths, the Phase B source push) |

Both match the brief exactly. No sync record was modified in Phase A.

## 2. Baseline test results — all green on the BROKEN code (this is the point: jsdom does not catch the live defect)

Run from `~/workspace/your_files/pymath-source/` (a symlink to `~/workspace/goals/pymath-academy-clean-source-rebuild/files/pymath-source/`). All commands re-run fresh 2026-12-05 ~09:08–09:15 IST.

| # | Command | Result | Exit |
|---|---|---|---|
| 1 | `npx tsc --noEmit` | clean, no errors | 0 |
| 2 | `npm run build` | built in 19.77 s; `dist/assets/index-C_wRIOt2.js` 2,972.67 kB, `LessonPage-DeKQ_B5m.js` 15.91 kB — **same hashed filenames as live** | 0 |
| 3 | `node tools/test-phase-b-state.mjs` | **42 PASS / 0 FAIL** | 0 |
| 4 | `node tools/test-phase-b-jsdom.mjs` | **38 PASS / 0 FAIL** (B1–B9 incl. B3 restore within ±40 px, B6 stopped section + date) | 0 |
| 5 | `node tools/test-phase-a-state.mjs` | **44 PASS / 0 FAIL** | 0 |
| 6 | `node tools/test-phase-a-jsdom.mjs` | **116 PASS / 0 FAIL** | 0 |
| 7 | `node tools/validate-data.mjs` | ALL CHECKS PASSED — 160 lessons, 67 modules, 640 answers | 0 |
| 8 | `node tools/verify-extraction.mjs --bundle <v12 bundle>` | ALL CHECKS PASSED — lessons 160 = 160, questions 640 = 640, minutes 2472 = 2472, modules 67 = 67, 0 unexpected diffs (55 accepted plan-mandated note diffs), 10/10 spot checks | 0 |

### ⚠️ Caveat on check 8 — verify-extraction vs the CLEAN-SOURCE bundle

`node tools/verify-extraction.mjs --bundle dist/assets/index-C_wRIOt2.js` (the freshly built clean-source bundle) **fails, exit 1**:

```
Error: Could not locate the data region in the bundle (helpers/dt/Fj anchors not found).
    at extractBundle (tools/extract-data.mjs:81)
```

Cause: `tools/extract-data.mjs` anchors on v12-bundle minified shapes (`i=(s,u)=>({en:s,pa:u})`, `Fj={id:"quiz-oop-project"`). The clean-source bundle minifies differently (`quiz-oop-project` is present, 2 occurrences, but the exact anchor statements are not). This is a **pre-existing tooling limitation, not a code defect** — W1/W2 hit the same thing in Phase B verification and ran the check against the v12 bundle instead (`~/workspace/your_files/pymath-v12/pages-muse-pymath/assets/index-8bGMETcu.js`), which is what check 8 above does and it passes. The emitted `src/data/*.ts` are unchanged vs v12 by that check. **Do not present the clean-source-bundle run as passing; it was run and it fails on anchors.** If Worker 1/2 or the reviewer wants extraction verified against the new bundle, the extractor needs new anchors — out of scope for this worker.

## 3. Fresh `dist/` measurement (rebuilt during baseline, hashes identical to live)

- `dist/` excluding PNGs: **6,222,488 bytes** — matches `PHASE-B-PUSH-PREP.md` §4 exactly (M1 3,684,646 + M2-with-ttf 2,535,112 + M3 2,730).
- All hashed filenames identical to the prep doc: `index-C_wRIOt2.js`, `LessonPage-DeKQ_B5m.js`, `MonacoEditor-D-Gbu-qj.js`, `MonacoEditor-CVIr70ey.css`, `index-BDXvuXof.css`, etc.
- PNG icons (already on main from `ee67a3f`): `apple-touch-icon.png` 22,678 + `icon-192.png` 24,846 + `icon-512.png` 106,861 — **NOT pushed**.
- `assets/codicon-DCmgc-ay.ttf` 80,340 — **BINARY, text-only snapshot tool, never on main — EXCLUDED from every manifest** (see §4 M2).

## 4. Prepared manifests (NOT executed — regenerate at push time after the fix rebuild, hashes will change)

All in `/tmp/` (NUL-delimited, trailing NUL verified). **Warning:** `/tmp` is wiped by a restart — the file lists below are authoritative and the manifests must be regenerated before pushing if `/tmp` was cleared. The three main manifests below reflect the CURRENT un-fixed dist; after Worker 2's fix the rebuild will change bundle hashes, so regenerate them from the fresh `dist/` and re-verify sizes before pushing.

### M1 — main bundle + small/medium assets → `main` (15 files, 3,684,646 B)
File: `/tmp/phase-b-fix-main-M1.txt` (445 B, 15 NULs, trailing NUL ✓)

`assets/index-C_wRIOt2.js` (2,972,667) · `assets/WorkedSteps-Bsi7phm-.js` (303,262) · `assets/editor.worker-CdtUXE0K.js` (231,308) · `assets/MathLab-D2rD3grW.js` (69,898) · `assets/index-BDXvuXof.css` (33,436) · `assets/WorkedSteps-DuyGZDWk.css` (31,470) · `assets/LessonPage-DeKQ_B5m.js` (15,906) · `assets/PythonLab-ClcEqkyI.js` (14,887) · `assets/python-CK9EZjEf.js` (4,101) · `assets/ProjectsWorkshop-BdGxEl4G.js` (3,647) · `assets/pyodideWorker-DcVRx9SB.js` (3,237) · `assets/BilingualText-BAzPJx2H.js` (269) · `assets/rotate-ccw-4_I0a2tf.js` (201) · `assets/play-CsrnkjQI.js` (191) · `assets/arrow-left-BV3-_sJU.js` (166)

### M2 — Monaco bundle → `main` (2 files, 2,454,772 B — .ttf EXCLUDED)
File: `/tmp/phase-b-fix-main-M2.txt` (65 B, 2 NULs, trailing NUL ✓)

`assets/MonacoEditor-D-Gbu-qj.js` (2,283,777) · `assets/MonacoEditor-CVIr70ey.css` (170,995)

### M3 — entry points LAST → `main` (5 files, 2,730 B)
File: `/tmp/phase-b-fix-main-M3.txt` (56 B, 5 NULs, trailing NUL ✓)

`index.html` (988) · `404.html` (1,020) · `manifest.json` (439) · `favicon.svg` (283) · `.nojekyll` (0)

Check: 3,684,646 + 2,454,772 + 2,730 = **6,142,148** (= 6,222,488 dist excl. PNGs, minus the 80,340 B excluded `.ttf`) ✓

Note on a manifest-generation trap hit during prep: `printf '...\0...'` mangles a path that starts with a digit after a NUL (`\0404.html` is parsed as octal `\040` + `4.html`). M3 was rebuilt with Python (`b'\x00'.join(...) + b'\x00'`) and verified by decoding. **Use the Python form, not printf, when regenerating manifests at push time.**

## 5. Source manifest — TO BE FINALIZED at push time (depends on Worker 2's changed files)

The source push → `source-reconstruction` will contain the fix's changed source files + fix reports. Files certain to be included (all present in the source dir now):

- `PHASE-B-FIX-W3-BASELINE.md` (this file)
- `PHASE-B-PUSH-PREP.md`, `PHASE-B-PUSH-REPORT.md` (updated at push time — include the final versions)
- Worker 1's report + failing regression test (paths TBD when Worker 1 lands them)
- Worker 2's report + changed source files (paths TBD when the fix lands — expected candidates: `src/components/LessonPage.tsx`, `src/components/Layout.tsx`, possibly `src/lib/progress.tsx`, `tools/test-phase-b-jsdom.mjs` if the regression test lives there)
- Reviewer report + fact-source verifier report (TBD)
- `PHASE-B-FIX-W3-PUSH-REPORT.md` (written after the pushes)

Do NOT re-push the full 19-file Phase B manifest — only changed files + new reports. Regenerate the source manifest with Python (NUL-delimited + trailing NUL) at push time, outside the source dir (`/tmp/phase-b-fix-source-manifest.txt`).

## 6. Prepared push commands (NOT executed)

Each push surfaces an approval card the user must tap promptly — tell the coordinator before each so the main agent can tell the user.

```bash
# 1. Source → source-reconstruction (after reviewer READY + SOURCES PASS)
/opt/hatch/bin/github push-files --owner ishadarinag3-png --repo Muse-pymath \
  --branch source-reconstruction --message "Phase B fix: exact-position restore (live defect) — source" \
  --source-dir ~/workspace/your_files/pymath-source \
  --paths-file /tmp/phase-b-fix-source-manifest.txt
# then: verify head SHA, append source sync record (.tmp-* then atomic replace)

# 2. Rebuild dist: npm run build (exit 0), re-verify hashes/sizes, regenerate M1/M2/M3 manifests

# 3. M1 → main
/opt/hatch/bin/github push-files --owner ishadarinag3-png --repo Muse-pymath \
  --branch main --message "Phase B fix: exact-position restore — bundle (1/3)" \
  --source-dir ~/workspace/your_files/pymath-source/dist \
  --paths-file /tmp/phase-b-fix-main-M1.txt
# 4. M2 → main (message "... — Monaco (2/3)"); 5. M3 → main (message "... — entry points (3/3)")
# After EACH main push: verify head SHA, append main sync record (.tmp-* then atomic replace)
```

If a restart kills a push: CHECK what landed on the branch before retrying (connector branch-aware read or the push response's ref→SHA mapping); never re-push blindly. If any push fails HTTP 413: stop, split further, report — do not force it. **Do NOT roll back main to `ee67a3f`** — the site is not degraded and the fix goes forward.

## 7. What is still NOT verified (live — for the main agent AFTER the pushes)

- Exact-position restore on the real site (scroll to Worked example, wait 5s, leave via Dashboard, return via Continue — lands at the exact position, not the top)
- Auto-save surviving reload and tab close/reopen
- Dashboard Continue showing stopped section + date
- `#practice` deep link still winning over a saved position
- Reset returning a lesson to top; other lessons keeping positions
- Phase A regression spot-check (Mark as completed / Mastered / dashboard counts / per-lesson reset)
- Homepage and one lesson page showing no regression

**No live-browser result is claimed in this report.**
