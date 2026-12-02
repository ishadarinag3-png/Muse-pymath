import { LESSONS } from "../../src/lib/catalog.ts";
import { projects } from "../../src/data/projects.ts";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Runs bundled (see build.mjs): import.meta.url is bundle.mjs, which lives
// beside this file, so data.json lands in tools/p1-1-test/ either way.
const here = dirname(fileURLToPath(import.meta.url));

const out = {
  lessons: LESSONS.map((l) => ({ id: l.id, code: l.code ?? "" })),
  projects: projects.map((p) => ({ id: p.id, checks: p.checks ?? "" })),
};
writeFileSync(join(here, "data.json"), JSON.stringify(out, null, 2));
console.log(`lessons=${out.lessons.length} projects=${out.projects.length}`);
