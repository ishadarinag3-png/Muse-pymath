import { readFileSync } from "node:fs";

// --- Import extraction mirroring Pyodide's static scan --------------------
// Pyodide's loadPackagesFromImports scans source for `import X` /
// `from X import ...` statements (AST-based, so commented-out imports are
// ignored). This line-based extractor replicates that for starter code:
// full-line `#` comments are skipped, trailing `#` comments stripped.
function extractImports(code) {
  const found = new Set();
  for (const rawLine of String(code ?? "").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const noComment = line.split("#")[0].trim();
    let m = noComment.match(/^import\s+([A-Za-z_][\w.]*)/);
    if (m) { found.add(m[1].split(".")[0]); continue; }
    m = noComment.match(/^from\s+([A-Za-z_][\w.]*)\s+import\s+/);
    if (m) found.add(m[1].split(".")[0]);
  }
  return [...found].sort();
}

// --- Unit checks for the extractor itself ---------------------------------
const unitCases = [
  ["import numpy as np", ["numpy"]],
  ["import matplotlib.pyplot as plt", ["matplotlib"]],
  ["from sklearn.metrics import confusion_matrix", ["sklearn"]],
  ["from PIL import Image, ImageDraw", ["PIL"]],
  ["# import numpy as np", []],
  ["#import pandas as pd", []],
  ["import os  # comment", ["os"]],
  ["from io import StringIO", ["io"]],
  ["import sys", ["sys"]],
];
let failures = 0;
for (const [src, want] of unitCases) {
  const got = extractImports(src);
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.log(`EXTRACTOR FAIL: ${JSON.stringify(src)} -> ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  }
}
console.log(`extractor unit checks: ${unitCases.length - failures}/${unitCases.length} pass`);

// --- The plan's 29-lesson table (FIX-PLANS-P0-P1.md §P1-1(b)) -------------
// Values are top-level modules from uncommented starter-code imports.
const EXPECTED = {
  "python-sqlite-sql": ["sqlite3"],
  "python-matplotlib": ["matplotlib"],
  "python-pillow-images": ["PIL", "os"],
  "ml-numpy-arrays": ["numpy"],
  "ml-numpy-maths": ["numpy"],
  "ml-pandas-dataframes": ["io", "pandas"],
  "ml-pandas-transform": ["io", "numpy", "pandas"],
  "ml-preparing-data": ["numpy", "pandas"],
  "ml-matplotlib-plots": ["io", "matplotlib", "numpy", "pandas"],
  "ml-pandas-plots": ["io", "matplotlib", "pandas"],
  "ml-seaborn-plots": ["io", "matplotlib", "pandas", "seaborn"],
  "ml-setup": ["matplotlib", "numpy", "pandas", "seaborn", "sys"],
  "ml-classification": ["sklearn"],
  "ml-classification-models": ["sklearn"],
  "ml-cross-validation": ["sklearn"],
  "ml-decision-trees": ["sklearn"],
  "ml-dimensionality-reduction": ["numpy", "sklearn"],
  "ml-end-to-end-project": ["pandas", "sklearn"],
  "ml-ensembles": ["sklearn"],
  "ml-hierarchical-clustering": ["matplotlib", "scipy", "sklearn"],
  "ml-landscape": ["sklearn"],
  "ml-lda": ["sklearn"],
  "ml-regression": ["sklearn"],
  "ml-svms": ["sklearn"],
  "ml-training-models": ["sklearn"],
  "ml-unsupervised-learning": ["sklearn"],
  "ml-cnn": ["tensorflow"],
  "ml-neural-networks": ["tensorflow"],
  "ml-rnn-lstm": ["numpy", "tensorflow"],
};

// Pyodide 0.27.7 package-index mapping for the top-level modules.
// Corrected 2026-12-02 (audit-2, Worker B): seaborn is NOT in the
// 0.27.7 index — pyodide-lock.json lists 351 packages and no seaborn,
// and a real run raises ModuleNotFoundError. The plan's "26/29 loadable"
// counted it as loadable; the true count is 24/29 (see A5).
const PACKAGE_OF = {
  numpy: "numpy", pandas: "pandas", sklearn: "scikit-learn", scipy: "scipy",
  matplotlib: "matplotlib", seaborn: "NOT-IN-PYODIDE", PIL: "pillow",
  sqlite3: "(stdlib)", sys: "(stdlib)", os: "(stdlib)", io: "(stdlib)",
  tensorflow: "NOT-IN-PYODIDE",
};
const NON_STDLIB = new Set(["numpy", "pandas", "sklearn", "scipy", "matplotlib", "seaborn", "PIL", "tensorflow"]);

const data = JSON.parse(readFileSync(new URL("./data.json", import.meta.url), "utf8"));
const byId = new Map(data.lessons.map((l) => [l.id, l]));

// A1: every plan-table lesson matches exactly (no missed import, no extra).
let a1Fail = 0;
for (const [id, want] of Object.entries(EXPECTED)) {
  const lesson = byId.get(id);
  if (!lesson) { a1Fail++; console.log(`A1 FAIL: lesson missing from source: ${id}`); continue; }
  const got = extractImports(lesson.code);
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    a1Fail++;
    console.log(`A1 FAIL: ${id} -> ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  }
}
console.log(`A1 plan-table exact match: ${Object.keys(EXPECTED).length - a1Fail}/${Object.keys(EXPECTED).length} lessons`);

// A2: no OTHER lesson imports a non-stdlib package module.
const a2Bad = [];
for (const l of data.lessons) {
  if (EXPECTED[l.id]) continue;
  const mods = extractImports(l.code).filter((m) => NON_STDLIB.has(m));
  if (mods.length) a2Bad.push(`${l.id}: ${mods.join(",")}`);
}
console.log(`A2 no other lesson imports a package module: ${a2Bad.length === 0 ? "PASS" : "FAIL " + JSON.stringify(a2Bad)}`);

// A3: full census of top-level modules across all 160 starter codes.
const census = {};
for (const l of data.lessons) {
  for (const m of extractImports(l.code)) census[m] = (census[m] ?? 0) + 1;
}
console.log("A3 module census (lessons importing each top-level module):", JSON.stringify(census));
const known = new Set([...Object.keys(PACKAGE_OF), "csv", "json", "math", "random", "statistics", "time", "datetime", "collections", "re", "string", "functools", "itertools", "typing", "dataclasses", "enum", "abc", "pathlib", "urllib", "http", "copy", "decimal", "fractions", "calendar", "textwrap", "unittest", "array", "bisect", "heapq", "operator", "keyword", "inspect", "traceback", "pickle", "shelve", "sqlite3", "threading", "queue", "socket", "subprocess", "platform", "getpass", "shutil", "glob", "tempfile", "zipfile", "tarfile", "hashlib", "secrets", "uuid", "logging", "warnings", "contextlib", "numbers", "cmath", "statistics", "html", "argparse", "email", "xml", "smtplib", "poplib", "imaplib", "ftplib", "webbrowser", "tkinter"]);
const unknown = Object.keys(census).filter((m) => !known.has(m));
console.log(`A3 modules outside known stdlib+package set: ${unknown.length ? JSON.stringify(unknown) : "none"}`);

// A4: project checks import nothing (plan: checks string is not scanned).
let a4Fail = 0;
for (const p of data.projects) {
  const mods = extractImports(p.checks);
  if (mods.length) { a4Fail++; console.log(`A4 FAIL: project ${p.id} checks import ${JSON.stringify(mods)}`); }
}
console.log(`A4 project checks import nothing: ${a4Fail === 0 ? "PASS" : "FAIL"}`);

// A5: loadability roll-up — lessons whose every non-stdlib import is in the Pyodide index.
// Corrected 2026-12-02 (audit-2, Worker B): seaborn is NOT in the index,
// so 24/29 loadable and 5 blocked (3 TensorFlow + 2 seaborn) — the plan's
// "26/29" counted seaborn as loadable.
let loadable = 0, blocked = 0;
for (const [id] of Object.entries(EXPECTED)) {
  const mods = extractImports(byId.get(id).code);
  const pkgs = mods.map((m) => PACKAGE_OF[m]);
  if (pkgs.includes("NOT-IN-PYODIDE")) blocked++;
  else loadable++;
}
console.log(`A5 loadable via loadPackagesFromImports: ${loadable}/29; blocked (TensorFlow or Seaborn): ${blocked}/29`);
if (loadable !== 24 || blocked !== 5) {
  console.log(`A5 FAIL: expected 24 loadable / 5 blocked, got ${loadable} / ${blocked}`);
}

// A6: python-data-libraries commented numpy/pandas imports must NOT count.
const ddl = byId.get("python-data-libraries");
console.log(`A6 python-data-libraries extracted imports: ${JSON.stringify(extractImports(ddl.code))} (expect stdlib only)`);

// Extra: the 12 join-array lessons named in the plan import stdlib only.
const joinLessons = ["simultaneous-equations", "polynomial-basics", "polynomial-operations", "python-csv", "polynomial-multiplication", "polynomial-factorization", "quadratic-equations", "python-json", "completing-the-square", "exponential-functions", "logarithmic-functions", "python-unit-testing"];
const joinBad = joinLessons.filter((id) => extractImports(byId.get(id)?.code ?? "").some((m) => NON_STDLIB.has(m)));
console.log(`A7 join-array lessons stdlib-only: ${joinBad.length === 0 ? "PASS" : "FAIL " + JSON.stringify(joinBad)}`);

const totalFail = failures + a1Fail + (a2Bad.length ? 1 : 0) + (unknown.length ? 1 : 0) + a4Fail + (joinBad.length ? 1 : 0) + ((loadable !== 24 || blocked !== 5) ? 1 : 0);
console.log(totalFail === 0 ? "RESULT: ALL P1-1 TABLE CHECKS PASSED" : `RESULT: ${totalFail} CHECK GROUP(S) FAILED`);
process.exit(totalFail === 0 ? 0 : 1);
