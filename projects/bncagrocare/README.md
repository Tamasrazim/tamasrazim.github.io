# BNC AgroCare

## Current 3D field deployment

The public website now uses the packaged procedural Three.js mustard-field engine, compiled into
`field/bnc-mustard-field-engine.js` during GitHub Actions deployment. The live background uses the high-quality field preset (24,000 instanced
plants, three levels of detail and a 2,048 px shadow map). Its camera follows page scrolling,
moving from a crop-height view to a wider field reveal.

`experience/field-runtime.js` mounts the self-contained production bundle, including the field's shader imports and its own Three.js version. The previous WebGPU field remains
available as a compatibility fallback for browsers that cannot initialize the packaged
WebGL2 renderer; the procedural Canvas landscape remains the final fallback.

The standalone field is published at `/projects/bncagrocare/field/`.

## Public website

- `index.html` — official five-chapter website, product range and direct contact details.
- `experience/site.css` — interface styling and full-screen field-renderer layer.
- `experience/main.js` — navigation, product cards, reveal transitions, chapter HUD and the WebGPU compatibility renderer.
- `experience/field-runtime.js` — scroll-driven integration of the packaged Three.js field engine.
- `field/` — complete source package from the uploaded mustard-field archive, plus a standalone browser entry point.
- `experience/canvas-field-fallback.js` — dependency-free Canvas 2D landscape for browsers where both 3D renderers fail.
- `experience/trilyva-field-film.js` — deterministic TRILYVA-compatible 12-second atmospheric overlay.

## Workspaces

- `catalog/index.html` — searchable product and pack-format catalogue.
- `invoice/index.html` — invoice editor, live preview, local drafts, XLSX and CSV export, and print/PDF workflow.
- `reference/products.js` — shared product data used by the landing page and both workspaces.

## Product data and accuracy

The public product cards read from the shared product list. Product names and pack formats are supplied reference data. Prices, stock levels, usage instructions, registrations, crop recommendations and availability are not inferred or invented; confirm current details with BNC AgroCare.

## Invoice behavior

Invoice details and line items are calculated in the browser. Current work is auto-saved to this browser's local storage; saved drafts remain on that device and are not synchronized to a server. Export invoices as XLSX or CSV or print to PDF for separate backup. XLSX export uses ExcelJS from jsDelivr, so the XLSX option requires that library to load; CSV and print remain available without it.

## Validation

Run `node tools/validate_bnc.mjs` from the repository root. The catalogue also has a companion check at `node projects/bncagrocare/catalog/tools/validate_bnc.mjs`.

## Privacy

The static invoice app does not send invoice fields to a BNC server. Drafts stay in local storage on the current device.
