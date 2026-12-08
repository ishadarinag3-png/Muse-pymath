// test-phase-b-jsdom.mjs — Phase B Worker B jsdom checks (B1–B7, B9).
//
// Test-first: every check below FAILS on the pre-Phase-B source (no
// `positions` field, no restore, no auto-save, no dashboard stopped line)
// and must PASS after the Worker B UI changes.
//
// Run: `node tools/test-phase-b-jsdom.mjs [root-dir]` from the repo root
// (root defaults to this repo). It builds the app with PYMATH_BASE=/
// into dist-phase-b-test, serves it like GitHub Pages (unknown paths
// get 404.html), executes the real bundle in jsdom via
// vm.SourceTextModule (the same approach as
// ~/workspace/tools/jsdom-render/vmrender.mjs and
// tools/test-phase-a-jsdom.mjs), seeds localStorage BEFORE the bundle
// runs, simulates scroll, and reloads pages to check persistence.
// Exit 0 only when every check passes.
//
// jsdom has no layout and its `scrollTo` is not implemented, so the
// harness stubs scrolling the way the Phase A file stubs `confirm`:
//   - `window.scrollTo` is replaced with a stub that records calls and
//     sets `window.__scrollY` (both the `(x, y)` and `{top, behavior}`
//     forms); `window.scrollY` is redefined to read `__scrollY`.
//   - `document.documentElement.scrollHeight` is stubbed to 10000 and
//     `window.innerHeight` to 800, so `clamp(y, 0, maxScroll)` is
//     exercisable.
//   - `Element.prototype.scrollIntoView` records the element it was
//     called on (used by the B4 hash-wins check).
//   - Section geometry is faked per test with `installFakeLayout`: each
//     present section gets a `getBoundingClientRect` returning a top of
//     `index * 800 - scrollY`, i.e. 800px-tall sections in render order.
//     The expected section for a scroll offset is computed from that
//     same fake geometry, so the check verifies the implementation
//     really tracks sections from DOM rects (a hardcoded "top" or a
//     last-section-always answer fails it). Real layout is live-only.
//   - `localStorage.setItem` is wrapped (after seeding) so the B2
//     write-storm bound counts real provider writes.
//
// B1: fresh learner, no saved position -> lesson opens at top (scrollY 0);
//     dashboard Continue behaves exactly as before ("Start learning").
// B2: scrolling auto-saves position (section + y + timestamp) with NO
//     manual action; throttled to at most one position write per 1000 ms
//     while scrolling, plus a trailing/leaving flush (setItem delta over
//     a 30-event burst + 1.8 s settle is <= 8).
// B3: leaving mid-way and returning restores the exact position: scrollY
//     within +/-40 px of the saved value. Covered three ways: direct deep
//     link with a seeded position, real in-app navigation via the
//     dashboard Continue link, and a page reload.
// B4: URL hash wins over saved position: `#practice` goes to Practice,
//     not the saved position.
// B5: resetting a lesson clears its saved position; returning to it opens
//     at top; other lessons' positions untouched.
// B6: dashboard Continue shows where the learner stopped: section name +
//     last-activity date for the last lesson.
// B7: a stored pre-Phase-B v1 state (no `positions` field, `completed`
//     present) loads with `positions: {}` and all old fields intact;
//     Settings Export JSON contains `"positions"`.
// B9: new strings bilingual (Punjabi section name renders with ui "pa");
//     restore does not steal keyboard focus (activeElement is
//     #main-content after restore, scrollY at the saved position).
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
const OUT = join(ROOT, "dist-phase-b-test");
const PORT = 8904;
const STORAGE_KEY = "py-math-academy.v1";
const LESSON_A = "python-conditions";
const LESSON_B = "python-loops";
const LESSON_A_TITLE = "Conditions with if, elif and else";
const LESSON_B_TITLE = "Repeating with for and while";
// Fake-layout geometry: every section is 800 px tall, in render order.
const SECTION_HEIGHT = 800;
const FAKE_SCROLL_HEIGHT = 10000;
const FAKE_INNER_HEIGHT = 800;
const SECTION_IDS = [
  "simple",
  "learn",
  "understand",
  "worked",
  "try-python",
  "practice",
  "assessment",
  "connection-ai",
  "revision",
];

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
  execFileSync(join(ROOT, "node_modules", ".bin", "vite"), ["build", "--outDir", "dist-phase-b-test"], {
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
// seedJson: JSON string to pre-seed localStorage with (null = empty).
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
    window.__confirmCalls = [];
    window.confirm = (msg) => {
      window.__confirmCalls.push(msg);
      return true;
    };
    // Export capture (B7, same pattern as Phase A A7): Settings export calls
    // URL.createObjectURL on the JSON blob; keep the blob so the test
    // can read it instead of downloading it.
    let exportedBlob = null;
    window.URL.createObjectURL = (blob) => {
      exportedBlob = blob;
      return "blob:fake";
    };
    window.URL.revokeObjectURL = () => {};
    window.onerror = (msg) => errors.push("window.onerror: " + msg);
    // --- Scroll stubs (jsdom has no layout; scrollTo is unimplemented).
    // Installed BEFORE the bundle runs so Layout/LessonPage effects see
    // them. scrollY reads __scrollY; scrollTo records every call.
    window.__scrollY = 0;
    window.__scrollToCalls = [];
    window.__scrollIntoViewCalls = [];
    try {
      Object.defineProperty(window, "scrollY", {
        get() { return window.__scrollY; },
        configurable: true,
      });
    } catch {
      // Fall back to tracking __scrollY only (tests read scrollY()).
    }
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
      window.__scrollY = top;
      window.__scrollToCalls.push({ top, behavior });
      try { window.document.documentElement.scrollTop = top; } catch { /* ignore */ }
    };
    window.Element.prototype.scrollIntoView = function () {
      window.__scrollIntoViewCalls.push(this.id || this.tagName);
    };
    // Seed localStorage BEFORE the bundle runs (provider reads on mount).
    window.localStorage.clear();
    if (seedJson !== null) window.localStorage.setItem(STORAGE_KEY, seedJson);
    // Wrap setItem AFTER seeding so the B2 write count excludes the seed.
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
    // B7: text of the blob captured from Export, or null.
    const exportedText = async () => {
      if (!exportedBlob) return null;
      try {
        return await exportedBlob.text();
      } catch {
        return await new Promise((resolve, reject) => {
          const reader = new window.FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => reject(new Error("FileReader failed"));
          reader.readAsText(exportedBlob);
        });
      }
    };
    return {
      window,
      dom,
      text,
      stored,
      errors,
      exportedText,
      scrollY: () => window.__scrollY,
      scrollToCalls: () => [...window.__scrollToCalls],
      scrollIntoViewCalls: () => [...window.__scrollIntoViewCalls],
      setItemCount: () => window.__setItemCount,
      close: () => window.close(),
    };
  } catch (e) {
    console.log(`  load ${pagePath} FAILED: ${e.message}`);
    window.close();
    throw e;
  }
}

function buttonByText(window, text) {
  return [...window.document.querySelectorAll("button")].find((b) =>
    b.textContent.replace(/\s+/g, " ").trim().includes(text),
  );
}

// Fake 800px-tall sections in render order: each present section id gets
// a getBoundingClientRect whose top is `index * 800 - scrollY`.
// Returns the present section ids, in render order.
function installFakeLayout(window) {
  const present = [];
  for (const id of SECTION_IDS) {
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

// The section the rule predicts for a scroll offset under the fake
// layout: the last section whose top is at or above the viewport TOP;
// "top" when none is. Defect 1 fix (live report (c), 2026-12-08): the
// OLD rule used the viewport midpoint, which named the NEXT section
// whenever the section at the top was shorter than half the viewport —
// the saved section is now the section containing the saved scroll
// position, i.e. the section the restore lands on. For the B2 lesson at
// y=1200 the tops are learn=-1200, understand=-400, worked=+400, so the
// new rule predicts "understand", not the old rule's "worked".
function expectedSection(window, presentIds, y) {
  let section = "top";
  presentIds.forEach((id, i) => {
    if (i * SECTION_HEIGHT - y <= 0) section = id;
  });
  return section;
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

// Simulate a scroll to y: move the stubbed scroll position, then fire
// the scroll event the LessonPage listener is attached to.
function simulateScroll(window, y) {
  window.scrollTo(0, y);
  window.dispatchEvent(new window.Event("scroll"));
}

try {
  // --- B1: fresh learner, no saved position -> lesson opens at top ---
  {
    const page = await loadPage(`/lessons/${LESSON_A}`, null, LESSON_A_TITLE);
    check(
      "B1 fresh learner lesson opens at top (scrollY 0)",
      page.scrollY() === 0,
      `scrollY: ${page.scrollY()}, scrollTo calls: ${JSON.stringify(page.scrollToCalls())}`,
    );
    check(
      "B1 fresh learner lesson issues no restore scroll (no scrollTo with top > 0)",
      page.scrollToCalls().every((c) => c.top === 0),
      `scrollTo calls: ${JSON.stringify(page.scrollToCalls())}`,
    );
    check(
      "B1 fresh learner lesson has no saved position in storage",
      (page.stored().positions ?? {})[LESSON_A] === undefined,
      JSON.stringify(page.stored().positions),
    );
    page.close();

    const dash = await loadPage("/", null, "Welcome to your academy");
    check(
      "B1 fresh learner dashboard Continue still reads 'Start learning'",
      dash.text().includes("Start learning"),
      `dashboard text: ${dash.text().slice(0, 300)}`,
    );
    dash.close();
  }

  // --- B2: scrolling auto-saves position, throttled (no write storm) ---
  {
    const page = await loadPage(`/lessons/${LESSON_A}`, null, LESSON_A_TITLE);
    const opened = await waitFor("started recorded", () =>
      (page.stored().started ?? []).includes(LESSON_A),
    );
    check("B2 lesson opened and recorded as started before scrolling", opened);
    const present = installFakeLayout(page.window);
    check(
      "B2 lesson page carries the stable section ids (simple..revision in render order)",
      present.length >= 7 &&
        JSON.stringify(present) === JSON.stringify(SECTION_IDS.filter((id) => present.includes(id))) &&
        present.includes("practice") &&
        present.includes("assessment"),
      `present ids: ${JSON.stringify(present)}`,
    );
    const before = page.setItemCount();
    // 30 scroll events in one burst, all to y=1200.
    for (let i = 0; i < 30; i++) simulateScroll(page.window, 1200);
    // Trailing save lands ~1 s after the first throttled write.
    await sleep(1800);
    const saved = (page.stored().positions ?? {})[LESSON_A];
    check(
      "B2 scrolling auto-saves a position with NO manual action",
      !!saved,
      JSON.stringify(page.stored().positions),
    );
    if (saved) {
      check("B2 saved position y is the scrolled offset (1200)", saved.y === 1200, `y: ${saved.y}`);
      check(
        "B2 saved section is the section at the top of the viewport",
        saved.section === expectedSection(page.window, present, 1200),
        `section: ${saved.section}, expected: ${expectedSection(page.window, present, 1200)}`,
      );
      check(
        "B2 saved position carries a recent timestamp",
        typeof saved.at === "number" && saved.at > 0 && Date.now() - saved.at < 60000,
        `at: ${saved.at}`,
      );
    } else {
      check("B2 saved position y is the scrolled offset (1200)", false, "no position saved");
      check("B2 saved section is the section at the top of the viewport", false, "no position saved");
      check("B2 saved position carries a recent timestamp", false, "no position saved");
    }
    const delta = page.setItemCount() - before;
    check(
      "B2 no write storm: 30-event scroll burst costs <= 8 storage writes",
      delta <= 8,
      `setItem delta: ${delta}`,
    );
    page.close();
  }

  // --- B3: leaving mid-way and returning restores the exact position ---
  const SAVED_Y = 1200;
  const savedSeed = baseState({
    last: LESSON_A,
    started: [LESSON_A],
    positions: { [LESSON_A]: { section: "worked", y: SAVED_Y, at: Date.UTC(2026, 11, 3, 10, 0, 0) } },
  });
  {
    // (a) Direct deep link with a seeded position.
    const page = await loadPage(`/lessons/${LESSON_A}`, savedSeed, LESSON_A_TITLE);
    const restored = await waitFor("scrollY restored", () => Math.abs(page.scrollY() - SAVED_Y) <= 40, 10000);
    check(
      "B3 direct deep link restores scrollY within +/-40 px of the saved value",
      restored,
      `scrollY: ${page.scrollY()}, expected ~${SAVED_Y}, scrollTo calls: ${JSON.stringify(page.scrollToCalls())}`,
    );
    check(
      "B3 restore scrolls instantly (behavior auto, never smooth)",
      page.scrollToCalls().some((c) => Math.abs(c.top - SAVED_Y) <= 40 && c.behavior === "auto"),
      `scrollTo calls: ${JSON.stringify(page.scrollToCalls())}`,
    );
    check(
      "B3 restore does not steal keyboard focus (focus stays on #main-content)",
      page.window.document.activeElement?.id === "main-content",
      `activeElement: ${page.window.document.activeElement?.id ?? page.window.document.activeElement?.tagName}`,
    );
    const afterRestoreJson = page.window.localStorage.getItem(STORAGE_KEY);
    page.close();

    // (b) Same position survives a page reload.
    const reloaded = await loadPage(`/lessons/${LESSON_A}`, afterRestoreJson, LESSON_A_TITLE);
    const restoredAgain = await waitFor("scrollY restored after reload", () => Math.abs(reloaded.scrollY() - SAVED_Y) <= 40, 10000);
    check(
      "B3 saved position survives a page reload (scrollY restored again)",
      restoredAgain,
      `scrollY: ${reloaded.scrollY()}`,
    );
    reloaded.close();

    // (c) Return via the dashboard Continue link (real in-app navigation).
    const dash = await loadPage("/", savedSeed, "Welcome to your academy");
    const continueLink = [...dash.window.document.querySelectorAll("a")].find((a) =>
      a.textContent.replace(/\s+/g, " ").trim().includes("Continue learning"),
    );
    check("B3 dashboard Continue link targets the last lesson", !!continueLink && continueLink.getAttribute("href")?.includes(`/lessons/${LESSON_A}`));
    if (continueLink) {
      continueLink.click();
      const navigated = await waitFor("Continue navigation restores position", () => Math.abs(dash.scrollY() - SAVED_Y) <= 40, 15000);
      check(
        "B3 returning via Continue restores scrollY within +/-40 px",
        navigated,
        `scrollY: ${dash.scrollY()}, url: ${dash.window.location.pathname}`,
      );
    } else {
      check("B3 returning via Continue restores scrollY within +/-40 px", false, "no Continue link found");
    }
    dash.close();
  }

  // --- B4: URL hash wins over saved position ---
  {
    const page = await loadPage(`/lessons/${LESSON_A}#practice`, savedSeed, LESSON_A_TITLE);
    await sleep(1500);
    check(
      "B4 #practice deep link scrolls the Practice section into view (not the saved position)",
      page.scrollIntoViewCalls().includes("practice"),
      `scrollIntoView calls: ${JSON.stringify(page.scrollIntoViewCalls())}, scrollY: ${page.scrollY()}`,
    );
    check(
      "B4 #practice does NOT restore the saved scroll position",
      Math.abs(page.scrollY() - SAVED_Y) > 40,
      `scrollY: ${page.scrollY()}, saved: ${SAVED_Y}`,
    );
    check(
      "B4 #practice focuses the Practice section",
      page.window.document.activeElement?.id === "practice",
      `activeElement: ${page.window.document.activeElement?.id ?? page.window.document.activeElement?.tagName}`,
    );
    page.close();
  }

  // --- B5: resetting a lesson clears its saved position only ---
  {
    const seeded = baseState({
      last: LESSON_B,
      started: [LESSON_A, LESSON_B],
      completed: [LESSON_B],
      positions: {
        [LESSON_A]: { section: "worked", y: 1200, at: Date.UTC(2026, 11, 3, 10, 0, 0) },
        [LESSON_B]: { section: "practice", y: 2400, at: Date.UTC(2026, 11, 3, 10, 0, 0) },
      },
    });
    const page = await loadPage(`/lessons/${LESSON_B}`, seeded, LESSON_B_TITLE);
    check(
      "B5 seeded positions for both lessons survive load",
      (page.stored().positions ?? {})[LESSON_A]?.y === 1200 && (page.stored().positions ?? {})[LESSON_B]?.y === 2400,
      JSON.stringify(page.stored().positions),
    );
    const resetBtn = buttonByText(page.window, "Reset progress for this lesson");
    check("B5 per-lesson reset control is present", !!resetBtn);
    if (resetBtn) {
      resetBtn.click();
      const armed = await waitFor("reset armed", () =>
        !!buttonByText(page.window, "Click again to confirm"),
      );
      check("B5 first click arms the reset", armed);
      const confirmBtn = buttonByText(page.window, "Click again to confirm");
      if (confirmBtn) confirmBtn.click();
      const cleared = await waitFor("position cleared", () => {
        const s = page.stored();
        return (s.positions ?? {})[LESSON_B] === undefined;
      });
      check("B5 reset clears the lesson's saved position", cleared, JSON.stringify(page.stored().positions));
      check(
        "B5 reset leaves the other lesson's saved position untouched",
        (page.stored().positions ?? {})[LESSON_A]?.y === 1200,
        JSON.stringify(page.stored().positions),
      );
    } else {
      check("B5 first click arms the reset", false, "no reset button");
      check("B5 reset clears the lesson's saved position", false, "no reset button");
      check("B5 reset leaves the other lesson's saved position untouched", false, "no reset button");
    }
    const postResetJson = page.window.localStorage.getItem(STORAGE_KEY);
    page.close();

    if (postResetJson) {
      const returned = await loadPage(`/lessons/${LESSON_B}`, postResetJson, LESSON_B_TITLE);
      await sleep(1200);
      check(
        "B5 returning to a reset lesson opens at top (scrollY 0)",
        returned.scrollY() === 0,
        `scrollY: ${returned.scrollY()}`,
      );
      check(
        "B5 reset lesson still has no saved position after return",
        (returned.stored().positions ?? {})[LESSON_B] === undefined,
        JSON.stringify(returned.stored().positions),
      );
      returned.close();
    } else {
      check("B5 returning to a reset lesson opens at top (scrollY 0)", false, "no post-reset state captured");
      check("B5 reset lesson still has no saved position after return", false, "no post-reset state captured");
    }
  }

  // --- B6: dashboard Continue shows where the learner stopped ---
  {
    const page = await loadPage("/", savedSeed, "Welcome to your academy");
    const text = page.text();
    check(
      "B6 dashboard Continue shows the stopped section name (Worked example)",
      text.includes("Worked example"),
      `dashboard text: ${text.slice(0, 500)}`,
    );
    check(
      "B6 dashboard Continue shows the last-activity date (3 Dec)",
      text.includes("3 Dec"),
      `dashboard text: ${text.slice(0, 500)}`,
    );
    check(
      "B6 dashboard Continue still targets the last lesson",
      !!([...page.window.document.querySelectorAll("a")].find((a) =>
        a.textContent.replace(/\s+/g, " ").trim().includes("Continue learning") &&
        a.getAttribute("href")?.includes(`/lessons/${LESSON_A}`),
      )),
      `dashboard text: ${text.slice(0, 300)}`,
    );
    page.close();
  }

  // --- B7: pre-Phase-B v1 state migrates losslessly; export includes positions ---
  {
    // A real pre-Phase-B state snapshot: no `positions` field, `completed` present.
    const v1 = JSON.stringify({
      ui: "en",
      reading: "both",
      theme: "light",
      last: LESSON_A,
      started: [LESSON_A, LESSON_B],
      bookmarked: [LESSON_B],
      answers: { [LESSON_A]: { 0: { correct: true, attempts: 1 } } },
      drafts: { [LESSON_A]: "print(1)" },
      coding: [LESSON_A],
      projects: [],
      completed: [LESSON_A],
      // NOTE: no `positions` field — a real pre-Phase-B v1 state.
    });
    const page = await loadPage(`/lessons/${LESSON_A}`, v1, LESSON_A_TITLE);
    const s = page.stored();
    check(
      "B7 pre-Phase-B state loads: old fields intact, positions defaults to {}",
      !!s &&
        s.last === LESSON_A &&
        (s.started ?? []).includes(LESSON_A) &&
        (s.started ?? []).includes(LESSON_B) &&
        (s.bookmarked ?? []).includes(LESSON_B) &&
        s.answers?.[LESSON_A]?.[0]?.correct === true &&
        s.drafts?.[LESSON_A] === "print(1)" &&
        (s.coding ?? []).includes(LESSON_A) &&
        (s.completed ?? []).includes(LESSON_A) &&
        s.positions !== undefined &&
        JSON.stringify(s.positions) === "{}",
      JSON.stringify(s),
    );
    page.close();

    const settings = await loadPage("/settings", v1, "Settings");
    const exportBtn = buttonByText(settings.window, "Export data");
    check("B7 settings Export button exists", !!exportBtn);
    if (exportBtn) {
      exportBtn.click();
      // NOTE: waitFor returns a boolean, not the awaited value — fetch
      // the blob text again after it confirms the capture.
      const captured = await waitFor("export captured", () => settings.exportedText(), 10000);
      check("B7 export JSON was captured", captured, "no blob captured from Export");
      const exported = captured ? await settings.exportedText() : null;
      if (exported) {
        let parsed = null;
        try {
          parsed = JSON.parse(exported);
        } catch {
          parsed = null;
        }
        check(
          'B7 export JSON contains "positions"',
          !!parsed && parsed.positions !== undefined && JSON.stringify(parsed.positions) === "{}",
          exported.slice(0, 300),
        );
        check(
          "B7 export JSON keeps the old fields",
          !!parsed &&
            parsed.last === LESSON_A &&
            (parsed.started ?? []).includes(LESSON_A) &&
            (parsed.completed ?? []).includes(LESSON_A),
          exported.slice(0, 300),
        );
      } else {
        check('B7 export JSON contains "positions"', false, "no export captured");
        check("B7 export JSON keeps the old fields", false, "no export captured");
      }
    } else {
      check("B7 export JSON was captured", false, "no Export button");
      check('B7 export JSON contains "positions"', false, "no Export button");
      check("B7 export JSON keeps the old fields", false, "no Export button");
    }
    settings.close();
  }

  // --- B9: new strings bilingual; restore keeps focus on #main-content ---
  {
    const paSeed = baseState({
      ui: "pa",
      last: LESSON_A,
      started: [LESSON_A],
      positions: { [LESSON_A]: { section: "worked", y: SAVED_Y, at: Date.UTC(2026, 11, 3, 10, 0, 0) } },
    });
    const page = await loadPage("/", paSeed, "ਤੁਹਾਡੀ ਅਕੈਡਮੀ ਵਿੱਚ ਜੀ ਆਇਆਂ ਨੂੰ");
    check(
      "B9 stopped-section name renders in Punjabi with ui 'pa' (ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ)",
      page.text().includes("ਕਦਮਾਂ ਵਾਲੀ ਉਦਾਹਰਨ"),
      `dashboard text: ${page.text().slice(0, 500)}`,
    );
    page.close();

    const lesson = await loadPage(`/lessons/${LESSON_A}`, savedSeed, LESSON_A_TITLE);
    const restored = await waitFor("scrollY restored (B9)", () => Math.abs(lesson.scrollY() - SAVED_Y) <= 40, 10000);
    check(
      "B9 lesson restores position before the focus check runs",
      restored,
      `scrollY: ${lesson.scrollY()}`,
    );
    check(
      "B9 after restore, keyboard focus is on #main-content (not stolen by restore)",
      lesson.window.document.activeElement?.id === "main-content" && Math.abs(lesson.scrollY() - SAVED_Y) <= 40,
      `activeElement: ${lesson.window.document.activeElement?.id}, scrollY: ${lesson.scrollY()}`,
    );
    lesson.close();
  }
} finally {
  server.close();
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
