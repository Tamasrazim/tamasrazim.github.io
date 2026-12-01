# BNC Botanical Motion

A typed, deterministic Canvas 2D animation layer shared by the BNC AgroCare landing page, product catalogue, and invoice workspace.

## Build

Run from `projects/bncagrocare/`:

```sh
tsc -p motion/tsconfig.json
```

The build writes `assets/botanical-motion.js`. There are no runtime dependencies.

## Scenes

- `data-bnc-botanical="canopy"` — wide botanical canopy, field contours, soil and roots.
- `data-bnc-botanical="catalogue"` — denser botanical overlay for product discovery.
- `data-bnc-botanical="ledger"` — restrained branch-and-leaf layer for the invoice desk.

The renderer is seeded for stable geometry, adapts to element size and device pixel ratio, responds to pointer movement, pauses when hidden or outside the viewport, caps rendering at about 30 FPS, and respects `prefers-reduced-motion`.
