# BNC AgroCare

BNC AgroCare includes the public website, searchable product catalogue and local-first representative invoice workspace.

## Public website

- `index.html` — official company website presented as a five-chapter, scroll-led experience. The opening moves through a flowering mustard canopy and gradually reveals a complete illustrated agricultural miniature world before introducing the product range and contact details.
- `experience/main.js` — navigation, live chapter index, page progress, pointer response, scroll-controlled camera choreography, Three.js WebGPU renderer lifecycle and TRILYVA-compatible film layer.
- `experience/environment.mjs` — procedural 3D miniature planet and mustard growing environment. The planet uses a curved low-poly terrain mesh, dark ink silhouette, six irregular crop plots, field borders, winding paths, pond and an illustrated tree line.
- `experience/environment.mjs` — the mustard generator places 4,800 plants around the curved surface. Each plant has a central stem, four side branches, seven lobed leaves, thirteen flower positions, unopened buds and young seed pods. The field contains 62,400 four-petal blossoms (249,600 instanced petals), plus independently animated leaf instances.
- `experience/environment.mjs` — the sky is a large turquoise gradient dome with a flat outlined sun, 22 low-poly cloud banks, dark cloud silhouettes and fine high-altitude strokes. The cloud banks drift around the planet rather than sitting on a single flat horizon.
- `experience/canvas-field-fallback.js` — dependency-free Canvas 2D version of the same illustrated planet, including the outlined sky, cloud puffs, crop plots, winding paths, small tree line, mustard plants and scroll-linked zoom-out. It runs if the Three.js renderer cannot initialize.
- `experience/site.css` — responsive BNC interface using a soft turquoise, muted green, warm mustard and mineral-cream palette. Product cards, catalogue links and contact information remain regular HTML.
- `experience/trilyva-field-film.js` — deterministic 12-second atmospheric animation using TRILYVA's `window.renderFrame(time, frame, fps, ctx, width, height)` contract. Includes the optional WGSL fragment descriptor for TRILYVA's WebGPU export path.
- Three.js `0.180.0` is loaded from pinned jsDelivr and unpkg URLs. All sky, planet, crop, cloud, path and tree geometry is procedural; the 3D environment does not rely on a stock photograph or flat plant cards.
- Scrolling changes the camera from a close view among mustard plants to a wider orbit around the complete miniature planet. Plants and flower branches move in the wind, cloud banks drift, and reduced-motion settings are respected.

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
