# Homepage — 2.5D concept

An isolated redesign study for the main Tamasrazim homepage.

This is the homepage direction first. It is not the Collastation artwork and it does not use Tamanna's photo or any personal portrait.

## Direction

- Keep the identity monochrome, typographic, and animation-first.
- Make the person and the actual work clear before introducing visual effects.
- Use a restrained 2.5D hero object: flat typographic slices, separate depth planes, parallax, and soft light.
- Keep the visual system sharp and spacious rather than turning the page into a dashboard.
- Let project work carry the visual weight below the hero.
- Preserve honest project states and existing public project routes.

## What 2.5D means here

The hero sculpture is built from flat HTML/CSS layers. Each layer has a small, controlled offset and independent movement. Perspective and parallax provide depth cues, but the scene has no 3D model, WebGL renderer, Three.js dependency, or canvas renderer.

The scene is decorative. The page remains readable and complete without it.

## Page structure

1. **Hero** — name, public role, short introduction, two clear entry points, and the layered T mark.
2. **Work** — selected projects with their real status and direct project-page links.
3. **About** — a concise introduction and the actual areas of focus.
4. **Approach** — build, experiment, and test.
5. **Elsewhere** — existing public profile links.
6. **Contact** — direct email with a working copy action.

## Files

- `index.html` — standalone homepage concept.
- `scene.css` — complete layout, responsive rules, and 2.5D composition.
- `scene.js` — pointer/scroll parallax, navigation, reveal behavior, and email copy.

## Constraints

- No personal photo or generated portrait.
- No Collastation artwork, face reconstruction, or Tamanna-specific material.
- No neon colors, cartoon graphics, decorative emojis, fake status readouts, or filler labels such as `FIELD / 001`.
- No WebGL, Three.js, external runtime libraries, backend, or build step.
- Keep the existing homepage and its identity-card/hidden-origin implementation unchanged until this concept is reviewed.
- Keep keyboard navigation, visible focus, responsive layouts, and reduced-motion support.

## Review checklist

- [ ] The hero reads as a layered 2.5D composition, not a 3D model.
- [ ] The name and public role are immediately clear.
- [ ] The work cards use accurate copy and existing routes.
- [ ] Mobile navigation works with keyboard and touch.
- [ ] Pointer movement is subtle and never required.
- [ ] Scroll effects pause when the scene is offscreen or the tab is hidden.
- [ ] Reduced-motion mode presents a stable composition.
- [ ] No horizontal overflow at 320 px.
- [ ] The original live homepage remains untouched until approval.
