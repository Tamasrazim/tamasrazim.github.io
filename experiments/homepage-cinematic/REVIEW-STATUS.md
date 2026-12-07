# Cinematic Homepage — Review Status

**Status:** isolated prototype — native 4K / 60 FPS media committed; responsive, touch, identity-card, and reduced-motion browser checks passed  
**Branch:** `design/tamasrazim-cinematic-homepage`  
**Last verified:** 7 December 2026

## Production boundary

This work lives under `experiments/homepage-cinematic/`. The production homepage and its shared identity-card implementation remain unchanged on `main`. No merge, deployment, or production cutover has been performed.

The prototype About section now includes a rebuilt monochrome identity card. Its constellation is a local SVG made from 425 stars and 47 subtle connections; no raster portrait or external image service is loaded. The production card and its shared CSS remain unchanged.

## Homepage implementation

The page includes:

- A monochrome, fixed-header layout with Work, About, Approach, Elsewhere, Licences, and Contact navigation.
- A Three.js architectural T sculpture, assembled from 23 extruded layers with periodic frame-index animation and a moving light sweep.
- Fourteen selected project presentations, with their existing project-page routes.
- About and Approach sections, a local vector identity card, public profiles, direct email contact, and the TRILYVA footer shortcut.
- Responsive desktop/mobile composition, a fixed-header scroll-progress line, active-section navigation, and a bottom-of-page Contact state.
- Reduced-motion and data-saving support, manual hero pause/resume, mobile navigation, keyboard skip navigation, and visible focus styling.

## Rendered hero media

The renderer builds one desktop master sequence and derives the mobile sequence from the same frames.

| Output | Desktop | Mobile |
| --- | ---: | ---: |
| Resolution | 3840 × 2160 (4K UHD) | 900 × 1600 |
| Frame rate | 60 fps | 60 fps |
| Duration | 10 seconds | 10 seconds |
| Decoded frames | 600 | 600 |
| WebM | VP9 | VP9 |
| MP4 fallback | H.264 | H.264 |
| Poster | 3840 × 2160 PNG | 900 × 1600 PNG |

The mobile variant is derived from the 4K desktop master using a 1620 × 2160 source crop and a 750 × 1000 content area, padded to 900 × 1600 with the scene's near-black background colour (#050605). It does not run a second Three.js render.

The JSON manifests in `assets/media/home-hero/` record the actual codec, dimensions, frame rate, decoded frame count, duration, crop, and output file sizes. The render job verifies these values with FFprobe before committing the generated assets.

## Automated checks

The browser test uses headless Chromium with SwiftShader and checks:

- Desktop at 1440 × 960 and mobile at 390 × 844, plus a responsive layout matrix at 320, 360, 375, 680, 681, 768, 820, 1024, 1040, 1041, 1280, and 1920 CSS pixels wide.
- Responsive checks verify document/body overflow, mobile-menu breakpoint behavior, visible hero content, project-grid sizing, and header element collisions. Additional screenshots are captured at 320, 768, 1024, and 1920 pixels.
- Correct media source/poster selection, video metadata and playback, codec support, and no horizontal overflow.
- Hero pause/resume and mobile menu open/close behavior.
- Reduced-motion behavior: the decorative video remains paused and hidden.
- Keyboard access: the first Tab reveals the Skip to content link, with a visible focus outline and working `#main` target.
- Scroll progress and active navigation states, including Contact when the visitor reaches the bottom of the page.
- Browser console and local asset request errors.

The expanded checks passed in **browser run #120**. In addition to the desktop and phone walkthroughs, Chromium verified twelve viewport widths from 320 px through 1920 px, including the mobile-menu breakpoint, project-grid sizing, header collisions, and horizontal overflow. The run completed with zero browser console or local-asset request errors.

The run uploaded the desktop/mobile section screenshots and responsive samples at 320, 768, 1024, and 1920 px as a [GitHub Actions artifact](https://github.com/Tamasrazim/tamasrazim.github.io/actions/runs/47747144138/artifacts/16027464485) (available until 14 December 2026).

The About identity card was then added as a separate local vector component and checked by **browser run #125**. Chromium loaded the SVG at its expected 1000 × 1000 intrinsic size on desktop and phone, verified the live name text, and captured both card views. The same run repeated all twelve responsive widths, reduced-motion checks, and keyboard skip navigation; it passed with zero browser console or local asset request errors. Its [desktop/mobile browser screenshots and identity-card captures](https://github.com/Tamasrazim/tamasrazim.github.io/actions/runs/47750810067/artifacts/16028789840) are available until 14 December 2026.

The 4K / 60 FPS export completed successfully in **render workflow #22** and committed the generated desktop and mobile media to this redesign branch. The job rendered 600 deterministic frames at 60 fps, encoded VP9 WebM and H.264 MP4 variants, derived the phone crop from the same desktop sequence, and validated the outputs with FFprobe before committing. I also decoded both WebM files locally with FFprobe: desktop and mobile each contain exactly 600 frames at 60 fps. The MP4 files independently report 10.000 seconds and 600 frames. The [render workflow and output artifact](https://github.com/Tamasrazim/tamasrazim.github.io/actions/runs/47745687095) are available for review.

## Latest browser verification

**Browser run #133** passed against the rendered 4K media. It verified desktop and mobile video selection/playback, all twelve responsive widths, the desktop mouse tilt and touch-input guard on the identity card, reduced-motion behavior, keyboard skip navigation, section tracking, mobile navigation, and zero browser-console or local-asset request errors. The [desktop/mobile and responsive screenshots](https://github.com/Tamasrazim/tamasrazim.github.io/actions/runs/47751874259/artifacts/16029873262) are available until 14 December 2026.

The touch test now checks `navigator.maxTouchPoints` and dispatches a touch-typed pointer event rather than assuming every hybrid or emulated phone has a coarse primary pointer. The card tilt handler only accepts mouse pointer events.

## Human review still required

Automated tests do not replace a visual review on real devices. Before merge or deployment, review:

1. Desktop and phone appearance at normal browser zoom, including short and tall screens.
2. The 10-second loop seam and perceived motion on real hardware.
3. Whether the T sculpture, hero copy, and project-gallery previews have the right visual weight.
4. The vector identity card's visual balance and readability at normal desktop and phone sizes.

## Local preview

From the repository root on Windows:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000/experiments/homepage-cinematic/`.

The prototype remains isolated until its visual review and any remaining changes are approved.
