# PYEE — Android port contract

This document defines the behaviour the native Kotlin version must preserve. The Android release should implement the game natively; do not put the browser edition inside a WebView.

## Game identity and scope

- Product: PYEE
- Genre: single-player physics puzzle / arcade
- Campaign: ten authored rooms, played in order
- Attempts: four per room
- Orientation: design for a 16:9 playfield; keep the layout responsive across phones, tablets and foldables.
- Distribution: Google Play Android App Bundle (AAB)
- Network: no gameplay network dependency

## Simulation contract

The logical world is 1100 × 620 units. Floor is y=530; positive y points downward.

| Constant | Value |
|---|---:|
| Fixed simulation tick | 1/120 second |
| Gravity | 700 world units/s² |
| Launch speed | 320 + power × 4.4 |
| Power range | 25–100 |
| Launch angle | 8–62 degrees |
| Attempts per room | 4 |
| Source position | character origin + (24, 10) |
| Target vertical baseline | floor − 75 |

Use a fixed-step accumulator. Rendering may interpolate, but game rules advance only in 1/120-second steps. Clamp long frame gaps and do not run an unbounded catch-up loop. Keep floating-point calculations and operation order consistent with core.js to minimise drift between browser and Kotlin implementations.

A projectile step applies local wind acceleration, then gravity, then updates velocity and position using the fixed time step. A target is hit only while descending and within the target ellipse. Moving targets, moving blocks and wind zones are deterministic functions of room data and simulation time.

## Input contract

- Pointer/touch drag maps to launch angle and power.
- Touch aiming must not be consumed by a scrolling parent.
- Sliders or equivalent native controls provide fine adjustment.
- Include a clearly reachable pause action.
- System back pauses rather than silently exiting a live round.
- Controls must respect cut-outs, gesture insets and minimum touch-target sizes.

## Progress and save contract

Persist locally only:
- save schema version
- highest unlocked room
- resume room
- campaign-complete flag
- campaign score
- best score
- per-room score record
- per-room star record
- sound setting

Validate values when loading. Unknown or malformed save versions should safely fall back to a new game without a crash. Keep a migration path if the save schema changes. Do not require sign-in or cloud sync for the first release.

## Room data

levels.js is the canonical ten-room definition. Port every room's target radius/position, movement amplitude/rate, wind-zone bounds and accelerations, and obstacle geometry/motion. Do not retune individual rooms during the port without updating the browser reference and tests.

## Android implementation requirements

- Kotlin native UI and Canvas/SurfaceView rendering; keep game state outside the view.
- Keep simulation, save model, input mapping, rendering and audio in separate components.
- Lifecycle-safe pause/resume; pause when the activity is backgrounded.
- Handle Android system back, edge-to-edge insets, display scaling and 60/90/120 Hz displays.
- Bundle all required art, fonts and sound locally. Do not fetch game assets at runtime.
- No Internet permission unless a future online feature explicitly needs it.
- Test low-memory recovery, process death, rotation, audio focus and interrupted gameplay.
- Use a signed Android App Bundle for Play submission.

## Google Play submission checklist

- Use target API 36 or newer for new app submissions as of 31 August 2026; re-check the policy immediately before upload.
- Complete the Play Console app-content declarations and IARC content-rating questionnaire accurately. Describe the game as cartoon bathroom humour; do not imply explicit anatomy or sexual content that is not present.
- Provide a public privacy-policy URL and an in-app privacy-policy link. Keep the Data safety form consistent with the actual SDKs and runtime behaviour.
- Provide an app icon, feature graphic, screenshots showing genuine gameplay, short and full descriptions, support contact, and release notes.
- Verify package name, app signing, version code/name, min/target SDK, 64-bit support and Android App Bundle output.
- Run internal tests first. If the Play developer account is a personal account created after 13 November 2023, Google Play currently requires a closed test with at least 12 testers opted in continuously for 14 days before applying for production access.
- Complete content rating, target-audience, ads, data safety and app-access declarations truthfully.
- Run a release-candidate test pass on real Android devices before production rollout.

This is a porting contract, not a claim that an Android binary has already been built or approved by Google Play.
