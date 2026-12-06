# Tamasrazim — Cinematic Homepage Direction

Status: design direction approved for exploration  
Scope: the personal homepage only  
Production homepage: unchanged until the new version is reviewed

## Creative direction

Build a monochrome digital environment that feels like entering a carefully constructed space—not opening another developer portfolio template.

The visual identity stays black, white, graphite, and soft silver. The page should feel spatial and cinematic, but typography and actual project work remain the primary information. The environment supports the identity; it must never make the site difficult to read.

The working visual idea is a **layered typographic structure in a black architectural void**. A large T mark is assembled from offset, thin planes with real depth, precise edges, and controlled white light. It should feel like a physical object photographed in a dark studio, not a collection of generic floating 3D shapes.

## Non-negotiable design rules

- Monochrome only: black, white, graphite, and restrained neutral grays.
- Keep the established Unbounded + JetBrains Mono typography direction.
- Use large, confident typography with generous space and readable body copy.
- Make the person, role, and selected work clear immediately.
- Keep the environment cinematic but quiet; no visual noise competing with the name.
- Use real project names, accurate project states, and working existing project routes.
- Keep the public title **Developer and technical experimenter**.
- Use animation with a purpose. Motion should reveal depth or guide attention.
- Allow a restrained cursor-following light in the hero on fine-pointer devices; it must remain CSS-only and never require pointer input.
- Give visitors an explicit pause/resume control for the looping hero video, in addition to honoring reduced-motion and data-saving preferences.
- Maintain a clean static state when video, JavaScript, or motion is unavailable.

## Avoid

- Generic floating spheres, random geometric clutter, neon, colorful gradients, cartoon graphics, or decorative emojis.
- Fake interface readouts, coordinates, rotation counters, or filler labels such as `FIELD / 001`.
- Over-designed HUD elements, excessive glass panels, and dashboard-like layouts.
- A continuously running client-side 3D scene.
- A public portrait or personal-photo treatment in the hero.
- Replacing project descriptions with vague marketing language.

## Rendering architecture

**Three.js creates the environment. The website plays the environment.**

1. Build and light the hero scene in a dedicated local Three.js render harness.
2. Render a deterministic, seamless animation with a fixed frame rate.
3. Encode the result as an optimized WebM master. Keep an MP4 fallback and a still poster.
4. Deliver the video through a normal HTML `<video>` element.
5. Use CSS and small JavaScript interactions for text, cursor response, transitions, and playback lifecycle.

Three.js is a production tool, not a visitor-side dependency. No WebGL scene should be initialized on the public homepage.

## Homepage composition

### 1. Hero — the entrance

- Full-viewport, near-black composition with the rendered spatial environment as the visual anchor.
- On wide screens, let the sculptural form occupy the right/center area while the name and introduction remain readable on the left.
- On narrow screens, recompose the text and use a mobile crop/video variant or the static poster.
- Show the full name **Robiul Rumman Razim**, the online identity **Tamasrazim**, and the public role.
- Keep the introduction short and factual: software, games, creative tools, and technical experiments.
- Two clear actions: selected work and about.
- Navigation remains compact and usable; no decorative instrument-panel treatment.

### 2. Selected work

- The work section must feel like a gallery of actual projects, not a stack of generic UI cards.
- Give the most important projects larger visual space and meaningful previews.
- Use restrained image/video previews made from real project material where available.
- Keep project name, type, status, short description, and route visible.
- Preserve access to all currently selected projects through the project index.
- Do not label unfinished work as released.

Initial visual priority to evaluate: TRILYVA, BNC AgroCare, NEO, TrSS, KYNESTRA, and Vectyz. This is a visual priority only; it does not remove or de-rank the rest of the project directory.

### 3. About

- A direct introduction to Robiul Rumman Razim / Tamasrazim.
- Explain the range of work without inflating experience or credentials.
- Keep the existing production identity-card and hidden-origin implementation untouched during this design pass. The new prototype uses a text-led About section; the constellation/ASCII portrait and secret-footer treatment remain postponed for separate review.

### 4. Approach

Retain the practical three-part approach: build, experiment, test. Present it as an editorial sequence, not a dashboard.

### 5. Elsewhere and contact

Keep the existing public profile destinations and direct email route. Use simple typography and clear interaction states.

### 6. Footer

Keep the footer quiet and functional. The separate ASCII/dot-matrix artwork is postponed; it is not part of this homepage design pass.

## Motion and interaction

- The hero video provides the primary movement.
- A very subtle CSS pointer response may shift a light/overlay layer, but must not distort the text or make the video feel like a mouse-controlled game.
- Scroll transitions should be short and restrained.
- Project previews may use a slight depth response on fine-pointer devices only.
- Pause video when it leaves the viewport or the browser tab is hidden.
- Respect `prefers-reduced-motion`; use the poster instead of autoplay.
- Touch devices must not depend on pointer parallax.

## Responsive and performance requirements

- Use a desktop video and a separately composed mobile version when the crop requires it.
- Provide a high-quality poster image so the first paint never depends on video decoding.
- Use muted, autoplay, loop, and playsinline only where allowed by the browser.
- Start playback only when the hero is visible; pause it when hidden.
- Keep the page useful when autoplay is blocked, data saving is active, or video decoding fails.
- Lazy-load below-the-fold project media.
- Do not load Three.js, a 3D engine, or a large animation framework on the public page.

## Content and compatibility to preserve

- Existing public routes for Work, About, Approach, Elsewhere, Licences, and Contact.
- Existing project URLs and honest project states.
- Search metadata, canonical URL, Open Graph metadata, JSON-LD, analytics, and sitemap compatibility.
- Keyboard navigation, visible focus, semantic headings, contrast, and reduced-motion behavior.
- The current live homepage remains unchanged until the replacement is reviewed and explicitly promoted.

## Review gates

- [ ] Hero communicates the name and role without requiring motion.
- [ ] The visual reads as a deliberate architectural/typographic environment, not a generic 3D animation.
- [ ] The first screen has a clear hierarchy and an obvious path to the work.
- [ ] Project previews use real work and accurate states.
- [ ] The site remains readable with the video disabled.
- [ ] Desktop, tablet, and narrow mobile compositions are intentional.
- [ ] Reduced-motion and autoplay-blocked states are complete.
- [ ] No horizontal overflow at 320 px.
- [ ] Existing links, metadata, and validation checks remain intact.
- [ ] No changes reach the production homepage before visual approval.
