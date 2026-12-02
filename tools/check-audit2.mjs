// tools/check-audit2.mjs — jsdom DOM assertions for the second-audit triage (Worker A).
//
// Renders the built app in jsdom the same way ~/workspace/tools/jsdom-render/vmrender.mjs
// does (localhost server mimicking GitHub Pages: unknown paths get 404.html,
// which carries <base href>; the real ES-module bundle is executed via
// vm.SourceTextModule), then runs DOM assertions instead of text matching.
//
// Checks:
//   skip-link   — on a deep-linked lesson URL, the skip control must move focus
//                 to #main-content WITHOUT navigating away (the old plain
//                 `#main-content` anchor resolves against the 404.html
//                 <base href="/Muse-pymath/"> and lands on the dashboard).
//   simple-expl — lessons that carry simpleExplanation must render its text.
//   lab-projects— /python-lab?project=quiz-oop-project: the starter <select>
//                 offers both projects and its value matches the query param.
//   progress    — /progress lists both projects.
//   settings    — /settings shows the Import Progress UI (file input).
//   projects    — /projects lists both project titles.
//
// Usage: node --experimental-vm-modules tools/check-audit2.mjs [dist-dir] [base]
//   defaults: dist, /Muse-pymath/
//   (the --experimental-vm-modules flag is required: vm.SourceTextModule.)
// Exit code 0 only if every check passes.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// jsdom is installed with the shared render tool, not in this repo:
// try the repo first, then ~/workspace/tools/jsdom-render (the vmrender.mjs home).
const repoRequire = createRequire(import.meta.url);
let JSDOM;
let VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = repoRequire("jsdom"));
} catch {
  const sharedRequire = createRequire(
    path.join(process.env.HOME ?? "~", "workspace/tools/jsdom-render/package.json"),
  );
  ({ JSDOM, VirtualConsole } = sharedRequire("jsdom"));
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pagesDir = path.resolve(repoRoot, process.argv[2] ?? "dist");
// Base WITHOUT a trailing slash (vmrender.mjs convention: "/Muse-pymath").
const base = (process.argv[3] ?? "/Muse-pymath").replace(/\/+$/, "") || "/";
const PORT = 8902;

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
  let urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (urlPath === base || urlPath === base + "/") urlPath = base + "/index.html";
  let rel = urlPath.startsWith(base + "/") ? urlPath.slice(base.length + 1) : null;
  let file = rel ? path.join(pagesDir, rel) : null;
  if (file && fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  } else {
    // GitHub Pages behaviour: unknown path -> 404.html (with <base href>).
    const f404 = path.join(pagesDir, "404.html");
    res.writeHead(200, { "content-type": "text/html" });
    fs.createReadStream(f404).pipe(res);
  }
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function render(pathname) {
  const url = `http://127.0.0.1:${PORT}${base}${pathname === "/" ? "/" : pathname}`;
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push("jsdom: " + (e.detail?.stack || e.detail || e.message)));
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
    window.onerror = (msg) => errors.push("window.onerror: " + msg);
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
    await sleep(1500);
    const scriptEl = [...window.document.querySelectorAll('script[type="module"][src]')][0];
    if (!scriptEl) throw new Error("NO module script found");
    const bundleUrl = new URL(scriptEl.getAttribute("src"), window.document.baseURI).href;
    const code = await (await fetch(bundleUrl)).text();
    const cache = new Map();
    const linked = new Set();
    const evaluated = new Set();
    async function linker(specifier, referencingModule) {
      const resolved = new URL(specifier, referencingModule.identifier).href;
      return loadModule(resolved);
    }
    async function linkEval(mod) {
      if (!linked.has(mod)) { await mod.link(linker); linked.add(mod); }
      if (!evaluated.has(mod)) { await mod.evaluate(); evaluated.add(mod); }
      return mod;
    }
    async function loadModule(u) {
      if (cache.has(u)) return cache.get(u);
      const src = await (await fetch(u)).text();
      const mod = new vm.SourceTextModule(src, {
        identifier: u,
        context: window,
        initializeImportMeta(meta) { meta.url = u; },
        importModuleDynamically: async (specifier, referencingModule) => {
          const resolved = new URL(specifier, referencingModule.identifier).href;
          return linkEval(await loadModule(resolved));
        },
      });
      cache.set(u, mod);
      return mod;
    }
    const entry = await loadModule(bundleUrl);
    await linkEval(entry);
    // Wait for React to render something substantial.
    let text = "";
    for (let i = 0; i < 30; i++) {
      await sleep(2000);
      text = window.document.body ? window.document.body.textContent.replace(/\s+/g, " ").trim() : "";
      if (text.length > 3000 && !text.includes("could not load")) break;
    }
    return { window, dom, errors, text };
  } catch (e) {
    window.close();
    throw e;
  }
}

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}: ${detail}`);
}

try {
  // --- Deep-linked lesson: skip link + simpleExplanation (items 1 & 7) ---
  {
    const { window, dom, errors, text } = await render("/lessons/python-style-refactoring");
    try {
      const skip = window.document.querySelector(".skip-link");
      if (!skip) {
        check("skip-link", false, "no .skip-link element on the lesson page");
      } else if (skip.tagName === "A") {
        const href = skip.getAttribute("href");
        const resolved = new URL(href, window.document.baseURI);
        const current = window.location.pathname;
        check(
          "skip-link",
          resolved.pathname === current,
          `anchor href=${JSON.stringify(href)} resolves against base to ${resolved.pathname} (current page ${current}) — clicking it would navigate away from the lesson`,
        );
      } else if (skip.tagName === "BUTTON") {
        const before = window.location.pathname + window.location.search + window.location.hash;
        skip.click();
        await sleep(300);
        const active = window.document.activeElement;
        const after = window.location.pathname + window.location.search + window.location.hash;
        check(
          "skip-link",
          active?.id === "main-content" && after === before,
          `button click: activeElement=${active?.id ?? "(none)"}, location ${before} -> ${after}`,
        );
      } else {
        check("skip-link", false, `unexpected .skip-link element <${skip.tagName.toLowerCase()}>`);
      }
      check(
        "simple-expl:style-refactoring",
        text.includes("can read it like a clear note"),
        text.includes("can read it like a clear note")
          ? "simpleExplanation text renders on python-style-refactoring"
          : "simpleExplanation text NOT found in rendered lesson text",
      );
      if (errors.length) console.log(`   (render errors: ${errors.slice(0, 2).join(" | ")})`);
    } finally {
      dom.window.close();
    }
  }

  // --- Second simpleExplanation sample (item 7) ---
  {
    const { window, dom, errors, text } = await render("/lessons/python-gui-automation");
    try {
      check(
        "simple-expl:gui-automation",
        text.includes("GUI automation is a program moving your mouse"),
        text.includes("GUI automation is a program moving your mouse")
          ? "simpleExplanation text renders on python-gui-automation"
          : "simpleExplanation text NOT found in rendered lesson text",
      );
      if (errors.length) console.log(`   (render errors: ${errors.slice(0, 2).join(" | ")})`);
    } finally {
      dom.window.close();
    }
  }

  // --- Lab project wiring (item 3) ---
  {
    const { window, dom, errors, text } = await render("/python-lab?project=quiz-oop-project");
    try {
      const select = window.document.querySelector(".python-lab-grid select");
      const options = select ? [...select.options].map((o) => o.value) : [];
      check(
        "lab-select:both-projects",
        options.includes("csv-expense-report") && options.includes("quiz-oop-project"),
        `select options include both projects: [${options.filter((o) => o === "csv-expense-report" || o === "quiz-oop-project").join(", ")}]`,
      );
      check(
        "lab-select:project-param",
        select?.value === "quiz-oop-project",
        `?project=quiz-oop-project -> select value=${JSON.stringify(select?.value)}`,
      );
      check(
        "lab-select:quiz-title",
        text.includes("Interactive quiz with OOP"),
        "quiz project title renders in the Lab",
      );
      if (errors.length) console.log(`   (render errors: ${errors.slice(0, 2).join(" | ")})`);
    } finally {
      dom.window.close();
    }
  }

  // --- Progress lists both projects (item 3) ---
  {
    const { window, dom, errors, text } = await render("/progress");
    try {
      check(
        "progress:both-projects",
        text.includes("CSV expense report") && text.includes("Interactive quiz with OOP"),
        `CSV=${text.includes("CSV expense report")} quiz=${text.includes("Interactive quiz with OOP")}`,
      );
      if (errors.length) console.log(`   (render errors: ${errors.slice(0, 2).join(" | ")})`);
    } finally {
      dom.window.close();
    }
  }

  // --- Settings import UI (item 6 first half) ---
  {
    const { window, dom, errors, text } = await render("/settings");
    try {
      const fileInput = window.document.querySelector('input[type="file"]');
      check(
        "settings:import-ui",
        text.includes("Import data") && !!fileInput,
        `"Import data" text=${text.includes("Import data")}, file input present=${!!fileInput}`,
      );
      if (errors.length) console.log(`   (render errors: ${errors.slice(0, 2).join(" | ")})`);
    } finally {
      dom.window.close();
    }
  }

  // --- Projects workshop lists both (item 3) ---
  {
    const { window, dom, errors, text } = await render("/projects");
    try {
      check(
        "projects:both-titles",
        text.includes("CSV expense report") && text.includes("Interactive quiz with OOP"),
        `CSV=${text.includes("CSV expense report")} quiz=${text.includes("Interactive quiz with OOP")}`,
      );
      if (errors.length) console.log(`   (render errors: ${errors.slice(0, 2).join(" | ")})`);
    } finally {
      dom.window.close();
    }
  }
} catch (e) {
  console.log("FATAL: " + e.message);
  results.push({ name: "fatal", pass: false, detail: e.message });
}

const passed = results.filter((r) => r.pass).length;
console.log(`RESULT: ${passed}/${results.length} PASS`);
server.close();
process.exit(passed === results.length ? 0 : 1);
