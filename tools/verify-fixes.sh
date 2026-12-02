#!/usr/bin/env bash
# verify-fixes.sh — mechanical re-check of the PyMath Academy v10 audit fixes.
#
# ADAPTED for the reconstructed source repo (Option A): inspects the SOURCE
# BUILD output (dist/) instead of the hand-patched v12 bundle. Checks that
# depend on the old bundle's minified identifiers (wx(), z()/N()/E()) fall
# back to source-build equivalents where one exists; where no equivalent
# exists they report MANUAL honestly instead of guessing.
# Checks 09/12/13 are P2/P3 items, OUT OF SCOPE for the reconstruction task
# (P0/P1 only) — they are expected to FAIL here and are listed as such.
# Check 04 accepts source-level BASE_URL confirmation (see below).
#
# Read-only: inspects a built bundle directory, never edits it.
# Usage: ./verify-fixes.sh [bundle-dir] [source-dir]
#   Default bundle dir: ~/workspace/your_files/pymath-source/dist/
#   Default source dir: ~/workspace/your_files/pymath-source/
# Exit code: 0 only when every automated check PASSes; non-zero if any
# automated check FAILs. MANUAL checks are counted separately and do not
# affect the exit code (they need a human / live-browser look).
# No /tmp files, no timestamps in output: two runs on the same bundle
# produce identical output.
#
# Detection notes / known limits (see also the baseline report):
#  * Chunks are found by glob (MathLab-*.js, index-*.js, ...) so a rebuild
#    with new content hashes still resolves; a grep fallback covers renames.
#    Minified identifiers (N/E/z, Fi/Fj, Q/b) may change in a rebuild — where
#    a check depends on one, that is noted on the check and the check falls
#    back to MANUAL rather than guessing.
#  * Check 04: scoped to the preview/root build, where the basename and
#    404 <base> literals must be 0. For the live Pages build the recommended
#    Route 1 fix (vite build --base=/Muse-pymath/) deliberately keeps both
#    literals, so the bundle alone cannot pass it: a Pages build passes
#    only with a build receipt (a file named build-receipt.txt in the bundle
#    directory or its parent, recording that the base came from one
#    build-time parameter, e.g. a PYMATH_BASE=/Muse-pymath/ line) or with
#    source-level confirmation that import.meta.env.BASE_URL is used (a
#    Vite build replaces it with the configured value at build time, so a
#    correct BASE_URL-driven build whose base is still /Muse-pymath/ still
#    contains the literal). Until one of those exists, this harness is NOT
#    a complete gate for P0-3 on the live build — it verifies the observable
#    bundle facts only, and a Pages build with no receipt FAILs here.
#  * Check 08: pairs each of the four English Gp() errors with a Punjabi
#    string within 250 bytes after it (the label(en, pa) call shape). A fix
#    that localises via error keys with translations stored elsewhere in Gr
#    will show up as MANUAL (all four English literals gone), not as a
#    false FAIL.
#  * Check 09: only a CSP *meta tag in index.html* is checkable from the
#    bundle. A CSP sent as an HTTP response header by the host is NOT
#    visible here and is not claimed either way.
#  * Check 12: React Router internals contain the lowercase word
#    "serviceworker" (a module-type switch); only camelCase serviceWorker /
#    ServiceWorker, a manifest link/file, an sw.js / service-worker.js file,
#    or any *.js file at the bundle root containing a service-worker
#    install/activate/fetch handler counts.
#  * Check 13: the SVG strings are double-escaped in the JS, so the stored
#    form is fill=\"#ffffff\" (backslash-quote). Both escaped and unescaped
#    forms are counted. The gate is on the background rects (class="svg-bg"
#    exactly once per SVG block, plus the .lesson-visual theme-variable
#    rule); the remaining content-fill count (expected 138) is a diagnostic,
#    not a gate.
#  * Check 14: the FAIL pattern is the full chain z() -> N() -> E() ->
#    worker.terminate() (W2 evidence). A PASS needs a visible reuse guard
#    (a reference to the stored worker) in the run handler before
#    `new Worker`. Any other fix shape is MANUAL, not a guessed PASS/FAIL.

export LC_ALL=C.UTF-8

BUNDLE="${1:-$HOME/workspace/your_files/pymath-source/dist}"
SOURCE_DIR="${2:-$HOME/workspace/your_files/pymath-source}"

PASS_COUNT=0
FAIL_COUNT=0
MANUAL_COUNT=0

report() { # $1 = PASS|FAIL|MANUAL, $2 = check id, $3 = detail
  printf '%s [%s] %s\n' "$1" "$2" "$3"
  case "$1" in
    PASS)   PASS_COUNT=$((PASS_COUNT + 1)) ;;
    FAIL)   FAIL_COUNT=$((FAIL_COUNT + 1)) ;;
    MANUAL) MANUAL_COUNT=$((MANUAL_COUNT + 1)) ;;
  esac
}

# Count fixed-string occurrences in one file (0 if file missing/unreadable).
count_in_file() { # $1 file, $2 fixed string
  if [ -f "$1" ]; then grep -oF -- "$2" "$1" 2>/dev/null | wc -l | tr -d ' '; else printf '0'; fi
}

# Count fixed-string occurrences across the whole bundle directory.
count_in_bundle() { # $1 fixed string
  grep -r -oF -- "$1" "$BUNDLE" 2>/dev/null | wc -l | tr -d ' '
}

# Resolve a chunk by glob, falling back to a grep for a stable marker string.
# $1 = glob pattern (unquoted expansion intended), $2 = fallback marker.
resolve_chunk() {
  local f found=""
  for f in $1; do
    if [ -f "$f" ]; then found="$f"; break; fi
  done
  if [ -z "$found" ]; then
    found="$(grep -rlF -- "$2" "$BUNDLE/assets" 2>/dev/null | head -1)"
  fi
  printf '%s' "${found:-}"
}

# Print N bytes starting at the first occurrence of a fixed string in a file.
window_after() { # $1 file, $2 fixed string, $3 byte count
  local off
  off="$(grep -aboF -- "$2" "$1" 2>/dev/null | head -1 | cut -d: -f1)"
  [ -z "$off" ] && return 1
  dd if="$1" bs=1 skip="$off" count="$3" status=none 2>/dev/null
}

# Print the file from the first occurrence of a fixed string to end of file.
tail_after() { # $1 file, $2 fixed string
  local off size
  off="$(grep -aboF -- "$2" "$1" 2>/dev/null | head -1 | cut -d: -f1)"
  [ -z "$off" ] && return 1
  size="$(wc -c < "$1" | tr -d ' ')"
  dd if="$1" bs=1 skip="$off" count=$((size - off)) status=none 2>/dev/null
}

if [ ! -d "$BUNDLE" ]; then
  printf 'FAIL [00-bundle-dir] bundle directory not found: %s\n' "$BUNDLE"
  printf 'TOTAL: 0 PASS / 1 FAIL / 0 MANUAL\n'
  exit 1
fi

MATHLAB="$(resolve_chunk "$BUNDLE/assets/MathLab-*.js" 'function Gp(')"
INDEXJS="$(resolve_chunk "$BUNDLE/assets/index-*.js" 'pymath-progress.json')"
WORKER="$(resolve_chunk "$BUNDLE/assets/pyodideWorker-*.js" 'loadPyodide')"
[ -z "$WORKER" ] && WORKER="$(resolve_chunk "$BUNDLE/assets/runtime.worker-*.js" 'loadPyodide')"
PYTHONLAB="$(resolve_chunk "$BUNDLE/assets/PythonLab-*.js" 'function z(n){')"
LESSONJS="$(resolve_chunk "$BUNDLE/assets/Lesson-*.js" 'Try it in the math lab')"
CSS="$(resolve_chunk "$BUNDLE/assets/index-*.css" '.lesson-visual')"

printf 'Bundle: %s\n' "$BUNDLE"
printf 'Chunks: MathLab=%s index=%s worker=%s PythonLab=%s Lesson=%s css=%s\n' \
  "$(basename "${MATHLAB:-MISSING}")" "$(basename "${INDEXJS:-MISSING}")" \
  "$(basename "${WORKER:-MISSING}")" "$(basename "${PYTHONLAB:-MISSING}")" \
  "$(basename "${LESSONJS:-MISSING}")" "$(basename "${CSS:-MISSING}")"

# --- 01: P0-1 — `new Function` absent from the MathLab chunk ----------------
if [ -z "$MATHLAB" ]; then
  report FAIL "01-p0-1-new-function" "MathLab chunk not found; cannot verify (count n/a)"
else
  n="$(count_in_file "$MATHLAB" 'new Function')"
  if [ "$n" -eq 0 ]; then
    report PASS "01-p0-1-new-function" "new Function occurrences in MathLab chunk: 0"
  else
    report FAIL "01-p0-1-new-function" "new Function occurrences in MathLab chunk: $n (must be 0)"
  fi
fi

# --- 02: P0-1 — unsafe Gp regex absent (or a new parser present) ------------
if [ -z "$MATHLAB" ]; then
  report FAIL "02-p0-1-unsafe-regex" "MathLab chunk not found; cannot verify (count n/a)"
else
  n="$(count_in_file "$MATHLAB" '/^[0-9x\s+\-*/().^,a-z]+$/i')"
  gp="$(count_in_file "$MATHLAB" 'function Gp(')"
  if [ "$n" -eq 0 ]; then
    report PASS "02-p0-1-unsafe-regex" "unsafe regex occurrences in MathLab chunk: 0 (Gp function present: $gp)"
  else
    report FAIL "02-p0-1-unsafe-regex" "unsafe regex /^[0-9x\\s+\\-*/().^,a-z]+\$/i occurrences in MathLab chunk: $n (must be 0; Gp present: $gp)"
  fi
fi

# --- 03: P1-1 — package loader present in the Pyodide worker ---------------
if [ -z "$WORKER" ]; then
  report FAIL "03-p1-1-package-loader" "runtime worker chunk not found; cannot verify (count n/a)"
else
  n1="$(count_in_file "$WORKER" 'loadPackagesFromImports')"
  n2="$(count_in_file "$WORKER" 'loadPackage')"
  nb="$(count_in_bundle 'loadPackage')"
  if [ "$n2" -ge 1 ]; then
    report PASS "03-p1-1-package-loader" "loadPackage occurrences in worker chunk: $n2 (loadPackagesFromImports: $n1; bundle-wide loadPackage: $nb)"
  else
    report FAIL "03-p1-1-package-loader" "loadPackage occurrences in worker chunk: 0 (loadPackagesFromImports: $n1; bundle-wide loadPackage: $nb; must be >= 1)"
  fi
fi

# --- 04: P0-3 — no hardcoded /Muse-pymath/ basename; 404 base not hardcoded
# Scoped to the preview/root build (literals must be 0 there). A Pages build
# keeps both literals by design (Route 1); it passes only with a build
# receipt (build-receipt.txt in the bundle dir or its parent, recording the
# single build-time base parameter) or source-level BASE_URL confirmation —
# see the header note. Without either, a Pages build FAILs here.
if [ -z "$INDEXJS" ]; then
  report FAIL "04-p0-3-basename" "index chunk not found; cannot verify (count n/a)"
else
  nb="$(count_in_file "$INDEXJS" 'basename:"/Muse-pymath/"')"
  base_url="$(count_in_bundle 'BASE_URL')"
  if [ -f "$BUNDLE/404.html" ]; then
    n404="$(count_in_file "$BUNDLE/404.html" '<base href="/Muse-pymath/">')"
    has404base="$(grep -c '<base' "$BUNDLE/404.html" 2>/dev/null | tr -d ' ')"
  else
    n404="MISSING-FILE"; has404base="n/a"
  fi
  receipt=0
  for rf in "$BUNDLE/build-receipt.txt" "$BUNDLE/../build-receipt.txt"; do
    if [ -f "$rf" ] && grep -qF 'PYMATH_BASE=/Muse-pymath/' "$rf" 2>/dev/null; then receipt=1; fi
  done
  # Source adaptation: a Pages build passes with source-level confirmation
  # that the base comes from ONE build-time parameter — App.tsx reads
  # import.meta.env.BASE_URL and vite.config.ts derives base from PYMATH_BASE.
  src_base=0
  if [ -f "$SOURCE_DIR/src/App.tsx" ] && grep -qF 'import.meta.env.BASE_URL' "$SOURCE_DIR/src/App.tsx" 2>/dev/null \
    && [ -f "$SOURCE_DIR/vite.config.ts" ] && grep -qF 'PYMATH_BASE' "$SOURCE_DIR/vite.config.ts" 2>/dev/null; then src_base=1; fi
  if [ "$nb" -eq 0 ] && [ "$n404" = "0" ]; then
    report PASS "04-p0-3-basename" "preview/root build: hardcoded basename in index chunk: 0; hardcoded <base> in 404.html: 0 (404 <base> tags: $has404base; BASE_URL occurrences bundle-wide: $base_url)"
  elif [ "$nb" -eq 1 ] && [ "$n404" = "1" ] && { [ "$receipt" -eq 1 ] || [ "$src_base" -eq 1 ]; }; then
    report PASS "04-p0-3-basename" "Pages build with single build-time base parameter: basename and 404 <base> both /Muse-pymath/ (receipt: $receipt; source-level BASE_URL+PYMATH_BASE confirmation: $src_base; BASE_URL occurrences bundle-wide: $base_url)"
  else
    report FAIL "04-p0-3-basename" "hardcoded basename in index chunk: $nb; hardcoded <base href=\"/Muse-pymath/\"> in 404.html: $n404 (preview build needs both 0; a Pages build needs both 1 with a build receipt recording the single build-time base parameter, or source-level BASE_URL confirmation — neither was found; BASE_URL occurrences bundle-wide: $base_url)"
  fi
fi

# --- 05a: P1-3 — quiz-oop-project offered in the Python Lab starter <select>
# Gate on option SOURCES, not templates: the planned fix replaces the single
# explicit CSV option with a second .map() producing options, so the window
# keeps 2 e.jsx("option" templates (one per map) — counting templates would
# false-FAIL a correct fix. PASS needs a second .map( in the window (the
# lessons map plus the projects map). A jsdom render showing the <select>
# offering both project ids is the equivalent check (see P1-3 §(c) step 1).
if [ -z "$PYTHONLAB" ]; then
  report FAIL "05a-p1-3-lab-select" "PythonLab chunk not found; cannot verify (count n/a)"
else
  sel="$(window_after "$PYTHONLAB" 'Starter example' 800)"
  opts="$(printf '%s' "$sel" | grep -oF 'e.jsx("option"' | wc -l | tr -d ' ')"
  maps="$(printf '%s' "$sel" | grep -oF '.map(' | wc -l | tr -d ' ')"
  # Baseline: 1 .map( (the lessons map) + 1 explicit b.id CSV-project
  # option = 2 option templates. The fix adds a second .map( producing
  # options (-> 2 maps); template count stays 2 and is diagnostic only.
  if [ "$maps" -ge 2 ]; then
    report PASS "05a-p1-3-lab-select" "Starter <select> window: .map( option sources: $maps (need >= 2: lessons map + projects map); explicit option jsx templates: $opts (diagnostic only)"
  else
    report FAIL "05a-p1-3-lab-select" "Starter <select> window: .map( option sources: $maps (baseline 1 = lessons map only; a second .map producing project options is required); explicit option jsx templates: $opts (diagnostic only)"
  fi
fi

# --- 05b: P1-3 — quiz-oop-project rendered in My Progress (xx Projects) -----
# Gate on the planned fix shape: the Projects section is rendered with
# PROJECTS.map(...) (or the array alias), which names no single project, so
# the old Fj / literal-id legs cannot be satisfied by a correct fix and are
# dropped. A jsdom render of My Progress showing both project rows is the
# equivalent check.
if [ -z "$INDEXJS" ]; then
  report FAIL "05b-p1-3-progress" "index chunk not found; cannot verify (count n/a)"
else
  prog="$(window_after "$INDEXJS" 's("Projects","Projects")' 600)"
  has_pmap="$(printf '%s' "$prog" | grep -cF 'PROJECTS.map')"
  has_fi="$(printf '%s' "$prog" | grep -cF 'Fi.id')"
  if [ "$has_pmap" -ge 1 ]; then
    report PASS "05b-p1-3-progress" "My Progress Projects window: PROJECTS.map refs: $has_pmap; Fi.id refs: $has_fi"
  else
    report FAIL "05b-p1-3-progress" "My Progress Projects window: PROJECTS.map refs: $has_pmap (must be >= 1 — the section must be rendered from the PROJECTS array); Fi.id refs: $has_fi (CSV project only)"
  fi
fi

# --- 06a: P1-4 — Import Progress UI present in Settings (wx) ---------------
if [ -z "$INDEXJS" ]; then
  report FAIL "06a-p1-4-import-ui" "index chunk not found; cannot verify (count n/a)"
else
  # Source adaptation: the source build has no minified wx() marker; use the
  # Settings region when it exists, else fall back to index-chunk-wide counts.
  if grep -qF 'function wx(){' "$INDEXJS" 2>/dev/null; then
    settings="$(tail_after "$INDEXJS" 'function wx(){')"
  else
    settings="$(cat "$INDEXJS")"
  fi
  n_file="$(printf '%s' "$settings" | grep -oF 'type:"file"' | wc -l | tr -d ' ')"
  n_reader="$(printf '%s' "$settings" | grep -oF 'FileReader' | wc -l | tr -d ' ')"
  n_readtext="$(printf '%s' "$settings" | grep -oF 'readAsText' | wc -l | tr -d ' ')"
  n_label="$(printf '%s' "$settings" | grep -oF 'Import data' | wc -l | tr -d ' ')"
  if { [ "$n_file" -ge 1 ] || [ "$n_reader" -ge 1 ] || [ "$n_readtext" -ge 1 ]; }; then
    report PASS "06a-p1-4-import-ui" "Settings region: type:\"file\": $n_file; FileReader: $n_reader; readAsText: $n_readtext; \"Import data\" label: $n_label"
  else
    report FAIL "06a-p1-4-import-ui" "Settings region: type:\"file\": $n_file; FileReader: $n_reader; readAsText: $n_readtext; \"Import data\" label: $n_label (a file input / FileReader import path is required)"
  fi
fi

# --- 06b: P1-4 regression guard — export of pymath-progress.json still exists
if [ -z "$INDEXJS" ]; then
  report FAIL "06b-p1-4-export-intact" "index chunk not found; cannot verify (count n/a)"
else
  n="$(count_in_file "$INDEXJS" 'pymath-progress.json')"
  if [ "$n" -ge 1 ]; then
    report PASS "06b-p1-4-export-intact" "pymath-progress.json occurrences in index chunk: $n (export must not regress)"
  else
    report FAIL "06b-p1-4-export-intact" "pymath-progress.json occurrences in index chunk: 0 (export has regressed)"
  fi
fi

# --- 07: P1-5 — graphing link: K() returns "graphing" for allowlist lessons -
# The link is built dynamically (to:"/math-lab?operation="+g in the Lesson
# chunk, with g from K()), so the contiguous literal operation=graphing is
# never produced by the code, before or after the fix — it is not required.
# PASS on return"graphing" in K() (Lesson chunk). A jsdom render showing the
# figcaption link resolving to /math-lab?operation=graphing on one of the six
# allowlist lessons is the equivalent check (see P1-5 §(c) step 2).
n_graph="$(count_in_bundle 'operation=graphing')"
n_ret=0
[ -n "$LESSONJS" ] && n_ret="$(count_in_file "$LESSONJS" 'return"graphing"')"
if [ "$n_ret" -ge 1 ]; then
  report PASS "07-p1-5-graphing-link" "return\"graphing\" occurrences in Lesson chunk: $n_ret (operation=graphing occurrences bundle-wide: $n_graph — diagnostic only, the literal is built dynamically)"
else
  report FAIL "07-p1-5-graphing-link" "return\"graphing\" occurrences in Lesson chunk: $n_ret (must be >= 1; operation=graphing occurrences bundle-wide: $n_graph — diagnostic only)"
fi

# --- 08: P1-5 — Gp() errors localised: four DISTINCT Punjabi strings -------
if [ -z "$MATHLAB" ]; then
  report FAIL "08-p1-5-gp-localised" "MathLab chunk not found; cannot verify (count n/a)"
else
  # The four English error literals (W2 evidence). For each, look for a
  # Gurmukhi string within 250 bytes after it (the label(en, pa) shape).
  err1='Type a function, for example x^2.'
  err2='Use x, numbers, + - * / ^ ( ) and sin cos tan sqrt abs exp ln log pi e. Write 2*x, not 2x.'
  err3='That did not give a number.'
  err4='That function could not be read. Check the brackets and write 2*x, not 2x.'
  present=0
  paired_strings=""
  for err in "$err1" "$err2" "$err3" "$err4"; do
    off="$(grep -aboF -- "$err" "$MATHLAB" 2>/dev/null | head -1 | cut -d: -f1)"
    if [ -n "$off" ]; then
      present=$((present + 1))
      win="$(dd if="$MATHLAB" bs=1 skip=$((off + ${#err})) count=250 status=none 2>/dev/null)"
      pa="$(printf '%s' "$win" | grep -oP '[\x{0A00}-\x{0A7F}]+' 2>/dev/null | head -1)"
      [ -n "$pa" ] && paired_strings="$(printf '%s\n%s' "$paired_strings" "$pa")"
    fi
  done
  distinct="$(printf '%s' "$paired_strings" | grep -v '^$' | sort -u | grep -c .)"
  if [ "$present" -eq 0 ]; then
    # All four English literals are gone: a key-based rewrite is plausible,
    # but the translations live elsewhere and cannot be counted here.
    report MANUAL "08-p1-5-gp-localised" "all four English Gp() error literals are absent (key-based rewrite suspected); human must confirm four distinct Punjabi error strings exist (paired distinct in-window: $distinct)"
  elif [ "$distinct" -ge 4 ]; then
    report PASS "08-p1-5-gp-localised" "English Gp() errors present: $present/4; distinct Punjabi strings paired within 250 bytes after them: $distinct (need 4)"
  else
    report FAIL "08-p1-5-gp-localised" "English Gp() errors present: $present/4; distinct Punjabi strings paired within 250 bytes after them: $distinct (need 4; baseline has 1 generic Punjabi fallback for all four)"
  fi
fi

# --- 09: P2-4 — CSP meta tag present in index.html --------------------------
if [ ! -f "$BUNDLE/index.html" ]; then
  report FAIL "09-p2-4-csp-meta" "index.html not found; cannot verify"
else
  n="$(count_in_file "$BUNDLE/index.html" 'Content-Security-Policy')"
  if [ "$n" -ge 1 ]; then
    report PASS "09-p2-4-csp-meta" "Content-Security-Policy occurrences in index.html: $n (note: a CSP sent as an HTTP header by the host is not checkable from the bundle)"
  else
    report FAIL "09-p2-4-csp-meta" "Content-Security-Policy occurrences in index.html: 0 (must be >= 1; HTTP-header CSP is not checkable from the bundle)"
  fi
fi

# --- 10: P0-2/P3-1 — no leaked internal ~/workspace/ path in shipped files --
n_ws="$(count_in_bundle '~/workspace/')"
n_gap="$(count_in_bundle 'GAP_ANALYSIS')"
if [ "$n_ws" -eq 0 ]; then
  report PASS "10-p3-1-no-leaked-path" "~/workspace/ occurrences bundle-wide: 0 (GAP_ANALYSIS occurrences: $n_gap)"
else
  report FAIL "10-p3-1-no-leaked-path" "~/workspace/ occurrences bundle-wide: $n_ws (must be 0; GAP_ANALYSIS occurrences: $n_gap)"
fi

# --- 11: P3-1 — no duplicated MathLab patch header block --------------------
# Strict: the strip must remove BOTH the title line and the "Inserted into
# MathLab…" line (0 occurrences of each). The old <= 1 tolerance passed a
# partial strip (one surviving trailing title) that fails the plan's own
# verification (grep -c "PyMath Academy" = 0).
if [ -z "$MATHLAB" ]; then
  report FAIL "11-p3-1-dup-header" "MathLab chunk not found; cannot verify (count n/a)"
else
  n="$(count_in_file "$MATHLAB" 'PyMath Academy v4 — Graph Lab')"
  n2="$(count_in_file "$MATHLAB" 'Inserted into MathLab-B_oWAt6r.js before function qt().')"
  if [ "$n" -eq 0 ] && [ "$n2" -eq 0 ]; then
    report PASS "11-p3-1-dup-header" "MathLab v4 header occurrences: $n; 'Inserted into MathLab…' occurrences: $n2 (both must be 0)"
  else
    report FAIL "11-p3-1-dup-header" "MathLab v4 header occurrences: $n; 'Inserted into MathLab…' occurrences: $n2 (both must be 0)"
  fi
fi

# --- 12: P2-2 — Service Worker / manifest present ---------------------------
# A service worker counts under any filename: sw.js / service-worker.js, a
# registration string in assets/, or any *.js file at the bundle root that
# contains a service-worker install/activate/fetch handler. (The P2-2
# outline does not fix the worker filename, so the harness must not either.)
has_manifest=0; has_sw=0; sw_detail="none"
[ -f "$BUNDLE/manifest.json" ] && has_manifest=1
[ -f "$BUNDLE/manifest.webmanifest" ] && has_manifest=1
[ -f "$BUNDLE/index.html" ] && grep -qF 'rel="manifest"' "$BUNDLE/index.html" 2>/dev/null && has_manifest=1
[ -f "$BUNDLE/sw.js" ] && has_sw=1 && sw_detail="sw.js"
[ -f "$BUNDLE/service-worker.js" ] && has_sw=1 && sw_detail="service-worker.js"
grep -rqF 'navigator.serviceWorker' "$BUNDLE/assets" 2>/dev/null && has_sw=1 && sw_detail="registration in assets/"
grep -rqF 'serviceWorker.register' "$BUNDLE/assets" 2>/dev/null && has_sw=1 && sw_detail="registration in assets/"
grep -rqF 'ServiceWorker' "$BUNDLE/assets" 2>/dev/null && has_sw=1 && sw_detail="ServiceWorker in assets/"
for rootjs in "$BUNDLE"/*.js; do
  [ -f "$rootjs" ] || continue
  if grep -qF 'addEventListener("install"' "$rootjs" 2>/dev/null || grep -qF "addEventListener('install'" "$rootjs" 2>/dev/null \
    || grep -qF 'addEventListener("activate"' "$rootjs" 2>/dev/null || grep -qF "addEventListener('activate'" "$rootjs" 2>/dev/null \
    || grep -qF 'addEventListener("fetch"' "$rootjs" 2>/dev/null || grep -qF "addEventListener('fetch'" "$rootjs" 2>/dev/null; then
    has_sw=1; sw_detail="root worker file: $(basename "$rootjs")"
  fi
done
if [ "$has_manifest" -eq 1 ] && [ "$has_sw" -eq 1 ]; then
  report PASS "12-p2-2-sw-manifest" "manifest present: yes; service worker present: yes ($sw_detail)"
else
  report FAIL "12-p2-2-sw-manifest" "manifest present: $([ "$has_manifest" -eq 1 ] && printf yes || printf no); service worker present: $([ "$has_sw" -eq 1 ] && printf "yes ($sw_detail)" || printf no) (both are required)"
fi

# --- 13: P2-3 — SVG background rects use the theme variable, not #ffffff ----
# Gate on the background rects, not total fills: the fix converts only the
# leading background rect in each SVG block (giving it class="svg-bg" and a
# CSS rule) and leaves white fills used as content alone, so the remaining
# fill="#ffffff" count after a correct fix is the content-only count
# (expected 138 in both v10 and v12), not 0 — gating on total fills would
# false-FAIL a correct fix. PASS when every SVG block contains
# class="svg-bg" exactly once and .lesson-visual{background:var(--surface)}
# is present in the CSS. Stroke count and remaining fills are diagnostics.
if [ -z "$INDEXJS" ]; then
  report FAIL "13-p2-3-svg-fills" "index chunk not found; cannot verify (count n/a)"
else
  n_esc="$(count_in_file "$INDEXJS" 'fill=\"#ffffff\"')"
  n_raw="$(count_in_file "$INDEXJS" 'fill="#ffffff"')"
  n_stroke="$(count_in_file "$INDEXJS" 'stroke=\"#ffffff\"')"
  n_var="$(count_in_file "$INDEXJS" 'var(--')"
  css_bg="n/a"; css_var="n/a"
  if [ -n "$CSS" ]; then
    css_bg="$(count_in_file "$CSS" 'background:#fff')"
    css_var="$(count_in_file "$CSS" '.lesson-visual{background:var(--surface)')"
  fi
  total=$((n_esc + n_raw))
  # Per-block count: split the index chunk on "<svg" and count blocks whose
  # single svg-bg class occurrence is exactly one (stored form is escaped
  # class=\"svg-bg\" inside the JS string literals; unescaped also accepted).
  svg_blocks="$(grep -oF '<svg' "$INDEXJS" 2>/dev/null | wc -l | tr -d ' ')"
  svg_bg_ok="$(awk 'BEGIN{RS="<svg"; pat="class=\\\\\"svg-bg\\\\\""} NR>1{c=gsub(pat,"&"); c+=gsub(/class="svg-bg"/,"&"); if(c==1) ok++} END{print ok+0}' "$INDEXJS" 2>/dev/null)"
  if [ "$svg_bg_ok" = "$svg_blocks" ] && [ "$svg_blocks" -gt 0 ] && [ "$css_var" != "n/a" ] && [ "$css_var" -ge 1 ]; then
    report PASS "13-p2-3-svg-fills" "SVG blocks with class=\"svg-bg\" exactly once: $svg_bg_ok/$svg_blocks; .lesson-visual{background:var(--surface)} in CSS: $css_var (remaining fill=\"#ffffff\" content fills: $total, expected 138 — diagnostic only; stroke #ffffff: $n_stroke; var(-- uses: $n_var; .lesson-visual background:#fff in CSS: $css_bg)"
  else
    report FAIL "13-p2-3-svg-fills" "SVG blocks with class=\"svg-bg\" exactly once: $svg_bg_ok/$svg_blocks (must be all); .lesson-visual{background:var(--surface)} in CSS: $css_var (must be >= 1); remaining fill=\"#ffffff\" content fills: $total (expected 138 after a correct fix — diagnostic only, not a gate; escaped: $n_esc, unescaped: $n_raw; stroke #ffffff: $n_stroke; var(-- uses: $n_var; .lesson-visual background:#fff in CSS: $css_bg)"
  fi
fi

# --- 14: P1-2 — warm worker: terminate NOT called on every Run --------------
# FAIL pattern (W2): run handler z() calls reset N() first, N() calls E(),
# E() terminates the worker — so every Run/Trace/Check cold-boots Pyodide.
# PASS pattern (heuristic): the chain is broken AND the run handler checks
# the stored worker before creating a new one. Anything else is MANUAL:
# minified identifiers may have changed, or the fix may keep terminate for
# Stop/timeout/unmount only in a shape this script cannot recognise — a
# human (or live-browser run) must confirm warm reuse.
if [ -z "$PYTHONLAB" ]; then
  report FAIL "14-p1-2-warm-worker" "PythonLab chunk not found; cannot verify (count n/a)"
else
  z_calls_n=0; n_calls_e=0; e_terminates=0
  grep -qF 'function z(n){if(N(),' "$PYTHONLAB" 2>/dev/null && z_calls_n=1
  grep -qF 'function N(){E(),' "$PYTHONLAB" 2>/dev/null && n_calls_e=1
  grep -qF 'worker.terminate()' "$PYTHONLAB" 2>/dev/null && e_terminates=1
  if [ "$z_calls_n" -eq 1 ] && [ "$n_calls_e" -eq 1 ] && [ "$e_terminates" -eq 1 ]; then
    report FAIL "14-p1-2-warm-worker" "run handler z() calls reset N() first; N() calls E(); E() calls worker.terminate() — worker is terminated on every Run/Trace/Check (cold boot each time)"
  else
    # Look for a reuse guard: a reference to the stored worker (.current)
    # inside the run handler before `new Worker` is created.
    z_off="$(grep -aboF -- 'function z(n){' "$PYTHONLAB" 2>/dev/null | head -1 | cut -d: -f1)"
    w_off="$(grep -aboF -- 'new Worker' "$PYTHONLAB" 2>/dev/null | head -1 | cut -d: -f1)"
    reuse=0
    if [ -n "$z_off" ] && [ -n "$w_off" ] && [ "$w_off" -gt "$z_off" ]; then
      z_head="$(dd if="$PYTHONLAB" bs=1 skip="$z_off" count=$((w_off - z_off)) status=none 2>/dev/null)"
      printf '%s' "$z_head" | grep -qF '.current' && reuse=1
    fi
    if [ "$reuse" -eq 1 ]; then
      report PASS "14-p1-2-warm-worker" "terminate-on-every-run chain is broken (z->N: $z_calls_n, N->E: $n_calls_e, E terminates: $e_terminates) and the run handler references the stored worker (.current) before creating a new Worker — warm reuse guard present (heuristic; confirm by a live Run)"
    else
      report MANUAL "14-p1-2-warm-worker" "terminate-on-every-run chain is NOT present in its recorded form (z->N: $z_calls_n, N->E: $n_calls_e, E terminates: $e_terminates) but no warm-reuse guard was recognised either — minified identifiers may have changed; a human / live-browser Run must confirm the worker is reused"
    fi
  fi
fi

printf 'TOTAL: %s PASS / %s FAIL / %s MANUAL\n' "$PASS_COUNT" "$FAIL_COUNT" "$MANUAL_COUNT"
if [ "$FAIL_COUNT" -gt 0 ]; then
  exit 1
fi
exit 0
