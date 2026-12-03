# BNC AgroCare

BNC AgroCare includes the public website, searchable product catalogue and local-first representative invoice workspace.

## Public website

- `index.html` — official company website presented as a five-chapter, scroll-led journey through a dense flowering mustard field, followed by the product range and direct contact details.
- `experience/main.js` — navigation, chapter index, page progress, pointer response, scroll-controlled camera choreography, Three.js WebGPU renderer lifecycle, depth-aware cinematic focus and TRILYVA-compatible film layer. The opening macro shot frames the metre-authored BARI Sarisha-11 specimen on the right, with a tracked focus plane and pronounced background bokeh. The site applies a separate 3.125 presentation scale (1 scene unit = 0.32 m); the specimen geometry itself remains in metres. Output pixel ratio is capped at 1.5 on desktop and 1.2 on mobile.
- `experience/environment.mjs` — procedural agricultural scene built around gently undulating soil with shallow raised beds aligned to the crop rows. The field uses wrapped multi-scale soil colour, roughness and bump maps, short root traces, fine soil fibres, natural sky gradients, diffused sunlight, soft cloud textures, distant tree lines and warm atmospheric haze. A travelling wind field moves the grass clumps and crop leaves in staggered waves.
- `experience/environment.mjs` — the crop generator places 7,200 mustard plants in staggered field rows. The hero and field share metre-derived geometry from `createMustardFieldAssets()`: lower/middle/upper lobed leaves, curved petioles, stem and branch nodes, four-petal flowers, 42.5 mm siliques and tapered branch/raceme organs. Each plant varies through two to four primary branches, one or two secondary branches per primary, individual terminal/lateral raceme axes, attached flower pedicels, buds and developing fruits. Leaf families use separate instanced batches with matched high/low tile LODs; plants vary from roughly 0.82–1.30 m. Existing spatial frustum culling and 24 Hz wind updates are preserved.
- `experience/mustard-specimen.mjs` — standalone 1:1 `Brassica juncea` BARI Sarisha-11 specimen authored in metres, plus `createMustardFieldAssets()` which supplies shared leaf, petiole, branch, node, raceme, flower and silique geometry. The hero builds four primary branches with two secondary branches each, primary and secondary racemes, four-petal/four-sepal flowers with separate pale filaments and 1.8 mm yellow anthers in the 4+2 arrangement, correctly sized siliques with separate beaks, optional taproot anatomy and a 14-seed two-locule silique cutaway helper. The default cultivar-descriptor phenotype is 1.25 m tall with 14 leaves and 90 modelled siliques; a shorter Sylhet field-observation profile is available. Flower organs and repeated fruits are instanced per raceme.
- [`experience/specimen-viewer.html`](./experience/specimen-viewer.html) — open the isolated metre-scale review bench with front, side, top and macro camera views, plus dedicated flower-organ and two-locule silique-cutaway modes. The flower view exposes four clawed petals, four sepals, the 4+2 stamen arrangement, superior ovary, bifid stigma and basal nectaries. The fruit cutaway parts its two valves to reveal the false septum, replum margins, funiculi and paired seed rows. Whole-plant inspection retains the 10 cm grid, 1 m ruler, cultivar profile selection and optional root reveal; all model units remain metres.
- `experience/canvas-field-fallback.js` — dependency-free Canvas 2D version of the same realistic landscape. It draws the sky, diffused sun, soft clouds, distant tree line, converging crop rows, individual mustard plants and a detailed foreground specimen if the Three.js renderer cannot initialize.
- `experience/site.css` — cinematic dark interface with warm mustard-gold accents, kept visually separate from the natural field environment. Product information, catalogue and contact content remain regular HTML.
- `experience/trilyva-field-film.js` — deterministic 12-second atmospheric animation using TRILYVA's `window.renderFrame(time, frame, fps, ctx, width, height)` contract. Includes the optional WGSL fragment descriptor for TRILYVA's WebGPU export path.
- Three.js `0.180.0` is loaded from pinned jsDelivr and unpkg URLs. A focused warm directional sun casts field shadows, with cool sky fill and a low-intensity warm rim balancing the canopy. Soil, sky, clouds, vegetation, flowers and field details are generated from code and materials; the crop scene does not depend on stock photography.
- Scrolling drives a smooth, timed camera rail: a close flowering-specimen study, a crop-height passage through the rows, a canopy reveal and a wide elevated field view. The camera uses time-aware spline interpolation, gentle follow smoothing, restrained pointer parallax and per-shot lens/depth-of-field settings. A compact field-film HUD follows the active website chapter. Full-resolution field leaves and physical shading are preserved. Crop leaves and foreground grass move in a shared wind rhythm; distant grass remains a static level of detail. Field wind updates are throttled independently from the 60 fps camera/render loop, and reduced-motion settings stop the wind.

- Culling keeps the standalone hero specimen at full botanical detail. The field uses compact 12 × 6 leaf surfaces and 6 × 4 petals, with distant tiles switching to 6 × 4 leaves and 4 × 3 petals. Dense mustard, grass and field-floor instance batches remain split into spatial tiles with independent bounding spheres, so Three.js can frustum-cull whole off-screen tiles. Field crops no longer cast or receive dynamic shadows; the hero specimen keeps its own detailed shadows. Wind matrix updates remain limited to camera-near tiles, preserving a natural moving field without spending close-up geometry or shadow cost on bokeh.

## Workspaces

- `catalog/index.html` — searchable product and pack-format catalogue.
- `invoice/index.html` — invoice editor, live preview, local drafts, XLSX and CSV export, and print/PDF workflow.
- `reference/products.js` — shared product data used by the landing page and both workspaces.

## Product data and accuracy

The botanical model's dimensional profile is documented in `reference/mustard-1to1-threejs-build-spec.md`; use the isolated specimen viewer before changing organ proportions. The public product cards read from the shared product list. Product names and pack formats are supplied reference data. Prices, stock levels, usage instructions, registrations, crop recommendations and availability are not inferred or invented; confirm current details with BNC AgroCare.

## Invoice behavior

Invoice details and line items are calculated in the browser. Current work is auto-saved to this browser's local storage; saved drafts remain on that device and are not synchronized to a server. Export invoices as XLSX or CSV or print to PDF for separate backup. XLSX export uses ExcelJS from jsDelivr, so the XLSX option requires that library to load; CSV and print remain available without it.

## Validation

Run `node tools/validate_bnc.mjs` from the repository root. The catalogue also has a companion check at `node projects/bncagrocare/catalog/tools/validate_bnc.mjs`.

## Privacy

The static invoice app does not send invoice fields to a BNC server. Drafts stay in local storage on the current device.
