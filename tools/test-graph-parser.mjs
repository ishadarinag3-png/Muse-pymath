// Plain-Node tests for the Phase 2 strict graph parser (P0-1 + P1-5).
// Run: node tools/test-graph-parser.mjs   (from ~/workspace/your_files/pymath-source)
// Compiles src/lib/graphParser.ts with esbuild (a vite dependency, already in
// node_modules) to a temp .mjs and tests the real shipped source — no copy.
// Exit 0 = all pass; non-zero = failure count printed at the end.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = mkdtempSync(join(tmpdir(), "graph-parser-test-"));
const outFile = join(outDir, "graphParser.mjs");
execFileSync(join(root, "node_modules", ".bin", "esbuild"), [
  join(root, "src", "lib", "graphParser.ts"),
  "--format=esm",
  "--outfile=" + outFile,
], { stdio: "pipe" });
const { parseGraphFunction, GRAPH_ERROR_MESSAGES } = await import(outFile);

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, extra = "") {
  if (cond) { pass++; }
  else { fail++; failures.push(`${name}${extra ? " — " + extra : ""}`); console.error(`FAIL: ${name}${extra ? " — " + extra : ""}`); }
}
function close(a, b) { return Math.abs(a - b) < 1e-12; }

// ---- Side-effect traps: any execution of a payload must trip one. ----
const sideEffects = [];
globalThis.alert = (...args) => { sideEffects.push("alert:" + args.join(",")); };
globalThis.fetch = (...args) => { sideEffects.push("fetch:" + args.join(",")); return Promise.resolve(); };
globalThis.document = { cookie: "SECRET_COOKIE" };
globalThis.window = { localStorage: { clear: () => { sideEffects.push("localStorage.clear"); } } };
globalThis.location = { href: "https://example.invalid/secret" };

// ---- 1. Attack payloads: bare AND comma-wrapped forms. ----
const payloads = [
  "alert(document.cookie)",
  "window.localStorage.clear()",
  "fetch(location.href)",
  "(alert(document.cookie),x)",
  "(fetch(location.href),x)",
  "(window.localStorage.clear(),x)",
];
for (const input of payloads) {
  const before = sideEffects.length;
  const r = parseGraphFunction(input);
  check(`payload ${input} -> error invalid`, r.error === "invalid", `got ${JSON.stringify(r)}`);
  check(`payload ${input} -> no fn returned`, r.fn === undefined);
  check(`payload ${input} -> zero side effects`, sideEffects.length === before);
  if (r.fn) {
    const beforeCall = sideEffects.length;
    try { r.fn(2); } catch { /* ignore */ }
    check(`payload ${input} -> calling fn has zero side effects`, sideEffects.length === beforeCall);
  }
}

// ---- 2. Old `exp(` word-boundary bug is gone: whole-word identifiers only. ----
for (const input of ["sexp(x)", "myexp(x)", "asin(x)", "foo(x)", "expected(x)"]) {
  const r = parseGraphFunction(input);
  check(`${input} -> invalid`, r.error === "invalid", `got ${JSON.stringify(r)}`);
  check(`${input} -> no fn returned`, r.fn === undefined);
}

// ---- 3. Error codes: empty / unreadable / invalid. ----
for (const [input, code] of [
  ["", "empty"], ["   ", "empty"],
  ["2x", "unreadable"], ["2(x)", "unreadable"], ["x(", "unreadable"],
  ["(x", "unreadable"], ["x)", "unreadable"], ["x^", "unreadable"],
  ["()", "unreadable"], ["2,,3", "unreadable"], ["log(x,10)", "unreadable"],
  ["(x,1)", "unreadable"], ["2x+1", "unreadable"], ["x 2", "unreadable"],
  ["sin x", "invalid"], ["SIN(x)", "invalid"], ["2²", "invalid"],
  ["x²", "invalid"], ["y^2", "invalid"], ["asin(x)", "invalid"],
]) {
  const r = parseGraphFunction(input);
  check(`${JSON.stringify(input)} -> ${code}`, r.error === code, `got ${JSON.stringify(r)}`);
}

// ---- 4. Legitimate inputs: exact values (24 inputs). ----
// Each entry: [input, x, expected]. Default x = 2 unless noted.
const legit = [
  ["x^2", 2, 4],
  ["sin(x)", 2, Math.sin(2)],
  ["cos(x)", 2, Math.cos(2)],
  ["tan(x)", 2, Math.tan(2)],
  ["sqrt(x)", 16, 4],
  ["sqrt(16)", 2, 4],
  ["abs(x)", 2, 2],
  ["exp(x)", 2, Math.exp(2)],
  ["ln(e)", 2, 1],
  ["log(100)", 2, 2],
  ["pi", 2, Math.PI],
  ["e", 2, Math.E],
  ["x^2+2*x+1", 2, 9],
  ["(x+1)^2", 2, 9],
  ["2*x+1", 2, 5],
  ["1/x", 2, 0.5],
  ["x/2", 2, 1],
  ["-x^2", 2, -4],
  ["2^-3", 2, 0.125],
  ["2^x^2", 2, 16],
  ["x ^ 2", 2, 4],
  ["2.5*x", 2, 5],
  [".5*x", 2, 1],
  ["2^x", 2, 4],
];
check("legitimate suite has 24 inputs", legit.length === 24, `got ${legit.length}`);
for (const [input, x, expected] of legit) {
  const r = parseGraphFunction(input);
  check(`${input} parses (x=${x})`, r.fn !== undefined && r.error === undefined, `got ${JSON.stringify(r)}`);
  if (r.fn) {
    check(`${input} at x=${x} = ${expected}`, close(r.fn(x), expected), `got ${r.fn(x)}`);
    check(`${input} expr is trimmed input`, r.expr === input.trim());
  }
}

// Extra precedence / grammar checks (beyond the 24).
for (const [input, x, expected] of [
  ["(-x)^2", 2, 4],
  ["2^x^2", 3, 512], // right-associative: 2^(3^2)
  ["x^2^3", 2, 256], // 2^(2^3)
  ["1e2*x", 2, 200],
  ["--x", 2, 2],
  ["+x", 2, 2],
  ["(2+3)*4", 0, 20],
  ["exp(ln(5))", 0, 5],
]) {
  const r = parseGraphFunction(input);
  check(`${input} parses`, r.fn !== undefined, `got ${JSON.stringify(r)}`);
  if (r.fn) check(`${input} at x=${x} = ${expected}`, close(r.fn(x), expected), `got ${r.fn(x)}`);
}

// ---- 5. Four error strings exist in both languages, distinct in Punjabi. ----
const codes = ["empty", "invalid", "not-a-number", "unreadable"];
const enSeen = new Set();
const paSeen = new Set();
for (const code of codes) {
  const m = GRAPH_ERROR_MESSAGES[code];
  check(`GpMsg[${code}] exists`, m !== undefined);
  if (m) {
    check(`GpMsg[${code}].en non-empty`, typeof m.en === "string" && m.en.length > 0);
    check(`GpMsg[${code}].pa non-empty`, typeof m.pa === "string" && m.pa.length > 0);
    enSeen.add(m.en); paSeen.add(m.pa);
  }
}
check("four English strings are distinct", enSeen.size === 4);
check("four Punjabi strings are distinct", paSeen.size === 4);
check("no side effects fired at all", sideEffects.length === 0, sideEffects.join("; "));

console.log(`\nRESULT: ${pass} passed, ${fail} failed (${pass + fail} checks)`);
if (fail > 0) { console.log("Failures:"); for (const f of failures) console.log(" - " + f); }
process.exit(fail === 0 ? 0 : 1);
