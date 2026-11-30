# Third-Party Notices

This repository contains or may reference third-party software, services, fonts,
browser APIs, libraries, trademarks, and other externally owned material.

Those materials are not relicensed by the Tamasrazim proprietary license. Their
respective copyright owners and license terms continue to apply.

Before redistributing any specific file, dependency, font, icon, or external asset,
review the license or terms that apply to that material.

Original Tamasrazim code and original creative assets remain proprietary unless an
explicit file-level license says otherwise.


## Three.js — homepage WebGPU study

The isolated `experiments/homepage-webgpu/` prototype bundles Three.js `0.187.0` locally at build time using esbuild `0.25.11`. The generated runtime is served from this website; it does not load Three.js from a third-party CDN. Three.js is MIT licensed; its license remains with the Three.js project:
https://github.com/mrdoob/three.js/blob/r187/LICENSE

The generated bundle preserves third-party legal comments at the end of the file. The esbuild build tool is also MIT licensed: https://github.com/evanw/esbuild/blob/v0.25.11/LICENSE.md
