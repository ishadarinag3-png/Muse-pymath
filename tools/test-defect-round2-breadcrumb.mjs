// test-defect-round2-breadcrumb.mjs — Round-2 breadcrumb regression
// (live report (d), 2026-12-09 02:31-02:38 IST, main beffcd99):
// leaving a lesson via the breadcrumb Dashboard link destroys the
// saved reading position (Dashboard shows "Stopped in Top of the
// lesson", Continue restarts at the top), while leaving via the
// sidebar Dashboard link preserves it. The difference is where the
// links live: the breadcrumb sits at the top of the article, off-screen
// once the learner has scrolled down, so reaching it requires scrolling
// back to the top — and the auto-save faithfully records that scroll
// as reading (Worker A §2.2, the primary mechanism). A second, latent
// race also exists: when the lesson unmounts the document shrinks and
// the browser clamps scrollY, firing a scroll event that can reach the
// lesson's still-attached listener before its passive-effect cleanup
// removes it (Worker A §2.3). The fix under test is the lesson-side
// pathname guard in onScroll (LessonPage.tsx): once navigation has
// started (window.location.pathname no longer this lesson's URL),
// scrolls are ignored and the unmount flush keeps the last genuine
// position. The guard closes the post-navigation races; it does NOT
// close the pre-click scroll (Worker A §2.2) — a scroll performed to
// reach the breadcrumb BEFORE the click is recorded as genuine reading
// while the pathname is still the lesson URL, and test R2-B4 pins
// that behaviour as correct. The live check must therefore click the
// breadcrumb with NO pre-click scroll to isolate the fixed mechanism.
//
// This file models the real-browser scroll-event flow with the real
// window.scrollTo stub (moves the position AND dispatches a scroll
// event asynchronously), EXCEPT where a case says otherwise: R2-B1
// and R2-B5 deliberately dispatch a synthetic scroll event themselves
// (see each case) because jsdom cannot produce Layout's route-change
// scrollTo or a document-shrink clamp event on its own. Fake geometry
// is the SAME as tools/test-defect1-round2-section-label.mjs
// (sections 300 px tall, 1000 px viewport, sections starting 600 px
// down the document).
//
// Cases (Addition lesson, 8 sections, no #simple; every scenario
// starts from the saved position {section: "worked", y: 1200}):
//   R2-B1  Breadcrumb click, then Layout's route-change scrollTo(0,0)
//          + its scroll event delivered synchronously while the lesson
//          is still mounted (pathname already "/"; the canary check
//          proves the lesson is still mounted, so the event is not
//          vacuous). MUST FAIL pre-fix (stored {top, 0}).
//   R2-B2  Sidebar Dashboard link, plain click (control: live this
//          path preserves the position). Passes pre-fix.
//   R2-B3  Breadcrumb link, plain click with no forced event: in this
//          jsdom harness the lesson unmounts before the stub's async
//          scroll event fires, so the position is preserved. PASSES
//          pre-fix; documents that a plain click cannot reproduce
//          the live race here — R2-B1 is the regression test
//          precisely because it pins the delivery window.
//   R2-B4  Genuine user scroll to the top, THEN leave: the scroll
//          MUST save {section: "top", y: 0} (correct behaviour) and
//          leaving must keep it. Passes pre-fix; pins the guard's
//          discrimination — only scrolls AFTER navigation has
//          started are ignored. Note the tension this locks in: the
//          pre-click scroll to reach the breadcrumb IS a genuine
//          scroll, so on that path the position is still destroyed;
//          see the header note above.
//   R2-B5  Document-shrink clamp race: after the breadcrumb click,
//          the moment the lesson DOM disappears (observed with a
//          MutationObserver, which fires as a microtask right after
//          the unmount commit and before the passive-effect cleanup
//          task), scrollY is clamped to 0 and a scroll event is
//          dispatched synchronously while the listener may still be
//          attached. MUST FAIL pre-fix (stored {top, 0}); the
//          fail-before run is the proof this case is not vacuous.
//          If it ever passes pre-fix, the clamp window did not
//          reach the listener in this harness and the case must be
//          reported as untested, not as a pass.
//
// Run: `node tools/test-defect-round2-breadcrumb.mjs [root-dir]` from
// the repo root. Exit 0 only when every check passes. Port 8908,
// outDir dist-defect1-test (shared with the round-1 label suite; the
// suites run sequentially, so there is no collision).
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
    // (browsers treat it as a no-op). All ordinary scrolling goes
    // through this function — EXCEPT the synthetic scroll events
    // R2-B1 and R2-B5 dispatch deliberately (see those cases): jsdom
    // cannot produce Layout's route-change scrollTo or a
    // document-shrink clamp event on its own, so those two cases
    // deliver the event by hand inside the live window.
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
  const posOf = (page) => (page.stored().positions ?? {})[LESSON];
  const breadcrumbLinkOf = (page) =>
    page.window.document.querySelector("nav.breadcrumbs a[href='/']");
  const sidebarLinkOf = (page) =>
    page.window.document.querySelector("#academy-navigation a.nav-link[href='/']");

  // Load the Addition lesson, install the fake layout, scroll to
  // "Worked example" exactly at the top (y=1200) and wait until the
  // auto-save has persisted it. Every scenario starts from this same
  // known-good saved position ({section: "worked", y: 1200}).
  async function setupWorkedAtTop(name, checkIds) {
    const page = await loadPage(`/lessons/${LESSON}`, null, LESSON_TITLE);
    const present = installFakeLayout(page.window);
    if (checkIds) {
      check(
        "Addition lesson carries the 8 expected section ids (no simple)",
        JSON.stringify(present) === JSON.stringify(PRESENT_IDS),
        `present ids: ${JSON.stringify(present)}`,
      );
    }
    realScroll(page.window, TOP.worked);
    const saved = await waitFor(`${name}: save y=1200`, () => posOf(page)?.y === 1200, 10000);
    check(`${name}: position y=1200 is saved before leaving`, saved,
      `stored: ${JSON.stringify(page.stored().positions)}`);
    check(`${name}: saved section is "worked" before leaving`, posOf(page)?.section === "worked",
      `stored: ${JSON.stringify(page.stored().positions)}`);
    return page;
  }

  // Wait for the Dashboard to render after a leave, then let any
  // trailing save / unmount flush settle before assertions read the
  // stored position. Returns the dashboard text ("" if never reached).
  async function readDashboard(page, name) {
    const onDash = await waitFor(`${name}: dashboard renders`, () =>
      page.text().includes("Welcome to your academy"), 15000);
    check(`${name}: leaving shows the dashboard`, onDash, `url: ${page.window.location.pathname}`);
    await sleep(1500);
    return onDash ? page.text() : "";
  }

  // --- R2-B1: THE REGRESSION (live defect (d)) ---
  // Real breadcrumb click, then Layout's route-change scrollTo(0, 0)
  // + its scroll event delivered synchronously while the lesson is
  // still mounted (transition pending — see the file header). The
  // stored position must survive the leave. NOTE: Worker A §2.3
  // ruled the Layout-scrollTo race not real in a browser (child
  // cleanups run before the parent effect creates in the same passive
  // flush), so this case proves the guard's logic against a
  // post-navigation scroll in the transition window, not that
  // Layout's effect itself fires inside that window live.
  {
    const page = await setupWorkedAtTop("R2-B1", true);
    const link = breadcrumbLinkOf(page);
    check("R2-B1 breadcrumb Dashboard link is present", !!link);
    if (link) {
      link.click();
      // Canary: navigation has started (pathname is already "/") but
      // the lesson must still be mounted here — otherwise the event
      // below would land after unmount and this test would pass
      // vacuously. If this check fails, the test premise (not the
      // app) is broken.
      check(
        "R2-B1 lesson is still mounted right after the click (transition pending, pathname already /)",
        !!page.window.document.getElementById("worked") &&
          page.window.location.pathname === "/",
        `worked el: ${!!page.window.document.getElementById("worked")}, pathname: ${page.window.location.pathname}`,
      );
      // Stand-in for Layout's route-change scrollTo(0, 0)
      // (Layout.tsx:198) and the scroll event it fires, delivered in
      // the live-observed window (lesson still mounted). See header.
      page.window.scrollTo(0, 0);
      page.window.dispatchEvent(new page.window.Event("scroll"));
      const dashText = await readDashboard(page, "R2-B1");
      const stored = posOf(page);
      check(
        'R2-B1 stored section is still "worked" after leaving via the breadcrumb',
        stored?.section === "worked",
        `stored: ${JSON.stringify(stored)}`,
      );
      check(
        "R2-B1 stored y is still 1200 after leaving via the breadcrumb",
        stored?.y === 1200,
        `stored: ${JSON.stringify(stored)}`,
      );
      if (dashText) {
        check(
          "R2-B1 dashboard Continue shows the stopped section (Worked example)",
          dashText.includes("Stopped in Worked example"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
        check(
          'R2-B1 dashboard does NOT read "Stopped in Top of the lesson"',
          !dashText.includes("Stopped in Top of the lesson"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
      } else {
        check("R2-B1 dashboard Continue shows the stopped section (Worked example)", false, "never reached dashboard");
        check('R2-B1 dashboard does NOT read "Stopped in Top of the lesson"', false, "never reached dashboard");
      }
    } else {
      check("R2-B1 lesson is still mounted right after the click (transition pending, pathname already /)", false, "no breadcrumb Dashboard link found");
      check('R2-B1 stored section is still "worked" after leaving via the breadcrumb', false, "no breadcrumb Dashboard link found");
      check("R2-B1 stored y is still 1200 after leaving via the breadcrumb", false, "no breadcrumb Dashboard link found");
      check("R2-B1 dashboard Continue shows the stopped section (Worked example)", false, "no breadcrumb Dashboard link found");
      check('R2-B1 dashboard does NOT read "Stopped in Top of the lesson"', false, "no breadcrumb Dashboard link found");
    }
    page.close();
  }

  // --- R2-B2: sidebar Dashboard link, plain click (control) ---
  // Live this path preserves the position; it must keep doing so.
  {
    const page = await setupWorkedAtTop("R2-B2", false);
    const link = sidebarLinkOf(page);
    check("R2-B2 sidebar Dashboard link is present", !!link);
    if (link) {
      link.click();
      const dashText = await readDashboard(page, "R2-B2");
      const stored = posOf(page);
      check(
        'R2-B2 stored section is still "worked" after leaving via the sidebar',
        stored?.section === "worked",
        `stored: ${JSON.stringify(stored)}`,
      );
      check(
        "R2-B2 stored y is still 1200 after leaving via the sidebar",
        stored?.y === 1200,
        `stored: ${JSON.stringify(stored)}`,
      );
      if (dashText) {
        check(
          "R2-B2 dashboard Continue shows the stopped section (Worked example)",
          dashText.includes("Stopped in Worked example"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
        check(
          'R2-B2 dashboard does NOT read "Stopped in Top of the lesson"',
          !dashText.includes("Stopped in Top of the lesson"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
      } else {
        check("R2-B2 dashboard Continue shows the stopped section (Worked example)", false, "never reached dashboard");
        check('R2-B2 dashboard does NOT read "Stopped in Top of the lesson"', false, "never reached dashboard");
      }
    } else {
      check('R2-B2 stored section is still "worked" after leaving via the sidebar', false, "no sidebar Dashboard link found");
      check("R2-B2 stored y is still 1200 after leaving via the sidebar", false, "no sidebar Dashboard link found");
      check("R2-B2 dashboard Continue shows the stopped section (Worked example)", false, "no sidebar Dashboard link found");
      check('R2-B2 dashboard does NOT read "Stopped in Top of the lesson"', false, "no sidebar Dashboard link found");
    }
    page.close();
  }

  // --- R2-B3: breadcrumb Dashboard link, plain click (harness-gap note) ---
  // No forced event: in this jsdom harness the lesson unmounts before
  // the stub's async scroll event fires, so the position is preserved
  // (the same outcome as the round-1 D1g plain-click case). This PASSES pre-fix and
  // documents that a plain click cannot reproduce the live race here;
  // R2-B1 is the regression test precisely because it pins the
  // delivery window. It also guards the fix against breaking the
  // ordinary leave path.
  {
    const page = await setupWorkedAtTop("R2-B3", false);
    const link = breadcrumbLinkOf(page);
    check("R2-B3 breadcrumb Dashboard link is present", !!link);
    if (link) {
      link.click();
      const dashText = await readDashboard(page, "R2-B3");
      const stored = posOf(page);
      check(
        'R2-B3 stored section is still "worked" after a plain breadcrumb leave',
        stored?.section === "worked",
        `stored: ${JSON.stringify(stored)}`,
      );
      check(
        "R2-B3 stored y is still 1200 after a plain breadcrumb leave",
        stored?.y === 1200,
        `stored: ${JSON.stringify(stored)}`,
      );
      if (dashText) {
        check(
          "R2-B3 dashboard Continue shows the stopped section (Worked example)",
          dashText.includes("Stopped in Worked example"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
        check(
          'R2-B3 dashboard does NOT read "Stopped in Top of the lesson"',
          !dashText.includes("Stopped in Top of the lesson"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
      } else {
        check("R2-B3 dashboard Continue shows the stopped section (Worked example)", false, "never reached dashboard");
        check('R2-B3 dashboard does NOT read "Stopped in Top of the lesson"', false, "never reached dashboard");
      }
    } else {
      check('R2-B3 stored section is still "worked" after a plain breadcrumb leave', false, "no breadcrumb Dashboard link found");
      check("R2-B3 stored y is still 1200 after a plain breadcrumb leave", false, "no breadcrumb Dashboard link found");
      check("R2-B3 dashboard Continue shows the stopped section (Worked example)", false, "no breadcrumb Dashboard link found");
      check('R2-B3 dashboard does NOT read "Stopped in Top of the lesson"', false, "no breadcrumb Dashboard link found");
    }
    page.close();
  }

  // --- R2-B4: genuine user scroll to the top, THEN leave (guard) ---
  // A real scroll to the top while still on the lesson MUST save
  // {section: "top", y: 0} — that is correct behaviour, and leaving
  // afterwards must keep it. This pins the fix's discrimination:
  // only a scroll that arrives AFTER navigation has started (R2-B1)
  // must be ignored, never a genuine user scroll (pathname still
  // the lesson URL when the event lands).
  {
    const page = await setupWorkedAtTop("R2-B4", false);
    realScroll(page.window, 0);
    const topSaved = await waitFor("R2-B4: save y=0", () =>
      posOf(page)?.y === 0 && posOf(page)?.section === "top", 10000);
    check(
      'R2-B4 a genuine scroll to the top saves section "top" / y 0',
      topSaved,
      `stored: ${JSON.stringify(page.stored().positions)}`,
    );
    const link = breadcrumbLinkOf(page);
    check("R2-B4 breadcrumb Dashboard link is present", !!link);
    if (link) {
      link.click();
      const dashText = await readDashboard(page, "R2-B4");
      const stored = posOf(page);
      check(
        'R2-B4 stored section is still "top" after leaving from the top',
        stored?.section === "top",
        `stored: ${JSON.stringify(stored)}`,
      );
      check(
        "R2-B4 stored y is still 0 after leaving from the top",
        stored?.y === 0,
        `stored: ${JSON.stringify(stored)}`,
      );
      if (dashText) {
        check(
          'R2-B4 dashboard Continue correctly reads "Stopped in Top of the lesson"',
          dashText.includes("Stopped in Top of the lesson"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
      } else {
        check('R2-B4 dashboard Continue correctly reads "Stopped in Top of the lesson"', false, "never reached dashboard");
      }
    } else {
      check('R2-B4 stored section is still "top" after leaving from the top', false, "no breadcrumb Dashboard link found");
      check("R2-B4 stored y is still 0 after leaving from the top", false, "no breadcrumb Dashboard link found");
      check('R2-B4 dashboard Continue correctly reads "Stopped in Top of the lesson"', false, "no breadcrumb Dashboard link found");
    }
    page.close();
  }

  // --- R2-B5: document-shrink clamp race (Worker A §2.3) ---
  // When the lesson unmounts, the document shrinks and the browser
  // clamps scrollY toward 0, firing a scroll event. The lesson's
  // scroll listener is removed only in the passive-effect cleanup,
  // which runs in a separate task AFTER the commit — so the clamp
  // event can reach the still-attached listener while the lesson DOM
  // is already gone (every getElementById returns null, so
  // nearestSectionId() returns "top") and overwrite the position
  // with {section: "top", y: 0}.
  //
  // Faithful simulation in this harness: a MutationObserver armed
  // just before the click watches for the lesson DOM disappearing.
  // Observer callbacks run as microtasks immediately after the
  // unmount commit, before the passive-cleanup task — the same
  // ordering as the live rendering step that fires the clamp event.
  // The moment #worked is gone (and the pathname is already "/"),
  // the observer models the clamp synchronously: it sets scrollY to
  // 0 (the clamped value) and dispatches a scroll event on window
  // while the listener may still be attached. No scrollTo stub is
  // involved — the stub's async event would land after cleanup, as
  // R2-B3 shows. MUST FAIL pre-fix (stored {top, 0}); the
  // fail-before run is the proof this case is not vacuous — if it
  // passes pre-fix, the clamp window did not reach the listener
  // here and the case must be reported as untested, not as a pass.
  {
    const page = await setupWorkedAtTop("R2-B5", false);
    const link = breadcrumbLinkOf(page);
    check("R2-B5 breadcrumb Dashboard link is present", !!link);
    if (link) {
      let clampDispatched = false;
      const observer = new page.window.MutationObserver(() => {
        if (clampDispatched) return;
        // Only fire once the lesson DOM is actually gone and
        // navigation has started — otherwise this is not the clamp
        // race at all.
        if (page.window.location.pathname !== "/") return;
        if (page.window.document.getElementById("worked")) return;
        clampDispatched = true;
        // Model the document-shrink clamp: scrollY collapses to 0
        // as the lesson DOM disappears, and the browser fires a
        // scroll event in that same rendering step, synchronously
        // here, before the passive-effect cleanup task runs.
        page.window.__scrollY = 0;
        page.window.dispatchEvent(new page.window.Event("scroll"));
      });
      observer.observe(page.window.document, { childList: true, subtree: true });
      link.click();
      const dashText = await readDashboard(page, "R2-B5");
      observer.disconnect();
      check(
        "R2-B5 clamp scroll was dispatched while the lesson DOM was gone",
        clampDispatched,
        "observer never saw #worked disappear after the click",
      );
      const stored = posOf(page);
      check(
        'R2-B5 stored section is still "worked" after the clamp scroll',
        stored?.section === "worked",
        `stored: ${JSON.stringify(stored)}`,
      );
      check(
        "R2-B5 stored y is still 1200 after the clamp scroll",
        stored?.y === 1200,
        `stored: ${JSON.stringify(stored)}`,
      );
      if (dashText) {
        check(
          "R2-B5 dashboard Continue shows the stopped section (Worked example)",
          dashText.includes("Stopped in Worked example"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
        check(
          'R2-B5 dashboard does NOT read "Stopped in Top of the lesson"',
          !dashText.includes("Stopped in Top of the lesson"),
          `dashboard text: ${stoppedLine(dashText)}`,
        );
      } else {
        check("R2-B5 dashboard Continue shows the stopped section (Worked example)", false, "never reached dashboard");
        check('R2-B5 dashboard does NOT read "Stopped in Top of the lesson"', false, "never reached dashboard");
      }
    } else {
      check("R2-B5 clamp scroll was dispatched while the lesson DOM was gone", false, "no breadcrumb Dashboard link found");
      check('R2-B5 stored section is still "worked" after the clamp scroll', false, "no breadcrumb Dashboard link found");
      check("R2-B5 stored y is still 1200 after the clamp scroll", false, "no breadcrumb Dashboard link found");
      check("R2-B5 dashboard Continue shows the stopped section (Worked example)", false, "no breadcrumb Dashboard link found");
      check('R2-B5 dashboard does NOT read "Stopped in Top of the lesson"', false, "no breadcrumb Dashboard link found");
    }
    page.close();
  }
} finally {
  server.close();
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
