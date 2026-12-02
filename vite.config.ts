import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Writes dist/404.html from the built dist/index.html, injecting a
 * <base href="..."> tag with the same base the build was given.
 *
 * This is the faithful equivalent of the shipped bundle's 404.html, which
 * differs from index.html by exactly that one line: GitHub Pages serves
 * 404.html for unknown paths (deep links), the <base> makes the relative
 * asset references resolve, the bundle boots, and the client router renders
 * the requested route.
 *
 * This plugin IS the plan's scripts/make-404.mjs (FIX-PLANS-P0-P1.md
 * §P0-3(b) Route 1), implemented inline so it runs automatically on every
 * build instead of as a manual post-build step: same single source of
 * truth (the resolved Vite `base`, i.e. PYMATH_BASE), same guards
 * (refuse if index.html already has a <base> tag; refuse if it has no
 * <head> to inject into). No separate make-404.mjs file exists because
 * nothing would run it — `npm run build` is just `vite build`.
 *
 * Single source of truth for the base: the Vite `base` option below
 * (env PYMATH_BASE, default "/Muse-pymath/"). The router basename comes
 * from the same value via import.meta.env.BASE_URL in src/App.tsx.
 * (P0-3 Route 1 design; see FIX-PLANS-P0-P1.md §P0-3.)
 */
function write404Plugin(): Plugin {
  let resolvedBase = "/Muse-pymath/";
  let outDir = "dist";
  return {
    name: "pymath-write-404",
    configResolved(config) {
      resolvedBase = config.base;
      // The outDir is part of the resolved config (CLI --outDir included):
      // never hardcode "dist" here — a root build with --outDir dist-root
      // previously wrote its 404.html over the Pages build's dist/404.html
      // with the wrong base. Always write beside the build that just ran.
      outDir = config.build.outDir;
    },
    closeBundle() {
      const outDirAbs = path.resolve(outDir);
      const indexPath = path.join(outDirAbs, "index.html");
      const index = readFileSync(indexPath, "utf8");
      if (index.includes("<base")) {
        throw new Error(
          "dist/index.html already has a <base> tag — refusing to add a second",
        );
      }
      if (!index.includes("<head>")) {
        throw new Error("dist/index.html has no <head> to inject into");
      }
      const base = resolvedBase.endsWith("/")
        ? resolvedBase
        : `${resolvedBase}/`;
      writeFileSync(
        path.join(outDirAbs, "404.html"),
        index.replace("<head>", `<head>\n    <base href="${base}">`),
      );
    },
  };
}

export default defineConfig({
  // GitHub Pages serves the site under /Muse-pymath/. Override per build
  // with PYMATH_BASE (e.g. PYMATH_BASE=/ vite build for a root-served
  // preview). import.meta.env.BASE_URL carries this value into the app.
  base: process.env.PYMATH_BASE ?? "/Muse-pymath/",
  // P0-3 / reviewer D3: emit built asset URLs RELATIVE to the file
  // that references them, while `base` above stays absolute (it is the
  // router basename and the 404 <base href>, which must be absolute
  // paths). Without this, Vite bakes the base into the modulepreload
  // helper (`"/Muse-pymath/" + dep`) and into worker URLs (pyodideWorker,
  // Monaco editor.worker) — so a build served from any other path fails
  // to boot, and a root build needs a rebuild. With
  // `renderBuiltUrl: () => ({ relative: true })`, Vite's own logic
  // (toOutputFilePathInJS / toOutputFilePathWithoutRuntime in the
  // installed vite 7.3.8) resolves each JS-referenced URL relative to
  // its host file, and the preload helper becomes importer-relative
  // (`new URL(dep, importerUrl).href`) — the same base-agnostic form the
  // live v12 bundle already uses. NOTE: this does NOT make the entry
  // script in dist/index.html relative — Vite's HTML handling still
  // emits `src="/Muse-pymath/assets/..."` there (absolute). That is
  // fine at both real deployments (the Pages base, and a root build
  // emits `src="/assets/..."`), but a build is portable to another base
  // only by rebuilding with a different PYMATH_BASE, as the fix plan
  // documents. BASE_URL is unaffected, so the router basename stays
  // "/Muse-pymath/" (Pages build) or "/" (root build) and deep links
  // keep working at the build's base; the entry page boots under any
  // subpath, matching the live bundle's relative-asset behaviour.
  experimental: {
    renderBuiltUrl: () => ({ relative: true }),
  },
  plugins: [react(), write404Plugin()],
  build: {
    outDir: "dist",
  },
  worker: {
    format: "es",
  },
});
