# BNC AgroCare

BNC AgroCare includes the public-facing website, a searchable product catalogue and a local-first representative invoice workspace.

## Public website

- index.html — cinematic BNC landing page and public product overview.
- experience/main.js — procedural Three.js field, crop seedling, leaf veins, branching root system, instanced grass and scroll-driven camera journey.
- experience/site.css — black, warm-gold and deep-green visual system.
- experience/trilyva-field-film.js — deterministic 12-second atmospheric animation using TRILYVA's renderFrame(time, frame, fps, ctx, width, height) contract. Includes an optional WGSL fragment descriptor for export through TRILYVA's WebGPU path.
- The live 3D scene imports a pinned Three.js ES module from jsDelivr. The plant and field are procedural geometry rather than stock crop photographs.
- The opening glass panel has an interactive fog-wipe layer. Scroll changes the camera position and target through the plant, then moves below the soil line to expose the procedural roots.

## Workspaces

- catalog/index.html — searchable product and pack-format catalogue.
- invoice/index.html — invoice editor, live preview, local drafts, XLSX and CSV export, and print/PDF workflow.
- reference/products.js — shared product data used by the landing page and both workspaces.

## Product data and accuracy

The public product cards read from the shared product list. Product names and pack formats are supplied reference data. Prices, stock levels, usage instructions, registrations, crop recommendations and availability are not inferred or invented; confirm current details with BNC AgroCare.

## Invoice behavior

Invoice details and line items are calculated in the browser. Current work is auto-saved to this browser's local storage; saved drafts remain on that device and are not synchronized to a server. Export invoices as XLSX or CSV or print to PDF for separate backup. XLSX export uses ExcelJS from jsDelivr, so the XLSX option requires that library to load; CSV and print remain available without it.

## Validation

Run node tools/validate_bnc.mjs from the repository root. The catalogue also has a companion check at node projects/bncagrocare/catalog/tools/validate_bnc.mjs.

## Privacy

The static invoice app does not send invoice fields to a BNC server. Drafts stay in local storage on the current device.
