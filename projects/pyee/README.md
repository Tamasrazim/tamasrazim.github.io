# PYEE

PYEE is a single-player 3D physics arcade game. Walk around ten increasingly chaotic bathrooms, aim with your mouse and land the stream in the toilet.

## Gameplay

- Real-time 3D rendering with Three.js 0.187.0 and WebGL.
- Third-person follow camera; press V to switch to first-person.
- WASD movement, Shift sprint, pointer-locked mouse look and hold-to-spray.
- Touch devices get a movement joystick, drag-to-look and the spray button.
- Ten authored bathrooms with moving toilets, sliding barriers, rotating fans, shower steam, swaying curtains and dynamic wind zones.
- Four attempts per room, campaign score, room records and stars.
- Pause, resume, restart, campaign continuation and procedural sound.
- No accounts, multiplayer, ads or online leaderboard.

## Offline install

The web edition can be installed as a PWA. On Android Chrome, use Install App when available. On iPhone/iPad, use Safari Share → Add to Home Screen. The first visit must be online; its service worker caches the game and the pinned Three.js module/core dependency for later offline launches.

The PWA is not an Android App Bundle. The planned Play Store version remains a native Kotlin game, not a WebView wrapper.

## Development

Serve this folder through a local HTTP server. Run:

    node projects/pyee/tests/core.test.cjs
    node projects/pyee/tests/scene-core.test.cjs
    node projects/pyee/tests/browser-smoke.cjs
    node projects/pyee/tests/pwa.test.cjs
    node --check projects/pyee/game3d.js
    node --check projects/pyee/scene-core.js
    node --check projects/pyee/levels3d.js

## Files

- core.js: score, local saves and campaign progression.
- scene-core.js: portable 3D movement, aiming, stream physics and bowl collision.
- levels3d.js: ten bathroom layouts, obstacles, moving toilets and wind zones.
- game3d.js: Three.js renderer, room construction, controls, animation and audio.
- THREEJS_LICENSE.md: third-party license notice.
- tests/: deterministic simulation, browser-contract and PWA tests.
- ANDROID_PORT.md: Kotlin port contract and Android release path.
- privacy/: hosted privacy policy.

Port scene-core.js, core.js and levels3d.js into native Kotlin. The browser renderer is not the source of truth for movement or collision.