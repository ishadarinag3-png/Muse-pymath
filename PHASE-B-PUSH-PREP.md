# PyMath Academy — Phase B Push Preparation (Worker C / Push Worker 3)

**Date:** 2026-12-04 (prepared ~17:25 UTC / 22:55 IST) · **Status:** PREPARED — WAITING for coordinator go-ahead (reviewer READY + fact-source SOURCES PASS). **Nothing has been pushed.**

## 1. Sync-record heads — CONFIRMED

| Branch | Sync record | Latest entry `commit_sha` | Expected | Result |
|---|---|---|---|---|
| `main` | `~/workspace/your_files/pymath-v5/pages-muse-pymath.muse-github-snapshot-sync.json` | `4d1e586e60c5a35f2726cf09c69dac584ebc1eb7` | `4d1e586e…` | ✅ CONFIRMED |
| `source-reconstruction` | `~/workspace/your_files/pymath-source.muse-github-snapshot-sync.json` | `692105887b87de4a851f16307711be0150a20b36` | `69210588…` | ✅ CONFIRMED |

Main head `4d1e586e` is the Graph Lab deploy (20 paths incl. `index.html`, `404.html`, `manifest.json`, favicon, assets). Source head `69210588` is the Graph Lab source push (MathLab + Graph Lab test/work files + reports). Both match the brief exactly — no divergence, no stop condition triggered.

## 2. Source push manifest (→ `source-reconstruction`, ONE push)

9 files, **146,569 bytes total (~143 KiB)** — far below the ~4.24 MB working limit. No split needed.

| # | Path (relative to `~/workspace/your_files/pymath-source/`) | Bytes | Origin |
|---|---|---|---|
| 1 | `src/data/types.ts` | 8,170 | Worker A |
| 2 | `src/lib/progress.tsx` | 19,316 | Worker A |
| 3 | `tools/test-phase-b-state.mjs` | 10,053 | Worker A |
| 4 | `src/components/LessonPage.tsx` | 32,567 | Worker B |
| 5 | `src/components/Layout.tsx` | 14,458 | Worker B |
| 6 | `src/components/Dashboard.tsx` | 13,523 | Worker B |
| 7 | `tools/test-phase-b-jsdom.mjs` | 27,882 | Worker B |
| 8 | `PHASE-B-PLAN.md` | 15,567 | Coordinator |
| 9 | `PHASE-B-WORKER-A-REPORT.md` | 5,033 | Worker A |
| | **TOTAL** | **146,569** | |

Planned command (after go-ahead; approval card will surface — tell the coordinator first so the main agent can tell the user to tap it promptly):

```bash
/opt/hatch/bin/github push-files --owner ishadarinag3-png --repo Muse-pymath \
  --branch source-reconstruction --message "Phase B: auto-save + exact-position restore (source)" \
  --source-dir ~/workspace/your_files/pymath-source \
  --paths-file /tmp/phase-b-source-manifest.txt
```

The `--paths-file` is NUL-delimited and lives OUTSIDE the source dir (`/tmp/phase-b-source-manifest.txt`, prepared copy — see §5). It must be **regenerated at push time** to pick up §3 additions.

## 3. Reports NOT yet in the manifest (do not exist yet — add when they land)

- `PHASE-B-WORKER-B-REPORT.md` — **missing** (Worker B implementation report; expected, not yet written)
- `PHASE-B-VERIFY-W1.md` — **missing**
- `PHASE-B-VERIFY-W2.md` — **missing**
- `REVIEW-phase-b.md` (reviewer) — **missing**
- `VERIFICATION-phase-b-fact-source.md` (fact-source verifier) — **missing**
- `PHASE-B-PUSH-PREP.md` (this file) — include in the source push (byte count measured at push time)

Adding all of these keeps the source push at roughly 150–200 KB — still a single push, no split.

## 4. Main push plan (→ `main`, from rebuilt `dist/`)

### 4.1 Measured `dist/` (rebuilt 17:24 UTC during prep — same hashes/sizes as the 11:58 build; rebuild is deterministic)

- `dist/` excluding PNGs: **6,222,488 bytes (~5.93 MiB)**
- `dist/assets/` alone: **6,219,758 bytes**
- PNG icons (`apple-touch-icon.png` 22,678 + `icon-192.png` 24,846 + `icon-512.png` 106,861): **NOT pushed** — already on main from commit `ee67a3f`. Text-only snapshot tool; do not re-add.

### 4.2 ⚠️ Deviation from the brief's "TWO split pushes" — THREE pushes are required

The brief said: bundle first, `index.html`/`404.html`/`manifest.json` last (two pushes). That does **not** fit the payload limit: **all assets alone are 6,219,758 bytes (~6.22 MB), which exceeds both the ~4.24 MB working limit AND the ~6.1 MB HTTP 413 failure threshold.** A single all-assets push would almost certainly fail with 413. The split below keeps every push ≤ ~3.7 MB and preserves the brief's safety property (entry-point HTML goes last, so the live site never points at missing assets).

**Push M1 — main bundle + small/medium assets (15 files, 3,684,646 bytes ≈ 3.51 MiB):**

| Path | Bytes |
|---|---|
| `assets/index-C_wRIOt2.js` | 2,972,667 |
| `assets/WorkedSteps-Bsi7phm-.js` | 303,262 |
| `assets/editor.worker-CdtUXE0K.js` | 231,308 |
| `assets/MathLab-D2rD3grW.js` | 69,898 |
| `assets/index-BDXvuXof.css` | 33,436 |
| `assets/WorkedSteps-DuyGZDWk.css` | 31,470 |
| `assets/LessonPage-DeKQ_B5m.js` | 15,906 |
| `assets/PythonLab-ClcEqkyI.js` | 14,887 |
| `assets/python-CK9EZjEf.js` | 4,101 |
| `assets/ProjectsWorkshop-BdGxEl4G.js` | 3,647 |
| `assets/pyodideWorker-DcVRx9SB.js` | 3,237 |
| `assets/BilingualText-BAzPJx2H.js` | 269 |
| `assets/rotate-ccw-4_I0a2tf.js` | 201 |
| `assets/play-CsrnkjQI.js` | 191 |
| `assets/arrow-left-BV3-_sJU.js` | 166 |

**Push M2 — Monaco bundle (3 files, 2,535,112 bytes ≈ 2.42 MiB):**

| Path | Bytes |
|---|---|
| `assets/MonacoEditor-D-Gbu-qj.js` | 2,283,777 |
| `assets/MonacoEditor-CVIr70ey.css` | 170,995 |
| `assets/codicon-DCmgc-ay.ttf` | 80,340 |

**Push M3 — entry points LAST (5 files, 2,730 bytes):**

| Path | Bytes |
|---|---|
| `index.html` | 988 |
| `404.html` | 1,020 |
| `manifest.json` | 439 |
| `favicon.svg` | 283 |
| `.nojekyll` | 0 |

Check: 3,684,646 + 2,535,112 + 2,730 = **6,222,488** ✓ (matches measured dist excl. PNGs).

`index.html` / `404.html` reference only `assets/index-BDXvuXof.css` and `assets/index-C_wRIOt2.js` directly (both in M1); all other assets load lazily. Pushing M3 last means the live site only ever points at assets already on `main`.

### 4.3 Push order (after go-ahead)

1. Push source → `source-reconstruction` (§2 + §3 additions). Verify head SHA; append sync record (`.tmp-*` then atomic replace).
2. Rebuild `dist/` — `npm run build` from the source dir, confirm exit 0. **Re-verify asset hashes**: if any hashed filename differs from §4.2, regenerate the M1/M2/M3 manifests from the fresh `dist/` before pushing (do not push stale names).
3. Push M1 → `main`, verify head, append main sync record.
4. Push M2 → `main`, verify head, append main sync record.
5. Push M3 → `main`, verify head, append main sync record.
6. Each push surfaces an approval card — tell the coordinator before each so the user can tap promptly.
7. If a restart kills a push: CHECK what landed on the branch before retrying; never re-push blindly.

## 5. Notes / open items for the coordinator

- **Not created (per plan, optional):** `src/lib/position.ts` — Worker A found no home needed for it. `src/styles/index.css` unchanged (mtime 2026-12-02) — Worker B needed no new style. Both consistent with PHASE-B-PLAN.md §3.
- **Unconfirmed touch:** `tools/test-worker-c-fixes.mjs` has mtime 2026-12-04 12:02 UTC (inside the Phase B verification window) but its content change vs. the pushed copy is unconfirmed (no git in the source dir to diff against). It is **excluded** from the manifest pending verification-worker confirmation; if confirmed changed, add it (6,290 bytes — total still ~153 KB, single push).
- **Test build outputs excluded:** `dist-phase-a-test/`, `dist-phase-b-test/`, `dist-graphlab-test/`, `dist-root/` are scratch verification outputs, not push payloads.
- **`dist/` rebuilt during prep:** at 17:24 UTC (by an active verification worker) — the transient "file not found" I saw mid-prep was the rebuild in flight. Post-rebuild hashes/sizes are identical to the 11:58 build, so §4 measurements stand; still re-verify at push time per §4.3 step 2.
- **Still awaited before any push:** coordinator go-ahead (reviewer READY + fact-source SOURCES PASS) and the §3 reports (Worker B report, W1/W2 verify reports, reviewer, fact-source).
- **Prepared manifest file (pre-verifier version):** `/tmp/phase-b-source-manifest.txt` (NUL-delimited, 9 paths from §2). Regenerate at push time to include §3 additions + this prep report.
- **Rollback (per plan §7):** if live verification fails, restore `ee67a3f` by pushing the known-good pages copy back to `main`.
