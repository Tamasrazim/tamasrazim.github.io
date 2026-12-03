# BNC AgroCare — 1:1 *Brassica juncea* Three.js Specimen Build Specification

> **Deliverable target:** one anatomically believable, dimensionally calibrated, mature oilseed mustard plant for BNC AgroCare.
>
> **Chosen cultivar profile:** BARI Sarisha-11 (*Brassica juncea*), Bangladesh.
>
> **Geometry convention:** all source-model dimensions are authored in metres. One Three.js geometry unit equals one metre inside the specimen asset.
>
> **Research cut-off:** 3 December 2026.
>
> **Status:** research and build specification only. This document does not modify the current website renderer or plant code.

---

## 1. The model we are actually building

This is not a generic mustard flower, a leafy mustard-greens rosette, a tree, or a decorative yellow bush.

The target is a **mature, upright, branching BARI Sarisha-11 oilseed mustard plant**, with:

- a slender herbaceous main stem;
- a broad lower foliage zone;
- smaller, less divided upper leaves;
- three to five principal lateral branches;
- multiple elongated racemes, with buds near their growing tips;
- small four-petalled yellow flowers;
- narrow, pointed siliques, not thick bean pods;
- a shallow, natural stem-to-soil transition;
- an optional underground taproot for cutaway / educational views.

BARI Sarisha-11 is the local target because Bangladesh's Digital Herbarium of Crop Plants identifies it as a 120–130 cm tall variety with 3–5 primary branches, light-green rough petiolate leaves, yellow flowers, 75–150 siliques per plant and 12–15 seeds per silique. It is not necessary to borrow a tall European or vegetable-mustard phenotype to make this model look detailed.

**Cultivar data source:** [Digital Herbarium of Crop Plants — BARI Sarisa-11](https://dhcrop.gau.edu.bd/bari-sarisa-11/).  
**Independent Bangladesh agronomy source:** [BARC Hand Book of Agricultural Technology (2013), mustard cultivar table](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-barc/2024/12/053a0722429448d4903412ce683a7d06.pdf#page=62).

### What “1:1” means here

- The specimen root origin is at the soil surface: Y = 0.
- The plant is upright along +Y.
- X and Z describe the horizontal ground plane.
- Geometry measurements are real metres, not arbitrary visual units.
- A leaf measured at 20 cm is built 0.20 units long.
- A 40 mm fruit body is built 0.040 units long.
- A 10 mm flower petal is built 0.010 units long.
- The specimen asset itself must have unit scale: (1, 1, 1).

Do not make the model 1:1 and then stretch its leaf, flower and pod groups independently to improve the composition. Any presentation scaling belongs on the outer placement group, not on the botanical source asset.

---

## 2. Evidence hierarchy and confidence

The exact dimensions of a Bangladesh cultivar are not published for every organ. This specification separates direct local measurements from species-wide ranges and modelling assumptions.

| Evidence class | Meaning | How it controls the model |
|---|---|---|
| A — local cultivar record | BARI Sarisha-11 characteristics published by a Bangladesh crop-botany / agricultural source | Main target for whole-plant height, branch count, leaf colour/texture, fruit count and seed count |
| B — local field trial | BARI Sarisha-11 measured in a Bangladesh field experiment | Cross-check on leaf number and reproductive development |
| C — species flora | Taxonomic description of *B. juncea* | Shape and dimension bounds for leaves, flowers, sepals, pedicels, fruits and seeds |
| D — other *B. juncea* germplasm | Measurements from broader international accessions / leaf-mustard material | Variability context only; not copied directly as BARI Sarisha-11 dimensions |
| E — model assumption | A value needed for 3D construction but not measured for the chosen cultivar | Explicitly marked provisional and exposed as a parameter |

**Critical limitation:** I did not find a calibrated, ruler-in-frame, multi-view photograph or a full organ-by-organ measurement sheet for BARI Sarisha-11 itself. The model can be dimensionally disciplined and cultivar-grounded, but a claim of scientifically verified millimetre accuracy for every organ would be false. The uncertainties below remain editable until a local plant is photographed with a scale reference.

---

## 3. Authoritative dimension table

All values are metres in the model configuration. Millimetres and centimetres are included in prose for human review.

### 3.1 Whole plant and branching

| Part / property | Evidence | Build target | Confidence |
|---|---|---:|---|
| Mature plant height, soil to highest flower / stem tip | Variety descriptor: 120–130 cm; 2026-published Sylhet farmer-field trial: 81.13 cm for BARI Sarisha-11 in the 2019–20 season | Two distinct presets: **1.25 m** descriptor profile; **0.8113 m** Sylhet observed-field profile | A / B |
| Main stem base diameter | No BARI-11-specific diameter found. An Iranian *B. juncea* field trial reports 5.17–11.63 mm across sowing-date treatments; not BARI-11-specific | 0.007–0.012 m | C / provisional transfer |
| Main stem diameter near upper flowering section | No BARI-11-specific diameter found | 0.003–0.006 m | E |
| Primary / main branches | Variety descriptor: 3–5; 2026-published Sylhet trial graph gives approximately 2.5 total branches per plant for BARI Sarisha-11 (graph read-off; not tabulated as primary-only) | Descriptor profile: 3–5; Sylhet observed-field profile: about 2–3 | A / B |
| Secondary branches | A 151-accession *B. juncea* study reports a broad mean of 12.28, but this is not BARI-11 | 6–12 visible structural secondary axes as a starting range | D / E |
| Main stem structural height before terminal raceme | Not separately reported | 1.08–1.17 m | E |
| Terminal raceme / upper flowering extension | Species racemes can elongate substantially; BARI-11 total height constrains the complete plant | 0.08–0.17 m within the 1.25 m total envelope | C / E |
| Crown spread | No verified BARI-11 spread measurement found | Start at 0.45–0.65 m total width; expose as a calibration parameter | E |


### Bangladesh field-observed phenotype (do not merge into the descriptor preset)

A newer Bangladesh study was published on **30 June 2026** in the *Journal of the Sylhet Agricultural University*. Its experiment was actually conducted during the **2019–20 Rabi season** at a farmer's field in Sotero, Shiberbazar, Sylhet (AEZ-20; clay-loam soil, pH 5.80; seed broadcast on 16 November 2019).

For BARI Sarisha-11, that one field trial measured:
- plant height: **81.13 cm**;
- branches per plant: **approximately 2.5**, read from Figure 3 (the article does not tabulate this exact treatment mean in text, and the graph does not say “primary branches”);
- siliques per plant: **26.60**;
- silique length: **4.07 cm**;
- seeds per silique: **10.80**;
- thousand-seed weight: **3.80 g**;
- final plant population: **212 plants/m²**.

These values are not a replacement for the BARI cultivar descriptor. They are one farmer-field outcome under one location, season, sowing method and management regime. They show why a cultivar must not be represented by a single immutable height or fruit count. In particular, the 81.13 cm field result is substantially shorter than the 120–130 cm variety descriptor, and the trial's 26.6 siliques per plant is well below the descriptor's 75–150. Preserve both data sets as explicit, selectable phenotypes.

**Practical build choice:** retain the **1.25 m descriptor preset** as the standard cultivar reference, but implement a second **0.8113 m Sylhet field-observed preset**. Both presets reuse the same organ-level metre dimensions unless a measured difference is published; alter internode length, branching and reproductive load rather than uniformly scaling the entire plant. This is important for 1:1 geometry: organ size should not shrink merely because the whole plant grew shorter.

Source: [Gupta et al. (2026), *Performance of Seventeen Mustard Varieties Under Farmers' Field Conditions in Sylhet, Bangladesh*](https://doi.org/10.3329/jsau.v13i1.93565), pp. 103–107. The article states the actual study season and site, reports plant height in its results text, and tabulates siliques, fruit length, seeds per silique and 1000-seed weight.


**Unit caution:** a separate 2020 comparative paper for *B. juncea* cv. RLM-198 labels its stem-diameter column as centimetres and reports 13.12 cm. That value is not used here: it is inconsistent with the scale of the pictured herbaceous stem and the independent millimetre-based field data, and it may be a source-table unit error. Do not silently reinterpret that paper's value as millimetres. [Kumari et al., Frontiers in Plant Science, 2020](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2020.575591/full).

The 2020 international association study measured 151 *B. juncea* accessions and reported plant height from 100 to 303 cm, primary branches from 3 to 18, and secondary branches from 3 to 23. That is useful evidence of genetic variation, but its 201.7 cm mean must **not** replace the Bangladesh BARI Sarisha-11 height target. [Harper et al., The Plant Journal, 2020](https://onlinelibrary.wiley.com/doi/10.1111/tpj.14876).

### 3.2 Leaves

Species flora descriptions show a positional transition: basal and lowermost leaves are petiolate and lyrate-pinnatifid / pinnatisect, while upper cauline leaves become smaller, narrower and less divided. There may be 1–3 smaller lateral lobes on each side of the much larger terminal lobe. Upper leaves are not clasping the stem.

| Leaf family | Blade length | Maximum width | Petiole length | Shape / placement |
|---|---:|---:|---:|---|
| Lower / basal | 0.15–0.30 m | 0.06–0.15 m | 0.02–0.08 m | Broad blade, one dominant terminal lobe, usually 1–3 smaller lateral-lobe pairs; irregular toothed / crenate margins |
| Middle cauline | 0.10–0.20 m | 0.04–0.10 m | 0.01–0.05 m | Smaller and less deeply lobed; transition towards a simpler blade |
| Upper cauline | 0.04–0.10 m | up to 0.05 m | 0–0.03 m | Narrow, oblanceolate / oblong / lanceolate; mostly entire or lightly repand edge |

**Direct botanical bounds:** the World Flora Online / Flora of China description gives lowermost leaf blades commonly 6–30 cm in the main range, with wider extremes across the species; petioles 2–8 cm commonly (up to 15 cm); upper leaves up to about 10 × 5 cm. [World Flora Online — *B. juncea*](https://www.worldfloraonline.org/taxon/wfo-0000571186).

**BARI-specific leaf count cross-check:** a Bangladesh field study recorded BARI Sarisha-11 at about 15.47 leaves per plant at 60 days after sowing and found it had comparatively fewer leaves than several of the other tested varieties. Build approximately **12–16 visible leaves** for a developed specimen, with lower leaves partly senescent / shaded rather than adding 30 identical fresh leaves. This is a stage-specific field observation, not a universal lifetime leaf count. [Rahman et al., Ecology Journal, 2022](https://journal.esbangladesh.org/public/Issues/Vol.%204%20No.%201%20%282022%29/Ecology%20Journal-Vol.%204%20No.%201%20%282022%291717690731.pdf).

#### Leaf geometry rules

- The large terminal lobe is the primary visual mass. Side lobes are smaller and attached along both sides of the midrib.
- Use 1–3 pairs of side lobes, not repeated sinusoidal ripples pretending to be lobes.
- Keep the blade asymmetrical. Opposite lobes need not have identical lengths or angles.
- The lamina should be shallowly cupped and gently puckered between veins.
- Build a visible central midrib that tapers towards the tip.
- Secondary veins emerge alternately and curve towards the margin; fine tertiary veins should be visible only in macro LOD.
- The petiole must connect the leaf blade to a stem node. Do not start every lamina directly on the main stem.
- Use alternate / spiral leaf attachment, not opposite paired leaves. Rotate successive attachments around the stem with controlled variation; a golden-angle pattern may be used as a procedural distribution rule, not claimed as a measured BARI phyllotactic angle.
- BARI Sarisha-11 is described as having light-green, rough, petiolate leaves. Keep the upper surface textured and subdued, not polished plastic.
- Do not copy the large 36 cm average leaves reported by a separate 355-accession leaf-mustard germplasm study as the BARI-11 default; that dataset mixes leaf-mustard forms with different habits and leaf types. [MDPI Foods, 2023](https://www.mdpi.com/2304-8158/12/23/4374).

### 3.3 Flowers and inflorescences

| Part | Published species dimensions / count | 1:1 geometry target |
|---|---:|---:|
| Petal blade length | 8–11 mm typical; 6.5–13 mm broader range | 0.008–0.011 m |
| Petal blade width | 5–7.5 mm | 0.005–0.0075 m |
| Petal claw | 3–6 mm | 0.003–0.006 m |
| Sepal length | 4–6 mm | 0.004–0.006 m |
| Flower pedicel | commonly a few mm; source descriptions vary by flowering / fruiting stage | 0.005–0.010 m for open flowers; keep fruiting pedicels separately parameterised |
| Stamen filaments | 4–7 mm | 0.004–0.007 m |
| Anthers | 1.5–2 mm | 0.0015–0.002 m |
| Open flower structure | 4 petals, 4 sepals, 6 tetradynamous stamens, superior bicarpellary ovary | Explicit in hero / macro geometry |
| Flower count per inflorescence | 29.3 ± 0.8 reported for BARI Sarisha-11 in one Bangladesh trial | Use 20–30 as a raceme variation range, not a mandatory exact count |
| Inflorescences per plant | 23.3 ± 0.8 reported in the same trial | Use as a field-study comparison, not a fixed geometry count |

Sources for flower dimensions: [World Flora Online](https://www.worldfloraonline.org/taxon/wfo-0000571186) and [NHM Wien / Botanik im Bild](https://flora.nhm-wien.ac.at/Seiten-Arten/Brassica-juncea.htm). The Bangladesh field counts come from the 2019–20 BSMRAU experiment published in 2022; its values are treatment- and stage-dependent.

#### Flower architecture

- A raceme is one elongated axis with individual flowers attached along it.
- Each flower has its own pedicel; flowers must not be merged into a single radial cluster.
- Keep a sequence of unopened green buds near the raceme's growing tip.
- Open flowers occur below / along the raceme, with the exact ratio varying by stage.
- Use four separate clawed petals in a cruciform arrangement. Each petal has a narrow base and a broader obovate / rounded blade.
- Add four narrow green sepals beneath the petals.
- Add six stamens: four longer and two shorter (tetradynamous). Do not model six identical-length yellow sticks.
- Add a small central superior ovary / pistil. Keep the macro organ delicate; it is not a large spherical flower centre.
- Most field-level flowers should use a low-cost four-petal representation. Full reproductive anatomy is reserved for the hero close-up.

### 3.4 Siliques (the fruit, not a bean)

| Part / property | Local cultivar evidence / species evidence | 1:1 target |
|---|---|---:|
| Total fruit length | Species ranges mostly 3–5 cm; 2026 Sylhet BARI-11 field trial measured 4.07 cm | 0.030–0.050 m; field preset uses 0.0407 m |
| Valve-bearing body | Commonly roughly 2–4.5 cm depending on specimen | 0.020–0.040 m |
| Body width | Roughly 3–5 mm | 0.003–0.005 m |
| Terminal beak | Commonly 5–10 mm; broader flora ranges reach 15 mm | 0.005–0.010 m |
| Seeds per silique | Variety descriptor: 12–15; Bangladesh trials reported 13.0 ± 0.5 (2022) and 10.80 (2026 Sylhet field) | Descriptor preset: 12–15; Sylhet observed-field preset: 10.80 |
| Seed diameter | About 1–1.7 mm species-wide | 0.001–0.0017 m |

A silique is a narrow, elongated fruit. It has two valves, two chambers (locules), a false septum between them, and a persistent replum after dehiscence. The terminal beak is seedless. Model the pod as a slim, slightly curved / subtly torulose capsule, not a pea pod, bean, cucumber, or thick green tube.

**Important count discrepancy:** the BARC / Digital Herbarium variety descriptor reports 75–150 siliques per BARI Sarisha-11 plant. A 2022 Bangladesh trial reported 23.3 inflorescences per plant and 35.3 siliques per inflorescence; multiplying those means does not reconcile with the cultivar descriptor. The 2026 Sylhet farmer-field trial directly counted 26.60 siliques per BARI Sarisha-11 plant. These are different study outcomes and should be represented as separate presets, not averaged into a fictional “true” count. Use **75–150** for the descriptor phenotype and **26.60** for the Sylhet 2019–20 field-observed phenotype.

Sources: [BARC 2013](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-barc/2024/12/053a0722429448d4903412ce683a7d06.pdf#page=62), [WFO morphology](https://www.worldfloraonline.org/taxon/wfo-0000571186), [2022 Bangladesh field study](https://journal.esbangladesh.org/public/Issues/Vol.%204%20No.%201%20%282022%29/Ecology%20Journal-Vol.%204%20No.%201%20%282022%291717690731.pdf).

#### Pod geometry rules

- Each pod has a slender body, slight curvature, a subtle central longitudinal keel / valve midrib, and a separate terminal seedless beak.
- Add a short fruiting pedicel at the branch / raceme axis.
- Orient pods outward or upward at variable angles. Do not align every pod in one perfect direction.
- Keep 12–15 seeds inside the pod only in a cutaway / transparent educational variant. The ordinary closed fruit is opaque.
- For a cutaway, use two internal locules divided by a thin false septum and two seed rows. Seeds are attached along the internal replum by short funiculi.
- The closed hero pod should not expose seeds through its wall.
- Young siliques are green; mature / drying fruits transition to muted olive, straw and pale brown. Do not colour every stage the same saturated green.

### 3.5 Seeds

- Shape: nearly spherical / slightly subspherical.
- Diameter: approximately 1.0–1.7 mm across the species.
- Surface: fine reticulate seed-coat pattern. Do not build a perfectly smooth glossy sphere at macro scale.
- BARI Sarisha-11 local sources disagree on the seed colour description: BARC calls it brown, while the GAU Digital Herbarium describes it as pink. Use a restrained reddish-brown / brown variation until a local seed lot is photographed under neutral light.
- For a 3D cutaway, create small seeds with the seed coat as the outer mesh and a simplified embryo only for a dedicated microscopic cross-section. The embryo is not visible through an intact silique wall.

### 3.6 Root system

FAO EcoCrop describes *B. juncea* as a herb with a taproot reaching approximately 60–80 cm in depth. Bangladesh crop-botany references identify a taproot with branching lateral roots.

- Root collar begins at Y = 0.
- Primary taproot extends down approximately 0.60–0.80 m in the optional educational cutaway.
- Add fine lateral roots branching progressively from the taproot. Their exact mature spread and order for BARI Sarisha-11 are not established by the sources inspected.
- Do not create a swollen carrot-like storage root for the oilseed profile.
- Do not expose roots in the ordinary above-ground hero shot.
- Do not add a large woody root flare. The plant is an annual herb.

Source: [FAO EcoCrop — *Brassica juncea*](https://ecocrop.apps.fao.org/ecocrop/srv/en/cropView?id=548).

---

## 4. Recommended 1:1 specimen configuration

These are the build defaults, not a claim that every BARI Sarisha-11 plant is identical.

~~~js
export const BARI_SARISHA_11 = Object.freeze({
  units: "metres",
  metersPerUnit: 1,
  height: {
    min: 1.20,
    target: 1.25,
    max: 1.30
  },
  environmentProfiles: {
    descriptor: {
      height: 1.25,
      primaryBranches: [3, 5],
      siliquesPerPlant: [75, 150],
      seedsPerSilique: [12, 15]
    },
    sylhetFieldObserved2019_20: {
      height: 0.8113,
      branchesPerPlantApprox: 2.5,
      siliquesPerPlant: 26.60,
      siliqueLength: 0.0407,
      seedsPerSilique: 10.80,
      thousandSeedWeightGrams: 3.80,
      plantPopulationPerSquareMetre: 212
    }
  },
  crownWidth: {
    provisionalMin: 0.45,
    target: 0.55,
    provisionalMax: 0.65
  },
  stem: {
    basalDiameter: [0.007, 0.012],
    upperDiameter: [0.003, 0.006],
    structuralTop: [1.08, 1.17]
  },
  branching: {
    primaryRange: [3, 5],
    targetPrimary: 4,
    secondaryRange: [6, 12]
  },
  leaves: {
    targetVisibleCount: 15,
    allowedVisibleCount: [12, 16],
    lowerBladeLength: [0.15, 0.30],
    lowerBladeWidth: [0.06, 0.15],
    lowerPetioleLength: [0.02, 0.08],
    middleBladeLength: [0.10, 0.20],
    upperBladeMaxLength: 0.10,
    upperBladeMaxWidth: 0.05
  },
  flowers: {
    petals: 4,
    sepals: 4,
    stamens: 6,
    petalLength: [0.008, 0.011],
    petalWidth: [0.005, 0.0075],
    sepalLength: [0.004, 0.006],
    flowerPedicelLength: [0.005, 0.010],
    flowersPerRaceme: [20, 30]
  },
  siliques: {
    totalPerPlant: [75, 150],
    targetBodyLength: [0.020, 0.040],
    bodyWidth: [0.003, 0.005],
    beakLength: [0.005, 0.010],
    seedsPerFruit: [12, 15]
  },
  roots: {
    optionalTaprootDepth: [0.60, 0.80]
  }
});
~~~

All values must remain configurable. Random variation should be deterministic from a seed and bounded by the botanical profile.

---

## 5. Three.js coordinate and integration contract

### 5.1 Asset coordinates

- Y is up.
- The soil surface is Y = 0.
- The main stem base is near (0, 0, 0).
- The ground footprint is centred around the stem base.
- The specimen group has scale (1, 1, 1).
- The above-ground bounding-box height must match the selected phenotype: 1.20–1.30 m for the cultivar-descriptor profile, or approximately 0.8113 m for the Sylhet 2019–20 field-observed profile. Crown width must be exposed as a measured output.
- Root geometry, if enabled, extends below Y = 0 and must not alter above-ground height validation.

The output should be a reusable Group with meaningful named children, for example:

- Stem / Main
- Branch / Primary / 01…
- Branch / Secondary / …
- Leaf / Lower / …
- Leaf / Middle / …
- Leaf / Upper / …
- Raceme / Terminal
- Raceme / Lateral / …
- Flower / Macro
- Bud / …
- Silique / …
- Root / Taproot
- Root / Lateral / …

Put organ counts, seed, cultivar ID, model units and measured bounding-box data in userData.

### 5.2 Preserve the BNC camera framing

The current site renderer uses an arbitrary scenic coordinate scale. Earlier dimension calculations proposed 0.32 metres per current scene unit based on the existing hero plant and camera framing; that is a provisional mapping, not a physical unit system enforced by the engine.

For a metre-authored specimen placed into that existing scene without changing the camera / field layout:

- 1 metre in the specimen = 3.125 current scene units.
- A 1.25 m specimen becomes approximately 3.91 current scene units tall.
- Use an outer placement group for this conversion.
- Keep the botanical asset at unit scale internally.
- Do not bake the 3.125 display scale into its source geometry or exported metre-based GLB.

This allows the specimen asset to remain genuinely 1:1 while the surrounding cinematic site retains its established coordinates. A future full-world rescale could remove this adapter, but is not required to build the specimen.

### 5.3 Suggested API

~~~js
createMustardSpecimen(THREE, {
  profile: BARI_SARISHA_11,
  seed: 20261203,
  stage: "flowering-fruiting",
  detail: "hero",
  includeRoots: false
});
~~~

Return a Group authored in metres with a stable origin and a root-level data contract. Do not make the specimen generator depend on DOM, window, document, a renderer, or a network connection. It should receive THREE and configuration and return geometry only.

---

## 6. Geometry construction plan

### 6.1 Main stem and branch system

Use tapered curved tubes generated from Catmull-Rom / cubic curves or a custom centreline mesh.

- Main stem is continuous and gently irregular, not a perfectly straight cylinder.
- Taper the radius from the basal diameter to the upper stem diameter.
- Primary branches attach at actual nodes, grow outward, then bend upward.
- Secondary branches emerge from primary branches, not randomly from empty space.
- Keep junctions joined. Overlapping tube ends must not reveal a black gap.
- Use separate lower, middle and upper stem materials only where age / light visibly changes them.
- Avoid visible decorative spherical nodes.

For close-up geometry, 8–12 radial segments are sufficient for small stems; larger stem sections may use 10–14. Reduce radial segments as the stem becomes thinner. Geometry should be smooth enough at the intended camera distance, not unnecessarily subdivided.

### 6.2 Real mustard lower leaf mesh

Do not use a simple stretched ellipse or a sinusoidal ribbon.

Recommended construction:
1. Define a 2D outline running from petiole attachment to terminal tip.
2. Create a large terminal lobe.
3. Add 1–3 smaller pairs of lateral lobes along the two margins.
4. Narrow the outline between lobes to create real sinuses.
5. Add small irregular crenations / teeth along the margins without replacing the large lobe structure.
6. Triangulate the outline.
7. Lift the centre around the midrib and create a gentle transverse cup.
8. Add shallow puckering and asymmetry.
9. Build the central midrib and secondary veins as separate tapered curves or integrated surface ridges.
10. Give petiole, midrib and lamina coherent attachment continuity.

A custom BufferGeometry or a ShapeGeometry outline with controlled vertex displacement can achieve this. The outline must be topologically clean and the underside must render correctly. Double-sided material is acceptable for thin lamina, but do not use double-sided rendering to hide bad normals.

### 6.3 Middle and upper leaves

Use separate templates / geometry profiles rather than scaling the lower blade to 40%.

- Middle leaves retain moderate lobing and smaller lateral lobes.
- Upper leaves become narrow and mostly entire.
- Upper leaves attach closer to their stem nodes and point upward / outward.
- Avoid amplexicaul / clasping leaf bases; the species description says the upper leaf base tapers and does not clasp the stem.

### 6.4 Flowers

Build a reusable flower group:
- Four separate clawed petals.
- Four green sepals under the corolla.
- Six stamens with tetradynamous length grouping.
- Small anthers.
- Compact central pistil / ovary.
- A short pedicel connecting flower to raceme.

The 1:1 macro flower needs true organ dimensions. The distant flower representation can be simplified to four petal surfaces and a tiny centre, but it must preserve the cruciform silhouette.

### 6.5 Buds

A mustard bud is not an oval bead. Use a compact elongated bud with four subtle sepal boundaries and a tapered attachment. Orient unopened buds near the raceme tip. Keep bud density irregular and stage-dependent.

### 6.6 Silique

Build a dedicated pod geometry, not an oversized tube scaled along Y.

- The valve-bearing body is 20–40 mm; with the separate 5–10 mm seedless beak, total fruit length is approximately 25–50 mm.
- Body width is 3–5 mm.
- Model a narrow cylindrical-to-slightly-four-angled cross-section.
- Create subtle valve midribs / longitudinal keels.
- Use slight constriction between developing seeds for a restrained torulose silhouette.
- Add a distinct 5–10 mm seedless terminal beak.
- Add a separate fruiting pedicel.
- The pod can curve gently, but should remain narrow.
- A close educational cutaway can reveal two locules, the false septum and 12–15 small seeds; keep this as a separate mesh state / exploded view.

### 6.7 Root model

An optional root cutaway should be generated by a separate function. Use one tapered central taproot and irregular lateral branches, with fine roots progressively thinner. Keep root depth around 0.6–0.8 m only as a generic *B. juncea* reference; do not invent a cultivar-specific lateral spread.

---

## 7. Materials and surface response

Colour values below are art-direction starting points, not calibrated botanical colour measurements. Compare against neutral-light photographs before final tuning.

| Part | Visual target | Material behaviour |
|---|---|---|
| Main stem | Light / medium natural green, locally darker at nodes | Matte, roughness roughly 0.75–0.9 |
| Leaf upper surface | Light to medium green, slightly rough | Roughness roughly 0.7–0.9; subtle wax / sheen only |
| Leaf underside | Slightly paler, muted green | Similar roughness, softer vein contrast |
| Midrib / petiole | Pale green to yellow-green | Slightly brighter than lamina, not white |
| Young raceme axis | Green, slender | Matte |
| Sepals / buds | Green, slightly darker than petal | Matte |
| Petals | Pale to bright yellow; natural variation | Thin, soft satin, not metallic |
| Young siliques | Medium green | Matte with gentle longitudinal highlights |
| Mature siliques | Green fading towards olive / straw | Drier, less saturated |
| Seeds | Brown / reddish-brown variation | Fine roughness and subtle reticulation |

Do not use:
- metallic leaf materials;
- mirror-like clearcoat;
- saturated neon yellow petals;
- perfectly uniform green across every organ;
- strong bump that makes the plant look pebbled;
- transparency as a substitute for thin geometry.

For realistic leaf translucency, use restrained back-light response / thin-surface shading. Keep the effect subtle; a translucent leaf should still look like a leaf, not a glowing green sheet.

---

## 8. Phenology: one plant, multiple believable states

BARI Sarisha-11 is an annual crop. The same plant does not show every organ at the same developmental stage.

Build stages as explicit parameters:

### Vegetative

- Full lower and middle foliage.
- No mature flowers / pods.
- Main stem and branches developing.
- Leaves retain the broad lower-to-narrow upper transition.

### Flowering

- Terminal and lateral racemes elongating.
- Green buds near growing tips.
- Open yellow flowers along racemes.
- Some older lower flowers may be fading.
- No requirement for every branch to have identical flower density.

### Flowering + fruiting

- New open flowers and buds remain near upper raceme growth.
- Developing green siliques occupy older flower positions lower on the raceme.
- Fruit orientation and length vary naturally.
- This is the preferred cinematic hero stage because it communicates the complete crop without pretending the plant has a single synchronized bloom.

### Mature / drying

- Most flowers are gone.
- Siliques are fully developed, transitioning towards straw / pale brown.
- Lower foliage becomes yellowing / senescent.
- Do not leave fresh flowers on every branch.

The site can animate wind continuously, but it should not animate the plant through a whole life cycle unless a time-based growth sequence is explicitly required.

---

## 9. Three.js implementation architecture

Recommended module split:

- mustard-specimen.mjs — public specimen builder, config and validation.
- mustard-stem.mjs — centreline, taper, branches and junctions.
- mustard-leaf.mjs — lower / middle / upper leaf outlines and veins.
- mustard-flower.mjs — flower, bud and raceme objects.
- mustard-silique.mjs — closed pod and optional cross-section.
- mustard-root.mjs — optional cutaway root system.
- mustard-materials.mjs — shared materials and subtle procedural surface maps.

If the first implementation needs to remain in one file, keep the functions separated internally and use named sections. Do not turn the entire BNC environment module into an untestable monolith.

### Rendering / batching rules

- Share geometry for repeated petals, buds, pod LODs and distant leaves.
- Use InstancedMesh for repeated flowers / pods where the material and geometry match.
- Keep the hero's large individual leaves separate so each can move naturally.
- Avoid one draw call for every vein. Merge / batch secondary veins or represent them in leaf surface geometry.
- Do not create hundreds of separate materials.
- Keep shadow casting selective. Small flower anatomy and far field plants do not need individual shadow maps.
- Compute geometry bounding boxes and spheres after all vertex edits.
- Use deterministic seeded variation so the same seed reproduces the same plant.

### Wind

- Wind direction must be coherent across the plant.
- The main stem bends gently; branch tips move more than branch bases.
- Petioles and leaf blades have slightly different wind response.
- A leaf should flex at its petiole / midrib rather than rotate like a rigid paddle.
- Use pivots / a lightweight bone rig or vertex deformation with a per-vertex wind weight.
- Do not apply unrelated sine waves to every flower cluster; that produces a vibrating artificial plant.

### Level of detail

Use projected screen size, not a hard-coded camera distance alone.

| LOD | When to use | Keep | Remove / simplify |
|---|---|---|---|
| LOD 0 — specimen close-up | Large in frame / macro camera | Actual lobed leaves, petioles, veins, flower anatomy, pod ridges and fruit beaks | Nothing visible at the current shot scale |
| LOD 1 — whole plant | Plant fits in frame | Correct branch graph, leaf families, four-petal flowers, buds, correct-size pods | Fine tertiary veins, tiny anther detail, seed cutaways |
| LOD 2 — crop row | Plant occupies a small part of screen | Overall silhouette, leaf transition, branching, flower / pod colour blocks | Detailed venation, stamens, individual seed structure |
| LOD 3 — distant field | Individual organs are sub-pixel | Height variation and yellow-green flowering canopy | Individual leaf and flower meshes; use impostor / compact instanced representation |

A useful initial screen-height policy is: LOD 0 above about 300 px; LOD 1 from about 80–300 px; LOD 2 below about 80 px; LOD 3 for distant field batches. Tune these values against the actual cinematic camera.

---

## 10. Current BNC code audit — what must change

Inspected current source:

- [experience/environment.mjs](../experience/environment.mjs)
- [experience/main.js](../experience/main.js)

The current hero builder is still a useful procedural base, but it is not yet a metre-authored BARI Sarisha-11 model.

### Current hero

| Current implementation | Current measurement | 1:1 target / issue |
|---|---:|---|
| Main stem curve | About 2.38 local units before terminal inflorescence | Build a metre-defined stem from the new cultivar profile |
| Terminal raceme addition | About 0.52 local units | Fit within total plant height of 1.20–1.30 m |
| Hero parent scale | 1.38 | Current scene scale is not metre-authored |
| Current total height | About 4.00 scene units after parent scale | Under the provisional 0.32 m / scene-unit mapping this reads as about 1.28 m, so total silhouette height is already close |
| Visible hero leaves | 9 | Local field trial recorded about 15.47 leaves per BARI-11 plant at 60 DAS |
| Largest leaf | 1.62 local units × 0.43 width before parent transform | About 71.5 cm × 19 cm under the provisional mapping; this is an extreme species-scale leaf, not a representative local oilseed leaf target |
| Primary side branches | 4 | Count is already within the 3–5 BARI-11 profile; improve attachment, length and secondary structure |
| Hero flowers | 58 open flowers and 32 buds in current code | Flower positions should be distributed along anatomically explicit racemes |
| Hero pods | 7 generic tubes | Too few for a fruit-heavy mature profile and not anatomically complete |

### Current field

- 90 × 80 = 7,200 plant placements.
- 6 leaves per plant, all using one shared broad wavy leaf geometry.
- 3 primary branches per field plant.
- 8 flower positions per plant maximum.
- Field plant height is generated from 0.92 to 1.58 scene units.
- Field pod geometry begins at one geometry unit in length, then instances are scaled from roughly 0.8 to 1.45 along its length.
- The field pod is therefore dramatically too long if the proposed 0.32 m / scene-unit mapping is used.
- Field leaf geometry needs three simplified silhouette families (lower, middle, upper), even if it does not carry macro veins.

### Specific correction

The most urgent fix is not a higher polygon count. It is a correct model graph and dimension system:

1. replace the one generic leaf profile with lower / middle / upper blade families;
2. attach 12–16 leaves at alternate stem nodes;
3. preserve 3–5 primary branches and give them real secondary axes;
4. spread individual flowers along racemes with pedicels;
5. make pods 30–50 mm long, not fractions of a metre;
6. add the four-sepal / six-stamen macro flower;
7. build all geometry in metres before connecting it to the site's display-scale adapter.

Do not use a field plant's simplified LOD as the hero plant. The hero should be the reference specimen from which field LODs are derived.

---

## 11. Dimension validation and acceptance tests

The builder should validate its output automatically. A visually attractive render is not proof of a 1:1 asset.

### Required runtime checks

- Root group has scale (1, 1, 1).
- Root origin lies at the soil line.
- Above-ground bounding-box height matches the selected preset: 1.20–1.30 m for the descriptor profile or approximately 0.8113 m for the Sylhet observed-field profile.
- Nominal target is 1.25 m for the descriptor preset; the measured Sylhet field preset is 0.8113 m.
- Branch count matches the selected phenotype: 3–5 for the descriptor profile; about 2–3 for the Sylhet field profile (approximate graph read-off, not a primary-only count).
- Visible leaf count is 12–16 for the developed reference stage; treat this as a field-stage reference, not a guaranteed mature-plant total.
- Lower-leaf blades lie inside the configured 0.15–0.30 m length range.
- Upper leaf blades do not exceed 0.10 m × 0.05 m.
- Flower petal length is 0.008–0.011 m and width 0.005–0.0075 m.
- Closed silique body is 0.020–0.040 m long and 0.003–0.005 m wide; selected field preset may target 0.0407 m total fruit length including the beak.
- The terminal beak is a distinct 0.005–0.010 m structure.
- No mesh is scaled independently to break its physical measurement.
- Geometry bounds update after custom vertex edits.

### Visual validation views

Produce four orthographic captures from the same specimen seed:

1. Front elevation — confirms total height, branch order, leaf transition and plant width.
2. Side elevation — exposes depth, leaf angles, branch overlap and stem curvature.
3. Top view — confirms leaf phyllotaxy and natural crown spread.
4. Macro close-up — verifies petal, sepal, stamen, leaf vein and silique dimensions.

Add a 1 m vertical reference ruler and a 10 cm grid / scale bar in a development-only viewer. The production site should not show the ruler.

### Real-world validation procedure

For a future definitive version, photograph an actual BARI Sarisha-11 plant:
- side, front, rear and top views;
- camera kept at a fixed distance / focal length;
- metre ruler placed in the same plane as the plant;
- individual lower, middle and upper leaves photographed flat beside a ruler;
- a flower photographed with a millimetre scale;
- at least three mature siliques with ruler and one opened fruit;
- root system photographed immediately after careful excavation, with a ruler.

A multi-view dataset can support reconstruction, but one casual photograph cannot recover hidden leaf surfaces, branch depth or a reliable 3D structure. Plant-phenotyping research identifies multi-view stereo, structure-from-motion, point clouds and organ-level segmentation as established approaches for measuring 3D plant architecture. [Harandi et al., Plant Methods, 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10288709/). A separate *B. juncea* image dataset with three side views (0°, 120°, 240°) and one top view demonstrates a useful capture pattern for mustard plants: [Mendeley Data — Indian Mustard multi-view image dataset](https://data.mendeley.com/datasets/n5ywfj4mhj/1).

---

## 12. Source library

### Bangladesh cultivar and field measurements

1. [Digital Herbarium of Crop Plants — BARI Sarisa-11](https://dhcrop.gau.edu.bd/bari-sarisa-11/) — cultivar-specific height, primary branches, leaf description, flower colour, silique count and seed count.
2. [BARC Hand Book of Agricultural Technology, 2013](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-barc/2024/12/053a0722429448d4903412ce683a7d06.pdf#page=62) — Bangladesh cultivar reference for BARI Sarisha-11.
3. [Rahman et al., “Growth and yield performance of mustard varieties under natural pest management condition,” Ecology Journal, 2022](https://journal.esbangladesh.org/public/Issues/Vol.%204%20No.%201%20%282022%29/Ecology%20Journal-Vol.%204%20No.%201%20%282022%291717690731.pdf) — Bangladesh field trial with BARI Sarisha-11 leaf number, branch development, flowers / inflorescence and reproductive measurements.
4. [Khulna University publication record — mustard variety trial](https://ku.ac.bd/publication-details/212) — Bangladesh Rabi 2016–17 trial, variety differences in plant height / yield.
5. [Gupta et al., Journal of the Sylhet Agricultural University, 2026](https://doi.org/10.3329/jsau.v13i1.93565) — 2019–20 farmer-field trial in Sylhet; BARI Sarisha-11 measured at 81.13 cm, approximately 2.5 branches per plant (graph read-off), 26.60 siliques per plant, 4.07 cm silique length and 10.80 seeds per silique.

### Botanical morphology

6. [World Flora Online — *Brassica juncea*](https://www.worldfloraonline.org/taxon/wfo-0000571186) — species-level leaf, flower, fruit and seed dimensions.
7. [Flora of China / eFloras — *Brassica juncea*](https://www.efloras.org/florataxon.aspx?flora_id=2&taxon_id=200009253) — lower and upper leaf morphology, inflorescence structure, pedicel and reproductive-organ description.
8. [NHM Wien — Botanik im Bild, *Brassica juncea*](https://flora.nhm-wien.ac.at/Seiten-Arten/Brassica-juncea.htm) — real specimen photograph and organ dimensions.
9. [FAO EcoCrop — *Brassica juncea*](https://ecocrop.apps.fao.org/ecocrop/srv/en/cropView?id=548) — annual herb habit and general 60–80 cm taproot depth.
10. [Biology of *Brassica juncea*, Bangladesh Biosafety](https://bangladeshbiosafety.org/wp-content/uploads/2017/06/Biology_of_Brassica_juncea_Mustard_In.pdf) — reproductive anatomy, including tetradynamous stamens and fruit structure.

### Plant architecture / measurement methods

11. [Yeganeh et al., Annals of Biological Research, 2012](https://www.scholarsresearchlibrary.com/articles/morphological-traits-of-indian-mustard-brasica-juncea-l-as-influenced-by-sowing-date-and-manure-fertilizers.pdf) — *B. juncea* stem-diameter data reported in millimetres across sowing-date treatments (about 5.17–11.63 mm in the displayed table); Iranian trial, not BARI Sarisha-11, so use only as a provisional stem-thickness envelope.
12. [Harper et al., The Plant Journal, 2020](https://onlinelibrary.wiley.com/doi/10.1111/tpj.14876) — 151-accession *B. juncea* architecture-trait variation.
13. [Harandi et al., Plant Methods, 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10288709/) — review of 3D plant representations, multi-view, point-cloud and organ-level phenotyping methods.
14. [Mendeley Data — multi-view Indian mustard image dataset](https://data.mendeley.com/datasets/n5ywfj4mhj/1) — side / top views and masks for 10 *B. juncea* genotypes; not established as BARI Sarisha-11.
15. [MDPI Foods, 2023 — *B. juncea* leaf-mustard germplasm variability](https://www.mdpi.com/2304-8158/12/23/4374) — valuable evidence of leaf-shape variability, but not a BARI-11 oilseed dimension standard.

---

## 13. Build decision

**Build the BARI Sarisha-11 mature specimen in metres with two explicit phenotype presets:** a 1.25 m cultivar-descriptor specimen (3–5 primary branches, 75–150 siliques, 12–15 seeds per silique) and a 0.8113 m Sylhet 2019–20 field-observed specimen (about 2.5 branches per plant, 26.60 siliques, 40.7 mm total fruit length and 10.80 seeds per silique). Both share anatomically plausible organ dimensions; change internode spacing, branch count and reproductive load rather than scaling the entire mesh uniformly. The standard default remains the 1.25 m descriptor preset until BNC confirms which field-grown variety / growth conditions it wants to represent.

The plant should be designed and validated as an individual specimen first. Once the 1:1 hero is correct, derive the field version from the same botanical parameters using simplified meshes and instancing. Never scale an anatomically incorrect field plant up and call it the hero.

This is the build target for the next implementation phase.

---

## 14. Implementation update — shared field geometry

**Repository implementation pass: 3 December 2026.** The first field LOD pass now consumes geometry exported by `createMustardFieldAssets(THREE)` in `experience/mustard-specimen.mjs`; the field no longer invents separate generic leaf, petal and pod proportions.

### Shared organ dimensions

| Field organ | Geometry source | Physical target |
|---|---|---:|
| Lower leaf blade | Shared lower family | 210–245 × 105–126 mm |
| Middle leaf blade | Shared middle family | 150–185 × 67–82 mm |
| Upper leaf blade | Shared upper family | 95–100 × 40–50 mm |
| Four-petal field flower | Shared petal profile | 10 mm petal length |
| Silique body | Same hero fruit geometry | 34 mm |
| Terminal beak | Same hero fruit geometry | 8.5 mm |
| Total silique | Body + beak | 42.5 mm |

The field uses two leaves from each family per plant (six visible leaf instances per plant) as a deliberate crop-row LOD; the standalone hero retains its fourteen-leaf specimen graph and full reproductive anatomy. Field flowers use a combined four-petal silhouette and centre, while the hero keeps separate sepals, six stamens and pistil geometry.

### Scene adapter and field population

- Botanical dimensions remain metres in the shared asset module.
- The cinematic environment uses 3.125 scene units per metre (1 scene unit = 0.32 m).
- Field plant height now varies from 0.82 to 1.30 m, converted to approximately 2.56–4.06 scene units.
- The existing 90 × 80 = 7,200 plant layout, row spacing, spatial tile partitioning and 24 Hz wind update remain.
- Field leaf instances are separated into lower, middle and upper InstancedMesh batches, then partitioned into spatial tiles. Each family has matching high- and low-detail geometry.
- Four-petal field flowers likewise have high/low tessellation variants. Tile visibility uses the shared spatial tile key so leaf and flower LODs switch together.
- Field siliques reuse the hero's 34 mm body + 8.5 mm beak geometry and receive the same metric conversion.

### Validation status

The module and runtime scripts pass JavaScript syntax parsing. Static checks confirm the shared asset contract, family-index remapping for wind updates, spatial-key matching, metre conversion, and cache-busted integration. A real WebGPU browser render, GPU frame-time measurement, and photograph-based visual comparison are still required before describing the model as visually or performance-validated.

---

## 15. Implementation update — articulated plant architecture

**Repository implementation pass: 3 December 2026.** The field and hero specimen now share the same structural vocabulary beyond leaf and flower silhouettes.

### Node-to-organ structure

- A central stem and soil collar ground each field plant.
- Six field leaves are distributed through lower, middle and upper zones. Each lamina begins at the end of a shared 58 mm curved petiole; a small node marks the petiole's attachment to the central stem.
- Primary branches attach at staggered stem heights. Field plants vary between two, three and four primary branches according to their growth-stage seed.
- Each primary branch can carry one or two secondary branches. Secondary axes are attached at different positions along the primary branch, not placed as independent floating stems.
- The terminal raceme grows from the upper central stem. Every primary and secondary branch can carry its own lateral raceme axis.
- Flowers are positioned along those axes and joined by individual pedicels. Closed buds sit near raceme tips; developing siliques attach lower on lateral racemes.
- The hero specimen uses four primary branches and two secondary branches per primary, with pod totals distributed over the terminal, primary and secondary racemes to preserve the selected cultivar profile's aggregate fruit count.

### Instanced field architecture

| Instance family | Maximum capacity |
|---|---:|
| Main stems | 7,200 |
| Primary branches | 28,800 |
| Secondary branches | 57,600 |
| Petioles | 43,200 |
| Raceme axes | 93,600 |
| Flowers | 57,600 |
| Stem / branch / leaf junction nodes | 129,600 |
| Buds | 93,600 |
| Siliques | 21,600 |

These are allocated upper bounds, not the actual active counts in every scene. Plants below the corresponding growth stage use fewer branch, raceme, bud, flower and pod instances. The existing spatial partitioning keeps each family split into independently cullable field tiles.

### Validation notes

JavaScript syntax checks and static integration assertions pass for the new shared assets, metre conversions, variable branch counts, petiole-to-lamina transforms, primary/secondary raceme construction and instance capacities. Visual attachment, collision, shadow behaviour, browser WebGPU output and frame time still require a live-browser inspection.


## 16. Macro organ implementation — 3 December 2026

The hero flower geometry is now split into independently readable organ layers:

- Four 10 mm clawed petals with a narrow basal claw, broad rounded limb, shallow cupping and vertex-colour variation.
- Four sepals beneath the corolla, arranged in alternating pairs.
- Six stamens in the tetradynamous 4-long + 2-short arrangement, each with a separate anther.
- A superior bicarpellate ovary, style and bifid stigma.
- Four basal nectary bodies, differentiated by scale.
- Raceme instancing keeps petals, sepals, stamens, gynoecium and nectaries as separate instanced layers. Field flowers retain compact shared geometry; the complete flower is only used in the specimen/macro inspection.

The silique macro cutaway uses two sculpted green valve surfaces with a subtle ridge/wax colour field; parted valves expose two seed locules, a central false septum, persistent replum margins, fourteen illustrative mustard seeds (seven per locule), and fine funiculi. A separate beak retains the 8.5 mm extension above the 34 mm body. Seed shape/reticulation is a visual scale study, not a claim that each mature cultivar pod contains exactly fourteen seeds.

The isolated viewer now has Whole plant / Flower / Silique cutaway selection. The latter two are rendered at the geometry's metre dimensions without the website scale adapter. Field petal and pod materials enable their shared geometry's vertex colours; field instance counts and culling logic are unchanged.


## 17. Macro reference correction — 3 December 2026

Species-level descriptions and the inspected close photographs support the current petal and sepal dimensions, but exposed that the previous anther mesh was short and visually merged with the filament material. The updated macro flower keeps independent filament and anther layers:

- Petal: 10 × 5.8 mm, clawed, obovate limb with a rounded apex.
- Sepal: 5.4 × 1.15 mm.
- Filaments: 4.1 mm for the shorter pair and 5.8 mm for the longer four.
- Anthers: elongated ovoids, 1.8 mm long, separately shaded golden yellow.
- Overall flower envelope: approximately 18 mm, calculated from the radial petal layout rather than asserted as an exact BARI cultivar measurement.

Species sources give broader seed ranges (commonly 6–15 per locule), but the local BARI Sarisha-11 descriptor used for this model reports 12–15 seeds per whole silique. The cutaway therefore retains fourteen total seeds, seven per locule, as a local cultivar teaching configuration. The silique model remains 34 mm body + 8.5 mm seedless beak (42.5 mm total), approximately 4 mm wide, with restrained surface relief to match photographs of smooth, slender green fruits.

The direct photograph comparison does not justify stronger pod lobing or a larger seed count for the local cultivar. Keep the pod wall narrow and smooth; reserve explicit valve separation, replum and septum for the educational cutaway view.
