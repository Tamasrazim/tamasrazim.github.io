# FRACTURE

FRACTURE is a standalone first-person browser game built around a 100-stage parkour, combat, and survival campaign.

## Run locally

Serve the repository from its root so the game can load its same-origin texture atlases:

```bash
python -m http.server 4173
```

Open:

```text
http://localhost:4173/projects/fracture/
```

The overview page links to the playable build at `FRACTURE.html`. The `play.html` route redirects to the same game. A browser with WebGL2 support is required.

## Game systems

- 100 seeded, deterministic stages with a smoother difficulty curve: the first stage teaches the core loop, then platform types and hazards are introduced progressively.
- Three ordered relay objectives per stage, followed by sentry clearance and an escape gate.
- First-person movement, sprinting, jumping, wall-kicks, gravity changes, moving platforms, timed bridges, collapsing slabs, launch pads, and environmental hazards.
- Security sentries with health, strafing movement, telegraphed shots, and temporary EMP disruption. The opening ten stages use two-hit sentries; later stages step up to three-hit targets.
- A finite 12-round magazine and reserve ammunition, two dash charges, and two EMP charges. Kills restore stability, ammunition, and a dash charge, helping aggressive play sustain itself.
- Suit stability, checkpoints, collectible shards, supply caches, three lives in Standard mode, and one life in Hardcore mode. Passive stability drain and incoming damage are tuned to leave more room to recover.
- A 100-stage selector, local campaign records, seven achievements, rank scoring, and a final campaign-completion state.
- Eight biome variations with distinct terrain palettes, distant ridgelines, trees, ground cover, fog, sky treatment, and ambient weather. The Three.js world layer also switches exponential distance fog and calibrated sky/ground/key/fill lighting for each biome, adding atmospheric depth without replacing the original sky renderer.

## Renderer

The game uses its own WebGL2 renderer. It is a real 3D perspective scene, not a CSS or canvas-isometric mock-up.

- Custom box and sphere geometry with a first-person camera and perspective projection.
- World-space triplanar material sampling, avoiding stretched UVs at geometry edges.
- A 4K vector-authored material atlas and a separate transparent surface-decals atlas. The browser scales uploads to the GPU limit and uses a smaller target on touch devices.
- Procedural material wear, panel seams, surface markings, emissive accents, and distance fog.
- Pulse-rifle tracers and hit / kill markers make shots easier to read; sentry destruction adds a particle burst and rewards.
- Animated biome skies and GPU-batched snow, ember, spore, and dust particles.
- Procedural landmarks, environmental props, animated hazards, weapon recoil, muzzle flash, impact particles, and EMP effects.
- Three.js hazard machinery now models timed laser decks with emitter posts and beams, moving hydraulic crushers with guide rails and impact heads, and pressure vents with animated warning / active plumes. These models consume the same deterministic hazard phases as gameplay and are batched by geometry family.
- Biome architecture is now built as instanced 3D scenery: industrial buildings have layered roofs and emissive glazing, towers and ruins get their own silhouettes, golden-field windmills rotate, and each biome's landmark family is modeled rather than silently skipped.
- Procedural Three.js terrain shelves replace flat block visuals with textured soil, rocky cutaways, scattered stones, biome grass, tree silhouettes, and distant mountain ridges. Shelf tops and cliff walls are instanced into two shared batches while still tracking moving, disappearing, and inverted-gravity platforms.
- Biome atmosphere now has calibrated exponential fog color/density and sky, ground, key, and fill-light balance, giving forest, desert, snow, volcanic, and industrial stages distinct depth and color response.
- Every stage now sits inside a continuous, deterministic biome landscape: a broad rolling valley floor with height variation, textured terrain, and a deep cutaway edge. Four instanced ground-detail families add biome-matched grass, fern and shrub cover, stones, rubble, dry scrub, ice crystals, and volcanic fragments without turning every prop into a separate draw call. The valley and its dressing stay at least 24 world units below the lowest route surface and are visual scenery only; they add no collider and do not bridge gaps or change parkour progression.
- The first-person service rifle uses machined receiver profiles, a vented handguard, optic glass, barrel and muzzle hardware, a removable magazine, textured polymer grip and stock, recoil, and reload motion.
- Three.js r187 also renders sentry drones and type-specific reinforced supply crates. The menu remains on the lightweight custom renderer until a stage starts.

Movement and collision still use the original deterministic platform data. Three.js r187 draws biome-specific terrain surfaces and scenery, the first-person rifle, sentries and supply crates on the same WebGL2 context and depth buffer. The world renderer rebinds its program, textures and depth state each frame before drawing to prevent state leakage between renderers. Three.js is loaded from a version-pinned jsDelivr module; an unavailable CDN leaves the original WebGL fallback playable. No account, backend or build step is required.

## Controls

### Desktop

| Action | Input |
| --- | --- |
| Move | W / A / S / D |
| Look | Mouse |
| Jump | Space |
| Sprint | Shift |
| Dash | E |
| EMP pulse | Q |
| Fire | Mouse click or F |
| Reload | R |
| Crouch / slide | Hold Ctrl or press C while moving |
| Pause / resume | Esc or P |
| Music | M |
| Debug overlay | F3 |

### Touch

Use the virtual joystick to move and drag the open play area to look around. The action pad provides jump, dash, EMP, crouch/slide, sprint, fire, reload, and full-screen controls. The pause control remains at the top edge. Compact touch screens prompt a landscape view so the controls and first-person view have enough room. The layout can be customized and saved on the device.

## Local data

Campaign progress, settings, achievements, and records are stored in browser local storage under `fracture1`. Touch-control size, opacity, and positions are stored separately under `fracture-touch-layout-v1`. Clearing browser storage removes that local progress.

## Browser smoke test

The Playwright smoke test checks the WebGL2 boot path, both texture atlases, Three.js r187 initialization, detailed rifle mesh count, terrain shelf generation and visibility, continuous landscape geometry, safe vertical clearance, dense biome ground dressing and instanced detail counts, terrain detail instances, industrial architecture and facade glazing, all eight biome and landscape rebuilds, matching 3D laser/crusher/vent hazard counts, sentry/crate model creation, the draw-call budget, WebGL error state, first-stage onboarding copy, crosshair rendering, sprint response, weapon fire and camera shake, pause/resume, all 100 stage-select entries, and launching a stage from the selector.

```bash
npm install --no-save playwright
npx playwright install chromium
python -m http.server 4173
```

In a second terminal:

```bash
node projects/fracture/tests/smoke.mjs
```

GitHub Actions runs this browser check when the FRACTURE project or its workflow changes.
