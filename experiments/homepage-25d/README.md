# Homepage — Cinematic 2.5D Redesign

An isolated redesign study for the main Tamasrazim homepage. The production homepage is not changed by this experiment.

## Current direction

The site stays monochrome, typographic, spacious, and animation-first. The hero direction is now a layered architectural/typographic environment built in Three.js and rendered to optimized video.

**Three.js creates the environment. The website plays the environment.** Visitors receive WebM/MP4 media and a still poster; the public page does not run a Three.js or WebGL scene.

Read the two source-of-truth design documents before changing the prototype:

- [Design direction](./DESIGN-DIRECTION.md) — visual identity, page composition, content, interaction, responsive rules, and review gates.
- [Motion pipeline](./MOTION-PIPELINE.md) — scene concept, loop storyboard, deterministic render contract, encoding, media assets, and playback behavior.

## Prototype files

- `index.html` — standalone homepage concept.
- `scene.css` — layout, typography, responsive rules, and existing CSS-based spatial study.
- `scene.js` — navigation, restrained interaction, reveal behavior, and email copy.

The current CSS-layered T mark is an early layout study, not the final hero scene. It can remain as a fallback while the rendered video is developed.

## Page structure

1. **Hero** — full name, Tamasrazim identity, public role, concise introduction, and two clear entry points.
2. **Work** — selected projects with meaningful previews, accurate status, and working project routes.
3. **About** — concise introduction and actual areas of focus.
4. **Approach** — build, experiment, and test.
5. **Elsewhere** — existing public profile links.
6. **Contact** — direct email with a working copy action.

## Constraints

- No personal photo, generated portrait, Collastation artwork, or Tamanna-specific material in this homepage redesign pass.
- No neon, cartoon graphics, decorative emojis, fake status readouts, random geometric clutter, or filler labels such as `FIELD / 001`.
- No Three.js, WebGL renderer, or heavy animation framework shipped to the public homepage.
- Keep the existing homepage and its identity-card/hidden-origin implementation unchanged until the redesign is reviewed.
- Preserve current project routes, accurate project states, keyboard navigation, visible focus, responsive layouts, and reduced-motion support.
- Keep the page readable and complete when video or JavaScript is unavailable.

## Review checklist

- [ ] The hero reads as a deliberate spatial environment, not a generic 3D animation.
- [ ] The name and public role are immediately clear.
- [ ] The work cards use accurate copy and existing routes.
- [ ] Video playback is optional and has a poster fallback.
- [ ] Mobile navigation works with keyboard and touch.
- [ ] Pointer movement is subtle and never required.
- [ ] Playback pauses when the scene is offscreen or the tab is hidden.
- [ ] Reduced-motion mode presents a stable composition.
- [ ] No horizontal overflow at 320 px.
- [ ] The original live homepage remains untouched until approval.
