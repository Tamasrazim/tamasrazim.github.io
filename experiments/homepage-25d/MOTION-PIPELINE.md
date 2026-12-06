# Three.js → WebM — Hero Motion Plan

Status: first implementation complete; visual review pending  
Parent direction: [DESIGN-DIRECTION.md](./DESIGN-DIRECTION.md)

## Purpose

Create one signature monochrome hero environment in Three.js, render it as a deterministic video, and play that video on the website. The public site should not ask visitors' GPUs to render the scene.

## Scene concept: the layered mark

A large, architectural layered T typographic structure sits in a deep black void. Its body is made from many thin, precisely aligned planes with small depth offsets. The surfaces are matte graphite; the edges catch controlled white light. The object should feel engineered and physical.

The scene must not become a random collection of 3D objects. Every plane should belong to the same construction and help reveal the T mark.

### Materials and lighting

- Matte black and graphite surfaces with subtle roughness.
- Thin silver/white edge highlights.
- One principal soft light and one restrained rim light.
- Deep blacks with enough separation to preserve the object's silhouette.
- No neon, saturated colors, bloom-heavy glow, starfield, or random particle layer.
- Avoid mirror-like reflections that make the scene look like a generic product render.

### Camera and movement

- Establish a strong three-quarter view with clear depth between the slices.
- Move the camera slowly along a short, controlled path.
- Let one narrow light sweep reveal the stacked planes.
- Keep the main structure readable throughout the shot.
- Return to the exact opening camera/light state for a clean loop.
- No fast spins, sudden zooms, aggressive camera shake, or excessive motion blur.

## Loop storyboard

Proposed first pass: 10 seconds at 30 fps (300 frames). Final duration may change after the first render.

| Time | Visual event |
| --- | --- |
| 0–2 s | The object is barely visible; a narrow edge light begins to reveal its outline. |
| 2–4 s | The stacked planes separate visually as the camera eases into the three-quarter view. |
| 4–7 s | A controlled light pass travels across the structure and exposes its depth. |
| 7–9 s | The camera eases back toward its opening position; the light recedes. |
| 9–10 s | The final sample eases through the opening angle; periodic motion continues directly into frame zero without a duplicated endpoint. |

Sample the periodic motion at frameIndex / totalFrames. Do not duplicate the opening frame as the final frame: the transition from the last sample back to frame zero must be one ordinary frame-sized step. Camera, object transforms, materials, and light state must all be periodic over the same duration.

## Deterministic render contract

The scene exposes this deterministic render contract:

`window.renderFrame(frameIndex, totalFrames)`

The render job fixes FPS, duration, resolution, and layout. Every animated property is derived from the frame index; wall-clock time is never used.

Requirements:

- No frame depends on the previous frame.
- Render the same frame index twice and get the same pixels.
- Keep resolution, frame rate, duration, and decoded frame count explicit in the manifests.
- Validate the first, middle, and last frames before encoding.

## Encoding path

Preferred production path:

1. Render the Three.js scene once at a fixed frame rate into a deterministic capture stream.
2. Encode the master frame stream directly to desktop WebM/VP9 and MP4/H.264.
3. Derive the mobile WebM/MP4 variants from a portrait crop around the master T mark; do not run a second 3D render.
4. Export the desktop poster from the opening frame and derive the mobile poster from the same crop.
5. Verify codecs, decoded frame counts, duration, loop timing, dimensions, and file sizes for all outputs.

A browser `MediaRecorder` capture is useful for quick previews, but it should not be assumed to provide frame-perfect timing for the final master. The final encode must be checked for dropped/duplicated frames and variable frame timing.

## Planned website assets

Create these only after the first approved scene render:

- `assets/media/home-hero/hero-desktop.webm`
- `assets/media/home-hero/hero-desktop.mp4`
- `assets/media/home-hero/hero-mobile.webm`
- `assets/media/home-hero/hero-mobile.mp4`
- `assets/media/home-hero/hero-poster-desktop.png`
- `assets/media/home-hero/hero-poster-mobile.png`

Use the actual file budget after testing visual quality and browser decode. Keep the video short, grayscale, and low in unnecessary motion so compression does not destroy the subtle surfaces.

## Website playback contract

Example structure:

```html
<video
  class="hero-video"
  muted
  loop
  playsinline
  preload="none"
  poster="/assets/media/home-hero/hero-poster-desktop.png"
  aria-hidden="true"
></video>

The site script selects the desktop or mobile file and checks WebM/MP4 codec support before setting the video source.
```

Implementation requirements:

- Do not add a visible player UI to the decorative hero video.
- Overlay text and navigation as semantic HTML, not baked into the video.
- Pause video outside the viewport and when the page is hidden.
- Disable autoplay and use the poster for reduced-motion preferences.
- Keep a poster fallback if video loading or decoding fails.
- Do not load Three.js on the public homepage.
- Keep contrast behind text stable even as the video moves.

## Validation checklist

- [ ] Scene output is deterministic for the same frame index.
- [ ] First and last frames form a seamless loop.
- [ ] No missing, duplicated, or blended frames.
- [ ] Desktop and mobile crops preserve the object's silhouette.
- [ ] WebM and MP4 play in supported browsers.
- [ ] Poster is visible before the video is ready and when motion is reduced.
- [ ] Playback pauses offscreen and when the tab is hidden.
- [ ] Video does not cover text, links, focus rings, or pointer targets.
- [ ] The hero remains visually complete without video.
