# BNC AgroCare

BNC AgroCare includes the public website, searchable product catalogue and local-first representative invoice workspace.

## Public website

- `index.html` — official company website presented as a five-chapter, scroll-led field experience: introduction, flowering mustard landscape, below-ground root study, product range and direct contact.
- `experience/main.js` — navigation, live chapter index, page progress, scroll-controlled camera journey, Three.js renderer lifecycle and TRILYVA animation canvas.
- `experience/canvas-field-fallback.js` — dependency-free animated sky, clouds, a 680-plant flowering mustard fallback, grasses, a foreground botanical study and root profile for browsers where the 3D renderer fails.
- `experience/environment.mjs` — a stylized miniature planet with a hand-tinted spherical terrain mesh, inked silhouette, winding farm paths, a small pond, illustrated tree line, procedural sky and clouds, 4,800 mustard plants, 28,800 four-petal blossoms, broad leaves and field-floor details.
- `experience/site.css` — BNC blue, green, orange and white brand system across the public site and workspaces.
- `experience/trilyva-field-film.js` — deterministic 12-second atmospheric animation using TRILYVA's `window.renderFrame(time, frame, fps, ctx, width, height)` contract. Includes the optional WGSL fragment descriptor for TRILYVA's WebGPU export path.
- The live 3D environment uses pinned Three.js `0.180.0` from jsDelivr. The mustard plants, spherical landscape, paths, trees, clouds and pond are procedurally built from geometry and materials rather than stock crop photographs. Its visual language is an original pastel, low-poly and ink-outlined interpretation of a tiny agricultural world.
- The camera follows the page scroll through the flowering mustard canopy and foreground plant study, then descends to reveal the exposed root profile. The interface uses quiet technical labels and an understated, mineral-toned visual system while retaining BNC's green, gold and orange identity accents.
- The renderer pauses when the tab is hidden, responds to reduced-motion preference changes and listens for WebGL context loss/restoration. A Canvas 2D compatibility scene keeps the botanical animation visible when WebGL2 cannot be created. The environment uses a soft turquoise sky, muted green land, mustard-yellow flowers, warm earth paths and hand-inked silhouette accents.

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
