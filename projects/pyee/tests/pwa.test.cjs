"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),root=path.resolve(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8");
const manifest=JSON.parse(read("manifest.webmanifest")),worker=read("sw.js"),client=read("pwa.js"),html=read("index.html");
assert.equal(manifest.display,"standalone");assert.ok(manifest.icons.some(i=>i.src==="./icon-512.png"&&i.purpose.includes("maskable")));
for(const a of ["./scene-core.js","./levels3d.js","./game3d.js","./icon-192.png","./icon-512.png"])assert.ok(worker.includes('"'+a+'"'));
assert.ok(worker.includes('"/npm/three@0.187.0/"')&&worker.includes("cache.put(r,fresh.clone())"));assert.ok(client.includes("PYEE_PWA_READY")&&client.includes('navigator.serviceWorker.register("./sw.js"'));
assert.ok(html.includes('rel="manifest"')&&html.includes("Add to Home Screen"));console.log("PYEE PWA tests passed: 3D assets, pinned Three.js offline cache and install flow.");