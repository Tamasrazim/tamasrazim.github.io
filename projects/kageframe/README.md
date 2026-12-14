# KAGEFRAME

KAGEFRAME is a browser-based anime action experiment focused on character motion, fight choreography, supernatural abilities, cinematic effects, and procedural sound.

## Current prototype

- Two built-in procedural fighters with separate silhouettes, palettes, weapon details, and articulated body rigs.
- A choreographed eight-second duel with approach, dash, sword clash, counter, knockback, spell cast, and finishing impact beats.
- A camera that can orbit and zoom around the full duel stage.
- Import one animated GLB to replace Player 01. Embedded animation clips are listed in the clip selector and can be switched with crossfading.
- Four distinct procedural abilities: lightning, ember/fire, arcane, and void.
- Slash arcs, dash streaks, branching lightning, spell sigils, fire spirals, void vortex, particle bursts, and ground shockwaves.
- Procedural slash, dash, clash, impact, magic, fire, thunder, and void sounds generated using the Web Audio API.
- Realtime WebM capture from the canvas, with generated audio mixed into the recording when supported.
- Responsive layout and reduced-motion handling for idle motion.

## Character workflow

The built-in models are procedural stand-ins, not production-quality anime assets. Import a rigged GLB file to replace Player 01. The importer uses the model's first scene and embedded animation clips. Player movement and VFX choreography remain available; custom clip playback is controlled separately from the built-in procedural pose rig.

A clean, rigged GLB with an authored skeleton and animation clips will produce substantially better results than the primitive preview rigs. Model quality is determined by the imported asset; KAGEFRAME does not manufacture high-detail character geometry from a filename.

## Runtime and constraints

- Static GitHub Pages route; no backend, account, or build step.
- Three.js 0.180.0 and GLTFLoader are ES modules loaded from jsDelivr.
- TypeScript remains the intended direction for new engine modules. This first deployed prototype uses native JavaScript modules so it can run directly on GitHub Pages without a compile pipeline.
- No Blender dependency.
- WebM recording is realtime browser capture, not deterministic frame-by-frame export.
- Effects use procedural geometry and particles; they are visual approximations rather than fluid, cloth, or rigid-body simulations.

## Next development targets

1. Source or create a high-quality anime GLB with a clean skeleton and usable combat clips.
2. Add animation retargeting and per-clip event markers.
3. Add more precise weapon contact, hit reactions, and camera choreography.
4. Add ability-specific shaders, environment interaction, and layered sound design.
5. Add deterministic frame stepping and a dedicated export pipeline.
