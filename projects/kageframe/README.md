# KAGEFRAME

KAGEFRAME is an experimental browser-based anime action lab. It is separate from TRILYVA and THRILYVA: the focus here is stylized character action, combat choreography, supernatural abilities, cinematic effects, and procedural sound.

## Current prototype

- Three.js real-time stage with a built-in stylized fighter stand-in.
- Import a single animated GLB character file; embedded animation clips are played through Three.js AnimationMixer.
- Interactive orbit and zoom camera.
- Fight sequence controls, sword-clash beat, spell casting, hit burst, particles, lightning branches, spell circle, and shockwave.
- Procedural sound synthesis using Web Audio API (slash, impact, and magic charge).
- Realtime WebM capture from the stage canvas with generated audio where supported.
- Responsive layout and reduced-motion awareness.

## Important limits

The built-in fighter is a procedural placeholder, not a production-quality anime character asset. Character quality depends on the imported GLB. The first fight sequence drives the built-in rig; imported GLB animation clips play independently, while the stage VFX controls remain available.

WebM capture is realtime browser recording, not deterministic frame-by-frame export. This prototype does not promise studio-grade character deformation, advanced physics, fluid simulation, or hand-drawn 2D animation.

## Runtime

- Static GitHub Pages route; no backend, account, or build step.
- Three.js 0.180.0 and GLTFLoader are loaded as ES modules from jsDelivr.
- TypeScript is the intended development language for future modules; this first browser prototype is native JavaScript modules so it runs directly on Pages without a compilation pipeline.
- No Blender dependency. Character assets can be authored elsewhere and imported as GLB.

## Next development targets

1. Replace the procedural placeholder with a high-quality, properly rigged anime GLB asset.
2. Add retargetable combat clips and a choreography timeline.
3. Add spell-specific shader materials, trails, volumetric-looking particles, and environment interaction.
4. Improve SFX layers and synchronize audio events to animation beats.
5. Add deterministic frame stepping and a dedicated export pipeline.
