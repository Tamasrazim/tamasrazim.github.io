import * as THREE from "three";

const canvas = document.getElementById("renderCanvas");
const query = new URLSearchParams(window.location.search);
const width = Number(query.get("width")) || 1920;
const height = Number(query.get("height")) || 1080;
const mobile = query.get("layout") === "mobile";

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(1);
renderer.setSize(width, height, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050605);
scene.fog = new THREE.FogExp2(0x050605, 0.032);

const camera = new THREE.PerspectiveCamera(mobile ? 37 : 34, width / height, 0.1, 80);
camera.position.set(mobile ? 0 : 0.35, mobile ? 0.28 : 0.22, mobile ? 10.8 : 10.2);
camera.lookAt(mobile ? 0 : 0.72, 0, 0);

const ambient = new THREE.HemisphereLight(0xd9dbd3, 0x11120f, 0.82);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xe7e9e1, 2.05);
keyLight.position.set(-4.5, 5.5, 6.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -4;
keyLight.shadow.camera.right = 4;
keyLight.shadow.camera.top = 4;
keyLight.shadow.camera.bottom = -4;
keyLight.shadow.camera.near = 0.1;
keyLight.shadow.camera.far = 24;
keyLight.shadow.bias = -0.00008;
keyLight.shadow.normalBias = 0.02;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xb9bcb3, 1.45);
rimLight.position.set(5.2, 2.6, -4.5);
scene.add(rimLight);

const sweepLight = new THREE.PointLight(0xffffff, 72, 18, 2);
sweepLight.position.set(-3.5, 1.5, 5);
scene.add(sweepLight);

const rig = new THREE.Group();
rig.position.set(mobile ? 0 : 1.28, 0.12, 0);
scene.add(rig);

const tShape = new THREE.Shape();
tShape.moveTo(-1.92, 1.84);
tShape.lineTo(1.92, 1.84);
tShape.lineTo(1.92, 0.88);
tShape.lineTo(0.55, 0.88);
tShape.lineTo(0.55, -1.94);
tShape.lineTo(-0.55, -1.94);
tShape.lineTo(-0.55, 0.88);
tShape.lineTo(-1.92, 0.88);
tShape.closePath();

const plateGeometry = new THREE.ExtrudeGeometry(tShape, {
  depth: 0.09,
  bevelEnabled: true,
  bevelSegments: 2,
  steps: 1,
  bevelSize: 0.035,
  bevelThickness: 0.035,
  curveSegments: 8
});
plateGeometry.computeVertexNormals();

const plates = new THREE.Group();
rig.add(plates);
const layerRecords = [];
const layerCount = 23;

for (let index = 0; index < layerCount; index += 1) {
  const progress = index / (layerCount - 1);
  const lightness = 0.095 + progress * 0.36;
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setHSL(0.16, 0.018, lightness),
    metalness: 0.38 + progress * 0.12,
    roughness: 0.48 - progress * 0.1,
    side: THREE.DoubleSide
  });
  const layerGroup = new THREE.Group();
  const plate = new THREE.Mesh(plateGeometry, material);
  plate.castShadow = true;
  plate.receiveShadow = true;
  layerGroup.add(plate);

  if (index % 2 === 0) {
    const edgeGeometry = new THREE.EdgesGeometry(plateGeometry, 28);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0xd1d2ca,
      transparent: true,
      opacity: 0.19 + progress * 0.17
    });
    const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    layerGroup.add(edges);
  }

  const baseX = (progress - 0.5) * 0.25;
  const baseY = (progress - 0.5) * 0.07;
  const baseZ = (index - (layerCount - 1) / 2) * 0.078;
  layerGroup.position.set(baseX, baseY, baseZ);
  plates.add(layerGroup);
  layerRecords.push({ group: layerGroup, progress, baseX, baseY, baseZ });
}

/* A quiet architectural frame gives the mark scale without adding visual clutter. */
const frameMaterial = new THREE.MeshStandardMaterial({
  color: 0x30322e,
  metalness: 0.34,
  roughness: 0.68
});
function addBar(x, y, z, sx, sy, sz, material = frameMaterial) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  bar.position.set(x, y, z);
  bar.castShadow = true;
  rig.add(bar);
  return bar;
}
addBar(-2.55, 0, -1.42, 0.026, 5.35, 0.045);
addBar(2.55, 0, -1.42, 0.026, 5.35, 0.045);
addBar(0, 2.68, -1.42, 5.1, 0.026, 0.045);
addBar(0, -2.68, -1.42, 5.1, 0.026, 0.045);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 28),
  new THREE.MeshStandardMaterial({ color: 0x080908, metalness: 0.12, roughness: 0.94 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, -2.18, -1.8);
floor.receiveShadow = true;
scene.add(floor);

/* Sparse measured floor lines, not a bright sci-fi grid. */
const gridPositions = [];
for (let x = -16; x <= 16; x += 1.6) {
  gridPositions.push(x, -2.165, -13, x, -2.165, 10);
}
for (let z = -13; z <= 10; z += 1.6) {
  gridPositions.push(-16, -2.165, z, 16, -2.165, z);
}
const gridGeometry = new THREE.BufferGeometry();
gridGeometry.setAttribute("position", new THREE.Float32BufferAttribute(gridPositions, 3));
const grid = new THREE.LineSegments(gridGeometry, new THREE.LineBasicMaterial({
  color: 0x65675f,
  transparent: true,
  opacity: 0.16
}));
scene.add(grid);

/* Tall background planes create a restrained architectural vanishing point. */
const wallMaterial = new THREE.MeshStandardMaterial({
  color: 0x0a0b09,
  roughness: 0.92,
  metalness: 0.08,
  side: THREE.DoubleSide
});
const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), wallMaterial);
wall.position.set(0, 1.5, -5.6);
scene.add(wall);

const wallEdgeMaterial = new THREE.LineBasicMaterial({ color: 0x777970, transparent: true, opacity: 0.22 });
const wallEdges = new THREE.BufferGeometry();
wallEdges.setAttribute("position", new THREE.Float32BufferAttribute([
  -7, -2.3, -5.52, -7, 7, -5.52,
   7, -2.3, -5.52,  7, 7, -5.52,
  -7,  5.8, -5.52, 7, 5.8, -5.52
], 3));
scene.add(new THREE.LineSegments(wallEdges, wallEdgeMaterial));

function renderFrame(frameIndex, totalFrames) {
  const count = Math.max(2, Number(totalFrames) || 300);
  const frame = Math.max(0, Math.min(count - 1, Number(frameIndex) || 0));
  const phase = (frame / count) * Math.PI * 2;
  const slow = Math.sin(phase);
  const drift = Math.cos(phase);
  const assembly = 0.5 - 0.5 * Math.cos(phase);

  /* The layers open into a shallow spatial stack, then return to the exact opening pose. */
  for (const layer of layerRecords) {
    const offset = layer.progress - 0.5;
    const wave = Math.sin(phase + layer.progress * Math.PI * 2);
    layer.group.position.x = layer.baseX + offset * 0.24 * assembly;
    layer.group.position.y = layer.baseY + wave * 0.035 * assembly;
    layer.group.position.z = layer.baseZ + offset * 0.34 * assembly;
  }

  rig.rotation.y = 0.12 + slow * 0.12;
  rig.rotation.x = -0.035 + drift * 0.045;
  rig.rotation.z = drift * 0.022;
  rig.position.y = 0.12 + slow * 0.065;

  camera.position.x = (mobile ? 0 : 0.35) + Math.sin(phase) * (mobile ? 0.12 : 0.3);
  camera.position.y = (mobile ? 0.28 : 0.22) + Math.cos(phase) * 0.075;
  camera.lookAt(mobile ? 0 : 0.72 + Math.sin(phase) * 0.1, 0, 0);

  sweepLight.position.set(Math.sin(phase) * 4.5, 1.25 + drift * 0.8, 5.2);
  sweepLight.intensity = 28 + (0.5 + 0.5 * Math.cos(phase * 2)) * 48;
  keyLight.position.x = -4.5 + Math.sin(phase) * 1.1;

  renderer.render(scene, camera);
  return { frame, phase, assembly, width, height, mobile };
}

window.renderFrame = renderFrame;
window.__HERO_READY__ = true;
renderer.render(scene, camera);
