import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Keep the package entry separate from its generated, same-origin browser output.
const entry = "experiments/homepage-webgpu/engine.mjs";
const output = "experiments/homepage-webgpu/engine.bundle.js";

await build({
  absWorkingDir: root,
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
