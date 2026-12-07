# Local Three.js → WebM renderer

This tool builds the homepage hero environment in Three.js, renders deterministic frames in headless Chromium, and encodes WebM plus an MP4 fallback. It is not imported by the public homepage.

## Requirements

Direct dependency licenses are documented in [`LICENSES/THIRD-PARTY-NOTICES.md`](../../../LICENSES/THIRD-PARTY-NOTICES.md). The public page does not load either npm dependency.


- Node.js 22 or newer.
- FFmpeg with the `libvpx-vp9` and `libx264` encoders.
- The Playwright Chromium browser.

## Install

From this directory:

```sh
npm install
npx playwright install chromium
```

## Render responsive media

```sh
npm run render:all
```

The tool renders one native 3840×2160 (4K UHD) master at 60 fps for 10 seconds, then derives a 900×1600 mobile video from a safe 750×1000 crop centered inside a near-black portrait canvas. The pad colour matches the Three.js scene background (#050605), so the letterbox area blends into the composition. This avoids rendering the Three.js scene twice and guarantees identical frame timing across both layouts.

You can override the master size and timing:

```sh
node render.mjs --layout desktop --width 3840 --height 2160 --mobile-width 900 --mobile-height 1600 --fps 60 --seconds 10
```

Outputs are written to:

`../assets/media/home-hero/`

The pipeline produces desktop and mobile WebM/VP9 files, MP4/H.264 fallbacks, matching PNG posters, and one JSON verification manifest per layout. The final WebM/MP4 files and PNG posters are committed alongside the prototype.

## Scene contract

- The scene is created once in `scene.js`.
- `window.renderFrame(frameIndex, totalFrames)` computes every animated property from the frame index. The fixed FPS, duration, dimensions, and layout are supplied by the render job.
- There is no wall-clock animation loop and no dependence on the previous frame.
- The same frame index and render settings produce the same scene state. The frame sequence samples one full period without duplicating the first frame at the end.
- Camera, object, and light animation use periodic functions for a continuous loop.
- The public page receives only encoded media and its poster; it never loads Three.js.

## Notes

The script streams each PNG frame directly to desktop WebM/VP9 and MP4/H.264 encoders. It then derives the mobile WebM/MP4 variants and poster from the desktop master, avoiding a second software-3D pass and keeping the same motion timing. It also writes the desktop opening frame as a poster, then derives the mobile poster from the same portrait crop used by the mobile videos. Chromium uses its SwiftShader WebGL implementation so the render does not depend on an interactive desktop session.

Before promoting the video, inspect the desktop and mobile posters, verify the loop in a player, and check the JSON manifests and encoded durations. Rendering performance depends on the local CPU, browser, and FFmpeg build.

## Current scene

The hero is an architectural T monolith: twenty-three animated extruded plates with graphite-to-silver material variation, measured frame rails, low-contrast floor geometry, and a controlled moving light pass. The mark sits slightly right of center in the master; the mobile variant uses a vertical crop centered around the mark. The animation is deliberately slow so the HTML text remains the primary message.
