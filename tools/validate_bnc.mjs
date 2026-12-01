// What this does: Runs structural and syntax checks for the BNC website, catalogue and invoice workspace.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const root="projects/bncagrocare";
const read=path=>fs.readFileSync(path,"utf8");
const must=(condition,message)=>{if(!condition)throw new Error(message);console.log("PASS",message);};
const required=[
"index.html","reference/products.js","catalog/index.html","catalog/sw.js","catalog/manifest.webmanifest",
"invoice/index.html","invoice/css/app.css","invoice/js/app.js","invoice/sw.js","invoice/manifest.webmanifest",
"experience/site.css","experience/main.js","experience/environment.mjs","experience/trilyva-field-film.js"
];
for(const path of required)must(fs.existsSync(root+"/"+path),"exists: "+path);
const overview=read(root+"/index.html");
const catalogue=read(root+"/catalog/index.html");
const invoice=read(root+"/invoice/index.html");
const app=read(root+"/invoice/js/app.js");
const products=read(root+"/reference/products.js");
const experience=read(root+"/experience/main.js");
const environment=read(root+"/experience/environment.mjs");
const film=read(root+"/experience/trilyva-field-film.js");
must(overview.includes('href="/projects/bncagrocare/catalog/"')&&overview.includes('href="/projects/bncagrocare/invoice/"'),"overview links to both workspaces");
must(overview.includes('id="world-canvas"')&&overview.includes('id="fog-canvas"')&&overview.includes('experience/main.js'),"landing page includes the 3D scene and interactive glass");
must(catalogue.includes('id="search"')&&catalogue.includes('id="products"')&&catalogue.includes("../reference/products.js"),"catalogue has search and shared product data");
must(catalogue.includes('src="./FB_IMG_1789811611633.jpg"'),"catalogue cover image exists");
must(catalogue.includes("aspect-ratio:16/9"),"catalogue cover uses 16:9 aspect ratio");
must(!catalogue.includes("./invoice/")&&!catalogue.includes("../invoice/")&&!catalogue.includes("invoiceHref"),"customer catalogue does not link to the representative invoice app");
must(catalogue.includes("© Robiul Rumman Razim"),"catalogue has the requested footer credit");
must(invoice.includes('id="itemsBody"')&&invoice.includes('id="xlsxBtn"')&&invoice.includes('id="csvBtn"')&&invoice.includes('id="printBtn"'),"invoice editor and export controls exist");
must(invoice.includes('id="history"')&&invoice.includes('id="paper"'),"invoice history and live preview exist");
must(app.includes("localStorage")&&app.includes("downloadXLSX")&&app.includes("downloadCSV")&&app.includes("window.print()"),"local drafts and export paths exist");
must((products.match(/\{ code:/g)||[]).length===10,"shared catalogue has 10 products");
must(experience.includes("new THREE.WebGLRenderer")&&experience.includes('import("./environment.mjs?v=20261202-04")')&&experience.includes("detail.createPlant(THREE")&&experience.includes("detail.createGrassField(THREE"),"modular Three.js field renderer loads the full procedural environment");
must(experience.includes("unpkg.com/three@0.180.0")&&experience.includes("for (const source of THREE_URLS)"),"Three.js loader retries a second CDN when the primary source is unavailable");
must(experience.includes('status.id = "scene-error"')&&experience.includes("could not start"),"3D initialisation failures are surfaced visibly instead of silently hiding the scene");
must(environment.includes("createAtmosphere")&&environment.includes("Cloud Bank")&&environment.includes("Distant Field Ridges"),"procedural sky, animated clouds and layered horizon exist");
must(environment.includes("createGrassGeometry")&&environment.includes("25500")&&environment.includes("15500"),"field uses detailed multi-blade grass clumps at foreground and distance");
must(environment.includes("createRootSystem")&&environment.includes("secondaryMaterial")&&environment.includes("createTaperedTube"),"seedling has tapered root branches and detailed leaf veins");
must(environment.includes("createSoilSlice")&&environment.includes("stratumColors")&&environment.includes("pebbles"),"soil cutaway includes layered strata and embedded stones");
must(environment.includes("cloudGeometry.computeVertexNormals")&&environment.includes("BNC / High Atmospheric Wisps")&&environment.includes("Distant Field Ridges"),"clouds have irregular volume, high wisps and a raised layered horizon");
must(environment.includes("smoothstep(normal.y, -.12, .92)"),"cloud vertex shading places the brighter light on the cloud tops");
must(environment.includes("bumpTexture")&&environment.includes("Surface Soil Aggregates"),"soil uses separate albedo and bump detail with surface clods");
must(environment.includes("CircleGeometry(2.72, 160)")&&environment.includes("distance < 2.82"),"soil opening and grass exclusion use a tighter matching radius");
must(experience.includes("visibilitychange")&&experience.includes("webglcontextlost")&&experience.includes("onReducedMotionChange"),"3D runtime pauses in hidden tabs and responds to motion/context changes");
must(experience.includes("terrain.clods")&&experience.includes("pos: [1.15, -1.48, 5.2]")&&experience.includes("target: [0, -1.42, -1.38]"),"soil aggregates are mounted and the final camera reveals the lower root profile");
must(experience.includes('"02": "./catalog/IMG-20260713-WA0002.jpg"')&&experience.includes('"03": "./catalog/IMG-20260713-WA0000.jpg"')&&experience.includes('"07": "./catalog/IMG-20260713-WA0001.jpg"')&&experience.includes('"09": "./catalog/IMG-20260713-WA0003.jpg"'),"landing page uses the verified BNC product packshots");
for(const path of ["catalog/IMG-20260713-WA0000.jpg","catalog/IMG-20260713-WA0001.jpg","catalog/IMG-20260713-WA0002.jpg","catalog/IMG-20260713-WA0003.jpg"])must(fs.existsSync(root+"/"+path),"product packshot exists: "+path);
must(film.includes("window.renderFrame = function")&&film.includes("window.renderFrameGPU")&&film.includes("@fragment fn fsMain"),"TRILYVA-compatible Canvas and WGSL animation paths exist");
must(film.includes('const drift = (t / loop) * cycles;')&&film.includes('ctx.fillStyle = "#030403"'),"TRILYVA field loop wraps particle motion cleanly and includes its opaque Canvas fallback");
for(const path of ["reference/products.js","catalog/reference/products.js","catalog/sw.js","invoice/sw.js","invoice/js/app.js","experience/main.js","experience/environment.mjs","experience/trilyva-field-film.js"])execFileSync(process.execPath,["--check",root+"/"+path],{stdio:"inherit"});
const catalogueManifest=JSON.parse(read(root+"/catalog/manifest.webmanifest"));
const invoiceManifest=JSON.parse(read(root+"/invoice/manifest.webmanifest"));
must(catalogueManifest.start_url==="./"&&invoiceManifest.start_url==="./","PWA start URLs are relative");
must(catalogueManifest.icons?.length>0&&invoiceManifest.icons?.length>0,"both PWA manifests declare icons");
console.log("BNC validation complete.");
