# PYEE

A single-player physics arcade game. Pull back from a fully clothed cartoon character, launch a golden stream, work around bathroom obstacles and clear ten rooms.

## Release direction

The browser version is the gameplay reference. The planned Android edition will be a native Kotlin game, not a WebView wrapper. The simulation and room definitions are separate from browser rendering so their behaviour can be reproduced in Kotlin.

## Current game scope

- Ten authored rooms with a deliberate difficulty curve.
- Four attempts per room.
- Fixed 120 Hz simulation tick.
- Aim angle and launch power controls.
- Moving targets, moving barriers and overlapping crosswind zones.
- One-, two- and three-star room results.
- Local campaign progress, score records and sound preference.
- Pause, resume, restart and campaign continuation.
- Procedural sound effects; no external audio files.
- No account, multiplayer, ads or online leaderboard.

## Installable web build

PYEE can be installed as an offline-capable Progressive Web App for browser playtesting.

- `manifest.webmanifest`: standalone app identity and landscape preference.
- `icon-192.png` and `icon-512.png`: raster install icons required by Chromium; the 512px version is maskable.
- `icon.svg`: scalable fallback icon.
- `sw.js`: scoped application-shell cache with network-first navigation and offline fallback.
- `pwa.js`: service-worker registration, connection indicator and Android install prompt.
- First visit requires internet so the game shell can be cached. Google Fonts are optional and fall back to system fonts offline.
- Android Chrome shows an install button when its install prompt is available. On iPhone/iPad, open the page in Safari, tap Share, then Add to Home Screen.

The PWA is a web playtesting/release format. It is not an Android App Bundle and does not replace the native Kotlin Play Store build.

## Development

Open index.html through a local static HTTP server. The project has no build step and no runtime dependency beyond the browser APIs.

Run the deterministic game-core tests:

    node projects/pyee/tests/core.test.cjs
    node projects/pyee/tests/browser-smoke.cjs
    node projects/pyee/tests/pwa.test.cjs
    node --check projects/pyee/game.js
    node --check projects/pyee/core.js
    node --check projects/pyee/levels.js

## Files

- core.js: pure simulation, scoring, save validation and campaign progression functions.
- levels.js: ten-room data.
- game.js: browser controls, persistence, audio and Canvas renderer.
- tests/core.test.cjs: rules and deterministic-simulation tests.
- tests/browser-smoke.cjs: DOM/canvas runtime smoke test for menu, controls, pause and local save.
- ANDROID_PORT.md: native implementation contract and Play release checklist.
- STORE_LISTING.md: store copy and asset checklist.
- QA_CHECKLIST.md: release-candidate test plan.
- PLAY_CONSOLE_CHECKLIST.md: Play submission and policy checklist.
- privacy/index.html: hosted privacy policy.

## Installable web build

PYEE is also distributed as an installable, offline-capable PWA for browser playtesting.

- manifest.webmanifest: install identity, standalone display and landscape preference.
- icon.svg: standalone/maskable application icon.
- sw.js: versioned application-shell cache and offline navigation fallback.
- pwa.js: service-worker registration, connection state and browser install prompt.
- First visit requires a network connection so the game shell can be cached. Google Fonts are optional and fall back to system fonts offline.
- Android Chrome exposes an install action when its installability criteria are met. iOS users can use Safari Share → Add to Home Screen.

The PWA is a testing/distribution format for the web build. It is not an Android App Bundle and does not replace the native Kotlin Play Store release.

The browser renderer is not the source of truth for physics. Port gameplay rules from core.js and room definitions from levels.js, then build native rendering and input around that contract.
