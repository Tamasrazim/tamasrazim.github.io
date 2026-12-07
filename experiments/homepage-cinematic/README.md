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
- Generated desktop and mobile PNG posters — full-resolution render references, not live-page downloads.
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

Render workflow #22 has completed and committed a native 4K UHD desktop master (3840 × 2160, 60 fps, 600 frames, 10 seconds) plus a 900 × 1600 mobile version derived from the same desktop frames. Both layouts include VP9 WebM and H.264 MP4 outputs, with matching PNG posters. The render job validates the codecs, dimensions, frame rate, frame count, and duration with FFprobe before committing the media. See the [successful render workflow](https://github.com/Tamasrazim/tamasrazim.github.io/actions/runs/47745687095).

## Review and validation

See [REVIEW-STATUS.md](./REVIEW-STATUS.md) for the verified render formats, browser coverage, remaining review items, and production-isolation status.

The browser check opens the page in Chromium at desktop and phone dimensions, then exercises twelve responsive widths from 320 px to 1920 px. It verifies compact SVG poster selection, desktop/mobile video and H.264 fallback playback, live source switching at the responsive breakpoint, Data Saver and unsupported-codec behavior, identity-card mouse/touch input, motion controls, mobile navigation, section tracking, reduced motion, and keyboard skip navigation. It also verifies that the full video is not downloaded until the hero enters the viewport. Browser run #151 passed the current playback, codec, and poster checks with zero console or local-asset request errors. Run #152 adds the offscreen lazy-load assertion. The root production site remains unchanged; the prototype can be previewed locally using the instructions above.

See [IDENTITY-CARD-REFERENCE.md](./IDENTITY-CARD-REFERENCE.md) for the source audit and implementation notes.
