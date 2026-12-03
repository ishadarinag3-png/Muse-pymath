# Graph Lab fix — Worker C push prep report (finish phase)

- **Role:** Worker C — push preparation and execution. **Phase 1 (prepare) only.**
- **Status: READY TO PUSH — nothing pushed.** No source code changed by this worker.
- **Date:** 2026-12-03 ~08:46–09:00 IST (prep run)
- **Source:** `~/workspace/your_files/pymath-source/` (branch `source-reconstruction`, last pushed commit `71a6b1a7`)
- **Live main:** `a1631136`

## 1. What was read

- `work-graphlab-wA.md` §3 — changed files: `src/components/MathLab.tsx`, new `tools/test-graphlab-render.mjs`, logs `work-graphlab-wA-unfixed.log` / `work-graphlab-wA-fixed.log`, plus reports.
- Source sync record `~/workspace/your_files/pymath-source.muse-github-snapshot-sync.json` — last entry `71a6b1a7`, which pushed the full reset-phase file set.
- Main sync record `~/workspace/your_files/pymath-v5/pages-muse-pymath.muse-github-snapshot-sync.json` — last entry `a1631136` (rest manifest) preceded by `68079c2` (bundle-only manifest). The split pattern is mirrored below.

## 2. Source push manifest (branch `source-reconstruction`)

Manifest file (NUL-delimited, outside the source dir):
`~/workspace/your_files/pymath-graphlab-source-push.paths`

| # | Path (relative to `pymath-source/`) | Bytes |
|---|---|---|
| 1 | `src/components/MathLab.tsx` | 116,563 |
| 2 | `tools/test-graphlab-render.mjs` | 15,331 |
| 3 | `work-graphlab-wA.md` | 7,410 |
| 4 | `work-graphlab-wA-unfixed.log` | 4,366 |
| 5 | `work-graphlab-wA-fixed.log` | 2,800 |
| 6 | `work-graphlab-wB.md` | 6,494 |
| 7 | `work-graphlab-wC.md` | 12,322 |
| 8 | `FIX-REPORT-reset.md` | 8,294 |
| 9 | `REVIEW-reset.md` | 9,951 |
| 10 | `VERIFICATION-reset-fact-source.md` | 17,545 |
| 11 | `work-graphlab-finish-wC.md` (this report) | 10241 |

**Subtotal (files 1–10, verified on disk): 201,076 bytes. Total including this report: 211317 bytes (~0.20 MiB) — far under the ~6.1 MB HTTP 413 limit.**

Why files 8–10 are included: `FIX-REPORT-reset.md` (mtime Dec 2 22:15) and `REVIEW-reset.md` (22:11) are newer than every other file in the `71a6b1a7` push, and `VERIFICATION-reset-fact-source.md` (22:08) is from the same wrap-up — an mtime scan of the whole source tree (excluding `dist*/`, `node_modules/`) shows these three as the only non-graphlab files touched after the reset push era. They may already match the branch, in which case re-pushing them is a harmless no-op; if they were edited after the push, including them is required for the branch to match disk. No other file in the tree changed since `71a6b1a7` (verified by mtime scan). `dist/`, `dist-graphlab-test/`, `dist-phase-a-test/` are excluded.

### ⚠️ NOT YET IN THE MANIFEST — append before Phase 2

The four finish-phase reports **do not exist yet** (checked 2026-12-03 ~08:46 IST):

- `work-graphlab-finish-wA.md`
- `work-graphlab-finish-wB.md`
- `REVIEW-graphlab.md`
- `VERIFICATION-graphlab-fact-source.md`

**Phase 2 pre-flight:** once they exist, append them to the manifest and recompute the total before pushing:

```bash
cd ~/workspace/your_files
printf '%s\0' 'work-graphlab-finish-wA.md' 'work-graphlab-finish-wB.md' 'REVIEW-graphlab.md' 'VERIFICATION-graphlab-fact-source.md' >> pymath-graphlab-source-push.paths
python3 -c "
import os
raw = open('pymath-graphlab-source-push.paths','rb').read()
paths = [p.decode() for p in raw.split(b'\0') if p]
base = '/home/hatch/workspace/your_files/pymath-source'
missing = [p for p in paths if not os.path.exists(os.path.join(base, p))]
total = sum(os.path.getsize(os.path.join(base, p)) for p in paths if os.path.exists(os.path.join(base, p)))
print(len(paths), 'files,', total, 'bytes, missing =', missing)
"
```

Expected addition is only a few tens of KB; the total will still be ~0.25 MiB, far under the limit. Do NOT push the source manifest until this step is done and `missing` is empty.

## 3. Main push plan (branch `main`, source dir `pymath-source/dist`)

Dist was rebuilt by another agent at Dec 3 03:17 IST (after Worker A's fix build). The rebuild reproduced **identical hashes** (`index-BOEZQ0Dz.js`, `MathLab-ComlW3GQ.js`, `index-BDXvuXof.css` — same as the fix build), so the manifests below, computed from the current `dist/`, should still match after the Phase 2 rebuild. **Phase 2 must still re-verify hashes/sizes after its own rebuild and regenerate the manifests if anything changed.**

### Manifest A — bundle alone (push FIRST)

File: `~/workspace/your_files/pymath-graphlab-main-A.paths`

| Path (relative to `pymath-source/dist/`) | Bytes |
|---|---|
| `assets/index-BOEZQ0Dz.js` | 2,970,927 |

**Total: 2,970,927 bytes (2.83 MiB).** Matches the previous split's bundle size (~2.97 MB).

### Manifest B — everything else, `404.html` / `index.html` / `manifest.json` LAST (push SECOND)

File: `~/workspace/your_files/pymath-graphlab-main-B.paths`

| Path (relative to `pymath-source/dist/`) | Bytes |
|---|---|
| `.nojekyll` | 0 |
| `favicon.svg` | 283 |
| `assets/BilingualText-V4V_Bb3X.js` | 269 |
| `assets/LessonPage-m_8GF1Y0.js` | 13,854 |
| `assets/MathLab-ComlW3GQ.js` | 69,898 |
| `assets/MonacoEditor-CRVfOKiz.js` | 2,283,777 |
| `assets/MonacoEditor-CVIr70ey.css` | 170,995 |
| `assets/ProjectsWorkshop-BEFdWo3B.js` | 3,647 |
| `assets/PythonLab-DgcN2IYB.js` | 14,887 |
| `assets/WorkedSteps-DuyGZDWk.css` | 31,470 |
| `assets/WorkedSteps-znn7DL0M.js` | 303,262 |
| `assets/arrow-left-DqvDx0NX.js` | 166 |
| `assets/editor.worker-CdtUXE0K.js` | 231,308 |
| `assets/index-BDXvuXof.css` | 33,436 |
| `assets/play-65O7R7lF.js` | 191 |
| `assets/pyodideWorker-DcVRx9SB.js` | 3,237 |
| `assets/python-rc4YGW4m.js` | 4,101 |
| `assets/rotate-ccw-KXSqYESU.js` | 201 |
| `404.html` | 1,020 |
| `index.html` | 988 |
| `manifest.json` | 439 |

**Total: 3,167,429 bytes (3.02 MiB) across 21 files.** A + B = 6,138,356 bytes, which is exactly the `dist/` total excluding the 4 binary files below — coverage verified programmatically (every non-excluded dist file covered exactly once, nothing missing, nothing extra).

### Excluded from both main manifests (known blocker, unchanged)

| File | Bytes | Reason |
|---|---|---|
| `icon-512.png` | 106,861 | Snapshot-push tool is UTF-8 text only — PNGs cannot ride it |
| `icon-192.png` | 24,846 | Same |
| `apple-touch-icon.png` | 22,678 | Same |
| `assets/codicon-DCmgc-ay.ttf` | 80,340 | Same — binary font, cannot ride the tool |

Note: the `.ttf` was **also absent from the previous main push `a1631136`** (no `.ttf` in its paths), so this is a pre-existing gap, not a new one. The three logo PNGs remain the known blocker from Phase A — they still need a separate upload (GitHub website or git); until then the icon links 404 and the site falls back to the SVG favicon.

## 4. Exact push commands (Phase 2 only, on go-ahead)

### Step 1 — source → `source-reconstruction`

```bash
/opt/hatch/bin/github push-files --owner ishadarinag3-png --repo Muse-pymath --branch source-reconstruction --message "Graph Lab fix: styled SVG classes, grid, ticks, point dots + render test" --source-dir ~/workspace/your_files/pymath-source --paths-file ~/workspace/your_files/pymath-graphlab-source-push.paths
```

### Step 2 — rebuild dist, re-verify, regenerate manifests if hashes changed

```bash
cd ~/workspace/your_files/pymath-source && npm run build
```

Then re-run the manifest verification (same python check as §2) against the fresh `dist/`; if any hash/size differs, rebuild the A/B manifests from the fresh file list before pushing.

### Step 3 — main manifest A (bundle) → `main`

```bash
/opt/hatch/bin/github push-files --owner ishadarinag3-png --repo Muse-pymath --branch main --message "Graph Lab fix: rebuilt bundle (index)" --source-dir ~/workspace/your_files/pymath-source/dist --paths-file ~/workspace/your_files/pymath-graphlab-main-A.paths
```

### Step 4 — main manifest B (rest, index/manifest last) → `main`

```bash
/opt/hatch/bin/github push-files --owner ishadarinag3-png --repo Muse-pymath --branch main --message "Graph Lab fix: rebuilt site assets" --source-dir ~/workspace/your_files/pymath-source/dist --paths-file ~/workspace/your_files/pymath-graphlab-main-B.paths
```

## 5. After EACH successful push

1. **Record it:** append `{owner, repo, branch, source_dir, commit_sha, paths}` to the matching sync record — source pushes to `~/workspace/your_files/pymath-source.muse-github-snapshot-sync.json`, main pushes to `~/workspace/your_files/pymath-v5/pages-muse-pymath.muse-github-snapshot-sync.json`. Write `.tmp-*` then atomic-replace (never edit the live file in place). `source_dir` values to use: `/home/hatch/workspace/your_files/pymath-source` (source) and `/home/hatch/workspace/your_files/pymath-source/dist` (main), matching the existing entries.
2. **Verify the head SHA via the connector** with `get_commit` on the new SHA. Note: `list_commits` / `get_file_contents` are branch-blind and return `main`'s data — they cannot verify the `source-reconstruction` branch.
3. **If a push times out or a service restart kills it:** check what landed on the branch first (via the connector) before retrying — never re-push blindly. Each push surfaces an approval card the user must tap promptly; approvals have timed out before.

## 6. Notes / caveats

- **Nothing was pushed in Phase 1.** The three manifest files exist on disk and are verified against current file contents; the source manifest still needs the four finish-phase reports appended (§2).
- The earlier `work-graphlab-wC.md` (12,322 bytes, Dec 2 22:37) is Worker C's verification report (baseline + post-fix re-verify, 29/29 render test), not this push-prep report — it is included in the source manifest as file 7, mirroring the `71a6b1a7` push which included `work-reset-wC.md`.
- During manifest verification the first run caught a concurrent `dist/` rebuild in progress (03:17 IST, another agent) and reported transient missing files; the re-run after the rebuild completed verified cleanly with identical hashes. Do not run manifest verification while a build is in flight.
- No live-browser claim is made here — no subagent has live-browser access. A live check on the deployed site is still needed after the main push to confirm the graph is visibly drawn.
