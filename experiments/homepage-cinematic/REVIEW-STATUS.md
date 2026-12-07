# Cinematic Homepage — Review Status

**Status:** isolated prototype — native 4K / 60 FPS media regeneration  
**Branch:** `design/tamasrazim-cinematic-homepage`  
**Last verified:** 7 December 2026

## Production boundary

This work lives under `experiments/homepage-cinematic/`. The production homepage and its shared identity-card implementation remain unchanged on `main`. No merge, deployment, or production cutover has been performed.

The constellation/ASCII portrait and hidden-origin/secret-footer treatment are intentionally separate review items. The prototype's About section is currently text-led.

## Homepage implementation

The page includes:

- A monochrome, fixed-header layout with Work, About, Approach, Elsewhere, Licences, and Contact navigation.
- A Three.js architectural T sculpture, assembled from 23 extruded layers with periodic frame-index animation and a moving light sweep.
- Fourteen selected project presentations, with their existing project-page routes.
- Text-led About and Approach sections, public profiles, direct email contact, and the TRILYVA footer shortcut.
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

The final committed media was checked in Chromium by **browser run #107**, which passed. The successful browser run recorded zero console errors and uploaded the desktop/mobile section screenshots and smoke-test evidence as a [GitHub Actions artifact](https://github.com/Tamasrazim/tamasrazim.github.io/actions/runs/47744947759/artifacts/16027421843) (available until 14 December 2026).

The previous render was Full HD. A fresh 4K / 60 FPS render is now required; the media table above describes the new target, not a completed export.

## Human review still required

Automated tests do not replace a visual review on real devices. After the 4K render and browser checks pass, review:

1. Desktop and phone appearance at normal browser zoom, including short and tall screens.
2. The 10-second loop seam and perceived motion on real hardware.
3. Whether the T sculpture, hero copy, and project-gallery previews have the right visual weight.
4. Whether the postponed original identity card and secret-footer experience should return to the About section or remain separate.

## Local preview

From the repository root on Windows:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000/experiments/homepage-cinematic/`.

The prototype remains isolated until its visual review and any remaining changes are approved.
