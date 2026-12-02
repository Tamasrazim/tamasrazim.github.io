"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const manifest=JSON.parse(read("manifest.webmanifest"));
const html=read("index.html");
const worker=read("sw.js");
const client=read("pwa.js");
assert.equal(manifest.name,"PYEE — Aim. Arc. Splash.");
assert.equal(manifest.short_name,"PYEE");
assert.equal(manifest.display,"standalone");
assert.equal(manifest.orientation,"landscape");
assert.equal(manifest.scope,"./");
assert.ok(manifest.icons.some(icon=>icon.src==="./icon-192.png"&&icon.sizes==="192x192"&&icon.purpose==="any"));
assert.ok(manifest.icons.some(icon=>icon.src==="./icon-512.png"&&icon.sizes==="512x512"&&icon.purpose.includes("maskable")));
assert.ok(manifest.icons.some(icon=>icon.src==="./icon.svg"&&icon.sizes==="any"));
for(const [file,size] of [["icon-192.png",192],["icon-512.png",512]]){
  const png=fs.readFileSync(path.join(root,file));
  assert.equal(png.subarray(1,4).toString(),"PNG","icon is a valid PNG");
  assert.equal(png.readUInt32BE(16),size,"icon width matches "+size);
  assert.equal(png.readUInt32BE(20),size,"icon height matches "+size);
}
for(const asset of ["./index.html","./style.css","./core.js","./levels.js","./game.js","./pwa.js","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png","./privacy/index.html"]){
  assert.ok(worker.includes('"'+asset+'"'),"offline worker precaches "+asset);
}
assert.ok(worker.includes('request.mode==="navigate"'),"navigation has an offline fallback");
assert.ok(worker.includes("caches.delete(name)"),"old application shell caches are cleaned up");
assert.ok(client.includes('navigator.serviceWorker.register("./sw.js"'),"PWA registers its scoped worker");
assert.ok(client.includes('beforeinstallprompt'),"Android install prompt is wired");
assert.ok(client.includes('appinstalled'),"installed state is handled");
assert.ok(html.includes('rel="manifest"')&&html.includes('id="offlineStatus"')&&html.includes('id="installButton"'));
assert.ok(html.includes("Add to Home Screen"),"iOS installation guidance is present");
console.log("PYEE PWA tests passed: manifest, maskable icon, offline asset cache, navigation fallback and install flow.");
