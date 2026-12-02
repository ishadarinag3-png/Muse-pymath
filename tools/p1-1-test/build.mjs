import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

await build({
  entryPoints: [join(here, "entry.mjs")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: join(here, "bundle.mjs"),
  logLevel: "silent",
});
console.log("bundled ok");
