import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = dirname(fileURLToPath(import.meta.url));
const outputDirectory = resolve(projectRoot, "../../assets/js");

export default defineConfig({
  configFile: false,
  build: {
    target: "es2022",
    outDir: outputDirectory,
    emptyOutDir: false,
    copyPublicDir: false,
    minify: true,
    sourcemap: false,
    lib: {
      entry: resolve(projectRoot, "src/main.ts"),
      name: "TamasrazimJourney",
      formats: ["iife"],
      fileName: () => "site-journey.js"
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true
      }
    }
  }
});
