# Homepage — WebGPU / 2.5D renderer study

This is the next isolated homepage prototype. It keeps the typographic, monochrome direction of the earlier homepage concept and replaces its decorative CSS-only hero with a locally hosted Three.js WebGPU stage.

The live homepage is not changed by this experiment. The existing homepage-25d study also remains untouched.

## What it borrows from Codevember 2026

The public Codevember 2026 repository at https://github.com/acher249/codevember-2026 demonstrates a useful way to build browser-rendered scenes: one renderer, independent scene modules, shader warm-up, GPU-aware quality, and a render loop that does not need to be recreated for every scene.

This prototype adapts those engineering ideas to a static GitHub Pages site:

- One long-lived WebGPURenderer and canvas for the hero stage.
- A scene factory (scene.mjs) separated from renderer lifecycle (engine.mjs).
- TSL node materials for a procedural monochrome light field and animated face shading.
- Shader compilation before revealing the WebGPU canvas.
- A capped device-pixel ratio, with a one-way reduction if frame pacing is poor.
- Rendering pauses when the document is hidden or the stage is offscreen.
- Reduced-motion mode renders a stable frame without pointer or time animation.
- A CSS 2.5D fallback remains visible when WebGPU cannot start.

This is not a copy of Codevember's React / Next.js / React Three Fiber application. Its engine is coupled to a full interactive 3D environment. The homepage is a small static page, so the useful lifecycle and rendering principles are implemented directly with Three.js.

## Why this is still 2.5D

The central mark is one flat vector silhouette repeated across separate planes. The scene uses shallow depth offsets, flat orbit rings, restrained camera perspective, and parallax. It does not load a character, photogrammetry asset, imported 3D model, or physical simulation.

## Local dependencies

Three.js r187 is self-hosted under ../../assets/vendor/three/r187/. The WebGPU build imports the matching core and TSL builds beside it. No CDN, runtime network request, account, build step, or backend is required.

Three.js is distributed under the MIT License. The full upstream license is kept beside the vendored build. See assets/vendor/three/r187/README.md.

## Preview

Open index.html on a secure context in a browser with WebGPU enabled. The CSS scene remains available when GPU startup fails. GitHub Pages is a secure context.

## Files

- index.html — homepage concept content and the canvas mount point.
- scene.css — visual system plus GPU canvas and fallback states.
- scene.js — accessible page navigation, reveals, card tilt, and CSS fallback motion.
- engine.mjs — renderer setup, warm-up, resize, visibility, quality, and teardown.
- scene.mjs — small, deterministic 2.5D scene composition.

## Review checklist

- [ ] WebGPU initializes on Brave with hardware acceleration enabled.
- [ ] The canvas fades in only after initialization and shader compilation.
- [ ] The 2.5D CSS fallback remains visible if WebGPU is unavailable.
- [ ] The stage pauses offscreen and while the tab is hidden.
- [ ] Reduced-motion mode remains static.
- [ ] Mobile and narrow desktop layouts remain readable.
- [ ] No project links, content copy, or existing homepage routes are changed.
- [ ] No external runtime script or asset request is made.
