// test-phase-a-jsdom.mjs — Phase A Worker B jsdom checks (A1–A4 + A6 reset).
//
// Test-first: every check below FAILS on the pre-Phase-A source (no
// "Mark as completed" button, no chapter status words, no checkmarks)
// and must PASS after the Worker B UI changes.
//
// Run: `node tools/test-phase-a-jsdom.mjs [root-dir]` from the repo root
// (root defaults to this repo). It builds the app with PYMATH_BASE=/
// into dist-phase-a-test, serves it like GitHub Pages (unknown paths
// get 404.html), executes the real bundle in jsdom via
// vm.SourceTextModule (the same approach as
// ~/workspace/tools/jsdom-render/vmrender.mjs), seeds localStorage
// BEFORE the bundle runs, clicks real buttons, and reloads pages to
// check persistence. Exit 0 only when every check passes.
//
// A1: fresh learner, course page shows every chapter "Not started".
// A2: opening a lesson marks it In progress (started, not completed);
//     its chapter shows "In progress", not "Completed".
// A3: clicking "Mark as completed" persists the id in localStorage
//     `completed` and still shows "Completed ✓" after a reload.
// A4: completing every lesson of the 2-lesson `control-flow` module
//     marks the chapter "Completed" with a green checkmark (CircleCheck)
//     on the course page.
// A6: per-lesson reset (confirm stubbed to true) returns the lesson to
//     Not started: completed mark cleared, answers cleared, id removed
//     from `started`, `last` cleared if it pointed there.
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
const OUT = join(ROOT, "dist-phase-a-test");
const PORT = 8903;
const STORAGE_KEY = "py-math-academy.v1";
const CONTROL_FLOW = "control-flow";
const CONTROL_FLOW_TITLE = "Control flow";
const LESSON_A = "python-conditions";
const LESSON_B = "python-loops";
const LESSON_A_TITLE = "Conditions with if, elif and else";

// Worker C checks (A1-dash, A5, A6-progress, A7) can be run on their own:
//   node tools/test-phase-a-jsdom.mjs [root-dir] A5 A7
// Extra argv items after the root dir select only those checks; with no
// filter every check (Worker B's + Worker C's) runs.
const mineFilter = process.argv.slice(3);
const runMine = (name) => mineFilter.length === 0 || mineFilter.includes(name);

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
  execFileSync(join(ROOT, "node_modules", ".bin", "vite"), ["build", "--outDir", "dist-phase-a-test"], {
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
    // Reset confirm: tests answer "yes" (recorded for assertion).
    window.__confirmCalls = [];
    window.confirm = (msg) => {
      window.__confirmCalls.push(msg);
      return true;
    };
    // Export capture (Worker C, A7): Settings export calls
    // URL.createObjectURL on the JSON blob; keep the blob so the test
    // can read it instead of downloading it.
    let exportedBlob = null;
    window.URL.createObjectURL = (blob) => {
      exportedBlob = blob;
      return "blob:fake";
    };
    window.URL.revokeObjectURL = () => {};
    window.onerror = (msg) => errors.push("window.onerror: " + msg);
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
    // Worker C (A7): text of the blob captured from Export, or null.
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
    return { window, dom, text, stored, errors, exportedText, close: () => window.close() };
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

function chapterSection(window, titleEn) {
  return [...window.document.querySelectorAll("section")].find(
    (s) => s.querySelector("h2")?.textContent.trim() === titleEn,
  );
}

// The status pill in a module (chapter) header — checked on its own text,
// NOT a whole-section substring, because the counts line also contains
// the word "Completed" ("Completed 0 / 2 · Mastered 0 / 2").
function chapterPillText(window, titleEn) {
  const section = chapterSection(window, titleEn);
  return section?.querySelector(".split .pill")?.textContent.replace(/\s+/g, " ").trim() ?? null;
}

// The status pill on one roadmap row, found by lesson title.
function roadmapPillText(window, lessonTitleEn) {
  const item = [...window.document.querySelectorAll(".roadmap-item")].find((li) =>
    li.querySelector("h2 a")?.textContent.includes(lessonTitleEn),
  );
  return item?.querySelector("p > .pill")?.textContent.replace(/\s+/g, " ").trim() ?? null;
}

try {
  // --- A1: fresh learner, chapter Not started ---
  {
    const page = await loadPage("/python", null, "Python Academy");
    check(
      "A1 course page shows chapter 'Not started' for a fresh learner",
      chapterPillText(page.window, CONTROL_FLOW_TITLE) === "Not started",
      `pill: ${JSON.stringify(chapterPillText(page.window, CONTROL_FLOW_TITLE))}`,
    );
    page.close();
  }

  // --- A2: opening a lesson -> In progress, not Completed ---
  let afterOpenJson = null;
  {
    const page = await loadPage(`/lessons/${LESSON_A}`, null, LESSON_A_TITLE);
    const okStarted = await waitFor("started recorded", () =>
      (page.stored().started ?? []).includes(LESSON_A),
    );
    check("A2 opening a lesson records it as started", okStarted, JSON.stringify(page.stored().started));
    check(
      "A2 opening a lesson does NOT mark it completed",
      !(page.stored().completed ?? []).includes(LESSON_A),
      JSON.stringify(page.stored().completed),
    );
    afterOpenJson = page.window.localStorage.getItem(STORAGE_KEY);
    page.close();

    // Per plan §3 the LESSON is In progress once opened; the CHAPTER
    // stays Not started until a lesson is Completed or Mastered
    // (chapter In progress needs >= 1 completed-or-mastered lesson).
    // NOTE: plan §9 A2's parenthetical "(and its chapter 'In progress')"
    // contradicts §3 — the §3 definition is asserted here; see report.
    const roadmap = await loadPage("/roadmap", afterOpenJson, "Learning Roadmap");
    check(
      "A2 opened lesson shows 'In progress' on the roadmap",
      roadmapPillText(roadmap.window, LESSON_A_TITLE) === "In progress",
      `pill: ${JSON.stringify(roadmapPillText(roadmap.window, LESSON_A_TITLE))}`,
    );
    roadmap.close();

    const course = await loadPage("/python", afterOpenJson, "Python Academy");
    check(
      "A2 chapter pill is 'Not started' after opening (not completing) one of its lessons",
      chapterPillText(course.window, CONTROL_FLOW_TITLE) === "Not started",
      `pill: ${JSON.stringify(chapterPillText(course.window, CONTROL_FLOW_TITLE))}`,
    );
    const section = chapterSection(course.window, CONTROL_FLOW_TITLE);
    check(
      "A2 chapter counts read 'Completed 0 / 2 · Mastered 0 / 2' after opening one lesson",
      !!section && section.textContent.includes("Completed 0 / 2 · Mastered 0 / 2"),
      section ? `section text: ${section.textContent.slice(0, 200)}` : "control-flow section not found",
    );
    course.close();
  }

  // --- A3: Mark as completed persists across reload ---
  let afterMarkJson = null;
  {
    const page = await loadPage(`/lessons/${LESSON_A}`, null, LESSON_A_TITLE);
    const btn = buttonByText(page.window, "Mark as completed");
    check("A3 'Mark as completed' button is present on the lesson page", !!btn);
    if (btn) {
      check("A3 button is a real <button> with aria-pressed", btn.tagName === "BUTTON" && btn.hasAttribute("aria-pressed"));
      btn.click();
      const persisted = await waitFor("completed persisted", () =>
        (page.stored().completed ?? []).includes(LESSON_A),
      );
      check("A3 clicking marks the lesson completed in localStorage", persisted, JSON.stringify(page.stored().completed));
      const stillThere = await waitFor("button shows Completed", () =>
        !!buttonByText(page.window, "Completed"),
      );
      check("A3 button becomes 'Completed ✓' after clicking", stillThere);
      afterMarkJson = page.window.localStorage.getItem(STORAGE_KEY);
    }
    page.close();

    if (afterMarkJson) {
      const reloaded = await loadPage(`/lessons/${LESSON_A}`, afterMarkJson, LESSON_A_TITLE);
      const ok = await waitFor("reload still Completed", () => !!buttonByText(reloaded.window, "Completed"));
      check("A3 lesson is still Completed after a reload", ok);
      reloaded.close();
    } else {
      check("A3 lesson is still Completed after a reload", false, "no stored state captured (mark step failed)");
    }
  }

  // --- A4: completing both lessons of control-flow -> chapter Completed + checkmark ---
  {
    // Complete lesson A via the UI.
    let stateJson = null;
    const pageA = await loadPage(`/lessons/${LESSON_A}`, null, LESSON_A_TITLE);
    const btnA = buttonByText(pageA.window, "Mark as completed");
    if (btnA) {
      btnA.click();
      await waitFor("A completed", () => (pageA.stored().completed ?? []).includes(LESSON_A));
      stateJson = pageA.window.localStorage.getItem(STORAGE_KEY);
    }
    pageA.close();
    check("A4 first control-flow lesson completed via UI", !!stateJson && JSON.parse(stateJson).completed?.includes(LESSON_A));

    // Complete lesson B via the UI (seeded with A's completion).
    const pageB = await loadPage("/lessons/python-loops", stateJson, "Repeating with for and while");
    const btnB = buttonByText(pageB.window, "Mark as completed");
    if (btnB) {
      btnB.click();
      await waitFor("B completed", () => (pageB.stored().completed ?? []).includes(LESSON_B));
      stateJson = pageB.window.localStorage.getItem(STORAGE_KEY);
    }
    pageB.close();
    check(
      "A4 second control-flow lesson completed via UI",
      !!stateJson && JSON.parse(stateJson).completed?.includes(LESSON_B),
      stateJson ?? "no state",
    );

    const course = await loadPage("/python", stateJson, "Python Academy");
    check(
      "A4 chapter pill is 'Completed' when all its lessons are completed",
      chapterPillText(course.window, CONTROL_FLOW_TITLE) === "Completed",
      `pill: ${JSON.stringify(chapterPillText(course.window, CONTROL_FLOW_TITLE))}`,
    );
    const section = chapterSection(course.window, CONTROL_FLOW_TITLE);
    check(
      "A4 chapter shows a green checkmark (CircleCheck) when Completed",
      !!section && !!section.querySelector("svg.lucide-circle-check"),
      section ? "no svg.lucide-circle-check in section" : "control-flow section not found",
    );
    course.close();
  }

  // --- A6: per-lesson reset returns the lesson to Not started ---
  {
    const seeded = JSON.stringify({
      ui: "en",
      reading: "both",
      theme: "light",
      last: LESSON_B,
      started: [LESSON_A, LESSON_B],
      bookmarked: [],
      answers: { [LESSON_B]: { 2: { correct: true, attempts: 1 } } },
      drafts: { [LESSON_B]: "x = 1" },
      coding: [],
      projects: [],
      completed: [LESSON_B],
    });
    const page = await loadPage(`/lessons/${LESSON_B}`, seeded, "Repeating with for and while");
    const resetBtn = buttonByText(page.window, "Reset progress for this lesson");
    if (!resetBtn) {
      console.log(
        `  A6 debug — buttons on page: ${JSON.stringify(
          [...page.window.document.querySelectorAll("button")].map((b) =>
            b.textContent.replace(/\s+/g, " ").trim(),
          ),
        )}`,
      );
    }
    check("A6 per-lesson reset control is present", !!resetBtn);
    if (resetBtn) {
      resetBtn.click();
      const cleared = await waitFor("reset applied", () => {
        const s = page.stored();
        return (
          !(s.completed ?? []).includes(LESSON_B) &&
          !(s.started ?? []).includes(LESSON_B) &&
          !(s.answers ?? {})[LESSON_B] &&
          s.last !== LESSON_B
        );
      });
      check("A6 reset clears completed mark, answers, started and last", cleared, JSON.stringify(page.stored()));
      check(
        "A6 reset leaves the lesson draft alone",
        (page.stored().drafts ?? {})[LESSON_B] === "x = 1",
        JSON.stringify(page.stored().drafts),
      );
      check("A6 reset asks for confirmation", page.window.__confirmCalls.length === 1, `confirm calls: ${page.window.__confirmCalls.length}`);
      const backToMark = await waitFor("button back to Mark", () =>
        !!buttonByText(page.window, "Mark as completed"),
      );
      check("A6 lesson button is back to 'Mark as completed' after reset", backToMark);
    }
    page.close();
  }

  // --- Worker C: A1-dash — fresh learner, dashboard chapter counts ---
  if (runMine("A1-dash")) {
    const page = await loadPage("/", null, "Welcome to your academy");
    const text = page.text();
    check(
      "A1-dash dashboard shows Chapters completed 0 / 67 for a fresh learner",
      /Chapters completed/.test(text) && /0\s*\/\s*67/.test(text),
      `dashboard text: ${text.slice(0, 400)}`,
    );
    check(
      "A1-dash dashboard shows Chapters remaining 67 for a fresh learner",
      /Chapters remaining\s*67/.test(text),
      `dashboard text: ${text.slice(0, 400)}`,
    );
    check(
      "A1-dash dashboard shows Lessons completed 0 for a fresh learner",
      /Lessons completed\s*0\s*\/\s*160/.test(text),
      `dashboard text: ${text.slice(0, 400)}`,
    );
    page.close();

    const prog = await loadPage("/progress", null, "My Progress");
    // NOTE: a substring check for "Completed" does NOT work here — every
    // chapter row's counts label reads "Completed 0 / total" even when
    // nothing is done. Assert on the status cell of each chapter row.
    const chapterRows = [...prog.window.document.querySelectorAll(".chapter-row")];
    check(
      "A1-dash progress page Chapters section has one row per module (67)",
      chapterRows.length === 67,
      `chapter rows: ${chapterRows.length}`,
    );
    check(
      "A1-dash every chapter row status is Not started for a fresh learner",
      chapterRows.length === 67 &&
        chapterRows.every(
          (row) => row.querySelector(".chapter-status")?.textContent.trim() === "Not started",
        ),
      `statuses: ${chapterRows.slice(0, 3).map((r) => r.querySelector(".chapter-status")?.textContent.trim()).join(" | ")}`,
    );
    check(
      "A1-dash no chapter row shows a checkmark for a fresh learner",
      !prog.window.document.querySelector(".chapter-row svg.lucide-circle-check"),
      "a .chapter-row contains svg.lucide-circle-check",
    );
    prog.close();
  }

  // --- Worker C: A5 — mastered counts toward completion, displays Mastered;
  //     dashboard completed != mastered when they differ ---
  if (runMine("A5")) {
    const seeded = JSON.stringify({
      ui: "en",
      reading: "both",
      theme: "light",
      last: "",
      started: [LESSON_A, LESSON_B],
      bookmarked: [],
      // LESSON_B mastered via its two assessment answers; NOT manually marked.
      answers: { [LESSON_B]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 1 } } },
      drafts: {},
      coding: [],
      projects: [],
      // LESSON_A manually completed only.
      completed: [LESSON_A],
    });
    const page = await loadPage("/", seeded, "Welcome to your academy");
    const text = page.text();
    check(
      "A5 dashboard Lessons completed counts manual + mastered (2 / 160)",
      /Lessons completed\s*2\s*\/\s*160/.test(text),
      `dashboard text: ${text.slice(0, 500)}`,
    );
    check(
      "A5 dashboard Lessons mastered counts assessment 2/2 only (1 / 160)",
      /Lessons mastered\s*1\s*\/\s*160/.test(text),
      `dashboard text: ${text.slice(0, 500)}`,
    );
    check(
      "A5 dashboard Chapters completed counts the finished chapter (1 / 67)",
      /Chapters completed\s*1\s*\/\s*67/.test(text),
      `dashboard text: ${text.slice(0, 500)}`,
    );
    check(
      "A5 dashboard Chapters remaining is 66",
      /Chapters remaining\s*66/.test(text),
      `dashboard text: ${text.slice(0, 500)}`,
    );
    page.close();

    const prog = await loadPage("/progress", seeded, "My Progress");
    const ptext = prog.text();
    check(
      "A5 progress lesson rows show both Mastered and Completed words",
      /Mastered/.test(ptext) && /Completed/.test(ptext),
      `progress text: ${ptext.slice(0, 500)}`,
    );
    check(
      "A5 chapter control-flow counts Completed 2 / 2 and Mastered 1 / 2",
      /Completed 2 \/ 2/.test(ptext) && /Mastered 1 \/ 2/.test(ptext),
      `progress text: ${ptext.slice(0, 600)}`,
    );
    check(
      "A5 completed chapter shows a green checkmark (CircleCheck)",
      !!prog.window.document.querySelector(".chapter-row svg.lucide-circle-check"),
      "no svg.lucide-circle-check inside a .chapter-row",
    );
    prog.close();
  }

  // --- D1 regression (A5-lesson-button): the lesson-page completion
  //     button reflects the MANUAL mark only. A mastered-but-not-marked
  //     lesson must show "Mark as completed" (its Assessment pill shows
  //     "Lesson mastered"); toggling must add/remove only the manual mark.
  if (runMine("A5-lesson-button")) {
    const seeded = JSON.stringify({
      ui: "en",
      reading: "both",
      theme: "light",
      last: LESSON_A,
      started: [LESSON_A],
      bookmarked: [],
      // LESSON_A mastered via its two assessment answers; NOT manually marked.
      answers: { [LESSON_A]: { 2: { correct: true, attempts: 1 }, 3: { correct: true, attempts: 1 } } },
      drafts: {},
      coding: [],
      projects: [],
      completed: [],
    });
    const page = await loadPage(`/lessons/${LESSON_A}`, seeded, LESSON_A_TITLE);
    const pillReadsMastered = () =>
      [...page.window.document.querySelectorAll(".pill")].some((el) =>
        el.textContent.replace(/\s+/g, " ").trim().includes("Lesson mastered"),
      );
    const btn = buttonByText(page.window, "Mark as completed");
    check("A5-lesson-button mastered-only lesson shows 'Mark as completed'", !!btn);
    check("A5-lesson-button Assessment pill reads 'Lesson mastered'", pillReadsMastered());
    if (btn) {
      btn.click();
      const marked = await waitFor("button shows Completed", () => !!buttonByText(page.window, "Completed"));
      check("A5-lesson-button click shows 'Completed ✓'", marked);
      check(
        "A5-lesson-button click adds the id to stored.completed",
        (page.stored().completed ?? []).includes(LESSON_A),
        JSON.stringify(page.stored().completed),
      );
      const btn2 = buttonByText(page.window, "Completed");
      if (btn2) {
        btn2.click();
        const unmarked = await waitFor("button back to Mark as completed", () =>
          !!buttonByText(page.window, "Mark as completed"),
        );
        check("A5-lesson-button second click returns to 'Mark as completed'", unmarked);
        check(
          "A5-lesson-button stored.completed is empty after un-marking",
          (page.stored().completed ?? []).length === 0,
          JSON.stringify(page.stored().completed),
        );
      } else {
        check("A5-lesson-button second click returns to 'Mark as completed'", false, "no Completed button found");
        check("A5-lesson-button stored.completed is empty after un-marking", false, "no Completed button found");
      }
      check("A5-lesson-button Assessment pill still reads 'Lesson mastered' after toggle", pillReadsMastered());
    }
    page.close();
  }

  // --- Worker C: A6-progress — Progress-page per-lesson reset ---
  if (runMine("A6-progress")) {
    const seeded = JSON.stringify({
      ui: "en",
      reading: "both",
      theme: "light",
      last: LESSON_A,
      started: [LESSON_A, LESSON_B],
      bookmarked: [],
      answers: { [LESSON_A]: { 0: { correct: true, attempts: 1 } } },
      drafts: {},
      coding: [],
      projects: [],
      completed: [LESSON_A, LESSON_B],
    });
    const page = await loadPage("/progress", seeded, "My Progress");
    const resetBtn = page.window.document.querySelector(`button[data-lesson-id="${LESSON_A}"]`);
    check("A6-progress per-lesson Reset button exists on the Progress page", !!resetBtn);
    if (resetBtn) {
      check("A6-progress Reset button is labelled Reset", /Reset/.test(resetBtn.textContent));
      resetBtn.click();
      const cleared = await waitFor("reset applied", () => {
        const s = page.stored();
        return (
          !(s.completed ?? []).includes(LESSON_A) &&
          !(s.started ?? []).includes(LESSON_A) &&
          !(s.answers ?? {})[LESSON_A] &&
          s.last !== LESSON_A
        );
      });
      check(
        "A6-progress reset clears completed mark, answers, started and last",
        cleared,
        JSON.stringify(page.stored()),
      );
      check(
        "A6-progress other lesson in the same module is still Completed",
        (page.stored().completed ?? []).includes(LESSON_B),
        JSON.stringify(page.stored().completed),
      );
      const recomputed = await waitFor("chapter recomputed", () => /Completed 1 \/ 2/.test(page.text()));
      check("A6-progress chapter recomputed to Completed 1 / 2", recomputed, page.text().slice(0, 400));
      check(
        "A6-progress reset asks for confirmation",
        page.window.__confirmCalls.length === 1,
        `confirm calls: ${page.window.__confirmCalls.length}`,
      );
      const backToNew = await waitFor("lesson back to New", () => {
        const row = page.window.document.querySelector(`button[data-lesson-id="${LESSON_A}"]`)?.closest(".progress-row");
        return !!row && /New/.test(row.textContent);
      });
      check("A6-progress reset lesson row shows New again", backToNew);
    }
    page.close();
  }

  // --- Worker C: A7 — v1 state (no `completed`) migrates losslessly; export has it ---
  if (runMine("A7")) {
    const v1 = JSON.stringify({
      ui: "en",
      reading: "both",
      theme: "light",
      last: LESSON_A,
      started: [LESSON_A],
      bookmarked: [LESSON_B],
      answers: { [LESSON_A]: { 0: { correct: true, attempts: 1 } } },
      drafts: {},
      coding: [],
      projects: [],
      // NOTE: no `completed` field — a real pre-Phase-A v1 state.
    });
    const page = await loadPage("/progress", v1, "My Progress");
    const s = page.stored();
    check(
      "A7 v1 state loads: old fields intact, completed defaults to []",
      !!s &&
        (s.started ?? []).includes(LESSON_A) &&
        (s.bookmarked ?? []).includes(LESSON_B) &&
        s.answers?.[LESSON_A]?.[0]?.correct === true &&
        Array.isArray(s.completed) &&
        s.completed.length === 0,
      JSON.stringify(s),
    );
    check("A7 v1 state keeps last", s?.last === LESSON_A, JSON.stringify(s?.last));
    page.close();

    const settings = await loadPage("/settings", v1, "Settings");
    check(
      "A7 clear-data warning names manually completed marks",
      /manually completed marks/.test(settings.text()),
      `settings text: ${settings.text().slice(0, 500)}`,
    );
    const exportBtn = buttonByText(settings.window, "Export data");
    check("A7 settings Export button exists", !!exportBtn);
    if (exportBtn) {
      exportBtn.click();
      // NOTE: waitFor returns a boolean, not the awaited value — fetch
      // the blob text again after it confirms the capture.
      const captured = await waitFor("export captured", () => settings.exportedText(), 10000);
      check("A7 export JSON was captured", captured, "no blob captured from Export");
      const exported = captured ? await settings.exportedText() : null;
      if (exported) {
        let parsed = null;
        try {
          parsed = JSON.parse(exported);
        } catch {
          parsed = null;
        }
        check(
          "A7 export JSON contains \"completed\"",
          !!parsed && Array.isArray(parsed.completed),
          exported.slice(0, 300),
        );
        check(
          "A7 export JSON keeps the old fields",
          !!parsed && (parsed.started ?? []).includes(LESSON_A) && (parsed.bookmarked ?? []).includes(LESSON_B),
          exported.slice(0, 300),
        );
      }
    }
    settings.close();
  }
} finally {
  server.close();
}

console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (failures.length) console.log("Failures:\n- " + failures.join("\n- "));
process.exit(fail ? 1 : 0);
