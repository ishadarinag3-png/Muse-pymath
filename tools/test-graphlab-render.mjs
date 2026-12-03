// test-graphlab-render.mjs — Graph Lab rendering-level checks.
//
// Live failure (2026-12-03, cloud browser, main a1631136): at
// /math-lab?operation=graphing the values table was CORRECT for x^2 and
// 2*x+1, but the graph SVG area was COMPLETELY BLANK — no curve, no axes,
// no grid, only oversized scattered labels. jsdom tests pass because
// jsdom does no layout, so this test asserts on the RENDERED SVG
// structure instead of pixels: the curve path, the axis/grid lines, the
// point dots, the tick labels, and — the key mechanism check — that
// EVERY class the rendered SVG uses has a matching rule in the built CSS.
//
// Suspected mechanism (to be proven by the unfixed run): GraphLab in
// src/components/MathLab.tsx renders the SVG with class names
// `graph-svg`, `graph-axis`, `graph-line`, `graph-label`, and NONE of
// those has a CSS rule in src/styles/index.css. SVG <line> and
// <path fill="none"> have no default stroke, so unstyled axes and curve
// are invisible; <text> renders at the browser default size, hence
// oversized scattered labels. The original v4 Graphing tool
// (~/workspace/your_files/pymath-v4/graphlab.js) used the styled
// classes `coordinate-graph`, `graph-grid-lines`, `graph-axes`,
// `graph-function`, `graph-selected`, `axis-label`, whose rules all
// exist in src/styles/index.css. The reconstruction also renders NO
// grid lines at all and no point dots.
//
// Run: `node tools/test-graphlab-render.mjs [root-dir]` from the repo
// root (root defaults to this repo). It builds the app with
// PYMATH_BASE=/ into dist-graphlab-test, serves it, executes the real
// bundle in jsdom via vm.SourceTextModule (same approach as
// tools/test-phase-a-jsdom.mjs), loads /math-lab?operation=graphing,
// renders x^2, 2*x+1 and sin(x) via the preset buttons, and asserts:
//
//   (a) the curve path has a non-empty `d` of numeric coordinates;
//   (b) axis lines AND grid lines are present in the SVG;
//   (c) EVERY class used by the rendered SVG has a matching rule in
//       the built CSS (read from the dist CSS bundle);
//   (d) tick labels are stepped: 1..8 y-labels, 1..12 x-labels;
//   (e) point dots mark the 5 table points (circles.graph-selected);
//   (f) the values table still renders its 5 rows (no regression).
//
// Exit 0 only when every check passes.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync, spawnSync } from "node:child_process";

// vm.SourceTextModule needs --experimental-vm-modules; re-exec with it
// when the test is run plainly (as vmrender.mjs requires the same flag).
if (typeof vm.SourceTextModule !== "function") {
  const res = spawnSync(
    process.execPath,
    ["--experimental-vm-modules", fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: "inherit" },
  );
  process.exit(res.status ?? 1);
}
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// jsdom lives in the shared harness dir, not in this repo's node_modules.
const requireJsdom = createRequire("/home/hatch/workspace/tools/jsdom-render/vmrender.mjs");
const { JSDOM, VirtualConsole } = requireJsdom("jsdom");

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, "dist-graphlab-test");
const PORT = 8904;

let pass = 0;
let fail = 0;
const failures = [];
function check(name, cond, detail = "") {
  if (cond) {
    pass++;
    console.log(`PASS: ${name}`);
  } else {
    fail++;
    failures.push(name + (detail ? ` — ${detail}` : ""));
    console.log(`FAIL: ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(name, fn, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await fn();
      if (last) return true;
    } catch {
      // keep polling
    }
    await sleep(400);
  }
  return false;
}

// --- Build (root base, so deep links serve under "/") ---
console.log(`Building ${ROOT} with PYMATH_BASE=/ ...`);
try {
  execFileSync(join(ROOT, "node_modules", ".bin", "vite"), ["build", "--outDir", "dist-graphlab-test"], {
    cwd: ROOT,
    env: { ...process.env, PYMATH_BASE: "/" },
    stdio: "pipe",
  });
  console.log("Build OK.");
} catch (e) {
  console.log(`Build FAILED:\n${e.stdout?.toString() ?? ""}${e.stderr?.toString() ?? ""}`);
  process.exit(1);
}

// --- Built CSS: the class-coverage check (c) reads this, not the source,
//     so it proves what the browser actually receives. ---
const cssFiles = fs
  .readdirSync(join(OUT, "assets"))
  .filter((f) => f.endsWith(".css"))
  .map((f) => join(OUT, "assets", f));
const builtCss = cssFiles.map((f) => fs.readFileSync(f, "utf8")).join("\n");
console.log(`Built CSS: ${cssFiles.map((f) => path.basename(f)).join(", ")} (${builtCss.length} chars)`);

// --- Static server mimicking GitHub Pages (unknown path -> 404.html) ---
const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const rel = urlPath.startsWith("/") ? urlPath.slice(1) : null;
  const file = rel ? path.join(OUT, rel) : null;
  if (file && fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  } else {
    res.writeHead(200, { "content-type": "text/html" });
    fs.createReadStream(path.join(OUT, "404.html")).pipe(res);
  }
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

// --- Load one page in jsdom and execute the real bundle ---
async function loadPage(pagePath, expectText) {
  const url = `http://127.0.0.1:${PORT}${pagePath}`;
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => {
    const msg = String(e.detail?.stack || e.detail || e.message || e);
    if (!msg.includes("Not implemented")) errors.push("jsdom: " + msg);
  });
  vc.on("error", (...a) => errors.push("console.error: " + a.join(" ")));
  const dom = await JSDOM.fromURL(url, {
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const { window } = dom;
  try {
    if (!window.IntersectionObserver)
      window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
    if (!window.ResizeObserver)
      window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    if (!window.matchMedia)
      window.matchMedia = () => ({
        matches: false,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
      });
    if (!window.fetch) {
      window.fetch = async (input, init) => {
        try {
          const u = new URL(typeof input === "string" ? input : input.url, window.location.href).href;
          return await fetch(u, init);
        } catch {
          return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
        }
      };
    }
    window.onerror = (msg) => errors.push("window.onerror: " + msg);
    window.localStorage.clear();
    await sleep(500);
    const scriptEl = [...window.document.querySelectorAll('script[type="module"][src]')][0];
    if (!scriptEl) throw new Error("NO module script found");
    const bundleUrl = new URL(scriptEl.getAttribute("src"), window.document.baseURI).href;
    const cache = new Map();
    const linked = new Set();
    const evaluated = new Set();
    async function linker(specifier, referencingModule) {
      return loadModule(new URL(specifier, referencingModule.identifier).href);
    }
    async function linkEval(mod) {
      if (!linked.has(mod)) {
        await mod.link(linker);
        linked.add(mod);
      }
      if (!evaluated.has(mod)) {
        await mod.evaluate();
        evaluated.add(mod);
      }
      return mod;
    }
    async function loadModule(url) {
      if (cache.has(url)) return cache.get(url);
      const src = await (await fetch(url)).text();
      const mod = new vm.SourceTextModule(src, {
        identifier: url,
        context: window,
        initializeImportMeta(meta) {
          meta.url = url;
        },
        importModuleDynamically: async (specifier, referencingModule) => {
          const resolved = new URL(specifier, referencingModule.identifier).href;
          return linkEval(await loadModule(resolved));
        },
      });
      cache.set(url, mod);
      return mod;
    }
    await linkEval(await loadModule(bundleUrl));
    const text = () =>
      window.document.body ? window.document.body.textContent.replace(/\s+/g, " ").trim() : "";
    const rendered = await waitFor(
      `render ${pagePath}`,
      () => text().length > 1000 && text().includes(expectText) && !text().includes("could not load"),
      60000,
    );
    if (!rendered) throw new Error(`page did not render (textLen=${text().length})`);
    await sleep(1200);
    if (errors.length) console.log(`  note: ${pagePath} had ${errors.length} js errors: ${errors.slice(0, 2).join(" | ")}`);
    return { window, dom, text, errors, close: () => window.close() };
  } catch (e) {
    console.log(`  load ${pagePath} FAILED: ${e.message}`);
    window.close();
    throw e;
  }
}

// --- SVG inspection helpers ---
// The Graph Lab figure: the <svg> inside .diagram-panel on the graphing page.
function graphSvg(window) {
  return window.document.querySelector(".diagram-panel svg");
}

// (a) Curve path: non-empty `d` made of numeric M/L segments.
function pathStats(svg) {
  const path = svg?.querySelector("path");
  const d = path?.getAttribute("d") ?? "";
  const segments = d.match(/[ML]-?\d+(\.\d+)?,-?\d+(\.\d+)?/g) ?? [];
  return { d, segmentCount: segments.length, pathClass: path?.getAttribute("class") ?? null };
}

// (c) Every class used anywhere in the SVG subtree must have a matching
//     rule in the built CSS. A rule matches if the CSS text contains
//     `.classname` followed by a selector boundary ({ , . : [ space).
//     The check is deliberately substring-strict: `.graph-axis` must NOT
//     match `.graph-axes` (different class), and `.graph-label` must NOT
//     match `.axis-label`.
function classesMissingFromCss(svg, css) {
  const used = new Set();
  svg.querySelectorAll("*").forEach((el) => {
    (el.getAttribute("class") ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .forEach((c) => used.add(c));
  });
  (svg.getAttribute("class") ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .forEach((c) => used.add(c));
  const missing = [...used].filter((c) => {
    const esc = c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return !new RegExp("\\." + esc + "(?=[{,.:\\[\\s])").test(css);
  });
  return { used: [...used].sort(), missing: missing.sort() };
}

// (d) Stepped tick labels: y-ticks are numeric <text> with
//     text-anchor="end", x-ticks numeric <text> with text-anchor="middle".
function tickCounts(svg) {
  const isNum = (t) => /^-?[−\d][\d.]*$/.test(t.trim());
  const texts = [...svg.querySelectorAll("text")];
  const yTicks = texts.filter((t) => t.getAttribute("text-anchor") === "end" && isNum(t.textContent));
  const xTicks = texts.filter((t) => t.getAttribute("text-anchor") === "middle" && isNum(t.textContent));
  return { yTicks: yTicks.length, xTicks: xTicks.length };
}

function buttonByText(window, text) {
  return [...window.document.querySelectorAll("button")].find((b) =>
    b.textContent.replace(/\s+/g, " ").trim() === text,
  );
}

try {
  const page = await loadPage("/math-lab?operation=graphing", "Graph a function");
  const { window } = page;

  // The three functions under test, switched via the preset buttons.
  // x^2 is the default on load; the other two are clicked in turn.
  for (const fnName of ["x^2", "2*x+1", "sin(x)"]) {
    if (fnName !== "x^2") {
      const preset = buttonByText(window, fnName);
      check(`GraphLab preset button "${fnName}" is present`, !!preset);
      if (!preset) continue;
      preset.click();
      await sleep(800);
    }
    const svg = graphSvg(window);
    check(`GraphLab [${fnName}] renders an SVG in the diagram panel`, !!svg);
    if (!svg) continue;

    // (a) Curve path with numeric coordinates.
    const { d, segmentCount, pathClass } = pathStats(svg);
    check(
      `GraphLab [${fnName}] curve path has a non-empty numeric d (${segmentCount} M/L segments)`,
      d.length > 0 && segmentCount >= 50,
      `class=${pathClass} d=${JSON.stringify(d.slice(0, 80))}... segments=${segmentCount}`,
    );

    // (b) Axis lines AND grid lines present.
    const axisLines = svg.querySelectorAll(".graph-axes line").length;
    const gridLines = svg.querySelectorAll(".graph-grid-lines line").length;
    check(
      `GraphLab [${fnName}] axis lines present (.graph-axes line >= 2)`,
      axisLines >= 2,
      `found ${axisLines}`,
    );
    check(
      `GraphLab [${fnName}] grid lines present (.graph-grid-lines line >= 4)`,
      gridLines >= 4,
      `found ${gridLines}`,
    );

    // (c) Every class used by the rendered SVG has a rule in built CSS.
    const { used, missing } = classesMissingFromCss(svg, builtCss);
    check(
      `GraphLab [${fnName}] every SVG class has a rule in built CSS`,
      missing.length === 0,
      `used=[${used.join(", ")}] missing=[${missing.join(", ")}]`,
    );

    // (d) Tick labels stepped: 1..8 y-labels, 1..12 x-labels.
    const { yTicks, xTicks } = tickCounts(svg);
    check(
      `GraphLab [${fnName}] y tick labels stepped (1..8)`,
      yTicks >= 1 && yTicks <= 8,
      `y-ticks=${yTicks}`,
    );
    check(
      `GraphLab [${fnName}] x tick labels stepped (1..12)`,
      xTicks >= 1 && xTicks <= 12,
      `x-ticks=${xTicks}`,
    );

    // (e) Point dots mark the 5 table points.
    const dots = svg.querySelectorAll("circle.graph-selected").length;
    check(
      `GraphLab [${fnName}] point dots present (5 circles.graph-selected)`,
      dots === 5,
      `found ${dots}`,
    );

    // (f) Values table still renders its 5 rows (no regression).
    const rows = window.document.querySelectorAll("table tbody tr").length;
    check(
      `GraphLab [${fnName}] values table still renders 5 rows`,
      rows === 5,
      `found ${rows}`,
    );

    // Measured stats for the report (printed on every run).
    console.log(
      `  stats [${fnName}]: pathSegments=${segmentCount} axisLines=${axisLines} gridLines=${gridLines} yTicks=${yTicks} xTicks=${xTicks} dots=${dots} svgClasses=[${used.join(", ")}]`,
    );
  }

  page.close();
} catch (e) {
  console.log(`GraphLab render test FAILED to run: ${e.message}`);
  fail++;
  failures.push("harness: " + e.message);
}

server.close();
console.log(`\nGraphLab render: ${pass} passed, ${fail} failed.`);
if (failures.length) console.log(`Failures:\n- ${failures.join("\n- ")}`);
process.exit(fail ? 1 : 0);
