// What this does: Validates BNC pages, shared product data, invoice controls and JavaScript syntax.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const root=fs.existsSync("projects/bncagrocare")?"projects/bncagrocare":".";
const required=["index.html","experience/main.js","experience/environment.mjs","reference/products.js","catalog/index.html","catalog/sw.js","catalog/manifest.webmanifest","invoice/index.html","invoice/css/app.css","invoice/js/app.js","invoice/sw.js","invoice/manifest.webmanifest"];
for(const file of required)if(!fs.existsSync(root+"/"+file))throw new Error("Missing required BNC file: "+file);
const overview=fs.readFileSync(root+"/index.html","utf8"),runtime=fs.readFileSync(root+"/experience/main.js","utf8"),environment=fs.readFileSync(root+"/experience/environment.mjs","utf8"),catalogue=fs.readFileSync(root+"/catalog/index.html","utf8"),invoice=fs.readFileSync(root+"/invoice/index.html","utf8"),app=fs.readFileSync(root+"/invoice/js/app.js","utf8"),productData=fs.readFileSync(root+"/reference/products.js","utf8");
for(const path of ['/projects/bncagrocare/catalog/','/projects/bncagrocare/invoice/'])if(!overview.includes('href="'+path+'"'))throw new Error("Overview missing link to "+path);
for(const feature of ['id="search"','id="products"','window.BNC_PRODUCTS'])if(!catalogue.includes(feature))throw new Error("Catalogue feature missing: "+feature);
for(const feature of ['id="itemsBody"','id="xlsxBtn"','id="csvBtn"','id="printBtn"','id="history"'])if(!invoice.includes(feature))throw new Error("Invoice control missing: "+feature);
for(const feature of ['downloadXLSX','downloadCSV','window.print()','localStorage','function calc()','function renderPreview()'])if(!app.includes(feature))throw new Error("Invoice implementation missing: "+feature);
if((productData.match(/\{ code:/g)||[]).length!==10)throw new Error("Expected 10 shared BNC products");
for(const feature of ['build/three.webgpu.js','new THREE.WebGPURenderer','await renderer.init()'])if(!runtime.includes(feature))throw new Error("Three.js WebGPU runtime missing: "+feature);
if(!environment.includes("export function createMustardField")||!runtime.includes("detail.createMustardField(THREE, world, random)"))throw new Error("Procedural mustard field is not connected to the Three.js scene");
if(!environment.includes("const plantCount = 4800")||!environment.includes("const fieldColumns = 80")||!environment.includes("const fieldRows = 62"))throw new Error("Mustard field density configuration is missing");
if(environment.includes("new THREE.ShaderMaterial")||environment.includes("onBeforeCompile"))throw new Error("BNC environment still uses a legacy WebGL-only shader path");
for(const file of ["experience/main.js","experience/environment.mjs","reference/products.js","catalog/reference/products.js","catalog/sw.js","invoice/sw.js","invoice/js/app.js"])if(file.endsWith(".js")||file.endsWith(".mjs"))execFileSync(process.execPath,["--check",root+"/"+file]);
console.log("BNC rebuild validation passed: pages, controls, 10 products and JavaScript syntax.");