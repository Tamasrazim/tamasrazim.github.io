# Tamasrazim Galaxy Journey

The main website is a continuous, scroll-driven flight through a procedural galaxy, built in TypeScript with Three.js.

## Development

Requires Node.js 22.12 or newer.

\`\`\`sh
npm install
npm run typecheck
npm run build
\`\`\`

The Vite build bundles Three.js into:

\`../../assets/js/site-journey.js\`

## Scene model

- A logarithmic four-arm spiral galaxy is generated from deterministic particle positions.
- A separate deep-space starfield, layered nebula sprites, procedural planetary surfaces, orbital systems and a central black hole build the environment.
- The camera follows a Catmull–Rom flight spline that spirals from the outer galaxy toward its core.
- Mouse wheel, trackpad, touch and keyboard input adjust continuous camera travel. They do not move the document vertically.
- Existing page chapters appear as the camera nears their corresponding positions in the galaxy.
- Project cards form a drag-enabled horizontal rail inside the Projects chapter.
- Planetary rotations, orbital motion, star twinkle, camera banking and velocity-based FOV changes provide motion.
- The scene pauses while the tab is hidden and respects reduced-motion preferences.
- If WebGL is unavailable, the content navigation remains usable with a CSS fallback.

The galaxy is deterministic and physically inspired rather than a scientific-scale simulation. Its spiral distribution, orbital motion and camera route are mathematical constructions for the experience.
