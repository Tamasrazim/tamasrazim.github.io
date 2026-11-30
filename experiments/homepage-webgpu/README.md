# Homepage — 2.5D + WebGPU study

A standalone preview route for the WebGPU scene now shared by the main Tamasrazim homepage. The preview keeps its own 2.5D composition so the renderer can be tested independently.

## Direction

Keep the interface typographic, monochrome, and readable. The hero remains a 2.5D composition of independent HTML layers; a transparent Three.js canvas adds a real 3D depth system behind those layers.

The canvas is decorative. It never owns the name, navigation, project links, or page content. Once the renderer is ready, its real extruded T takes over the hero mark while the original grid and foreground details remain. If WebGPU and WebGL2 both fail, the original CSS T and orbital composition remain visible.

## What is adapted from Codevember

Engineering reference: [acher249/codevember-2026](https://github.com/acher249/codevember-2026).

This study follows the useful parts of its renderer architecture:

- One renderer and one scene graph for the whole hero visit, not a new context per effect.
- Three.js `WebGPURenderer` with an explicit `forceWebGL` fallback.
- TSL node material for a small procedural highlight on the orbital geometry.
- Shader compilation is attempted before the canvas is revealed.
- The render loop pauses when the hero is offscreen or the document is hidden.
- Device pixel ratio is capped, and the scene respects reduced-motion settings.
- Geometry is generated locally and deterministically; no downloaded 3D models or textures.
- The CSS 2.5D T is only faded out after the 3D renderer is ready; it remains the visible fallback after initialization failure or GPU device loss.
- Resolution limits are recalculated on resize, not fixed at initial page load.

This is an adaptation of the architecture, not a copy of Codevember source files. Rapier, React Three Fiber, audio, and game controls are intentionally not included because this is a static portfolio.

## Runtime

- Three.js: `0.187.0`, matching the version pinned in Codevember 2026's lockfile.
- WebGPU is attempted first; the WebGL2 backend is requested if WebGPU initialization fails.
- The source entry imports the exact npm dependencies pinned in `scripts/package.json`: Three.js `0.187.0` and esbuild `0.25.11`.
- CI bundles the renderer into `engine.bundle.js` with esbuild. The generated bundle is served from this site, not from a runtime CDN.
- The generated bundle is intentionally ignored by Git and recreated during both validation and GitHub Pages deployment. The same file is used by the main homepage and this preview route. `npm install --prefix scripts --no-save --no-package-lock --no-audit --no-fund` followed by `npm run --prefix scripts build:homepage-engine` reproduces it.
- The production homepage's strict Content Security Policy remains same-origin for scripts; no CDN exception is needed.

## Files

- `index.html` — standalone study page based on the existing homepage 2.5D concept.
- `engine.mjs` — source entry: persistent renderer, procedural T geometry, orbit system, TSL material, adaptive sizing, and lifecycle controls.
- `engine.bundle.js` — generated, minified same-origin runtime bundle (created by the build script; do not edit by hand).
- `../../scripts/build-homepage-engine.mjs` and `../../scripts/package.json` — reproducible local build.
- `engine.css` — canvas layering only.
- `../homepage-25d/scene.css` and `scene.js` — shared 2.5D layout and accessible page interactions.

## Build

```bash
npm install --prefix scripts --no-save --no-package-lock --no-audit --no-fund
npm run --prefix scripts build:homepage-engine
```

The generated bundle is written beside this README's `index.html` and is not committed. CI creates it before validation and Pages packaging.

## Review checklist

- [ ] The 3D layer adds depth without overpowering the original T composition.
- [ ] The HTML remains complete and usable when the renderer is unavailable.
- [ ] WebGPU initializes first and WebGL2 is used only as a fallback.
- [ ] No rendering continues while the hero is offscreen or the tab is hidden.
- [ ] Reduced-motion mode displays a stable frame.
- [ ] Pointer response is restrained and never required.
- [ ] No horizontal overflow at 320 px.
- [ ] The main homepage remains unchanged until the preview is reviewed.
