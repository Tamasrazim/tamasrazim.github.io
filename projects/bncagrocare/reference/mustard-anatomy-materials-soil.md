# BNC AgroCare — Mustard Anatomy, Materials, Colour and Soil Reference

> **Companion documents**
> - [Botanical morphology](./mustard-botanical-reference.md)
> - [Dimension calculations](./mustard-dimension-calculations.md)
>
> **Species baseline:** oilseed *Brassica juncea* (L.) Czern.  
> **Bangladesh cultivar reference:** BARI Sarisha-11, with BARI Sarisha-16 retained as a separate tall-form comparison.  
> **Research checked:** 3 December 2026  
> **Purpose:** provide anatomy-level and surface-level guidance for the BNC AgroCare Three.js hero plant, crop field, macro shots, cutaway views and soil environment.

This document specifically covers roots, leaf surfaces and internal tissues, pods and their internal structure, seeds, flowers, pigmentation, material response, and the cultivated soil profile.

The word “beans” is understood here as the mustard **seed pods**. The correct botanical term for the fruit is **silique** (plural: siliques).

---

## 1. Scope and identity rules

The BNC crop must represent an oilseed form of *Brassica juncea*, not an arbitrary member of the mustard family.

*B. juncea* contains several cultivated forms. Some forms have swollen edible roots, enlarged basal stems, or large vegetable leaves. These should not be accidentally combined with the ordinary oilseed form.

A botanical biology review distinguishes:
- oilseed/condiment forms, cultivated mainly for seed;
- leaf-mustard forms, cultivated for foliage;
- root-mustard forms with an enlarged conical root;
- stem-mustard forms selected for enlarged edible stems.

The BNC hero baseline is the **normal oilseed form**, not the bulbous-root vegetable form.

### Rules for interpreting references

1. A close-up labelled “mustard” may show *B. rapa*, *B. napus*, *Sinapis alba*, a vegetable mustard, or an ornamental accession. Check species and crop form.
2. Root, leaf and flower characteristics vary within *B. juncea*. There is no single universal surface colour or leaf shape.
3. BARI Sarisha-11 is the local visual baseline. Do not silently substitute vegetable mustard or another Sarisha species.
4. The model should preserve the same botanical identity from root cutaway to hero macro and distant field LOD.

---

## 2. Root system

### 2.1 Correct oilseed root form

The normal oilseed *B. juncea* plant has an axial root system:
- one principal taproot descending from the stem base;
- lateral roots emerging from the taproot;
- finer secondary and tertiary branches;
- very fine root hairs at the growing root surfaces.

The taproot usually narrows downwards. It is not a woody tree root and it should not form large buttress roots above the ground.

*B. juncea* as a species can also occur in forms with fleshy or swollen storage roots. Those belong to other cultivated forms and are **not** the BNC oilseed reference.

### 2.2 Root profile and branching

A realistic exposed root cutaway should show a central axis with irregular laterals, not a symmetrical carrot shape.

**Visible structure for an educational cutaway:**
1. Root collar at the stem-soil transition.
2. Primary taproot descending below the plant.
3. First-order lateral roots branching diagonally from different heights.
4. Smaller secondary and tertiary laterals.
5. Fine terminal root tips.
6. Microscopic root hairs, represented only as a fine surface texture in an extreme close-up.

Root laterals should not all emerge at one level, have identical lengths, or radiate at equal angles. They follow soil pores and moisture/nutrient availability, producing an irregular three-dimensional network.

### 2.3 Evidence and dimensional caution

A 2024 study measured eight root-system architecture traits across 379 accessions from six *Brassica* species. It found that *B. juncea* and *B. carinata* shared similar root-system complexity and tended to have thicker average root diameters than some other Brassica species. In that experiment, seven-day pre-germinated seedlings were grown for 14 days in a semi-hydroponic system before roots were scanned. Its numbers describe young experimental seedlings, not a mature BARI field root system.

A separate rhizotron study on *B. juncea* reported taproots approximately 50–70 cm long at harvest day 17 under its experimental conditions. Do not treat that as a universal mature rooting depth.

**Modelling decision:** use a moderately strong primary taproot with many irregular laterals, then make the fine root density increase towards the tips. Do not derive a mature root-length number from young seedling experiments.

### 2.4 Root colour and surface

Typical root surfaces should read as:
- cream, pale ivory, light tan or very pale brown;
- slightly darker near older root sections and the stem base;
- smooth-to-finely textured on larger root axes;
- increasingly fine and delicate toward the tips;
- tiny root hairs only visible at macro scale.

Root colour changes with soil staining, age and moisture. Do not make every root bright white, polished, glossy or uniformly cylindrical.

### 2.5 Root anatomy

A Bangladesh comparative anatomy study examined young roots of *B. juncea*, *B. rapa* and *B. napus* using light microscopy. The anatomical figures identify:
- epidermal cells;
- root hairs;
- cortex;
- endodermis;
- pericycle;
- xylem;
- phloem.

A more detailed root cross-section can therefore use a central stele with vascular tissues, surrounded by cortex and the outer epidermal region. These are microscopic structures. They should be used for an educational cutaway, not modelled as large external tubes on the normal hero plant.

### 2.6 No legume-style nodules

Mustard is a brassica, not a legume. Do not attach round nitrogen-fixing root nodules like those on a bean or pea plant. The normal oilseed mustard root should look like a taproot with lateral branching, not a nodulated legume root.

### 2.7 Three.js root modelling

**Hero / cutaway**
- one continuous tapered axial root;
- asymmetric first-order laterals;
- denser fine root tips;
- root curvature guided by the field soil;
- minimal visible root at the normal ground-level camera.

**Field LOD**
- hide detailed roots entirely;
- keep only a modest root collar / stem-soil transition;
- do not render root hairs or underground branches for ordinary field plants.

---

## 3. Leaf — external anatomy and surfaces

### 3.1 Shape by position

The lower, middle and upper leaves are not interchangeable.

| Leaf region | Typical oilseed *B. juncea* character |
|---|---|
| Basal / lower | Large, stalked, lyrate-pinnatifid to pinnatisect |
| Lower stem | Broad terminal lobe with smaller lateral lobes |
| Middle stem | Smaller and usually less deeply divided |
| Upper stem | Narrower, often oblong, oblanceolate, lanceolate or linear |
| Highest leaves | Mostly entire or slightly wavy; tapering base |

Lower leaves commonly have a dominant terminal lobe and 1–3 smaller lateral lobes on either side of the midrib. The terminal lobe should be the main visual mass.

Upper *B. juncea* leaves have a tapered or cuneate base and are not auriculate / amplexicaul. Do not make the upper leaves wrap around the stem.

### 3.2 Adaxial and abaxial sides

The two leaf faces should not be identical.

- **Adaxial surface:** upper-facing side; normally reads as the cleaner, more directly lit blade surface.
- **Abaxial surface:** lower-facing side; the midrib and branching veins should remain legible, with small texture differences and possible hairs depending on the phenotype.

The Bangladesh comparative anatomy study identified upper and lower epidermis, cuticle, stomata, simple non-glandular unicellular hairs, vascular bundles, palisade parenchyma and spongy parenchyma in Brassica leaf sections. It included *B. juncea* directly. This confirms that leaf surface detail is more than a painted centre line.

Do not invent a fixed stomatal pattern for every cultivar from the microscopy image. The study measured stomatal features, but the rendering target is the visible surface structure, not a claim that all BNC leaves share one stomatal density.

### 3.3 Internal leaf tissue

A typical dicot leaf section contains:
- upper epidermis with cuticle;
- palisade mesophyll below the upper surface;
- spongy mesophyll with air spaces;
- vascular bundles carrying xylem and phloem;
- lower epidermis with stomata and possible epidermal hairs.

The main midrib is a thicker vascular region that continues into secondary veins. The midrib should rise gently from the blade rather than appearing as a separate thick cable glued to the surface.

### 3.4 Vein geometry

For the hero leaf:
- one clearly defined central midrib;
- secondary veins leaving the midrib at irregular intervals;
- secondary veins arching towards the margin;
- smaller reticulate branches between the main secondaries;
- subtle raised relief on the abaxial face;
- smaller, lower-contrast veins near the edge.

Do not use identical, perfectly parallel vein strokes on every leaf. The branching should follow the irregular blade geometry.

### 3.5 Margin and lobes

The lower leaf edge can be irregular, dentate, crenate, incised or deeply divided depending on genotype. A smooth oval with a serrated border is not equivalent to a lobed mustard leaf.

For the BNC baseline:
- one dominant terminal lobe;
- smaller uneven lateral lobes;
- asymmetric left and right sides;
- shallow secondary teeth along some lobe edges;
- a few small edge irregularities;
- natural damage only on a minority of leaves.

A few *B. juncea* accessions have pronounced leaf-edge cracks or unusual purple veins. Those are real phenotypes but should not be applied to every oilseed plant.

### 3.6 Cuticle, wax and hairs

World Flora Online describes *B. juncea* as pubescent or rarely glabrous, and glaucous or not. This means some plants have visible hairs and/or a waxy bloom, while others are much smoother.

For a local oilseed hero, use restrained variation:
- soft cuticular response;
- subtle waxy bloom on selected leaves;
- fine, sparse hairs only where the phenotype supports them;
- no thick white powder coating;
- no velvet-like fuzz over the whole plant.

A waxy leaf should scatter light broadly. It should not look like wet plastic.

### 3.7 Leaf colour

Baseline palette:
- medium natural green in healthy mature blades;
- lighter green in young upper foliage;
- darker green in mature, shaded or older leaves;
- slightly bluish-green or pale cast where wax is more apparent;
- pale yellow-green on a small number of ageing lower leaves.

Purple veins and reddish pigmentation occur in some *B. juncea* accessions. A 2022 multi-omics study linked purple veins to flavonoid/anthocyanin pathways. Use purple veins as a separate phenotype option, not the default BARI Sarisha-11 material.

### 3.8 Leaf material direction

| Material property | BNC modelling direction |
|---|---|
| Base colour | Natural medium green, with per-instance variation |
| Roughness | Matte-to-soft satin |
| Specular | Broad and low intensity |
| Sheen | Restrained; avoid plastic highlights |
| Subsurface / transmission | Subtle backlit green transmission |
| Normal detail | Fine veins, light blistering and gentle surface waviness |
| Edge | Thin and slightly irregular, not thick rubber |
| Upper / lower faces | Different vein relief and restrained surface texture |
| Age variation | Small portion of lower leaves paler, damaged or drooping |

The microscopic stomata and epidermal cells should not be enlarged to visible dots on ordinary hero shots. They belong only in a macro or educational cutaway.

---

## 4. The “beans”: mustard siliques (seed pods)

### 4.1 Correct fruit identity

The mustard fruit is a **silique**. It is a long, narrow, dry fruit that opens at maturity. It is not a bean, pea pod or fleshy vegetable pod.

A typical *B. juncea* silique is:
- linear and narrow;
- subcylindrical to slightly compressed or four-angled;
- often slightly constricted between developing seeds;
- mostly smooth, with visible longitudinal valve midribs;
- tipped by a seedless terminal beak.

World Flora Online gives a common fruit length of about 3–5 cm (broader range 2–6 cm) and width of roughly 3–5 mm. The terminal seedless beak is commonly about 5–10 mm, with broader extremes reported.

### 4.2 Silique exterior

The exterior should show:
- two elongated valve walls;
- a visible midrib on each valve;
- narrow seam lines where the valves meet the replum;
- slight swelling around developing seeds;
- a slender, pointed, seedless beak;
- a small pedicel connecting the silique to the raceme.

The pod should be slender, not bulbous. Do not add a thick bean-like seam, large rounded peas, or a broad flat pea-pod shape.

### 4.3 What is inside the pod?

A silique has **two chambers (locules)**. A thin false partition called the septum separates the chambers. The persistent central supporting frame is the replum. The two outer valves form the pod walls and eventually separate from the replum during dehiscence.

Seeds develop inside the two chambers and attach to the septum/replum region through small funiculi.

Simplified cutaway layout:

~~~text
         outer valve wall
     ______________________
    /                      \
   |  o   o   o   o   o     |  locule 1
   |------------------------|  false septum
   |  o   o   o   o   o     |  locule 2
    \______________________/
         outer valve wall

      replum / valve margins
~~~

This is a teaching diagram, not a scale cross-section. In a close model, show two narrow seed rows on opposite sides of the partition rather than a pile of loose seeds in one hollow tube.

### 4.4 Valve opening and seed release

At maturity, the silique dries. The two valves separate along their margins and detach from the persistent replum and septum. Tension in the fruit wall can cause the valves to twist or curl away, releasing seeds.

For the BNC lifecycle:
1. green and closed;
2. visibly swollen as seeds develop;
3. yellow-green as the pod matures;
4. pale straw / tan / brown when dry;
5. valves beginning to split;
6. seed release and curled dry valves.

Do not show green immature pods bursting open. Dehiscence is a mature dry-fruit behaviour.

### 4.5 Seed count and measurement basis

There is an important unit distinction in the literature:
- World Flora Online gives approximately 6–15 (sometimes more) seeds **per locule**.
- BARC lists 12–15 seeds **per silique** for BARI Sarisha-11.

Those are different measurement bases and cultivar contexts. Do not multiply or compare them without stating whether the number is per chamber or per whole fruit.

For the BNC Sarisha-11 model, retain the local BARC value as the cultivar reference. For a generic botanical cutaway, show a small, orderly row of seeds in each of the two chambers rather than forcing an exact universal count.

---

## 5. Mustard seed — outer surface and internal contents

### 5.1 Whole seed shape

A *B. juncea* seed is small and approximately globose to oval or obliquely oval. Depending on the seed lot and cultivar, a subtle radicle ridge or groove may appear along one side.

Reference size:
- common botanical diameter: approximately 1–1.7 mm;
- seed identification references also report oval seeds around 1.5–2 mm or longer depending on measurement orientation.

For BARI Sarisha-11, BARC describes the seed as brown and bold, with a 1000-seed weight of 3.5–4.0 g.

### 5.2 Seed coat

The outer seed coat (testa) is not a featureless glossy sphere.

Published seed-identification descriptions report:
- a fine reticulate / netted surface;
- small raised cord-like ridges;
- shallow interspaces, sometimes minutely pitted;
- a hilum region with a small scar and ridge;
- a possible radicle groove/ridge along one side.

The visible surface should be subtly textured, not deeply cracked or heavily pebbled.

### 5.3 What is inside a mustard seed?

The mature seed contains:
- a seed coat (testa);
- a curved embryo;
- two cotyledons;
- an embryonic radicle lying between / enclosed by the folded cotyledons;
- embryonic shoot axis structures.

The cotyledons are **conduplicate**: folded lengthwise around the radicle. The embryo is oily and yellowish. Mature Brassica seeds have no persistent endosperm; the embryo/cotyledons occupy the seed interior and store much of the seed's reserves.

In the seed anatomy reference, the radicle may create a visible ridge or groove on the outside. The hilum is the seed attachment scar, not a hole through the seed.

### 5.4 Seed colour

Do not assume every *B. juncea* seed is black.

Species-level descriptions include dark or light brown and grey seeds; commercial/seed lots may also show yellow or dark-yellow forms. BARI Sarisha-11 is specifically described as brown by BARC.

BNC baseline:
- mature Sarisha-11 seeds: brown;
- unripe seeds inside green siliques: translucent to pale green;
- fully mature seed: darker, harder and drier;
- dry pod: yellow-brown to straw-brown.

### 5.5 Macro modelling

For an educational cutaway:
- make each seed oval/globose, not a large perfect marble;
- use a subtle reticulate seed-coat normal;
- include a faint hilum;
- show a radicle ridge;
- cut the seed longitudinally to reveal the folded cotyledons around the radicle;
- use a pale yellow oily embryo interior.

For normal field rendering, no individual seeds need to be visible.

---

## 6. Flower anatomy

### 6.1 Whole flower

Typical *B. juncea* flowers are small, yellow, bisexual, radial and cross-shaped (cruciform). The open flower is not a daisy or a sunflower. It does not have a broad disk of hundreds of florets.

Typical structure:
- 4 sepals;
- 4 petals;
- 6 stamens;
- 1 superior ovary with 2 fused carpels;
- small nectaries near the stamen bases.

### 6.2 Sepals

There are four pale-green sepals in two pairs/whorls. They are narrow and oblong, approximately 4–6 mm long in common descriptions.

They form the small green cup behind the petals. They should be visible in the hero macro but very small in field-distance flowers.

### 6.3 Petals

There are four petals in a cross-like arrangement. Each petal has:
- a narrow basal claw;
- a wider obovate/ovate blade;
- a rounded or sometimes slightly notched tip;
- a gently cupped / curved surface.

The species-level common range is approximately 8–11 mm long, with a wider 6.5–13 mm range; common width is about 5–7.5 mm.

Do not use four flat rectangles or identical rigid blades. The four petals should have subtle shape differences, curvature and natural orientation.

### 6.4 Stamens

The flower has six stamens in a **tetradynamous** arrangement:
- four longer stamens;
- two shorter stamens.

The longer four form the inner whorl. The shorter two occupy the outer/lateral positions. Published descriptions place the filaments around 4–7 mm and anthers around 1.5–2 mm long.

For the macro model, keep the six filaments and six elongated anthers as separate geometry/material layers. The filaments are fine and pale green-yellow; the anthers are distinctly yellow, narrow ovoids around 1.8 mm long. They remain small relative to the 6–10 mm petals, not large round orange spheres.

### 6.5 Pistil and ovary

The gynoecium is usually bicarpellary and syncarpous, forming a superior ovary. A false septum creates two internal chambers. The ovary bears many ovules, with a short style and a bifid stigma described in the Indian mustard biology reference.

At the flower stage:
- the ovary is narrow and central;
- the style extends upward;
- the stigma is a small terminal structure;
- the developing fruit later elongates from this ovary.

The flower centre should not become a large daisy-like disk. With four 10 mm petals arranged radially, an overall span around 18 mm is a plausible species-level visual envelope; published *B. juncea* flower diameters vary broadly and this is not a cultivar-specific measured value.

### 6.6 Nectaries

The detailed *B. juncea* biology report describes nectaries near the stamen bases: two functional nectaries at the bases of the short stamens and two non-functional nectaries near the long-stamen pairs.

These are tiny structures. Include them only if the camera is close enough for a botanical macro or if the model is intended for educational dissection.

### 6.7 Flowering order

The inflorescence is an elongated raceme, sometimes described as corymbose during early presentation. Flowering is indeterminate and proceeds from the lower part of the main raceme upward. Youngest buds remain near the apex; opened flowers sit below; developing fruits appear lower as the raceme matures.

Flowers on secondary branches generally open later than flowers on the main stem.

### 6.8 Flower colour

The ordinary oilseed *B. juncea* baseline is yellow to pale yellow. The yellow colour is largely associated with carotenoid pigments.

A 2026 paper documented a heritable apricot-flowered *B. juncea* variant, with anthocyanin-associated pigmentation and segregating apricot, pink, yellow and white flowers in breeding material. This is real species variation but is not the default BARI Sarisha-11 appearance.

BNC baseline:
- petals: natural pale-to-bright yellow;
- sepals: pale green;
- anthers: pale yellow;
- ovary and style: light green;
- occasional colour variance between flowers, but no random pink/apricot flowers unless a separate phenotype is deliberately selected.

---

## 7. Colour and material library

These are visual ranges and relative relationships, not universal measured RGB values. Exact colour changes with cultivar, age, lighting, wax, moisture, camera exposure and white balance. Use the real BNC crop photographs and local field references for final colour matching.

| Part | Natural baseline | Variation / notes | Three.js material direction |
|---|---|---|---|
| Main stem | medium green | slight purple pigmentation can occur | rough, subtle ridges, low sheen |
| Branches | green, often slightly lighter at young tips | age and sun exposure change tone | narrow organic surface |
| Young leaves | fresh medium/light green | upper foliage often lighter | soft satin, restrained transmission |
| Mature lower leaves | deeper green to blue-green | wax bloom can make them look paler | matte, broad low-intensity sheen |
| Leaf veins | green to pale green | purple veins in special accessions | fine raised relief, not white cables |
| Leaf hairs | sparse clear/greenish | glabrous to pubescent forms exist | only subtle macro detail |
| Buds | green | some yellowing immediately before opening | matte, slightly waxy |
| Sepals | pale green | darker at base | small, thin structures |
| Petals | pale to bright yellow | carotenoid-associated; rare variants differ | soft translucent yellow |
| Stamens | pale green filaments, yellow anthers | age changes anther colour | fine filaments, small anthers |
| Young siliques | green | slight mottling and seed swellings | low-gloss, subtle longitudinal relief |
| Mature siliques | green-yellow to yellow-brown | cultivar and maturity dependent | drying material with reduced sheen |
| Dry valves | straw, pale tan or brown | curled / split after dehiscence | thin dry papery surface |
| Sarisha-11 seed | brown | seed lots vary | fine reticulation, low gloss |
| Normal oilseed root | pale cream / light tan | soil stains roots | matte, fine texture |
| Topsoil | loam brown, variable by site | moisture makes soil darker | granular, roughness variation |
| Subsoil | darker or more compact brown, site-dependent | avoid assuming one fixed profile | finer, denser material |

### 7.1 Leaf sheen and wax

A waxy/glaucous leaf appears softer and slightly more bluish or pale because the surface scatters light. This is not the same as a shiny wet leaf. Avoid high metalness and tight plastic specular highlights.

### 7.2 Flower translucency

Petals are thin and can appear brighter when backlit. Use restrained subsurface or transmission so sunlight gently passes through their edges. Do not make the petals glow like emissive neon.

### 7.3 Natural damage and ageing

Use small amounts of:
- edge nicks;
- tiny holes;
- faint insect feeding marks;
- pale lower leaf margins;
- minor yellowing on old basal foliage;
- slight dusty / soil contact marks near lower stems.

Most leaves should remain healthy. Do not make every plant diseased or heavily damaged.

---

## 8. Soil and field ground

### 8.1 Bangladesh cultivation evidence

The Bangladesh Agricultural Research Council handbook states:
- medium to medium-high land is suitable for mustard;
- loamy soil is best;
- clay loam and sandy loam can also be used;
- land should be well prepared and finely pulverized;
- the seedbed should be free from large clods and weeds.

The *B. juncea* biology document gives a broader range from sandy loam to clay loam, with medium loam preferred. It also notes that the crop is sensitive to waterlogging and heavy clay, with neutral soil described as ideal in that document.

FAO EcoCrop records a broad acceptable soil range and well-drained conditions. Its optimal pH values are a database-level crop guide, not a measured pH of the BNC field. Do not infer an exact BNC site pH from species-level guidance.

### 8.2 Correct field surface

For a Bangladesh winter mustard scene, use a cultivated, well-drained loamy seedbed:
- fine crumbly soil aggregates;
- small irregular clods, not huge broken blocks;
- subtle shallow ridges / furrows aligned with crop rows;
- a few fine root and crop-residue fibres;
- occasional tiny stones and organic fragments;
- slightly darker soil in shaded or moist recesses;
- lighter, drier surface on exposed ridges.

A mature crop canopy should conceal much of the soil. Exposed soil should remain visible in small gaps, crop-row furrows, and near the foreground hero base.

### 8.3 Soil layers for a cutaway

The following is an art-direction simplification, not a soil-survey claim:

1. **Surface litter / residue:** very thin layer of dry leaves, stalk fragments and fine organic matter.
2. **Cultivated topsoil:** medium-textured, crumbly loam with roots and fine aggregates.
3. **Lower soil:** denser brown subsoil with fewer organic fragments and larger, more continuous root channels.

Do not create a thick black compost layer or a uniformly orange desert soil profile without a local site photo to justify it.

### 8.4 Moisture response

Soil colour and roughness should change with moisture:
- dry surface: lighter brown, more granular, less reflective;
- slightly moist soil: darker, richer brown, clods hold together;
- wet soil: darker and smoother, but mustard's normal production scene should not resemble a flooded paddy.

Do not add standing water, wet mud or flooded furrows as the default. Mustard requires well-drained soil conditions.

### 8.5 Soil geometry and texture

For a photorealistic field:
- build broad low-amplitude terrain undulation;
- add shallow planted beds and furrows;
- use multi-scale albedo variation;
- use low-contrast bump / normal detail;
- add a sparse distribution of fine fibres and residues;
- keep soil scale physically plausible relative to 1–3 mm seeds and 3–5 cm siliques;
- avoid repeated obvious noise tiles.

At the hero macro distance, show a handful of distinct aggregates, tiny particles, thin dead plant fragments and a few small root traces. At distance, let soil microdetail disappear naturally through pixel size and depth-of-field.

---

## 9. Photorealistic material and geometry priorities

### Hero specimen

**Roots**
- hidden during ordinary camera shots;
- detailed taproot and laterals available for cutaway only.

**Leaves**
- three position-based shapes;
- true basal lobes, not just wavy edges;
- upper/lower material distinction;
- raised midrib and secondary veins;
- subtle wax and hair variation.

**Flowers**
- four shaped petals;
- four sepals;
- six tetradynamous stamens;
- small pistil;
- bud-to-flower development along the raceme.

**Siliques**
- two-valve exterior;
- visible midrib and seam;
- two internal locules;
- a central septum and replum;
- seed rows;
- pointed seedless beak;
- mature dry dehiscence as a separate growth stage.

**Seeds**
- fine reticulate seed coat;
- small hilum;
- radicle ridge;
- two folded cotyledons around the radicle in cutaway.

### Field plants

Field LODs should preserve:
- tap-root-to-stem ground contact (no exposed root webs);
- broad lower leaves;
- narrow upper leaves;
- elongated racemes;
- recognisable four-petal flower silhouette;
- green immature pods on a minority of later-stage plants.

Simplify microscopic surfaces first. Do not simplify away the silhouette, crop stage, or raceme arrangement.

---

## 10. Macro photography checklist

Before considering the hero model complete, render separate close-up views of:

1. A lower leaf, showing the terminal lobe and 1–3 pairs of smaller lateral lobes.
2. A leaf midrib with secondary branching veins.
3. The upper and lower leaf surfaces side by side.
4. A stem node where a leaf and branch attach.
5. A four-petal flower viewed from slightly above.
6. The same flower in side profile, showing sepals, stamens and pistil.
7. A raceme with unopened buds above open flowers.
8. A green silique showing its midrib and pointed beak.
9. A split silique showing the two chambers, septum and seeds.
10. A mature seed close-up showing its netted coat and radicle ridge.
11. A longitudinally cut seed showing folded cotyledons and radicle.
12. A root cutaway showing a slender taproot and irregular laterals.
13. A soil macro showing loamy aggregates, residue and fine fibres.

If these individual assets do not read correctly in isolation, a wide cinematic field will not fix their anatomy.

---

## 11. What not to model

| Avoid | Why |
|---|---|
| Carrot-like swollen root | Vegetable root-mustard form, not the selected oilseed baseline |
| Legume root nodules | Not normal *B. juncea* root architecture |
| Smooth white tree roots | Mustard has taproot and irregular laterals |
| Identical upper and lower leaf faces | Leaf anatomy and light response differ |
| Huge white vein tubes | Veins are integrated into the leaf blade |
| Hairy velvet coating everywhere | Pubescence varies and can be absent |
| Glossy plastic foliage | Waxy does not mean wet/plastic |
| Bean / pea pod geometry | The fruit is a narrow silique |
| One hollow pod chamber | The silique has two locules divided by a false septum |
| Seeds floating loose inside | Seeds attach along the septum/placental region |
| Smooth black marble seeds | Seeds are small, reticulate and cultivar-dependent in colour |
| Sunflower disk | Mustard flower has four petals and six stamens |
| Same flower state everywhere | Raceme development is indeterminate |
| Uniform neon-yellow flowers | Ordinary *B. juncea* is yellow, but natural pale/bright variation exists |
| Random pink/apricot flowers | Such variants exist but are separate phenotypes, not the BNC default |
| Flooded paddy soil | Mustard needs well-drained land |
| Giant dry clay cracks | Not representative of the BARC preferred medium loam seedbed |
| Perfect repeated soil noise | Breaks the photographic scale of the field |

---

## 12. Source library

### Species morphology and taxonomy
1. [World Flora Online — *Brassica juncea*](https://www.worldfloraonline.org/taxon/wfo-0000571186) — root variation, leaf morphology, wax/pubescence, flower, silique and seed measurements.
2. [Kew Plants of the World Online — Brassica juncea information](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:77354001-1/general-information) — additional morphological summaries.
3. [Canadian Food Inspection Agency — Biology of *Brassica juncea*](https://inspection.canada.ca/en/plant-varieties/plants-novel-traits/applicants/directive-94-08/biology-documents/brassica-juncea) — crop form, leaf transition, racemes and seed pods.
4. [OECD — Consensus Document on the Biology of the Brassica Crops (2012)](https://bangladeshbiosafety.org/wp-content/uploads/2017/05/Biology_of_Brassica-1.pdf) — species/subspecies diversity, including normal, bulbous-root and tuberous-root forms of *B. juncea*.

### Bangladesh root, stem and leaf anatomy
5. [Akbar & Begum (2020), A Comparative Anatomical Investigation of Three Taxa of *Brassica* L. from Bangladesh](https://doi.org/10.3329/bjpt.v27i1.47566) — microscope study of *B. juncea* root, stem and leaf; epidermis, cuticle, stomata, trichomes, vascular and mesophyll tissues.

### Roots
6. [Yang et al. (2024), Frontiers in Plant Science — Genome-wide association studies of root system architecture traits in Brassica](https://doi.org/10.3389/fpls.2024.1389082) — root length, surface area, diameter, tips, primary/lateral/tertiary roots across 379 Brassica accessions; young semi-hydroponic seedling data, not mature field-root dimensions.
7. [Uptake and localisation of lead in the root system of *Brassica juncea*](https://www.sciencedirect.com/science/article/pii/S026974910700437X) — rhizotron observations of a highly branched root system and taproot length under that experiment.

### Silique and seed anatomy
8. [UC / IDTools — *Brassica juncea* fruit and seed description](https://idtools.org/id/weed-tool/key/GrapeSeedKey/Media/Html/fact_sheets/Bra-jun.html) — dehiscent silique, two valvular segments, seed coat, reticulation, embryo, conduplicate cotyledons and absent endosperm.
9. [Government of Canada — Visual identification of small oilseeds](https://www.canada.ca/en/grain-commission/services/grain-quality/grading-factors/visual-identification-oil-weed-seeds.html) — seed outline, colour, reticulate surface, hilum and radicle groove.
10. [The Shock of Shatter: Understanding Silique and Silicle Dehiscence for Improving Oilseed Crops in Brassicaceae (2025)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11994477/) — valve, replum, septum, funiculus and dehiscence mechanics across Brassicaceae.

### Flowers and pigments
11. [Biology of *Brassica juncea* (Indian Mustard), Government of India / biosafety reference](https://bangladeshbiosafety.org/wp-content/uploads/2017/06/Biology_of_Brassica_juncea_Mustard_In.pdf) — flower whorls, nectaries, tetradynamous stamens, ovary, false septum and conduplicate cotyledons.
12. [Zhang et al. (2022), Plants — Purple leaf veins and leaf-edge cracks in *Brassica juncea*](https://doi.org/10.3390/plants11172229) — evidence of anthocyanin-related purple-vein phenotypes.
13. [Li et al. (2026), Frontiers in Plant Science — Beyond yellow: an apricot petal colour in *Brassica juncea*](https://doi.org/10.3389/fpls.2026.1767871) — recently documented apricot/pink flower variation; not the default BARI Sarisha-11 phenotype.

### Bangladesh soil and cultivation
14. [BARC — Hand Book of Agricultural Technology (2013), mustard production technology, printed page 48](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-barc/2024/12/053a0722429448d4903412ce683a7d06.pdf#page=63) — medium to medium-high land; loam preferred; clay loam and sandy loam also suitable; finely prepared soil without large clods.
15. [Biology of *Brassica juncea* — agronomic practices, soil section](https://bangladeshbiosafety.org/wp-content/uploads/2017/06/Biology_of_Brassica_juncea_Mustard_In.pdf) — soil texture range, preference for medium loam, waterlogging sensitivity and pH guidance.
16. [FAO EcoCrop — *Brassica juncea*](https://ecocrop.apps.fao.org/ecocrop/srv/en/dataSheet?id=548) — crop ecology, texture, pH and drainage ranges. Use as broad crop guidance, not a BNC field soil test.

---

## 13. Final BNC look-development decision

The BNC hero must be a recognisable oilseed *Brassica juncea* plant with:

- a normal slender taproot hidden below the soil;
- realistic, irregular lateral roots available for cutaway;
- broad lobed basal leaves and narrow upper leaves;
- real vein relief, surface cuticle, restrained wax and limited hair variation;
- green stems with subtle ridges;
- elongated racemes with buds above open flowers;
- four yellow petals, four pale sepals, six tetradynamous stamens and a compact pistil;
- narrow green siliques with two internal chambers;
- small brown, reticulate seeds with a folded oily embryo;
- a well-drained, finely prepared loamy field soil with small aggregates and crop-row relief.

Use the species' actual variation carefully. The field can contain slightly different wax, leaf incision and maturity phenotypes, but the selected BARI oilseed baseline should remain coherent.

**Do not add detail randomly. Every visible surface should correspond to a real anatomical or developmental feature.**
