# Third-Party Notices

This repository contains or may reference third-party software, services, fonts,
browser APIs, libraries, trademarks, and other externally owned material.

Those materials are not relicensed by the Tamasrazim proprietary license. Their
respective copyright owners and license terms continue to apply.

Before redistributing any specific file, dependency, font, icon, or external asset,
review the license or terms that apply to that material.

Original Tamasrazim code and original creative assets remain proprietary unless an
explicit file-level license says otherwise.


## Cinematic homepage render tool

The isolated render tool under `experiments/homepage-cinematic/render/` uses these direct npm dependencies:

- `three@0.187.0` — MIT License; copyright © 2010–2026 three.js authors. [Upstream licence](https://github.com/mrdoob/three.js/blob/r187/LICENSE). The Three.js library is used only by the local renderer and is not loaded by the public homepage.
- `playwright@1.65.2` — Apache License 2.0; copyright © Microsoft Corporation and contributors. [Upstream licence](https://github.com/microsoft/playwright/blob/v1.65.2/LICENSE). Playwright is used only for local/headless frame capture.

The render workflow also requires a separately installed FFmpeg build with `libvpx-vp9` and `libx264` encoders. FFmpeg is not bundled in this repository; obtain and use it under the terms of the specific FFmpeg build and codec configuration you install.

These third-party terms apply to their respective components and are not replaced by the repository's proprietary licence.
