// test-defect2-reset.mjs — Defect 2 (live report (e)) regression tests.
//
// Reproduces the LIVE failure (2026-12-08 14:40-14:53 IST, fresh
// browser): after confirming the per-lesson reset on the Addition
// lesson, the lesson does NOT return to the top — it stays at the
// bottom (Assessment / Connection to AI in view) — and the saved
// position is not reliably cleared: reset #1 (no completed/mastered
// state) DID clear it, but reset #2 (lesson completed and mastered)
// did NOT — the Dashboard still showed "Stopped in Assessment · 8 Dec"
// and a fresh tab restored to the bottom.
//
// Root causes (read from src/components/LessonPage.tsx +
// src/lib/progress.tsx, confirmed by the tests below):
//
//   (1) The confirmed-reset handler never calls window.scrollTo, so
//       the view simply stays wherever it was (the bottom).
//   (2) resetLesson() (progress.tsx) correctly deletes
//       positions[lesson.id] from state, but the auto-save effect's
//       refs are never cleared by the reset: lastSavedRef / latestRef
//       still hold the pre-reset bottom position, and a pending
//       trailing save timer (trailingRef) is never cancelled. If that
//       timer fires after the reset, saveNow(latestRef.current)
//       unconditionally re-writes the bottom position (recordPosition
//       spreads the fresh, position-less state and re-adds the lesson).
//   (3) Any scroll event after the reset re-saves the bottom position,
//       because the view is still at the bottom and onScroll ->
//       saveThrottled({ section: nearestSectionId(), y: window.scrollY })
//       runs. The dedup only skips an IDENTICAL {section, y}; a slightly
//       different y defeats it. That is exactly what reset #2 does: the
//       reset clears the "Previously answered correctly." UI and the
//       mastery pill, the page shrinks, and the browser clamps scrollY
//       down and fires a scroll event at the new y -> immediate re-save.
//       Reset #1 had no answers/mastery UI to clear, so no shrink, no
//       scroll event, no pending trailing timer — and it stayed cleared.
//       `last` is then legitimately re-recorded on the next mount (fresh
//       tab), which is why the Dashboard showed the stopped line again
//       and the fresh tab restored to the bottom.
//
// This file models the real-browser behaviour the plain jsdom suite
// stubs away (same approach as tools/test-phase-b-regression.mjs):
//
//   - REAL SCROLL-EVENT FLOW: window.scrollTo moves the position AND
//     dispatches a scroll event asynchronously (coalesced, only when
//     the position actually changes). The test NEVER dispatches a
//     scroll event itself to fake user scrolling; every user scroll
//     goes through window.scrollTo.
//   - BROWSER CLAMP ON LAYOUT SHRINK: window.__setScrollHeight(h)
//     models the browser's own behaviour when the document shrinks
//     under a scrolled viewport (here: the reset removing answer UI):
//     scrollY is clamped to the new maxScroll and the browser fires a
//     scroll event. The dispatch inside that helper IS the browser's,
//     in the same sense as the scrollTo stub's dispatch — it is not
//     the test faking an app scroll.
//
// Scenarios (all on the Addition lesson, 8 sections, maxScroll 9200):
//   D1 — plain variant (live reset #1): scroll to the bottom, wait,
//        arm + confirm the reset. Assert the view is at the top and
//        the saved position is gone and stays gone. Also covers the
//        Cancel path (arming then cancelling resets nothing).
//   D2a — trailing-save resurrection: scroll twice quickly so a
//        trailing save is still pending, then reset before it fires.
//        Assert the position stays gone after the trailing window.
//   D2b — completed+mastered variant (live reset #2): seeded with
//        both assessment answers correct + manually completed; scroll
//        to the bottom, wait, reset, then shrink the page (the answers
//        UI going away). Assert the view is at the top, the position
//        stays gone, answers/mastery/completed/last are cleared, the
//        OTHER lesson's position/progress are untouched, the Dashboard
//        shows no stopped line, and a fresh load (seeded with the
//        stored state) opens at the top — and the Dashboard still
//        shows no stopped line after that fresh load, i.e. `last`
//        being re-recorded on mount no longer resurrects anything.
//
// Run: `node tools/test-defect2-reset.mjs [root-dir]` from the repo
// root. Exit 0 only when every check passes. Port 8909, outDir
// dist-defect2-reset (deliberately different from the phase-b
// regression suite's 8907 / dist-phase-b-regression so concurrent runs
// cannot collide).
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
const OUT = join(ROOT, "dist-defect2-reset");
const PORT = 8909;
const STORAGE_KEY = "py-math-academy.v1";
const LESSON = "addition";
const OTHER_LESSON = "subtraction";
const LESSON_TITLE = "Addition";
// Fake-layout geometry: every section is 800 px tall, in render order
// (no "simple" on this lesson).
const SECTION_HEIGHT = 800;
const FAKE_SCROLL_HEIGHT = 10000;
const FAKE_INNER_HEIGHT = 800;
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
const BOTTOM_Y = FAKE_SCROLL_HEIGHT - FAKE_INNER_HEIGHT; // 9200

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
  execFileSync(join(ROOT, "node_modules", ".bin", "vite"), ["build", "--outDir", "dist-defect2-reset"], {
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
    // scroll event itself to fake a user scroll; every user scroll
    // goes through this function.
    window.__scrollY = 0;
    window.__scrollToCalls = [];
    window.__scrollHeightOverride = null;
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
        get() { return window.__scrollHeightOverride ?? FAKE_SCROLL_HEIGHT; },
        configurable: true,
      });
    } catch { /* maxScroll clamps to 0; tests would fail loudly */ }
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
    // --- BROWSER clamp on layout shrink. When the document gets
    // shorter under a scrolled viewport (here: the reset removing the
    // "Previously answered correctly." UI and the mastery pill), a real
    // browser clamps scrollY to the new maxScroll and fires a scroll
    // event. This helper IS that browser behaviour — the dispatch
    // inside it is the browser's, in the same sense as the scrollTo
    // stub's dispatch above. The test calls it to model the page
    // shrinking; it never dispatches a scroll event to fake app/user
    // scrolling.
    window.__setScrollHeight = (h) => {
      window.__scrollHeightOverride = h;
      const maxScroll = Math.max(0, h - window.innerHeight);
      if (window.__scrollY > maxScroll) {
        window.__scrollY = maxScroll;
        try { window.document.documentElement.scrollTop = maxScroll; } catch { /* ignore */ }
        window.dispatchEvent(new window.Event("scroll"));
      }
    };
    window.Element.prototype.scrollIntoView = function () {};
    // Seed localStorage BEFORE the bundle runs (provider reads on mount).
    window.localStorage.clear();
    if (seedJson !== null) window.localStorage.setItem(STORAGE_KEY, seedJson);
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
      storedJson: () => window.localStorage.getItem(STORAGE_KEY),
      errors,
      scrollY: () => window.__scrollY,
      scrollToCalls: () => [...window.__scrollToCalls],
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
// top is `index * 800 - scrollY`. Must run AFTER the page has rendered.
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
// scroll event manually in this file, except inside __setScrollHeight,
// which models the browser's own clamp (see its comment).
function realScroll(window, y) {
  window.scrollTo(0, y);
}

function findButton(page, text) {
  return [...page.window.document.querySelectorAll("button")].find((b) =>
    b.textContent.replace(/\s+/g, " ").trim().includes(text),
  );
}

// First click arms ("Click again to confirm" + Cancel), second click
// performs the reset. Returns true when both clicks ran. Async: React
// flushes the arm re-render after the first click, so the confirm
// button only exists once that flush has landed — wait for it.
async function confirmReset(page) {
  const arm = findButton(page, "Reset progress for this lesson");
  if (!arm) return false;
  arm.click();
  const armed = await waitFor("confirm button appears", () =>
    !!findButton(page, "Click again to confirm"), 5000);
  if (!armed) return false;
  findButton(page, "Click again to confirm").click();
  await sleep(200);
  return true;
}

async function goToDashboard(page) {
  const dashLink = page.window.document.querySelector("nav.breadcrumbs a[href='/']");
  if (!dashLink) return false;
  dashLink.click();
  return waitFor("dashboard after leaving lesson", () =>
    page.text().includes("Welcome to your academy"), 15000);
}

try {
  // --- D1: plain variant (live reset #1) ---
  {
    const page = await loadPage(`/lessons/${LESSON}`, null, LESSON_TITLE);
    const present = installFakeLayout(page.window);
    check(
      "D1 Addition lesson carries the 8 expected section ids (no simple)",
      JSON.stringify(present) === JSON.stringify(PRESENT_IDS),
      `present ids: ${JSON.stringify(present)}`,
    );
    await sleep(1200);
    check(
      "D1 fresh lesson load saves no position before any scrolling",
      (page.stored().positions ?? {})[LESSON] === undefined,
      JSON.stringify(page.stored().positions),
    );
    realScroll(page.window, BOTTOM_Y);
    await sleep(3000);
    const saved = (page.stored().positions ?? {})[LESSON];
    check(
      "D1 scrolling to the bottom auto-saves a position",
      !!saved && saved.y === BOTTOM_Y,
      JSON.stringify(page.stored().positions),
    );
    // Cancel path: arming then cancelling must reset nothing.
    const armBtn = findButton(page, "Reset progress for this lesson");
    check("D1 reset button is present", !!armBtn);
    if (armBtn) {
      armBtn.click();
      await sleep(200);
      check(
        "D1 first click arms the reset (Click again to confirm + Cancel)",
        !!findButton(page, "Click again to confirm") && !!findButton(page, "Cancel"),
        `buttons: ${[...page.window.document.querySelectorAll("button")].map((b) => b.textContent.trim()).join(" | ")}`,
      );
      const cancelBtn = findButton(page, "Cancel");
      if (cancelBtn) cancelBtn.click();
      await sleep(200);
      check(
        "D1 cancelling the armed reset leaves the position saved and the view at the bottom",
        (page.stored().positions ?? {})[LESSON]?.y === BOTTOM_Y && page.scrollY() === BOTTOM_Y,
        `scrollY: ${page.scrollY()}, positions: ${JSON.stringify(page.stored().positions)}`,
      );
      check(
        "D1 cancelling disarms the reset button",
        !!findButton(page, "Reset progress for this lesson") && !findButton(page, "Click again to confirm"),
      );
    } else {
      check("D1 first click arms the reset (Click again to confirm + Cancel)", false, "no reset button");
      check("D1 cancelling the armed reset leaves the position saved and the view at the bottom", false, "no reset button");
      check("D1 cancelling disarms the reset button", false, "no reset button");
    }
    // The real reset.
    const clicked = await confirmReset(page);
    check("D1 confirm-reset clicks ran (arm + confirm)", clicked);
    check(
      "D1 (a) after a confirmed reset the view is at the top immediately",
      page.scrollY() === 0,
      `scrollY: ${page.scrollY()}`,
    );
    await sleep(3000);
    check(
      "D1 (a) the view stays at the top after a 3 s idle period",
      page.scrollY() === 0,
      `scrollY: ${page.scrollY()}`,
    );
    check(
      "D1 (b) the saved position is gone after the reset and stays gone after 3 s idle",
      (page.stored().positions ?? {})[LESSON] === undefined,
      JSON.stringify(page.stored().positions),
    );
    check(
      "D1 reset clears `last` (lesson returns to Not started)",
      page.stored().last === "",
      `last: ${JSON.stringify(page.stored().last)}`,
    );
    page.close();
  }

  // --- D2a: trailing-save resurrection ---
  // Scroll twice quickly: the second scroll's save is throttled and a
  // trailing timer is still pending when the reset is confirmed. On
  // the current code the timer fires after the reset and re-saves the
  // pre-reset bottom position from latestRef.
  {
    const page = await loadPage(`/lessons/${LESSON}`, null, LESSON_TITLE);
    installFakeLayout(page.window);
    realScroll(page.window, BOTTOM_Y);
    await sleep(300);
    realScroll(page.window, BOTTOM_Y - 100); // throttled: trailing save pending ~700 ms
    await sleep(200);
    const clicked = await confirmReset(page);
    check("D2a confirm-reset clicks ran (arm + confirm)", clicked);
    check(
      "D2a (a) after a confirmed reset the view is at the top immediately",
      page.scrollY() === 0,
      `scrollY: ${page.scrollY()}`,
    );
    await sleep(2500); // well past the trailing window
    check(
      "D2a (b) the saved position stays gone after the trailing-save window (no resurrection)",
      (page.stored().positions ?? {})[LESSON] === undefined,
      JSON.stringify(page.stored().positions),
    );
    check(
      "D2a the view stays at the top after the trailing-save window",
      page.scrollY() === 0,
      `scrollY: ${page.scrollY()}`,
    );
    page.close();
  }

  // --- D2b: completed+mastered variant (live reset #2), full journey ---
  {
    const seed = baseState({
      last: LESSON,
      started: [LESSON],
      completed: [LESSON],
      answers: {
        [LESSON]: {
          2: { correct: true, attempts: 1 },
          3: { correct: true, attempts: 1 },
        },
        [OTHER_LESSON]: {
          2: { correct: true, attempts: 2 },
        },
      },
      positions: {
        [OTHER_LESSON]: { section: "worked", y: 1200, at: Date.UTC(2026, 11, 3, 10, 0, 0) },
      },
    });
    const page = await loadPage(`/lessons/${LESSON}`, seed, LESSON_TITLE);
    installFakeLayout(page.window);
    check(
      "D2b seeded lesson shows as mastered before the reset",
      page.text().includes("Lesson mastered"),
      `text has mastered pill: ${page.text().includes("Lesson mastered")}`,
    );
    realScroll(page.window, BOTTOM_Y);
    await sleep(3000); // saved, no trailing timer pending
    check(
      "D2b scrolling to the bottom auto-saves a position",
      (page.stored().positions ?? {})[LESSON]?.y === BOTTOM_Y,
      JSON.stringify(page.stored().positions),
    );
    const clicked = await confirmReset(page);
    check("D2b confirm-reset clicks ran (arm + confirm)", clicked);
    check(
      "D2b (a) after a confirmed reset the view is at the top immediately",
      page.scrollY() === 0,
      `scrollY: ${page.scrollY()}`,
    );
    // The reset clears the "Previously answered correctly." UI and the
    // mastery pill, so the page gets shorter: model the browser
    // clamping scrollY to the new maxScroll (9200 -> 8900) and firing
    // a scroll event. On the current code the view is still at the
    // bottom, so the clamp fires and the scroll handler re-saves the
    // (new, slightly different) bottom position; on fixed code the
    // view is already at the top, so the clamp is a no-op.
    page.window.__setScrollHeight(9700);
    await sleep(2000);
    check(
      "D2b (a) the view stays at the top after the page shrinks",
      page.scrollY() === 0,
      `scrollY: ${page.scrollY()}`,
    );
    check(
      "D2b (b) the saved position is gone and stays gone after the page shrinks",
      (page.stored().positions ?? {})[LESSON] === undefined,
      JSON.stringify(page.stored().positions),
    );
    check(
      "D2b reset clears the lesson's answers",
      (page.stored().answers ?? {})[LESSON] === undefined,
      JSON.stringify(page.stored().answers),
    );
    check(
      "D2b reset clears the manual completed mark",
      !(page.stored().completed ?? []).includes(LESSON),
      JSON.stringify(page.stored().completed),
    );
    check(
      "D2b reset clears `last` and the `started` entry",
      page.stored().last === "" && !(page.stored().started ?? []).includes(LESSON),
      `last: ${JSON.stringify(page.stored().last)}, started: ${JSON.stringify(page.stored().started)}`,
    );
    check(
      "D2b reset does NOT disturb another lesson's saved position",
      JSON.stringify((page.stored().positions ?? {})[OTHER_LESSON]) ===
        JSON.stringify({ section: "worked", y: 1200, at: Date.UTC(2026, 11, 3, 10, 0, 0) }),
      JSON.stringify(page.stored().positions),
    );
    check(
      "D2b reset does NOT disturb another lesson's answers",
      JSON.stringify((page.stored().answers ?? {})[OTHER_LESSON]) ===
        JSON.stringify({ 2: { correct: true, attempts: 2 } }),
      JSON.stringify(page.stored().answers),
    );
    // Dashboard after the reset: no stopped line.
    const onDash = await goToDashboard(page);
    check("D2b leaving via the Dashboard link shows the dashboard", onDash);
    if (onDash) {
      check(
        "D2b dashboard shows no 'Stopped in' line after the reset",
        !page.text().includes("Stopped in"),
        `dashboard text: ${page.text().slice(0, 500)}`,
      );
    } else {
      check("D2b dashboard shows no 'Stopped in' line after the reset", false, "never reached dashboard");
    }
    // Fresh load seeded with the stored state (as a fresh tab would
    // read it): must open at the top, with no position reappearing —
    // even though mounting legitimately re-records `last`.
    const freshSeed = page.storedJson();
    page.close();
    const fresh = await loadPage(`/lessons/${LESSON}`, freshSeed, LESSON_TITLE);
    installFakeLayout(fresh.window);
    await sleep(2000);
    check(
      "D2b fresh load opens at the top (no restore to the bottom)",
      fresh.scrollY() === 0,
      `scrollY: ${fresh.scrollY()}, scrollTo calls: ${JSON.stringify(fresh.scrollToCalls().slice(-5))}`,
    );
    check(
      "D2b fresh load saves no position for the lesson",
      (fresh.stored().positions ?? {})[LESSON] === undefined,
      JSON.stringify(fresh.stored().positions),
    );
    const onDash2 = await goToDashboard(fresh);
    check("D2b dashboard (after fresh load) is reachable", onDash2);
    if (onDash2) {
      check(
        "D2b dashboard still shows no 'Stopped in' line after the fresh load re-recorded `last`",
        !fresh.text().includes("Stopped in"),
        `dashboard text: ${fresh.text().slice(0, 500)}`,
      );
    } else {
      check("D2b dashboard still shows no 'Stopped in' line after the fresh load re-recorded `last`", false, "never reached dashboard");
    }
    // The scroll saver must still work after a reset: scrolling the
    // fresh page saves a fresh position (guards against the fix
    // over-suppressing saves, e.g. a stuck restoringRef).
    // (Fresh page is on the dashboard now; go back to the lesson.)
    const lessonLink = [...fresh.window.document.querySelectorAll("a")].find((a) =>
      (a.getAttribute("href") || "").includes(`/lessons/${LESSON}`),
    );
    if (lessonLink) {
      lessonLink.click();
      const backOnLesson = await waitFor("back on lesson", () => fresh.text().includes(LESSON_TITLE), 15000);
      check("D2b returning to the lesson from the dashboard works", backOnLesson);
      if (backOnLesson) {
        installFakeLayout(fresh.window);
        await sleep(800);
        realScroll(fresh.window, 800);
        await sleep(1500);
        check(
          "D2b after a reset, scrolling again saves a fresh position (saver not broken)",
          (fresh.stored().positions ?? {})[LESSON]?.y === 800,
          JSON.stringify(fresh.stored().positions),
        );
      } else {
        check("D2b after a reset, scrolling again saves a fresh position (saver not broken)", false, "never returned to lesson");
      }
    } else {
      check("D2b returning to the lesson from the dashboard works", false, "no lesson link on dashboard");
      check("D2b after a reset, scrolling again saves a fresh position (saver not broken)", false, "no lesson link on dashboard");
    }
    fresh.close();
  }
} finally {
  server.close();
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
