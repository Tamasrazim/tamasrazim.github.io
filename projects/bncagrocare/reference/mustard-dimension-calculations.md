# BNC AgroCare — Mustard Model Dimension Calculations

> **Companion to:** [mustard-botanical-reference.md](./mustard-botanical-reference.md)  
> **Purpose:** convert botanical measurements and the current BNC Three.js implementation into explicit dimensions, scale conversions, field-density calculations, geometry budgets, and implementation targets.  
> **Research checked:** 3 December 2026  
> **Status:** calculation/specification document. This file does not modify the website and does not present modelling estimates as measured cultivar traits.

---

## 1. Inputs and evidence hierarchy

This document uses four labels:

- **SOURCE:** measurement or statement reported by a botanical flora, Bangladesh cultivar handbook, or field experiment.
- **CALCULATED:** arithmetic derived directly from source values or current code.
- **MODEL TARGET:** proposed dimensions for a recognisable 3D specimen, chosen inside or near documented botanical ranges.
- **UNVERIFIED ART DIRECTION:** a visual choice where a cultivar-specific measurement was not found. It must not be presented as botanical fact.

The primary model remains an oilseed *Brassica juncea* plant inspired by BARI Sarisha-11. BARI Sarisha-16 is a separate tall-form option. Do not blend measurements from *B. napus*, *B. rapa*, or leaf-mustard accessions into the Sarisha-11 profile.

### Primary source values

| Measurement | Reference value | Evidence type |
|---|---:|---|
| BARI Sarisha-11 plant height | 120–130 cm | SOURCE — BARC handbook |
| Sarisha-11 height in SAU 2015–16 experiment | 127.36 cm | SOURCE — varietal-effect mean |
| Sarisha-11 branches per plant | 13.74 | SOURCE — SAU varietal-effect mean |
| Sarisha-11 siliques per plant | 179.58 | SOURCE — SAU varietal-effect mean |
| BARC Sarisha-11 siliques per plant | 75–150 | SOURCE — cultivar handbook range |
| BARC Sarisha-11 seeds per silique | 12–15 | SOURCE |
| BARC Sarisha-11 1000-seed weight | 3.5–4.0 g | SOURCE |
| BARI Sarisha-16 plant height | 175–190 cm | SOURCE — BARC handbook |
| BARI Sarisha-16 siliques per plant | 180–200 | SOURCE — BARC handbook |
| Sarisha-11 field-trial spacing treatments | 25 × 5, 30 × 5, 35 × 5, 40 × 5 cm | SOURCE — SAU experiment |
| *B. juncea* lower leaf blade | commonly 6–30 cm long; wider extremes occur | SOURCE — Flora of China |
| *B. juncea* petiole | commonly 2–8 cm | SOURCE — Flora of China |
| Upper leaf | up to about 10 × 5 cm in the cited flora description | SOURCE |
| Petal | 6.5–13 mm long × 5–7.5 mm wide | SOURCE |
| Sepal | 3.5–7 mm long × 1–1.7 mm wide | SOURCE |
| Filament | 4–7 mm | SOURCE |
| Anther | 1.5–2 mm | SOURCE |
| Silique | commonly 3–5 cm; broader 2–6 cm range | SOURCE |
| Silique width | approximately 3–5 mm in the cited description | SOURCE |
| Seedless beak | commonly 5–10 mm; broader extremes to 15 mm | SOURCE |
| Seed diameter | approximately 1–1.7 mm | SOURCE |

**Important distinction:** the SAU branch and silique values are a particular study's varietal-effect means under its experimental conditions. BARC's 75–150 siliques is a cultivar handbook range. The values differ; neither should be treated as a fixed count for every plant. The SAU thesis also reports a 30 × 5 cm geometry mean of 141.13 siliques per plant, which is a planting-geometry effect averaged across tested varieties, not the same statistic as the Sarisha-11 varietal mean.

---

## 2. Provisional world scale

### 2.1 Chosen scale

**MODEL TARGET: 1.00 Three.js world unit = 0.32 metres.**

This is a proposed calibration based on the current hero plant's source geometry and object scale. The code has no explicit metre-unit contract, so this scale is a modelling convention to validate, not a fact already guaranteed by the renderer.

The existing hero specimen has:

- main stem curve ending at local Y = 2.38 units;
- terminal raceme adding approximately 0.52 units;
- total local height = 2.90 units;
- parent object scale = 1.38.

Calculation:

**2.90 × 1.38 = 4.002 scene units**

**4.002 × 0.32 = 1.28064 m**

**Calculated hero height: 1.281 m.**

This falls inside the BARC BARI Sarisha-11 height range of 1.20–1.30 m and is close to the SAU experimental height of 1.2736 m.

### 2.2 Conversion factors

| Conversion | Formula |
|---|---|
| World units to metres | metres = units × 0.32 |
| Metres to world units | units = metres ÷ 0.32 |
| Hero-local units to metres | metres = localUnits × 1.38 × 0.32 |
| Hero-local unit multiplier | 1.38 × 0.32 = 0.4416 m |
| Centimetres to world units | units = centimetres ÷ 32 |
| Millimetres to world units | units = millimetres ÷ 320 |

The conversion should be applied consistently to the plant model, field spacing, camera path, terrain, and any measurement overlays if the whole environment is to be physically scaled. Do not convert plant geometry alone and leave scene distances undocumented.

### 2.3 Recommended crop-height profiles

| Profile | Physical height | Three.js world height |
|---|---:|---:|
| Sarisha-11 lower reference | 1.20 m | 3.75 units |
| Sarisha-11 nominal reference | 1.25 m | 3.906 units |
| Sarisha-11 upper reference | 1.30 m | 4.063 units |
| Sarisha-16 lower reference | 1.75 m | 5.469 units |
| Sarisha-16 upper reference | 1.90 m | 5.938 units |

The current hero's 4.002-unit height equals 1.281 m under this convention. It can remain the initial Sarisha-11 hero height; no height correction is necessary unless a more exact 1.25 m target is desired.

---

## 3. Hero plant dimensions

### 3.1 Overall plant

**MODEL TARGET — BARI Sarisha-11 profile**

- overall height: 1.20–1.30 m;
- nominal build height: 1.25–1.28 m;
- main stem: upright, slender and herbaceous;
- branching: upper-biased, irregular axillary branches;
- flowering: terminal and branch-tip racemes;
- lower foliage: broader and more divided;
- upper foliage: smaller and simpler.

A reliable cultivar-specific mature canopy width was not found in the sources used here. Do not claim one as measured. For layout testing only, a 0.6–0.9 m hero foliage envelope can be used as **UNVERIFIED ART DIRECTION**, then adjusted against photographs of the selected local cultivar.

### 3.2 Nodes and vertical placement

The general crop-biology reference describes approximately 15–30 stem nodes and node intervals around 5–10 cm in developed Brassica plants. It is a broad architecture reference, not a precise Sarisha-11 node count.

For a 1.25 m model:

- at 5 cm spacing: 1.25 ÷ 0.05 = 25 intervals;
- at 7.5 cm spacing: 1.25 ÷ 0.075 = 16.7 intervals;
- at 10 cm spacing: 1.25 ÷ 0.10 = 12.5 intervals.

**MODEL TARGET:** use 17–20 visible node positions along the developed main axis, with an average interval around 6–7.5 cm. Some nodes will not carry a retained leaf or branch by the flowering stage. The branch pattern must not be a perfect evenly spaced ladder.

### 3.3 Branch count

The SAU study recorded 13.74 branches per Sarisha-11 plant as the varietal-effect mean at harvest.

**MODEL TARGET:** approximately 12–14 primary branches for a well-developed Sarisha-11-inspired hero, with variation between specimens. Some branch axes may be short, occluded, or end before a large raceme develops.

Do not interpret 13.74 as a requirement to render fourteen identical full-length branches on every plant.

### 3.4 Leaf count and placement

A government crop-biology reference gives roughly 10–15 leaves for a developed crop plant, while leaf-mustard accessions show wider variation. The oilseed hero should therefore use a modest, cultivar-inspired number of retained leaves rather than a dense vegetable-mustard rosette.

**MODEL TARGET:** 12–16 visible leaves across the complete hero, distributed by position:

| Position | Suggested count | Shape |
|---|---:|---|
| Lower / basal | 5–7 | Broad terminal lobe, smaller lateral lobes |
| Middle | 3–5 | Medium, partly lobed or toothed |
| Upper | 2–4 | Narrow, simpler, tapering base |
| **Total** | **12–16** | Gradual transition |

These are geometry-budget targets, not a published Sarisha-11 leaf-count specification. Branch leaves should be included in the total rather than added as a second uncounted population.

---

## 4. Leaf dimension calculations

World Flora Online's cited Flora of China description gives lower leaf blades commonly around 6–30 cm long, with much larger extremes in some material; petioles are commonly 2–8 cm. Upper leaves are reduced and described up to approximately 10 × 5 cm.

For a manageable oilseed hero, select a subset of the broad species range rather than modelling the rare maximum leaf.

### 4.1 Proposed physical dimensions

| Leaf family | Blade length | Blade full width | Status |
|---|---:|---:|---|
| Basal | 20–30 cm | 8–15 cm | MODEL TARGET inside common lower-leaf range |
| Middle | 12–20 cm | 5–10 cm | MODEL TARGET/interpolation |
| Upper | 5–10 cm | 2–5 cm | MODEL TARGET within upper-leaf description |

The middle-leaf range is an interpolation for modelling, not a discrete published measurement.

### 4.2 Convert physical blade dimensions to hero-local geometry

Hero-local conversion factor = 0.4416 metres per local geometry unit.

**local dimension = physical metres ÷ 0.4416**

| Leaf family | Local geometry length | Local geometry width |
|---|---:|---:|
| Basal | 0.453–0.680 units | 0.181–0.340 units |
| Middle | 0.272–0.453 units | 0.113–0.226 units |
| Upper | 0.113–0.226 units | 0.045–0.113 units |

Use the geometry's **full width**, not the half-width, for this conversion. If a leaf mesh defines half-width internally, pass the full physical width as the width parameter only when the function's contract uses that convention.

### 4.3 Current hero leaf size audit

The current createPlant() leaf specifications include a largest leaf with:

- length = 1.62 local units;
- width = 0.43 local units.

Converted size:

- length: 1.62 × 0.4416 = 0.7154 m (71.5 cm);
- width: 0.43 × 0.4416 = 0.1899 m (19.0 cm).

The length is close to the broad, uncommon 80 cm flora extreme, but substantially larger than the 6–30 cm common range used for the base model. The width is also above the 15 cm common width limit in the cited flora description.

**Calculation conclusion:** reduce the hero's largest baseline leaf rather than carrying the current 71.5 cm blade into every Sarisha-11 specimen. Keep unusually large leaves as rare cultivar/accession variation only after photographic confirmation.

### 4.4 Leaf construction proportions

For a basal leaf, the geometry should allocate most of its visual mass to one terminal lobe. Use 1–3 smaller lateral lobes on each side, irregular in size and position. Middle leaves should progressively lose incision depth; upper leaves should be narrow and mostly entire.

The current hero createLeaf() creates a long blade with sinusoidal edge waves and vein relief, but it does not create clearly separated lateral lobes. Its current silhouette is therefore not equivalent to a true lyrate-pinnatifid or pinnatisect basal mustard leaf.

Do not confuse a wavy margin with a lobed leaf.

---

## 5. Flower and reproductive structure calculations

### 5.1 Hero flower size

Species flora dimensions:

- petals: 6.5–13 mm long × 5–7.5 mm wide;
- sepals: 3.5–7 mm long × 1–1.7 mm wide;
- filaments: 4–7 mm;
- anthers: 1.5–2 mm.

The flower has four petals and six stamens: four long and two short.

### 5.2 Current hero petal scale audit

In the current addFlower() helper:

- petal local X scale = flowerScale × 0.44;
- petal local Z scale = flowerScale × 0.23;
- flower scale ranges approximately 0.052–0.072;
- parent scale = 1.38;
- world calibration = 0.32 m per world unit;
- petal geometry X runs from 0 to 1;
- petal geometry Z width is approximately 0.98 units.

Calculated petal dimensions:

| Dimension | Derived physical size |
|---|---:|
| Petal length | 10.1–14.0 mm |
| Petal width | 5.2–7.2 mm |

This is close to the species-level flora dimensions. The uppermost length estimate is slightly above the 13 mm common upper measurement, but remains close enough for modest artistic variation.

**Preserve this flower-size scale as a starting point.** Improve the actual petal silhouette and attachment anatomy before enlarging the flowers.

### 5.3 Flower anatomy budget

For every full-detail hero flower:

- 4 curved petals;
- 4 green sepals;
- 6 stamens (4 longer, 2 shorter);
- 1 central pistil/ovary;
- optional small nectary details for extreme macro shots.

Use the six-stamen arrangement only where the camera can resolve it. Field LOD flowers need the correct four-petal silhouette and yellow colour; individual anthers are not needed in distant geometry.

### 5.4 Raceme length and flower count

A raceme is an elongated axis with individual pedicels. It is not a spherical cluster. The youngest buds are typically near the growing tip; open flowers occur below them; older flowers and developing fruits occur lower on a maturing axis.

The cited flora descriptions provide fruiting raceme and pedicel ranges, but the sources used here do not give a dependable universal flower count per Sarisha-11 raceme. Therefore:

- do not calculate flowers per plant by multiplying a guessed number of flowers per branch;
- do not infer flower count directly from the final silique count;
- choose the hero raceme flower count from close photographic reference and camera composition;
- label it as a modelling choice, not a cultivar measurement.

### 5.5 Silique dimensions

| Part | Physical target |
|---|---:|
| Whole silique length | 30–50 mm common range |
| Silique width | 3–5 mm |
| Seedless beak | 5–10 mm common range |
| Fruiting pedicel | 8–15 mm common range |
| Seed diameter | 1–1.7 mm |

A silique should be narrow, with a visible valve midrib and terminal seedless beak. It must not look like a pea pod. Use ascending to spreading orientation with controlled natural variation; do not align every fruit perfectly vertical.

### 5.6 Mature pod count

The sources provide two different Sarisha-11 values:

- BARC handbook: 75–150 siliques per plant;
- SAU 2015–16 varietal-effect mean: 179.58 siliques per plant.

A separate SAU planting-geometry mean for 30 × 5 cm was 141.13 siliques per plant across the tested variety set. These are different studies/statistical effects. They are not interchangeable.

For a fully mature Sarisha-11-inspired hero, use 75–150 siliques as the baseline handbook range, with 179.58 retained as a documented trial result. For a peak-flowering hero, use fewer visible young fruits and more open flowers; do not force the mature pod count into an early flowering specimen.

---

## 6. Stem and branch scale targets

The references used here do not provide a reliable Sarisha-11 stem diameter series. Do not label invented stem thicknesses as research measurements.

**UNVERIFIED ART DIRECTION — starting geometry only:**

| Part | Initial diameter target |
|---|---:|
| Main stem near base | 10–18 mm |
| Main stem near upper flowering zone | 4–8 mm |
| Primary branches near attachment | 3–6 mm |
| Distal branch/raceme axis | 1.5–3 mm |

These are visual engineering targets to keep the plant slender and herbaceous at 1.25 m height. They must be checked against real local photographs, because stem thickness changes with cultivar, stand density, nutrition, and maturity.

The current hero tube uses a basal radius of 0.035 local units and a tip radius of 0.009 local units. Converted using the proposed calibration:

- basal diameter: 2 × 0.035 × 0.4416 = 30.9 mm;
- tip diameter: 2 × 0.009 × 0.4416 = 7.95 mm.

The base therefore renders approximately 31 mm thick. This is a calculated property of the current code, **not a measured mustard stem diameter**. It may read too heavy at the soil line; use local field photographs to decide whether to reduce it.

---

## 7. Existing hero model audit

Current implementation in experience/environment.mjs and experience/main.js:

| Component | Current implementation | Calculated/observed result |
|---|---|---|
| Main stem curve | 0 to 2.38 local units | 1.050 m after parent scale |
| Terminal raceme extension | about 0.52 local units | 0.230 m |
| Total height | 2.90 local units × 1.38 | 1.281 m at proposed calibration |
| Stem node meshes | 6 | Fewer than 15–30 broad crop-architecture reference |
| Main hero leaves | 9 | Below 12–16 proposed hero budget |
| Primary side branches | 4 | Below the 13.74 SAU varietal-effect mean |
| Branch racemes | 4 | Four side racemes |
| Terminal raceme | 1 | One main raceme |
| Total current flowers | 58 | 4 × 8 + 26; modelling choice |
| Total current buds | 32 | 4 × 5 + 12; modelling choice |
| Current young siliques | 7 | Far below mature-plant counts; suitable only as a flowering/early fruit transition |

The current hero's total height is already useful. Its biggest botanical gaps are not the overall height; they are the too-large/repeated leaf geometry, too few structural nodes/branches, and the limited reproductive architecture.

---

## 8. Current field model — physical scale audit

### 8.1 Field grid

Current constants:

- columns: 90;
- rows: 80;
- total plants: 90 × 80 = 7,200;
- X pitch: 1.29 scene units;
- Z pitch: 1.48 scene units;
- staggered row X offset: 0.645 scene units.

At 0.32 m per unit:

| Axis | Scene pitch | Physical pitch |
|---|---:|---:|
| Along X / within row | 1.29 | 0.4128 m |
| Along Z / between rows | 1.48 | 0.4736 m |
| Half-row stagger | 0.645 | 0.2064 m |

The current field therefore represents approximately **41.3 cm between plants along a row and 47.4 cm between rows**, if the proposed scale is adopted.

This is much more open than the Bangladesh field-trial geometries of 25–40 cm between rows and 5 cm between plants.

### 8.2 Approximate footprint

Using the current index ranges, stagger, jitter, and small sinusoidal displacement:

- X scene span ≈ 115.655 units;
- Z scene span ≈ 117.36 units.

At 0.32 m per unit:

- X footprint ≈ 37.01 m;
- Z footprint ≈ 37.56 m;
- area ≈ 1,389.90 m².

The edge calculation is approximate because the code adds per-instance random jitter and a small sinusoidal position offset.

### 8.3 Current population density

7,200 ÷ 1,389.90 = 5.18 plants/m².

Equivalent density ≈ **51,800 plants/ha**.

Using the regular grid cell area gives a close cross-check:

- 0.4128 m × 0.4736 m = 0.1955 m²/plant;
- 1 ÷ 0.1955 = 5.12 plants/m².

The small difference is due to field boundary/edge calculations.

### 8.4 Bangladesh experimental spacing comparison

The SAU experiment tested 25 × 5, 30 × 5, 35 × 5 and 40 × 5 cm row × plant arrangements.

Population density formula:

**plants/m² = 1 ÷ (row spacing in metres × in-row spacing in metres)**

| Trial geometry | Area per plant | Idealized density | Plants over current 1,389.90 m² |
|---|---:|---:|---:|
| 25 × 5 cm | 0.0125 m² | 80.0/m² | ≈ 111,192 |
| 30 × 5 cm | 0.0150 m² | 66.7/m² | ≈ 92,660 |
| 35 × 5 cm | 0.0175 m² | 57.1/m² | ≈ 79,423 |
| 40 × 5 cm | 0.0200 m² | 50.0/m² | ≈ 69,495 |

These are idealized stand calculations that assume every planting position is occupied. They do not account for field edges, paths, seedling loss, thinning, or survival.

The 2015–16 SAU study found BARI Sarisha-11 performed best in the 35 × 5 cm combination for its one-year, one-location experiment; 30 × 5 cm was statistically close in yield. The thesis itself cautions against universalizing a single year's single-location result.

### 8.5 What this means visually

At the proposed 0.32 m/unit scale, the existing 7,200-plant field is approximately 37 × 38 m but has a much lower density than the cited experimental plots.

For the same footprint, a literal trial-density representation would require roughly 69,000–111,000 plant positions for the cited 40 × 5 to 25 × 5 cm geometries. That is not an instruction to multiply geometry immediately. It is a warning that the current field is a stylized, widely spaced plant layout rather than a physical crop stand.

Possible design choices:

1. **Photographic density over physical count:** retain a manageable number of instances but enlarge/overlap foliage carefully and hide the gaps with correct canopy structure. This is cheaper but is not a physically populated crop.
2. **Smaller physical plot:** retain 7,200 plants and reduce the field footprint to a crop-plot size consistent with chosen row spacing.
3. **True stand population:** increase the instance population and use aggressive spatial tiling, LOD and simplified far-field materials.

Do not call option 1 physically accurate crop spacing.

---

## 9. Existing field crop height mismatch

The field generator currently sets the per-plant height to:

**height = 0.92 + random() × 0.66**

So the height interval is 0.92–1.58 scene units.

At 0.32 m per scene unit:

- minimum: 0.294 m;
- mean: 1.25 × 0.32 = 0.400 m;
- maximum: 0.506 m.

Compare that with the BARI Sarisha-11 reference of 1.20–1.30 m.

**Calculated conclusion:** under the scale that makes the hero botanically correct, field instances are only about 23–40% of the local cultivar's mature height. Their mean height is about 31% of the 1.28 m hero height.

A mixed-stage field may include young plants, but the current field height distribution makes every instance a short juvenile-sized specimen. That does not match a field dominated by peak-flowering mature plants.

**MODEL TARGET for a mature Sarisha-11 field population:** 1.10–1.35 m (3.44–4.22 world units), with a distribution centred around the chosen cultivar profile. A small minority of younger or shorter plants may be retained for variation.

If the field is meant to show a genuine mix of age stages, define stage-specific height and maturity together. Do not randomize height independently from flowering, pod count, and leaf development.

---

## 10. Current field instance and triangle budget

The current code uses one central stem, one root collar, three branches, six leaves, eight maximum blooms, and up to three pods per instance. The bloom and pod counts change with the maturity value.

### 10.1 Instance counts for 7,200 plants

| Part | Per-plant code budget | Total |
|---|---:|---:|
| Central stems | 1 | 7,200 |
| Root collars | 1 | 7,200 |
| Branches | 3 | 21,600 |
| Leaves | 6 | 43,200 |
| Buds | 3 | 21,600 |
| Maximum flower capacity | 8 | 57,600 flowers |
| Maximum petal capacity | 32 | 230,400 petals |
| Maximum pod capacity | 0.72 average capacity | 5,184 pods |

Expected flowers if the seeded random maturity values are uniformly distributed:

- 5.5% of plants: 0 flowers;
- 12.5%: 3 flowers;
- 73%: 8 flowers;
- 9%: 5 flowers.

Expected flowers/plant:

**(0.055×0) + (0.125×3) + (0.73×8) + (0.09×5) = 6.665**

**6.665 × 7,200 ≈ 47,988 flowers**

Expected field petals ≈ **47,988 × 4 = 191,952**.

Expected pods under the current maturity thresholds:

- 76–84% maturity: 1 pod;
- 84–93%: 2 pods;
- 93–100%: 3 pods.

Expected pods/plant:

**(0.08×1) + (0.09×2) + (0.07×3) = 0.47**

**0.47 × 7,200 ≈ 3,384 pods**

These are expected values under a uniform maturity distribution, not exact counts for every deterministic seed. The code's maximum capacities are not the same as the expected active instance counts.

### 10.2 Triangle calculations after the field-geometry reduction

The current performance revision uses:

- field high leaf surface: 12 rows × 6 columns;
- distant leaf LOD: 6 rows × 4 columns;
- field high petal surface: 6 rows × 4 columns;
- distant petal LOD: 4 rows × 3 columns.

A rectangular grid has two triangles per cell.

| Geometry | Calculation | Triangles per instance |
|---|---:|---:|
| High leaf | 12 × 6 × 2 | 144 |
| Distant leaf | 6 × 4 × 2 | 48 |
| High petal | 6 × 4 × 2 | 48 |
| Distant petal | 4 × 3 × 2 | 24 |

If all 43,200 field leaves used high geometry:

**43,200 × 144 = 6,220,800 triangles**

If all used distant leaf geometry:

**43,200 × 48 = 2,073,600 triangles**

At the expected 191,952 petal instances:

- all high petals: 191,952 × 48 = 9,213,696 triangles;
- all distant petals: 191,952 × 24 = 4,606,848 triangles.

**Leaves + petals only:**

- all-high theoretical case ≈ 15.43 million triangles;
- all-low theoretical case ≈ 6.68 million triangles.

These totals exclude stems, branches, root collars, buds, flower centres, pods, grass, field details, hero specimen, shadows, and post-processing. The real scene is a mixture of high and low LODs, so the all-high/all-low values are bounding estimates, not measured GPU workload.

### 10.3 Geometry-budget conclusion

The current six-leaf/three-branch/eight-bloom field plant is an intentionally simplified instance, not a complete botanical plant. Keep that distinction explicit.

For distant LODs, preserve:
- plant height and upright silhouette;
- broad lower foliage versus narrow upper foliage;
- elongated raceme profile;
- mature/vegetative/flowering stage identity.

Reduce first:
- fine veins;
- petal subdivisions;
- sepals and stamens;
- small surface relief;
- invisible branch detail.

Do not simplify the silhouette into a generic round shrub.

---

## 11. Recommended parameter sheet

The following is a **starting specification**, not a literal code patch. Values marked as estimates should be validated against real BARI Sarisha-11 photographs before final modelling.

| Parameter | Recommended starting value | Basis |
|---|---:|---|
| World scale | 0.32 m/unit | Calculated calibration |
| Hero height | 1.25–1.28 m | BARC/SAU local reference |
| Hero node positions | 17–20 | Derived from 5–10 cm spacing range |
| Hero primary branches | 12–14 | SAU mean 13.74 |
| Hero visible leaves | 12–16 | Model target within broad crop morphology |
| Basal blade length | 20–30 cm | Model target in common flora range |
| Basal blade width | 8–15 cm | Model target |
| Middle blade length | 12–20 cm | Interpolated model target |
| Middle blade width | 5–10 cm | Interpolated model target |
| Upper blade length | 5–10 cm | Model target within flora upper-leaf limit |
| Upper blade width | 2–5 cm | Model target within flora upper-leaf limit |
| Petal length | 8–11 mm preferred | Inside flora common range |
| Petal width | 5–7.5 mm | Flora range |
| Sepal length | 4–6 mm | Flora common range |
| Filament length | 4–7 mm | Flora range |
| Silique length | 30–50 mm | Flora common range |
| Silique width | 3–5 mm | Flora range |
| Silique beak | 5–10 mm | Flora common range |
| Mature Sarisha-11 siliques | 75–150 | BARC handbook; SAU mean 179.58 noted separately |
| Mature field height | 1.10–1.35 m | Design interval around local height reference |
| Field rows and density | explicit profile required | Existing grid is not physically matched |

### Example profile object

~~~js
// Proposed measurement profile for a future botanical generator.
// Dimensions are metres. Convert to world units using metresPerUnit.
export const SARISHA_11_PROFILE = {
  species: "Brassica juncea",
  cultivarReference: "BARI Sarisha-11",
  metresPerUnit: 0.32,

  heightM: {
    min: 1.20,
    target: 1.25,
    max: 1.30
  },

  structure: {
    visibleNodePositions: [17, 20],
    primaryBranches: [12, 14],
    visibleLeaves: [12, 16]
  },

  leavesM: {
    basal:  { length: [0.20, 0.30], width: [0.08, 0.15] },
    middle: { length: [0.12, 0.20], width: [0.05, 0.10] },
    upper:  { length: [0.05, 0.10], width: [0.02, 0.05] }
  },

  flower: {
    petalLength: [0.0065, 0.013],
    petalWidth: [0.005, 0.0075],
    petals: 4,
    sepals: 4,
    stamens: 6,
    longStamens: 4,
    shortStamens: 2
  },

  siliqueM: {
    length: [0.03, 0.05],
    width: [0.003, 0.005],
    beakLength: [0.005, 0.010]
  }
};
~~~

Range arrays in this profile are design inputs, not statistical distributions. A future generator should sample with deterministic seeded distributions and positional rules rather than uniform-randomly selecting every attribute.

---

## 12. Build order based on the calculations

1. **Lock the unit convention** and validate the hero against a 1.25–1.28 m measuring guide.
2. **Correct the hero leaves**: reduce the current 71.5 cm largest blade to the 20–30 cm baseline target, and implement true terminal/lateral lobes.
3. **Replace the six-node layout** with a node hierarchy, then select 12–14 primary branch positions with irregular lengths.
4. **Keep petal size close to current**: it already calculates near the species-level flower measurement.
5. **Build racemes as elongated axes** with pedicels and ordered bud/flower/fruit stages.
6. **Improve siliques** using the 30–50 mm body and 5–10 mm beak reference.
7. **Fix field height distribution**: current field plants calculate to 0.29–0.51 m at the proposed unit scale.
8. **Decide whether the field is stylized or physically dense** before changing the 7,200-instance grid. A true 37 × 38 m trial-density field would require tens of thousands of plant positions.
9. **Keep tile culling and field LOD**. The field should use much less geometry per plant than the hero.
10. **Inspect at the actual camera positions**. A close macro, crop-height view, canopy reveal, and distant aerial shot need different levels of geometry.

---

## 13. Source and calculation notes

### Botanical morphology
- [World Flora Online — *Brassica juncea*](https://www.worldfloraonline.org/taxon/wfo-0000571186) — Flora of China and Flora of North America measurements for leaves, petioles, flowers, stamens, fruit, beak, and seeds.
- [Flora of China via eFloras — *Brassica juncea*](https://www.efloras.org/florataxon.aspx?flora_id=2&taxon_id=200009253) — species-level diagnostic measurements.

### Bangladesh cultivar data
- [BARC — Hand Book of Agricultural Technology (2013), page 47 / PDF page 62](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-barc/2024/12/053a0722429448d4903412ce683a7d06.pdf#page=62) — Sarisha-11 and Sarisha-16 cultivar values.
- [Jahan, M. R. (2016), Sher-e-Bangla Agricultural University — Planting Geometric Effect on Growth and Yield of Rapeseed and Mustard](https://saulibrary.edu.bd/daatj/public/uploads/REG.%20NO.%20%2015-06878_11.pdf) — Sarisha-11 height, branch count, silique count and planting-geometry experiment.
- [BARI Annual Report 2019–20](https://www.bari.gov.bd/sites/default/files/files/bari.portal.gov.bd/annual_reports/f301c91f_74ed_4cbe_a414_019cdac83dd8/2020-10-08-17-38-79c02e8bb05d060a94a4508e35a1389c.pdf) — multi-location *B. juncea* trials, 30 × 5 cm plot arrangements, observed crop-character ranges.

### Calculation conventions
- All world-to-metre conversions use the proposed 0.32 m/unit scale.
- The hero scale conversion includes the existing object scale of 1.38.
- Field footprint estimates use the current 90 × 80 placement constants and approximate random-offset bounds.
- Field population calculations assume an ideal, fully occupied grid and are not adjusted for paths, edges, germination, thinning, or plant mortality.
- Triangle estimates count only the stated procedural leaf and petal surfaces. They are not GPU frame-time measurements.
- No FPS or memory benchmark was run for this document.

---

## 14. Final decision

The current hero height can be calibrated to a credible Sarisha-11 height without a major height rebuild. The largest hero leaves are currently too long for the common oilseed reference, the hero has fewer nodes and primary branches than the Bangladesh field-study reference, and the field plants are far shorter than mature Sarisha-11 plants under the same proposed world scale.

The correct next move is therefore **not simply to add more polygons**. It is to correct the dimensional hierarchy first:

**1.28 m hero → 17–20 node positions → 12–14 irregular primary branches → positional leaf families → anatomically correct racemes and flowers → correctly scaled siliques → field instances using the same silhouette at lower LOD.**

The field-density calculation must be treated as a separate design decision because physically matching the cited Bangladesh trial spacing over the current 37 × 38 m footprint would require a much larger plant population.

**Use this file for dimensions and calculations; use mustard-botanical-reference.md for the botanical reasoning and source descriptions.**
