# BNC AgroCare

BNC AgroCare includes the public website, searchable product catalogue and local-first representative invoice workspace.

## Public website

- `index.html` — brand-led landing page, animated field experience, shared product overview and routes into the two workspaces.
- `experience/main.js` — page interactions, WebGL2 capability detection, scroll camera journey, Three.js renderer lifecycle and TRILYVA animation canvas.
- `experience/canvas-field-fallback.js` — dependency-free animated sky, clouds, crop rows, grasses, seedling and root profile for browsers where WebGL2 is unavailable or the 3D renderer fails.
- `experience/environment.mjs` — procedural sky dome, sun halo, irregular multi-puff cloud volumes, high atmospheric wisps, raised horizon ridges, textured topsoil, soil cutaway, multi-blade grass clumps, detailed seedling, root network and field-floor details.
- `experience/site.css` — BNC blue, green, orange and white brand system across the public site and workspaces.
- `experience/trilyva-field-film.js` — deterministic 12-second atmospheric animation using TRILYVA's `window.renderFrame(time, frame, fps, ctx, width, height)` contract. Includes the optional WGSL fragment descriptor for TRILYVA's WebGPU export path.
- The live 3D environment uses pinned Three.js `0.180.0` from jsDelivr. The crop seedling, vegetation, clouds, horizon and soil are procedurally built from geometry and shader/material systems rather than stock crop photographs.
- Scroll moves the camera from the above-ground plant study into a lower, front-facing view of the exposed root profile.
- The renderer pauses when the tab is hidden, responds to reduced-motion preference changes and listens for WebGL context loss/restoration. A Canvas 2D compatibility scene keeps the botanical animation visible when WebGL2 cannot be created. The sky uses the BNC blue identity with orange sunlight and natural green vegetation.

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
