import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2020',
    outDir: 'dist-engine',
    emptyOutDir: true,
    minify: 'esbuild',
    lib: {
      entry: 'field-engine-entry.js',
      formats: ['es'],
      fileName: () => 'bnc-mustard-field-engine.js'
    },
    rollupOptions: {
      output: { inlineDynamicImports: true }
    }
  }
});
