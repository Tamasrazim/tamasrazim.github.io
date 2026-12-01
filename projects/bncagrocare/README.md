# BNC AgroCare

BNC AgroCare includes the public website, searchable product catalogue and local-first representative invoice workspace.

## Public website

- `index.html` — cinematic landing page, shared product overview and routes into the two workspaces.
- `experience/main.js` — page interactions, scroll camera journey, Three.js renderer lifecycle and TRILYVA animation canvas.
- `experience/environment.mjs` — procedural sky dome, sun halo, moving cloud banks, atmospheric horizon ridges, textured topsoil, soil profile, grass field, plant geometry, root network and field-floor details.
- `experience/site.css` — the black, warm-gold and deep-green visual system.
- `experience/trilyva-field-film.js` — deterministic 12-second atmospheric animation using TRILYVA's `window.renderFrame(time, frame, fps, ctx, width, height)` contract. Includes the optional WGSL fragment descriptor for TRILYVA's WebGPU export path.
- The live 3D environment uses pinned Three.js `0.180.0` from jsDelivr. The crop seedling, vegetation, clouds, horizon and soil are procedurally built from geometry and shader/material systems rather than stock crop photographs.
- The opening glass panel has an interactive fog-wipe layer. Scroll moves the camera through the seedling, then below the soil surface to reveal the root architecture and soil profile.
- The renderer pauses when the tab is hidden, responds to reduced-motion preference changes and listens for WebGL context loss/restoration.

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
