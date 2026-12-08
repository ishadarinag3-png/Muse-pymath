// test-phase-b-regression.mjs — Phase B FIX Worker 1 regression tests.
//
// Reproduces the LIVE failure (2026-12-05, twice in the cloud browser):
// on the live site, exact-position restore does NOT work for the Addition
// lesson — scroll to "Worked example", wait 5 s, leave via Dashboard,
// return via Continue -> lesson opens at the TOP, and the Dashboard
// Continue hero shows NO stopped section and NO date. The jsdom suite
// (tools/test-phase-b-jsdom.mjs, 38/38 green) does NOT catch this, because
// it stubs EVERYTHING about real scrolling and real layout:
//
//   - its window.scrollTo stub sets __scrollY but does NOT dispatch a
//     scroll event; the test dispatches scroll events MANUALLY, so the
//     suite proves the handler works GIVEN a synthetic event, never that
//     a real scroll reaches the handler;
//   - its documentElement.scrollHeight is stubbed to a constant 10000
//     from t=0, so the restore's clamp(y, 0, maxScroll) is never
//     exercised against a layout that is still settling;
//   - its section geometry is fixed fake 800 px rects from the start.
//
// This file models the real-browser behaviour the suite missed:
//
//   R1 — REAL SCROLL-EVENT FLOW, full live journey on the Addition
//        lesson ("addition"): window.scrollTo sets the position AND
//        dispatches a scroll event asynchronously (coalesced, and only
//        when the position actually changes — a scrollTo to the current
//        position fires no event, as in a real browser). The test NEVER
//        dispatches a scroll event itself; every scroll goes through
//        window.scrollTo, exactly like a user scrolling or the app
//        calling scrollTo. Journey: open /lessons/addition, scrollTo the
//        Worked example (y=1600), wait 5 s (the live repro wait), assert
//        the position is in localStorage, leave via the breadcrumb
//        Dashboard link, assert the Dashboard shows "Stopped in Worked
//        example · <today>", click Continue learning, assert the lesson
//        reopens at y=1600 (±40 px).
//   R2 — RESTORE vs SETTLING LAYOUT: scrollHeight is small while layout
//        settles (900 with innerHeight 800 -> maxScroll 100) and only
//        becomes the full 10000 AFTER the restore has run (the test flips
//        the flag once it observes the restore's scrollTo call, i.e.
//        layout settles just after the restore — the real-browser hazard
//        of webfonts / late layout). A seeded position y=1200 must still
//        be restored after settling. The current code restores ONCE, in a
//        single requestAnimationFrame, clamps to the not-yet-settled
//        maxScroll, and never retries — and the clamped restore then
//        OVERWRITES the good saved position via the scroll handler.
//   R3 — LEAVING FLUSH with a trailing save still pending: scroll to
//        1200 (saved immediately), scroll to 2400, navigate away <1 s
//        later while the trailing save is still pending. The unmount
//        cleanup must flush the LATEST position (2400), not leave 1200.
//
// Run: `node tools/test-phase-b-regression.mjs [root-dir]` from the repo
// root. Exit 0 only when every check passes. Port 8907, outDir
// dist-phase-b-regression (deliberately different from the phase-b
// suite's 8904 / dist-phase-b-test so concurrent runs cannot collide).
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
const OUT = join(ROOT, "dist-phase-b-regression");
const PORT = 8907;
const STORAGE_KEY = "py-math-academy.v1";
// The live repro lesson: "Addition" (src/data/lessons-math.ts:210).
// It has NO simpleExplanation, so #simple is absent and 8 sections exist.
const LESSON = "addition";
const LESSON_TITLE = "Addition";
// Fake-layout geometry: every section is 800 px tall, in render order
// (no "simple" on this lesson).
const SECTION_HEIGHT = 800;
const FAKE_SCROLL_HEIGHT = 10000;
const FAKE_INNER_HEIGHT = 800;
// scrollHeight while layout is still settling (R2): maxScroll = 100.
const SETTLING_SCROLL_HEIGHT = 900;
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
// "Worked example" at the top of the viewport: worked is index 2.
const WORKED_Y = 2 * SECTION_HEIGHT; // 1600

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
  execFileSync(join(ROOT, "node_modules", ".bin", "vite"), ["build", "--outDir", "dist-phase-b-regression"], {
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
// opts.settlingLayout: scrollHeight stays small until the test flips
// window.__layoutSettled (models layout/fonts settling after mount).
async function loadPage(pagePath, seedJson, expectText, opts = {}) {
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
    window.__layoutSettled = !opts.settlingLayout;
    try {
      Object.defineProperty(window.document.documentElement, "scrollHeight", {
        get: () => (window.__layoutSettled ? FAKE_SCROLL_HEIGHT : SETTLING_SCROLL_HEIGHT),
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
    // Fake section geometry from the start when asked (R2 needs rects
    // in place BEFORE the restore's scroll event fires, i.e. pre-mount).
    if (opts.fakeLayout) installFakeLayout(window);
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

// Fake 800px-tall sections in render order for the Addition lesson
// (no #simple): each present section gets a getBoundingClientRect whose
// top is `index * 800 - scrollY`.
function installFakeLayout(window) {
  const present = [];
  for (const id of PRESENT_IDS) {
    const el = window.document.getElementById(id);
    if (!el) continue;
    present.push(id);
    const index = present.length - 1;
    el.getBoundingClientRect = () => {
      const top = index * SECTION_HEIGHT - window.__scrollY;
      return { top, left: 0, bottom: top + SECTION_HEIGHT, right: 800, width: 800, height: SECTION_HEIGHT, x: 0, y: top, toJSON: () => ({}) };
    };
  }
  return present;
}

function baseState(overrides = {}) {
  return JSON.stringify({
    ui: "en",
    reading: "both",
    theme: "light",
    last: "",
    started: [],
    bookmarked: [],
    answers: {},
    drafts: {},
    coding: [],
    projects: [],
    completed: [],
    positions: {},
    ...overrides,
  });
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
  // --- R1: the exact live journey, with real scroll-event flow ---
  {
    const page = await loadPage(`/lessons/${LESSON}`, null, LESSON_TITLE);
    const present = installFakeLayout(page.window);
    check(
      "R1 Addition lesson carries the 8 expected section ids (no simple)",
      JSON.stringify(present) === JSON.stringify(PRESENT_IDS),
      `present ids: ${JSON.stringify(present)}`,
    );
    // Fresh load must not invent a position before the learner scrolls.
    await sleep(1200);
    check(
      "R1 fresh lesson load saves no position before any scrolling",
      (page.stored().positions ?? {})[LESSON] === undefined,
      JSON.stringify(page.stored().positions),
    );
    // Live repro: scroll so "Worked example" is at the top, wait 5 s.
    realScroll(page.window, WORKED_Y);
    await sleep(5000);
    const saved = (page.stored().positions ?? {})[LESSON];
    check(
      "R1 real scrolling (scrollTo dispatches the scroll event) auto-saves a position",
      !!saved,
      JSON.stringify(page.stored().positions),
    );
    if (saved) {
      check("R1 saved position y is the scrolled offset (1600)", saved.y === WORKED_Y, `y: ${saved.y}`);
      check("R1 saved section is Worked example", saved.section === "worked", `section: ${saved.section}`);
    } else {
      check("R1 saved position y is the scrolled offset (1600)", false, "no position saved");
      check("R1 saved section is Worked example", false, "no position saved");
    }
    // Leave via the Dashboard link (breadcrumb), as in the live repro.
    const dashLink = page.window.document.querySelector("nav.breadcrumbs a[href='/']");
    check("R1 breadcrumb Dashboard link is present", !!dashLink);
    if (dashLink) {
      dashLink.click();
      const onDash = await waitFor("dashboard after leaving lesson", () =>
        page.text().includes("Welcome to your academy"), 15000);
      check("R1 leaving via the Dashboard link shows the dashboard", onDash, `url: ${page.window.location.pathname}`);
      if (onDash) {
        const dashText = page.text();
        const today = expectedDateToday();
        check(
          "R1 dashboard Continue shows the stopped section (Worked example)",
          dashText.includes("Worked example"),
          `dashboard text: ${dashText.slice(0, 500)}`,
        );
        check(
          `R1 dashboard Continue shows the last-activity date (${today})`,
          dashText.includes(today),
          `dashboard text: ${dashText.slice(0, 500)}`,
        );
      } else {
        check("R1 dashboard Continue shows the stopped section (Worked example)", false, "never reached dashboard");
        check("R1 dashboard Continue shows the last-activity date", false, "never reached dashboard");
      }
      // Return via Continue learning.
      const continueLink = [...page.window.document.querySelectorAll("a")].find((a) =>
        a.textContent.replace(/\s+/g, " ").trim().includes("Continue learning"),
      );
      check("R1 dashboard Continue link targets the Addition lesson", !!continueLink && continueLink.getAttribute("href")?.includes(`/lessons/${LESSON}`));
      if (continueLink) {
        continueLink.click();
        const restored = await waitFor("Continue restores position", () => Math.abs(page.scrollY() - WORKED_Y) <= 40, 15000);
        check(
          "R1 returning via Continue restores scrollY within +/-40 px of 1600",
          restored,
          `scrollY: ${page.scrollY()}, expected ~${WORKED_Y}, scrollTo calls: ${JSON.stringify(page.scrollToCalls().slice(-5))}`,
        );
      } else {
        check("R1 returning via Continue restores scrollY within +/-40 px of 1600", false, "no Continue link found");
      }
    } else {
      check("R1 leaving via the Dashboard link shows the dashboard", false, "no Dashboard link found");
      check("R1 dashboard Continue shows the stopped section (Worked example)", false, "no Dashboard link found");
      check("R1 dashboard Continue shows the last-activity date", false, "no Dashboard link found");
      check("R1 dashboard Continue link targets the Addition lesson", false, "no Dashboard link found");
      check("R1 returning via Continue restores scrollY within +/-40 px of 1600", false, "no Dashboard link found");
    }
    page.close();
  }

  // --- R2: restore against a layout that settles AFTER the restore ---
  {
    const SAVED_Y = 1200;
    const seed = baseState({
      last: LESSON,
      started: [LESSON],
      positions: { [LESSON]: { section: "worked", y: SAVED_Y, at: Date.UTC(2026, 11, 3, 10, 0, 0) } },
    });
    const page = await loadPage(`/lessons/${LESSON}`, seed, LESSON_TITLE, { settlingLayout: true, fakeLayout: true });
    // The restore runs once, in requestAnimationFrame, while scrollHeight
    // is still the settling value (900 -> maxScroll 100), so it clamps
    // y=1200 down to 100. Wait until the restore's scrollTo is observed,
    // then let layout settle — a real browser settles fonts/layout just
    // after mount, and nothing in the app re-runs the restore. (This
    // observation is logged, not asserted: a fixed restore may scroll
    // later or retry, so only the post-settle assertions below are the
    // regression checks.)
    const restoreRan = await waitFor("restore scrollTo observed", () =>
      page.scrollToCalls().length > 0, 20000);
    console.log(`  note: restore scrollTo observed: ${restoreRan}, calls: ${JSON.stringify(page.scrollToCalls())}`);
    page.window.__layoutSettled = true; // fonts/layout settle now
    await sleep(1500);
    check(
      "R2 after layout settles, scrollY is the saved position (1200 +/-40 px), not the clamped value",
      Math.abs(page.scrollY() - SAVED_Y) <= 40,
      `scrollY: ${page.scrollY()}, expected ~${SAVED_Y}, scrollTo calls: ${JSON.stringify(page.scrollToCalls())}`,
    );
    check(
      "R2 the saved position survives the restore (not overwritten by the clamped value)",
      (page.stored().positions ?? {})[LESSON]?.y === SAVED_Y,
      JSON.stringify(page.stored().positions),
    );
    page.close();
  }

  // --- R3: leaving flush with a trailing save still pending ---
  {
    const page = await loadPage(`/lessons/${LESSON}`, null, LESSON_TITLE);
    installFakeLayout(page.window);
    realScroll(page.window, 1200);
    const firstSaved = await waitFor("first position saved", () =>
      (page.stored().positions ?? {})[LESSON]?.y === 1200, 10000);
    check("R3 first scroll saves y=1200 immediately", firstSaved, JSON.stringify(page.stored().positions));
    // Scroll again quickly (throttled: trailing save pending ~1 s),
    // then leave BEFORE the trailing save fires.
    realScroll(page.window, 2400);
    await sleep(300);
    const dashLink = page.window.document.querySelector("nav.breadcrumbs a[href='/']");
    if (dashLink) {
      dashLink.click();
      await waitFor("dashboard after leaving lesson", () =>
        page.text().includes("Welcome to your academy"), 15000);
      await sleep(1500); // trailing window has long passed; only the flush could have saved 2400
      check(
        "R3 leaving flush saves the LATEST position (2400), not the last throttled write (1200)",
        (page.stored().positions ?? {})[LESSON]?.y === 2400,
        JSON.stringify(page.stored().positions),
      );
      check(
        "R3 dashboard shows the flushed section (Try the idea in Python)",
        page.text().includes("Try the idea in Python"),
        `dashboard text: ${page.text().slice(0, 500)}`,
      );
    } else {
      check("R3 leaving flush saves the LATEST position (2400), not the last throttled write (1200)", false, "no Dashboard link found");
      check("R3 dashboard shows the flushed section (Try the idea in Python)", false, "no Dashboard link found");
    }
    page.close();
  }
} finally {
  server.close();
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
