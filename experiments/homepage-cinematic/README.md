# Tamasrazim — Cinematic Homepage

A complete, isolated redesign prototype for the Tamasrazim homepage.

**Local preview route when serving the repository root:**  
`/experiments/homepage-cinematic/`

The live root homepage is not changed by this experiment.

## Direction

A monochrome architectural environment gives the homepage a distinct visual identity. It is built in Three.js, rendered offline to WebM/MP4, and played as ordinary video by the website. Visitors do not initialize a Three.js scene or WebGL renderer.

The page keeps the name, role, all twelve projects selected on the current homepage, plus TrSS and Vectyz, about, approach, public profiles, and contact information visible and usable even when video playback is unavailable.

Read [the design direction](../homepage-25d/DESIGN-DIRECTION.md) and [the motion pipeline](../homepage-25d/MOTION-PIPELINE.md) for the full creative and technical constraints.

## Project layout

- `index.html` — semantic homepage prototype.
- `site.css` — responsive monochrome layout and visual system.
- `site.js` — navigation, reveal, video lifecycle, project tilt, and contact-copy behavior.
- `assets/media/home-hero/hero-poster.svg` — desktop first-paint fallback before video generation.
- `assets/media/home-hero/hero-poster-mobile.svg` — portrait fallback for narrow screens before video generation.
- Generated desktop and mobile PNG posters — matching poster frames from the Three.js render.
- `render/` — local Three.js scene and deterministic frame-to-video export tool.
- `render/README.md` — render setup and commands.

## Run the page

From the repository root on Windows, open PowerShell and run:

```powershell
python -m http.server 8000
```

Then open:

`http://localhost:8000/experiments/homepage-cinematic/`

The hero poster works before the video assets exist. After rendering, the page automatically uses the generated media paths:

- `assets/media/home-hero/hero-desktop.webm`
- `assets/media/home-hero/hero-desktop.mp4`
- `assets/media/home-hero/hero-mobile.webm`
- `assets/media/home-hero/hero-mobile.mp4`

## Render the hero

The automated GitHub Actions job **Render Cinematic Homepage Hero** builds the desktop and mobile media. Locally, see [render/README.md](./render/README.md) for the exact commands and requirements. The renderer is a separate local tool; Three.js and Playwright are not loaded by the public page.

## Identity card

The About section now includes a rebuilt monochrome identity card. Its local SVG contains 425 star points, including 39 brighter anchors, joined by 47 restrained lines. The point positions are reconstructed from the existing public card's star field; the prototype does not load the original raster portrait or call an external image host. The card keeps its name and online-handle information as real, selectable text and respects reduced-motion preferences. The production homepage remains unchanged.

## Content and compatibility

All project cards point to existing project pages. Work states are stated conservatively. The page uses the established Unbounded and JetBrains Mono typography direction, preserves the monochrome identity, and keeps navigation, reduced motion, and mobile layouts functional. Video source selection is performed by a small script so desktop/mobile crops and WebM/MP4 codec fallbacks remain reliable.

## Hero render target

The current CI export is targeting a native 4K UHD desktop master (3840 × 2160) with 600 decoded frames at 60 fps over 10 seconds. Until render workflow #22 completes its FFprobe checks and commits the outputs, the previously generated Full HD media remains in place. The mobile video is derived from the same 4K master, not rendered as a second scene.

## Review and validation

See [REVIEW-STATUS.md](./REVIEW-STATUS.md) for the verified render formats, browser coverage, remaining review items, and production-isolation status.

The browser check opens the page in Chromium at desktop and phone dimensions, then exercises twelve responsive widths from 320 px to 1920 px. It verifies the actual media source and metadata, horizontal overflow, project-grid sizing, header collisions, the vector identity card's SVG loading and name text, motion controls, mobile menu, section tracking, reduced-motion behavior, and keyboard skip navigation. Browser run #125 passed with zero console or local-asset request errors and captured the identity card on desktop and phone. Viewport screenshots are uploaded as a short-lived workflow artifact. The root production site remains unchanged; the prototype can be previewed locally using the instructions above.

See [IDENTITY-CARD-REFERENCE.md](./IDENTITY-CARD-REFERENCE.md) for the source audit and implementation notes.
