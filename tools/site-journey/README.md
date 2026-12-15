# Tamasrazim site journey engine

The main website's 3D background is authored in TypeScript and rendered with Three.js.

## Development

Requires Node.js 22.12 or newer.

```sh
npm install
npm run typecheck
npm run build
```

The Vite build bundles Three.js and emits a single static runtime to:

`../../assets/js/site-journey.js`

The generated bundle is intentionally not the source of truth. Edit the TypeScript in `src/`, then rebuild. The site remains deployable on GitHub Pages without a runtime server or CDN dependency.

## Runtime behaviour

- The camera travels through a deterministic wireframe environment as the page scrolls.
- Instanced meshes keep the portal, cube, sphere and shard landmarks to a small number of draw calls.
- A bounded particle field, pointer response and restrained object rotation add depth.
- The renderer pauses while the tab is hidden and respects reduced-motion preferences.
- If WebGL is unavailable or its context is lost, the page retains its full content and CSS fallback.
