"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),root=path.resolve(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8");
const html=read("index.html"),game=read("game3d.js"),levels=read("levels3d.js"),scene=read("scene-core.js");
assert.ok(html.includes('id="threeStage"'));assert.ok(html.includes('type="module" src="./game3d.js"'));assert.ok(html.includes('id="mobileMove"')&&html.includes('id="fireButton"'));
for(const key of ["KeyW","KeyA","KeyS","KeyD","ShiftLeft","Space","KeyE","KeyV"])assert.ok(game.includes('"'+key+'"'),"keyboard mapping "+key);
assert.ok(game.includes("requestPointerLock")&&game.includes("movementX")&&game.includes("movementY"));assert.ok(game.includes("new THREE.WebGLRenderer")&&game.includes("PerspectiveCamera")&&game.includes("TubeGeometry"));
assert.ok(game.includes("makeToilet")&&game.includes("buildBathroom")&&game.includes("updateRoom"));assert.ok(game.includes("PYEE_PWA_READY")&&levels.includes("THE FINAL FLUSH")&&scene.includes("function stepPlayer"));assert.ok(!html.includes('src="./game.js"'));
console.log("PYEE browser contract passed: Three.js WebGL, mouse look, keyboard movement and animated 3D bathrooms.");