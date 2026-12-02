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
- Eight biome variations with procedural scenery, sky treatment, fog, and ambient weather.

## Renderer

The game uses its own WebGL2 renderer. It is a real 3D perspective scene, not a CSS or canvas-isometric mock-up.

- Custom box and sphere geometry with a first-person camera and perspective projection.
- World-space triplanar material sampling, avoiding stretched UVs at geometry edges.
- A 4K vector-authored material atlas and a separate transparent surface-decals atlas. The browser scales uploads to the GPU limit and uses a smaller target on touch devices.
- Procedural material wear, panel seams, surface markings, emissive accents, and distance fog.
- Pulse-rifle tracers and hit / kill markers make shots easier to read; sentry destruction adds a particle burst and rewards.
- Animated biome skies and GPU-batched snow, ember, spore, and dust particles.
- Procedural landmarks, environmental props, animated hazards, weapon recoil, muzzle flash, impact particles, and EMP effects.
- A lightweight 3D menu scene keeps the intro and menu responsive without rendering the full campaign environment behind the overlays.
- Three.js r187 models: a detailed first-person pulse rifle, hovering armoured sentry drones, and type-specific reinforced supply crates.

The world geometry, materials, level generation and physics remain in the custom WebGL2 renderer. The weapon, sentry drones and supply crates are rendered by Three.js r187 on the same WebGL2 context and depth buffer, so they are occluded by the world rather than placed on a separate overlay canvas. Three.js is loaded from a version-pinned jsDelivr module; an unavailable CDN leaves the original WebGL weapon/sentry fallback playable. No account, backend or build step is required.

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

The Playwright smoke test checks the WebGL2 boot path, both texture atlases, Three.js r187 initialization, rifle/sentry/crate model creation, first-stage onboarding copy, crosshair rendering, sprint response, weapon fire and camera shake, pause/resume, all 100 stage-select entries, and launching a stage from the selector.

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
