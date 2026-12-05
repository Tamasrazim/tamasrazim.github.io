import { defineConfig } from 'vite';

// `base: './'` keeps every asset URL relative, so the build works from a
// GitHub Pages sub-path (https://<user>.github.io/bnc-mustard-field-3d/) and from any other host.
export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
  },
});
