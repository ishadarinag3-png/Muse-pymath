// test-defect1-round2-section-label.mjs — Round-2 defect (c):
// Dashboard "Stopped in ..." STILL names the PREVIOUS section.
//
// Live evidence (2026-12-09 02:31-02:38 IST, main beffcd99, fresh
// browser): with "Worked example" at the top of the viewport the
// Dashboard hero showed "Stopped in Understand the idea", with "Try
// the idea in Python" at the top it showed "Stopped in Worked
// example", and with "Assessment" at the top it showed "Stopped in
// Practice" — 3/3 naming the PREVIOUS section. Correct only once a
// heading was scrolled just past the top edge. The round-1 fix
// (nearestSectionId() now uses the viewport TOP, `top <= 0`, instead
// of the midpoint) did not fix this live.
//
// Why round 1 missed it: its test used EXACT integer tops (scrollY
// exactly equal to a section's document top, so getBoundingClientRect
// ().top was exactly 0). Live, a heading visually at the top reports
// a small POSITIVE top — fractional pixels / scroll granularity /
// container-vs-heading offset — so `top <= 0` is false for the
// section at the top and the previous section wins. This file encodes
// exactly that: headings a few px BELOW the top edge (top = +0.5,
// +2, +8, including a fractional value) must still yield THAT
// section, not the previous one. The added R2h-R2l cases extend
// the band across the whole live failure range (container tops
// +16/+40/+77/+86) plus a +150 negative control, so the suite pins
// the tolerance to [86, 100) instead of merely [8, 99].
//
// This file models the real-browser scroll-event flow exactly like
// tools/test-defect1-section-label.mjs (real window.scrollTo that
// moves the position AND dispatches a scroll event asynchronously;
// the test NEVER dispatches a scroll event itself). Geometry is the
// SAME as round 1 (sections 300 px tall, 1000 px viewport, sections
// starting 600 px down the document), so results are comparable; only
// the scroll positions differ — fractional / just-short-of-a-heading
// instead of exact integer tops.
//
// Cases (Addition lesson, 8 sections, no #simple):
//   R2a  "Worked example" top = +0.5 -> saved "worked"
//        (live: "understand") — MUST FAIL pre-fix.
//   R2b  "Try the idea in Python" top = +2 -> "try-python"
//        (live: "worked") — MUST FAIL pre-fix.
//   R2c  "Assessment" top = +8 -> saved "assessment"
//        (live: "practice") — MUST FAIL pre-fix.
//   R2d  "Worked example" top == 0 -> saved "worked" (boundary
//        guard: passes pre-fix; pins that the fix keeps the exact
//        case working).
//   R2e  "Worked example" top == -1 -> saved "worked" (boundary
//        guard: passes pre-fix).
//   R2f  "Worked example" top = +100 -> saved "understand"
//        (far-below-top control: passes pre-fix; pins the tolerance
//        BELOW 100 px only — it does NOT pin the tolerance value
//        itself; the value is pinned by R2h-R2l below).
//   R2h  "Worked example" top = +16 -> saved "worked"
//        (live geometry: scrollIntoView() on a section lands on
//        scroll-margin-top:16px. MUST FAIL pre-fix.)
//   R2i  "Try the idea in Python" top = +40 -> "try-python"
//        (live geometry: coarse wheel step landing the heading
//        ~60 px below the edge. MUST FAIL pre-fix.)
//   R2j  "Worked example" top = +77 -> saved "worked"
//        (live geometry: one full wheel notch minus the 23 px
//        desktop container-to-heading offset — the outer edge of
//        the old 77 px tolerance. MUST FAIL pre-fix.)
//   R2k  "Worked example" top = +150 -> saved "understand"
//        (negative control: a heading 173 px below the edge is not
//        "at the top"; an unbounded tolerance would overreach.
//        Passes pre-fix.)
//   R2l  "Assessment" top = +86 -> saved "assessment"
//        (live geometry: one full wheel notch minus the 14 px
//        MOBILE container-to-heading offset (13 px padding +
//        1 px border on <=580 px screens) — the outer edge of the
//        86 px tolerance. MUST FAIL pre-fix at tolerance 77 and
//        at 0. Together R2l (needs tolerance >= 86) and R2f
//        (needs tolerance < 100) pin the tolerance to [86, 100).
//   R2g  Dashboard after R2c (via the SIDEBAR Dashboard link, the
//        leave path that preserves the position live) shows
//        "Stopped in Assessment", not "Stopped in Practice".
//        MUST FAIL pre-fix (the (c) failure surfacing on the
//        Dashboard).
//
// The reset fix (e) and exact-position restore are NOT re-tested
// here: they are already covered by tools/test-defect2-reset.mjs
// (35 checks) and tools/test-phase-b-regression.mjs (16 checks).
//
// Run: `node tools/test-defect1-round2-section-label.mjs [root-dir]`
// from the repo root. Exit 0 only when every check passes. Port 8911,
// outDir dist-defect1-round2 (deliberately different from the other
// suites' ports / outDirs so concurrent runs cannot collide).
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
const OUT = join(ROOT, "dist-defect1-round2");
const PORT = 8911;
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
  execFileSync(join(ROOT, "node_modules", ".bin", "vite"), ["build", "--outDir", "dist-defect1-round2"], {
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

// The dashboard's "Stopped in ..." hero line, extracted for failure
// details (the first 500 chars of the dashboard text never reach it).
function stoppedLine(text) {
  const m = /Stopped in [^·]*/.exec(text);
  return m ? m[0].trim() : "(no 'Stopped in' line in dashboard text)";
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
  // Fractional y values (1199.5) round-trip exactly through JSON, so
  // the `savedY() === y` wait is exact, not approximate.
  async function scrollAndExpect(name, y, expectedSection) {
    realScroll(page.window, y);
    const saved = await waitFor(`save y=${y}`, () => savedY() === y, 10000);
    check(`${name}: position y=${y} is saved`, saved, `stored: ${JSON.stringify(page.stored().positions)}`);
    check(`${name}: saved section is "${expectedSection}"`, savedSection() === expectedSection,
      `saved section: "${savedSection()}" (y=${savedY()})`);
  }

  // R2a — LIVE CASE 1 (2026-12-09): "Worked example" visibly at the
  // top, but its heading reports top = +0.5 (fractional pixels). Live
  // the Dashboard named the previous section ("Understand the idea").
  // Current code (`top <= 0`) does not count +0.5, so this MUST FAIL
  // pre-fix with saved section "understand".
  await scrollAndExpect("R2a Worked example top=+0.5 (fractional)", TOP.worked - 0.5, "worked");
  // R2d — boundary guard (a): heading EXACTLY at the top (top == 0).
  // Passes pre-fix (`<= 0` includes 0); pins the fix to keep it.
  await scrollAndExpect("R2d Worked example top==0 (exact)", TOP.worked, "worked");
  // R2e — boundary guard (b): heading JUST PAST the top (top == -1).
  // Passes pre-fix; pins the fix to keep it.
  await scrollAndExpect("R2e Worked example top==-1 (just past)", TOP.worked + 1, "worked");
  // R2b — LIVE CASE 2 (2026-12-09): "Try the idea in Python" at the
  // top with top = +2. Live the Dashboard named "Worked example".
  // MUST FAIL pre-fix with saved section "worked".
  await scrollAndExpect("R2b Try the idea in Python top=+2", TOP["try-python"] - 2, "try-python");
  // R2c — LIVE CASE 3 (2026-12-09): "Assessment" at the top with
  // top = +8. Live the Dashboard named "Practice". MUST FAIL
  // pre-fix with saved section "practice".
  await scrollAndExpect("R2c Assessment top=+8", TOP.assessment - 8, "assessment");
  // R2h — scroll-margin landing: "Worked example" with container
  // top = +16 (scrollIntoView() on the section lands on
  // scroll-margin-top:16px; heading 39 px below the edge on
  // desktop). MUST FAIL pre-fix with saved section "understand".
  await scrollAndExpect("R2h Worked example top=+16 (scroll-margin landing)", TOP.worked - 16, "worked");
  // R2i — coarse wheel step: "Try the idea in Python" with
  // container top = +40 (heading ~63 px below the edge). MUST FAIL
  // pre-fix with saved section "worked".
  await scrollAndExpect("R2i Try the idea in Python top=+40 (coarse wheel step)", TOP["try-python"] - 40, "try-python");
  // R2j — outer edge of the old 77 px tolerance: "Worked example"
  // with container top = +77 (heading 100 px below the edge on
  // desktop, one full wheel notch). MUST FAIL pre-fix with saved
  // section "understand".
  await scrollAndExpect("R2j Worked example top=+77 (full wheel notch, desktop)", TOP.worked - 77, "worked");
  // R2l — outer edge of the 86 px tolerance: "Assessment" with
  // container top = +86 (heading 100 px below the edge on <=580 px
  // screens: 86 + 14 px mobile offset). MUST FAIL pre-fix at
  // tolerance 0 AND at tolerance 77, with saved section "practice".
  await scrollAndExpect("R2l Assessment top=+86 (full wheel notch, mobile)", TOP.assessment - 86, "assessment");
  // R2f — far-below-top control: "Worked example" heading 100 px
  // below the top edge is NOT "at the top"; the previous section
  // ("understand") is still the stopped section. Passes pre-fix;
  // pins the tolerance BELOW 100 px — nothing more. It does not pin
  // the tolerance value itself: any tolerance in [8, 99] passes
  // R2a-R2g alone. The value is pinned only together with R2l
  // (needs tolerance >= 86): the pinned range is [86, 100).
  await scrollAndExpect("R2f Worked example top=+100 (control)", TOP.worked - 100, "understand");
  // R2k — negative control beyond one notch: "Worked example" with
  // container top = +150 (heading 173 px below the edge) is not "at
  // the top"; the previous section ("understand") must still win.
  // Passes pre-fix; bounds the tolerance from above alongside R2f.
  await scrollAndExpect("R2k Worked example top=+150 (negative control)", TOP.worked - 150, "understand");

  // R2g — the Dashboard renders the saved section. Re-scroll to
  // Assessment at top = +8, then leave via the SIDEBAR Dashboard
  // link (the leave path that preserves the position live, so this
  // check isolates defect (c) from the breadcrumb defect) and read
  // the hero line. MUST FAIL pre-fix: Dashboard names "Practice".
  await scrollAndExpect("R2g (setup) Assessment top=+8", TOP.assessment - 8, "assessment");
  const sideLink = page.window.document.querySelector("#academy-navigation a.nav-link[href='/']");
  check("R2g sidebar Dashboard link is present", !!sideLink);
  if (sideLink) {
    sideLink.click();
    const onDash = await waitFor("dashboard after leaving lesson", () =>
      page.text().includes("Welcome to your academy"), 15000);
    check("R2g leaving via the sidebar Dashboard link shows the dashboard", onDash, `url: ${page.window.location.pathname}`);
    if (onDash) {
      const dashText = page.text();
      check(
        "R2g dashboard Continue shows the stopped section (Assessment)",
        dashText.includes("Stopped in Assessment"),
        `dashboard text: ${stoppedLine(dashText)}`,
      );
      check(
        "R2g dashboard does NOT name the previous section (Practice)",
        !dashText.includes("Stopped in Practice"),
        `dashboard text: ${stoppedLine(dashText)}`,
      );
    } else {
      check("R2g dashboard Continue shows the stopped section (Assessment)", false, "never reached dashboard");
      check("R2g dashboard does NOT name the previous section (Practice)", false, "never reached dashboard");
    }
  } else {
    check("R2g leaving via the sidebar Dashboard link shows the dashboard", false, "no sidebar Dashboard link found");
    check("R2g dashboard Continue shows the stopped section (Assessment)", false, "no sidebar Dashboard link found");
    check("R2g dashboard does NOT name the previous section (Practice)", false, "no sidebar Dashboard link found");
  }
  page.close();
} finally {
  server.close();
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
