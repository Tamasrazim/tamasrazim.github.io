# Homepage — 2.5D + WebGPU study

An isolated technical prototype for the main Tamasrazim homepage. The existing homepage and the original CSS-only 2.5D study remain untouched.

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
- The prototype currently uses the version-pinned jsDelivr ESM build so it can be previewed without adding a build system to the static site.
- Before promotion into the live homepage, the dependency should be bundled and served locally. The production homepage's strict Content Security Policy should not be relaxed for a third-party runtime CDN.

## Files

- `index.html` — standalone study page based on the existing homepage 2.5D concept.
- `engine.mjs` — persistent renderer, procedural T geometry, orbit system, TSL material, adaptive sizing, and lifecycle controls.
- `engine.css` — canvas layering only.
- `../homepage-25d/scene.css` and `scene.js` — shared 2.5D layout and accessible page interactions.

## Review checklist

- [ ] The 3D layer adds depth without overpowering the original T composition.
- [ ] The HTML remains complete and usable when the renderer is unavailable.
- [ ] WebGPU initializes first and WebGL2 is used only as a fallback.
- [ ] No rendering continues while the hero is offscreen or the tab is hidden.
- [ ] Reduced-motion mode displays a stable frame.
- [ ] Pointer response is restrained and never required.
- [ ] No horizontal overflow at 320 px.
- [ ] The main homepage remains unchanged until the preview is reviewed.
