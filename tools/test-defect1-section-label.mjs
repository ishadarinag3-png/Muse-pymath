// test-defect1-section-label.mjs — Defect 1 (live report (c)):
// Dashboard "Stopped in ..." names the NEXT section.
//
// Live evidence (2026-12-08 14:40-14:53 IST, fresh browser, viewport
// 1920x1000): with "Worked example" at the top of the viewport the
// Dashboard hero showed "Stopped in Try the idea in Python", with "Try
// the idea in Python" at the top it showed "Stopped in Practice", and
// with "Assessment" at the top it showed "Stopped in Assessment"
// (correct only because Assessment is tall enough that the viewport
// midpoint still falls inside it). The date was correct throughout.
//
// Root cause: nearestSectionId() in src/components/LessonPage.tsx picks
// the last section whose top is at or above the viewport MIDPOINT
// (window.innerHeight / 2). When a section is shorter than half the
// viewport, the midpoint falls inside the NEXT section, so the saved
// section is one ahead — and the Dashboard renders the saved section
// verbatim (SECTION_LABELS + positionFor in Dashboard.tsx).
//
// This file models the real-browser scroll-event flow exactly like
// tools/test-phase-b-regression.mjs (real window.scrollTo that moves the
// position AND dispatches a scroll event asynchronously; the test NEVER
// dispatches a scroll event itself). It differs from that file in the
// FAKE GEOMETRY, which is what reproduces this defect: the regression
// file uses 800 px sections with an 800 px viewport, so the midpoint
// (400) never leaves the section at the top. Here sections are 300 px
// tall with a 1000 px viewport (midpoint 500, as live), and the sections
// start 600 px down the document (reader header / breadcrumbs / title
// above the first section, as on the real page) — so with any section
// at the top, the midpoint falls 200 px inside the NEXT section.
//
// Cases (Addition lesson, 8 sections, no #simple):
//   D1a  "Worked example" at top  -> saved "worked"     (live: "try-python")
//   D1b  "Try the idea in Python" at top -> "try-python" (live: "practice")
//   D1c  "Practice" at top       -> saved "practice"    (live: "assessment")
//   D1d  "Assessment" at top     -> saved "assessment"  (live: correct by luck)
//   D1e  top of the lesson       -> saved "top"         (control: passes pre-fix)
//   D1f  100 px into "Worked example" -> saved "worked" (section containing y)
//   D1g  Dashboard after D1d shows "Stopped in Assessment", not
//        "Connection to AI".
//
// Run: `node tools/test-defect1-section-label.mjs [root-dir]` from the
// repo root. Exit 0 only when every check passes. Port 8908, outDir
// dist-defect1-test (deliberately different from the phase-b regression
// suite's 8907 / dist-phase-b-regression so concurrent runs cannot
// collide).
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
const OUT = join(ROOT, "dist-defect1-test");
const PORT = 8908;
const STORAGE_KEY = "py-math-academy.v1";
// The live repro lesson: "Addition" (src/data/lessons-math.ts:210).
// It has NO simpleExplanation, so #simple is absent and 8 sections exist.
const LESSON = "addition";
const LESSON_TITLE = "Addition";
// Fake-layout geometry: live viewport 1920x1000 (midpoint 500); every
// section 300 px tall, starting 600 px down the document (reader
// header / breadcrumbs / title above the first section, as on the real
// page). With any section at the top, the midpoint falls 200 px inside
// the NEXT section — the live defect geometry.
const SECTION_HEIGHT = 300;
const HEADER_OFFSET = 600;
const FAKE_SCROLL_HEIGHT = 3300;
const FAKE_INNER_HEIGHT = 1000;
const PRESENT_IDS = [
  "learn",
  "understand",
  "worked",
  "try-python",
  "practice",
  "assessment",
  "connection-ai",
  "revision",
];
// Document tops: learn 600, understand 900, worked 1200,
// try-python 1500, practice 1800, assessment 2100, connection-ai 2400,
// revision 2700.
const TOP = {
  learn: 600,
  understand: 900,
  worked: 1200,
  "try-python": 1500,
  practice: 1800,
  assessment: 2100,
  "connection-ai": 2400,
  revision: 2700,
};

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
  execFileSync(join(ROOT, "node_modules", ".bin", "vite"), ["build", "--outDir", "dist-defect1-test"], {
    cwd: ROOT,
    env: { ...process.env, PYMATH_BASE: "/" },
    stdio: "pipe",
  });
  console.log("Build OK.");
} catch (e) {
  console.log(`Build FAILED:\n${e.stdout?.toString() ?? ""}${e.stderr?.toString() ?? ""}`);
  process.exit(1);
}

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
async function loadPage(pagePath, seedJson, expectText) {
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
    // --- REAL scroll behaviour (the part the phase-b suite stubs away).
    // window.scrollTo moves the position AND dispatches a scroll event
    // asynchronously, coalesced — exactly like a real browser. A
    // scrollTo to the position already held fires NO scroll event
    // (browsers treat it as a no-op). The test NEVER dispatches a
    // scroll event itself; every scroll goes through this function.
    window.__scrollY = 0;
    window.__scrollToCalls = [];
    window.__scrollIntoViewCalls = [];
    let scrollEventPending = false;
    try {
      Object.defineProperty(window, "scrollY", {
        get() { return window.__scrollY; },
        configurable: true,
      });
    } catch { /* keep jsdom default */ }
    try {
      Object.defineProperty(window, "innerHeight", { value: FAKE_INNER_HEIGHT, configurable: true });
    } catch { /* keep jsdom default 768 */ }
    try {
      Object.defineProperty(window.document.documentElement, "scrollHeight", {
        get: () => FAKE_SCROLL_HEIGHT,
        configurable: true,
      });
    } catch { /* maxScroll clamps to 0; restore tests would fail loudly */ }
    window.scrollTo = (a, b) => {
      let top = 0;
      let behavior;
      if (typeof a === "object" && a !== null) {
        top = typeof a.top === "number" ? a.top : 0;
        behavior = a.behavior;
      } else if (typeof b === "number") {
        top = b;
      } else if (typeof a === "number") {
        top = a;
      }
      window.__scrollToCalls.push({ top, behavior });
      if (top === window.__scrollY) return; // no-op scroll: no event
      window.__scrollY = top;
      try { window.document.documentElement.scrollTop = top; } catch { /* ignore */ }
      if (!scrollEventPending) {
        scrollEventPending = true;
        window.setTimeout(() => {
          scrollEventPending = false;
          window.dispatchEvent(new window.Event("scroll"));
        }, 0);
      }
    };
    window.Element.prototype.scrollIntoView = function () {
      window.__scrollIntoViewCalls.push(this.id || this.tagName);
    };
    // Seed localStorage BEFORE the bundle runs (provider reads on mount).
    window.localStorage.clear();
    if (seedJson !== null) window.localStorage.setItem(STORAGE_KEY, seedJson);
    window.__setItemCount = 0;
    const rawSetItem = window.localStorage.setItem.bind(window.localStorage);
    window.localStorage.setItem = (k, v) => {
      window.__setItemCount++;
      return rawSetItem(k, v);
    };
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
      () => text().length > 3000 && text().includes(expectText) && !text().includes("could not load"),
      60000,
    );
    if (!rendered) throw new Error(`page did not render (textLen=${text().length})`);
    // Let React flush the commit + mount effects before assertions run.
    await sleep(1200);
    if (errors.length) console.log(`  note: ${pagePath} had ${errors.length} js errors (ignored unless a check fails): ${errors.slice(0, 2).join(" | ")}`);
    const stored = () => {
      try {
        return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
      } catch {
        return {};
      }
    };
    return {
      window,
      dom,
      text,
      stored,
      errors,
      scrollY: () => window.__scrollY,
      scrollToCalls: () => [...window.__scrollToCalls],
      setItemCount: () => window.__setItemCount,
      close: () => window.close(),
    };
  } catch (e) {
    console.log(`  load ${pagePath} FAILED: ${e.message}`);
    window.close();
    throw e;
  }
}

// Fake 300px-tall sections in render order for the Addition lesson
// (no #simple), starting 600 px down the document: each present section
// gets a getBoundingClientRect whose top is
// `HEADER_OFFSET + index * 300 - scrollY`.
function installFakeLayout(window) {
  const present = [];
  for (const id of PRESENT_IDS) {
    const el = window.document.getElementById(id);
    if (!el) continue;
    present.push(id);
    const index = present.length - 1;
    el.getBoundingClientRect = () => {
      const top = HEADER_OFFSET + index * SECTION_HEIGHT - window.__scrollY;
      return { top, left: 0, bottom: top + SECTION_HEIGHT, right: 800, width: 800, height: SECTION_HEIGHT, x: 0, y: top, toJSON: () => ({}) };
    };
  }
  return present;
}

// Scroll ONLY via window.scrollTo (real-browser flow): the stub moves
// __scrollY and dispatches the scroll event itself. Never dispatch a
// scroll event manually in this file.
function realScroll(window, y) {
  window.scrollTo(0, y);
}

function expectedDateToday() {
  return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

try {
  const page = await loadPage(`/lessons/${LESSON}`, null, LESSON_TITLE);
  const present = installFakeLayout(page.window);
  check(
    "Addition lesson carries the 8 expected section ids (no simple)",
    JSON.stringify(present) === JSON.stringify(PRESENT_IDS),
    `present ids: ${JSON.stringify(present)}`,
  );
  const savedSection = () => (page.stored().positions ?? {})[LESSON]?.section;
  const savedY = () => (page.stored().positions ?? {})[LESSON]?.y;

  // Scroll to a y, wait until the auto-save has persisted that y, then
  // assert the saved section. The auto-save writes immediately when
  // >=1000 ms have passed since the last write, else via a trailing
  // timer, so waiting on the stored y is the robust synchronisation.
  async function scrollAndExpect(name, y, expectedSection) {
    realScroll(page.window, y);
    const saved = await waitFor(`save y=${y}`, () => savedY() === y, 10000);
    check(`${name}: position y=${y} is saved`, saved, `stored: ${JSON.stringify(page.stored().positions)}`);
    check(`${name}: saved section is "${expectedSection}"`, savedSection() === expectedSection,
      `saved section: "${savedSection()}" (y=${savedY()})`);
  }

  // D1a: "Worked example" at the top — the live repro. Midpoint 500
  // falls 200 px inside "Try the idea in Python" on the old code.
  await scrollAndExpect("D1a Worked example at top", TOP.worked, "worked");
  // D1e: back to the top of the lesson (before the first section).
  // A scrollTo(0) from y=1200 fires a real scroll event, so it saves.
  await scrollAndExpect("D1e top of the lesson", 0, "top");
  // D1b: "Try the idea in Python" at the top.
  await scrollAndExpect("D1b Try the idea in Python at top", TOP["try-python"], "try-python");
  // D1c: "Practice" at the top.
  await scrollAndExpect("D1c Practice at top", TOP.practice, "practice");
  // D1d: "Assessment" at the top.
  await scrollAndExpect("D1d Assessment at top", TOP.assessment, "assessment");
  // D1f: 100 px into "Worked example" — the section containing the
  // saved y is still "worked" even though most of the viewport shows
  // the next sections.
  await scrollAndExpect("D1f 100 px into Worked example", TOP.worked + 100, "worked");

  // D1g: the Dashboard renders the saved section. Re-scroll to
  // Assessment at the top, then leave via the breadcrumb Dashboard
  // link and read the hero line.
  await scrollAndExpect("D1g (setup) Assessment at top", TOP.assessment, "assessment");
  const dashLink = page.window.document.querySelector("nav.breadcrumbs a[href='/']");
  check("D1g breadcrumb Dashboard link is present", !!dashLink);
  if (dashLink) {
    dashLink.click();
    const onDash = await waitFor("dashboard after leaving lesson", () =>
      page.text().includes("Welcome to your academy"), 15000);
    check("D1g leaving via the Dashboard link shows the dashboard", onDash, `url: ${page.window.location.pathname}`);
    if (onDash) {
      const dashText = page.text();
      check(
        "D1g dashboard Continue shows the stopped section (Assessment)",
        dashText.includes("Stopped in Assessment"),
        `dashboard text: ${dashText.slice(0, 500)}`,
      );
      check(
        "D1g dashboard does NOT name the next section (Connection to AI)",
        !dashText.includes("Connection to AI"),
        `dashboard text: ${dashText.slice(0, 500)}`,
      );
      const today = expectedDateToday();
      check(
        `D1g dashboard Continue shows the last-activity date (${today})`,
        dashText.includes(today),
        `dashboard text: ${dashText.slice(0, 500)}`,
      );
    } else {
      check("D1g dashboard Continue shows the stopped section (Assessment)", false, "never reached dashboard");
      check("D1g dashboard does NOT name the next section (Connection to AI)", false, "never reached dashboard");
      check("D1g dashboard Continue shows the last-activity date", false, "never reached dashboard");
    }
  } else {
    check("D1g leaving via the Dashboard link shows the dashboard", false, "no Dashboard link found");
    check("D1g dashboard Continue shows the stopped section (Assessment)", false, "no Dashboard link found");
    check("D1g dashboard does NOT name the next section (Connection to AI)", false, "no Dashboard link found");
    check("D1g dashboard Continue shows the last-activity date", false, "no Dashboard link found");
  }
  page.close();
} finally {
  server.close();
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
