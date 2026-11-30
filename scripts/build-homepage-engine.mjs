import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDirectory, "..");
const packageMetadata = JSON.parse(await readFile(path.join(scriptDirectory, "package.json"), "utf8"));

if (packageMetadata.devDependencies?.three !== "0.187.0" || packageMetadata.devDependencies?.esbuild !== "0.25.11") {
  throw new Error("Homepage renderer dependencies must stay pinned to Three.js 0.187.0 and esbuild 0.25.11.");
}
// Keep the package entry separate from its generated, same-origin browser output.
const entry = "experiments/homepage-webgpu/engine.mjs";
const output = "experiments/homepage-webgpu/engine.bundle.js";

await build({
  absWorkingDir: root,
  nodePaths: [path.join(scriptDirectory, "node_modules")],
  entryPoints: [entry],
  outfile: output,
  bundle: true,
  platform: "browser",
  format: "iife",
  target: ["es2022"],
  minify: true,
  sourcemap: false,
  legalComments: "eof",
  treeShaking: true,
  logLevel: "info",
  banner: {
    js: "/* Tamasrazim homepage WebGPU study. Bundled locally from Three.js 0.187.0 (MIT). */"
  }
});

const outputPath = path.join(root, output);
const { size } = await stat(outputPath);
if (size < 100_000) {
  throw new Error(`Unexpectedly small Three.js bundle: ${size} bytes`);
}

console.log(`Built ${output} (${(size / 1024 / 1024).toFixed(2)} MiB)`);
