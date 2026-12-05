# BNC Mustard Field — Three.js

This source package powers the live BNC AgroCare website's 3D mustard-field background.

## Live integration

The main BNC website loads `src/scene/createMustardFieldScene.js` through
`../experience/field-runtime.js`. Its camera follows page scrolling, travelling from a low
crop-height view into a wider field reveal. The integrated runtime uses the `high` preset
(24,000 instanced plants, three plant LODs and a 2,048 px shadow map) and retains the earlier
WebGPU field as a compatibility fallback for browsers where WebGL2 is unavailable.

The package is also available as a standalone public route:
`/projects/bncagrocare/field/`.

## Technology

Three.js `0.170.0`, ES modules and Vite `5.4.11`. Plant geometry, soil, terrain, clouds,
wind and crop placement are generated procedurally; there is no pre-rendered field image.

## Local development

```sh
npm install
npm run dev
npm run build
npm run preview
```

Standalone URL options: `?quality=ultra|high|medium|low`, `?plants=N`,
`?wind=1.5`, `?cam=orbit`. Press **O** to toggle orbit inspection.
