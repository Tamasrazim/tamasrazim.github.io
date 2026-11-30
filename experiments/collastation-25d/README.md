# Collastation — 2.5D Scene

A standalone, browser-native 2.5D presentation of the existing collastation artwork.

This is a layered 2D composition with controlled parallax and depth cues. It is **not** a 3D model, a face reconstruction, or a WebGL scene. The original artwork remains the visual source of truth.

## Goals

- Preserve the original collastation image and its recognizable subject.
- Build a restrained spatial environment around it using separate depth planes.
- Reuse the 425 mapped star coordinates already present in the main website identity card.
- Introduce pixel-field depth, distant and foreground particles, node illumination, and gentle parallax.
- Keep the composition monochrome and consistent with the Tamasrazim visual language.
- Make the experience responsive, keyboard-safe, reduced-motion-aware, and usable without pointer interaction.
- Keep the prototype isolated from the main homepage until its visual treatment is approved.

## Route and files

The prototype lives at:

`/experiments/collastation-25d/`

The route is self-contained and intended to be previewed independently. It does not replace the current About identity card or hidden-origin experience.

## Source artwork

The current homepage references the original artwork from the existing media CDN:

`https://d2ol7oe51mr4n9.cloudfront.net/user_3JjQ2WNhSz4pcpdIPCwGxVn24im/c66104b1-9186-461f-a3fe-01ac40a7bf8a.webp`

The prototype uses that same source URL. The source file is never modified or re-exported; visual presentation filters and blend modes are applied non-destructively by the browser, while the original asset bytes remain unchanged. The 425 mapped points also guide the pixel-field density so its brighter cells follow the established subject placement instead of a generic centered vignette.

The existing homepage contains 425 manually mapped star points over this artwork. Their normalized x/y positions and relative sizes are extracted into the prototype's local star map so those points remain aligned with the established composition.

## Scene architecture

The scene is built from independent 2D planes:

1. **Void** — deep black base, subtle vignette, and restrained pixel grid.
2. **Pixel field** — deterministic square cells with varied luminance and depth grouping.
3. **Far field** — small, low-contrast particles moving at the slowest parallax rate.
4. **Constellation map** — the existing 425 mapped points, with separate dim and bright-node behavior.
5. **Artwork plane** — the original image, kept intact and positioned as the dominant subject.
6. **Depth echo** — a few tightly aligned, low-opacity copies of the source image create a shallow extrusion cue. They must never become visibly displaced ghost portraits.
7. **Near field** — a sparse group of foreground particles with slightly stronger parallax.
8. **Lighting** — soft monochrome edge illumination and restrained local glints; no colored glow or decorative text.

The visual depth comes from relative movement, scale, contrast, blur, and occlusion—not from a fabricated 3D mesh. The current connector lines are inferred between nearby bright mapped nodes because the source map contains point coordinates, not an authored edge graph.

## Interaction

- Fine-pointer devices get a small, damped pointer response across the scene planes.
- The main artwork moves least; near particles move most.
- The scene does not rotate through large angles and never performs a 360-degree spin.
- Touch devices retain the complete static composition without requiring device-orientation permission.
- Reduced-motion mode uses a stable, fully rendered scene.
- The animation pauses when the document is hidden or the scene is outside the viewport.

## Performance constraints

- No framework, external rendering library, backend, or runtime dependency.
- Canvas work is bounded; device-pixel ratio is capped.
- Particle count is limited and scales down on narrow screens.
- Animation work is paused when hidden or off-screen.
- The still composition remains useful if JavaScript or canvas is unavailable.
- The source image has a normal fallback rendering path.

## Visual constraints

- Monochrome only.
- No neon, orange accent, glass panel, face reconstruction, generated clothing, or new facial detail.
- Do not add typography over the artwork.
- Keep the original subject and framing recognizable.
- Parallax must be subtle enough that the artwork feels anchored, not like a floating card.

## Validation checklist

- [ ] The source image loads and remains visually intact.
- [ ] All 425 coordinates are within the normalized 0–100% range.
- [ ] Mapped star points stay registered to the artwork at supported aspect ratios.
- [ ] Pointer parallax is subtle and smoothly damped.
- [ ] Touch and reduced-motion modes remain complete and usable.
- [ ] Animation pauses when hidden/off-screen.
- [ ] No console errors, horizontal overflow, or broken layout at 320 px width.
- [ ] Main homepage markup and its current identity-card behavior remain unchanged.
