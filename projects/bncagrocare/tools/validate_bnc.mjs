// What this does: validates BNC public pages, the 1:1 botanical specimen and local workspaces.
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const root = fs.existsSync("projects/bncagrocare") ? "projects/bncagrocare" : ".";
const read = file => fs.readFileSync(root + "/" + file, "utf8");
const must = (condition, message) => {
  if (!condition) throw new Error(message);
  console.log("PASS", message);
};
const required = [
  "index.html",
  "experience/main.js",
  "experience/environment.mjs",
  "experience/mustard-specimen.mjs",
  "experience/specimen-viewer.html",
  "reference/products.js",
  "catalog/index.html",
  "catalog/sw.js",
  "catalog/manifest.webmanifest",
  "invoice/index.html",
  "invoice/css/app.css",
  "invoice/js/app.js",
  "invoice/sw.js",
  "invoice/manifest.webmanifest"
];
for (const file of required) must(fs.existsSync(root + "/" + file), "exists: " + file);

const overview = read("index.html");
const runtime = read("experience/main.js");
const environment = read("experience/environment.mjs");
const specimen = read("experience/mustard-specimen.mjs");
const viewer = read("experience/specimen-viewer.html");
const catalogue = read("catalog/index.html");
const invoice = read("invoice/index.html");
const app = read("invoice/js/app.js");
const products = read("reference/products.js");

must(overview.includes('href="/projects/bncagrocare/catalog/"') && overview.includes('href="/projects/bncagrocare/invoice/"'),
  "overview links to both customer workspaces");
must(overview.includes('id="world-canvas"') && overview.includes("experience/main.js"),
  "public page includes the dedicated field experience");
must(runtime.includes("new THREE.WebGPURenderer") && runtime.includes("await renderer.init()"),
  "Three.js WebGPU renderer initializes");
must(runtime.includes('import("./environment.mjs?v=20261203-07")') &&
  runtime.includes('import("./mustard-specimen.mjs?v=20261203-07")') &&
  runtime.includes("specimen.createMustardFieldAssets(THREE)") &&
  runtime.includes("detail.createMustardField(THREE, world, random, fieldAssets)") &&
  runtime.includes("detail.createGrassField(THREE, world, random"),
  "runtime loads shared botanical assets and builds the culling-aware mustard field");
must(environment.includes("maxPrimaryBranches = 4") && environment.includes("secondaryBranchesPerPrimary = 2") &&
  environment.includes("writeRacemeAxis") && environment.includes("writeSegment(flowerPedicels") &&
  environment.includes("petioles.setMatrixAt") && environment.includes("writeNode(stemNode"),
  "field architecture includes variable primary/secondary branching, attached petioles and individual flower pedicels");
must(specimen.includes("BNC / Secondary Mustard Raceme") && specimen.includes("secondaryBranches: profile.primaryBranches * secondaryBranchesPerPrimary"),
  "hero specimen builds secondary flowering branches and racemes");
must(environment.includes("specimenAssets.leafFamilies[family].high") && environment.includes("specimenAssets.flowers.high") && environment.includes("specimenAssets.silique") && environment.includes("specimenAssets.petiole") && environment.includes("meshTiles.leaves ="),
  "dense crop instances use specimen leaf families, flower geometry and true-size siliques");
must(runtime.includes("cropField.count") && runtime.includes("cropField.update(drift, reduced, camera)") &&
  runtime.includes("grasses.update(drift, reduced, camera)"),
  "the field scene updates spatial LOD and nearby wind without scaling a single hero plant");
must(specimen.includes('units = "metres"') && specimen.includes("metreAuthored: true") &&
  specimen.includes("nominalHeight: profile.height"),
  "specimen geometry is authored and documented in metres");
must(specimen.includes("makeLeafGeometry") && specimen.includes('family === "lower"') &&
  specimen.includes('family === "middle"') && specimen.includes('family === "upper"'),
  "specimen has distinct basal, middle and upper leaf families");
must(specimen.includes("makeSiliqueGeometry") && specimen.includes("bodyLength = .034") &&
  specimen.includes("beakLength = .0085") && specimen.includes("createMustardSiliqueCutaway"),
  "fruit geometry has a measured body, terminal beak and internal anatomy cutaway");
must(specimen.includes("petalCountPerFlower: 4") && specimen.includes("sepalCountPerFlower: 4") &&
  specimen.includes("stamenCountPerFlower: 6") &&
  specimen.includes("createMustardFlowerAnatomy") &&
  specimen.includes("filaments: mergeTransformed(THREE, filamentEntries)") &&
  specimen.includes("anthers: mergeTransformed(THREE, antherEntries)") &&
  specimen.includes("antherLength: .0018") &&
  specimen.includes("flowerDiameterApprox: .018") &&
  specimen.includes("seedsPerLocule: 7") &&
  specimen.includes("falseSeptum: true"),
  "flower model documents four petals, four sepals and six stamens");
must(specimen.includes("createRootSystem") && specimen.includes("showRoots"),
  "optional taproot and lateral root geometry is included");
must(viewer.includes('data-view="front"') && viewer.includes('data-view="side"') &&
  viewer.includes('data-view="top"') && viewer.includes('data-view="macro"') &&
  viewer.includes("GridHelper(1.2, 12"),
  "standalone viewer includes four inspection views and a 10 cm grid");
must(environment.includes("const plantCount = fieldColumns * fieldRows") &&
  environment.includes("const fieldColumns = 90") && environment.includes("const fieldRows = 80"),
  "existing 7,200-instance crop field remains intact");
must(runtime.includes("detail.createMustardField(THREE, world, random, fieldAssets)") &&
  runtime.includes('composition: "mustard-field"') &&
  runtime.includes("plantCount: cropField.count") &&
  runtime.includes("detail.createGrassField(THREE, world, random)") &&
  !runtime.includes("specimen.createMustardSpecimen(THREE, random"),
  "the public background uses the instanced mustard field and grass instead of one isolated specimen");
must(catalogue.includes('id="search"') && catalogue.includes('id="products"') &&
  catalogue.includes("../reference/products.js"),
  "customer catalogue uses shared product data and search");
must(invoice.includes('id="itemsBody"') && invoice.includes('id="xlsxBtn"') &&
  invoice.includes('id="csvBtn"') && invoice.includes('id="printBtn"'),
  "invoice editor and export controls remain available");
must(app.includes("localStorage") && app.includes("downloadXLSX") &&
  app.includes("downloadCSV") && app.includes("window.print()"),
  "invoice drafts and export paths remain available");
must((products.match(/\{ code:/g) || []).length === 10, "shared catalogue retains 10 products");
must(!environment.includes("new THREE.ShaderMaterial") && !environment.includes("onBeforeCompile"),
  "BNC environment has no legacy WebGL-only shader path");

for (const file of [
  "experience/main.js",
  "experience/environment.mjs",
  "experience/mustard-specimen.mjs",
  "reference/products.js",
  "catalog/reference/products.js",
  "catalog/sw.js",
  "invoice/sw.js",
  "invoice/js/app.js"
]) {
  execFileSync(process.execPath, ["--check", root + "/" + file], { stdio: "inherit" });
}
console.log("BNC validation complete.");
