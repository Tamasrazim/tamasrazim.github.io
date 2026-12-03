/* BNC FIELD ENVIRONMENT — deterministic procedural sky, vegetation and soil. */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

// Soft terrain undulation with shallow raised beds aligned to the mustard rows.
const fieldHeight = (x, z) => {
  const natural =
    Math.sin(x * .022 + z * .011) * .36 +
    Math.cos(z * .031 - x * .014) * .27 +
    Math.sin((x + z) * .057) * .075 +
    Math.cos(x * .082) * .035;
  const fieldMask = smooth(-122, -112, z) *
    (1 - smooth(7, 17, z)) *
    (1 - smooth(58, 72, Math.abs(x)));
  const rowWave = Math.cos((z + 112) * Math.PI * 2 / 1.48);
  const bedShoulder = Math.pow(Math.max(0, rowWave), 6) * .095;
  const furrow = Math.pow(Math.max(0, -rowWave), 10) * .022;
  return natural + (bedShoulder - furrow) * fieldMask;
};

const fieldNormal = (THREE, x, z) => {
  const e = .12;
  const dx = (fieldHeight(x + e, z) - fieldHeight(x - e, z)) / (2 * e);
  const dz = (fieldHeight(x, z + e) - fieldHeight(x, z - e)) / (2 * e);
  return new THREE.Vector3(-dx, 1, -dz).normalize();
};

const fieldRotation = (THREE, x, z, yaw = 0) => {
  const normal = fieldNormal(THREE, x, z);
  return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
};

// Split large instance populations into spatial tiles. Three.js can then frustum-cull
// each tile independently instead of keeping an entire field batch alive because one
// corner is visible. Geometry and materials stay shared between all tile batches.
function partitionInstancedMesh(THREE, source, options = {}) {
  const tileSize = options.tileSize || 36;
  const originX = options.originX == null ? -72 : options.originX;
  const originZ = options.originZ == null ? -120 : options.originZ;
  const dynamic = !!options.dynamic;
  const buckets = new Map();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  for (let index = 0; index < source.count; index++) {
    source.getMatrixAt(index, matrix);
    matrix.decompose(position, quaternion, scale);
    const ix = Math.floor((position.x - originX) / tileSize);
    const iz = Math.floor((position.z - originZ) / tileSize);
    const key = ix + ':' + iz;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { key, ix, iz, indices: [] };
      buckets.set(key, bucket);
    }
    bucket.indices.push(index);
  }

  const color = new THREE.Color();
  const chunks = [];
  const sourceParent = source.parent;
  for (const bucket of buckets.values()) {
    const indices = bucket.indices;
    const mesh = new THREE.InstancedMesh(source.geometry, source.material, indices.length);
    mesh.name = source.name + ' / Tile ' + bucket.key;
    mesh.castShadow = source.castShadow;
    mesh.receiveShadow = source.receiveShadow;
    mesh.frustumCulled = true;
    mesh.renderOrder = source.renderOrder;
    mesh.layers.mask = source.layers.mask;
    mesh.instanceMatrix.setUsage(dynamic ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);

    for (let localIndex = 0; localIndex < indices.length; localIndex++) {
      const sourceIndex = indices[localIndex];
      source.getMatrixAt(sourceIndex, matrix);
      mesh.setMatrixAt(localIndex, matrix);
      if (source.instanceColor) {
        source.getColorAt(sourceIndex, color);
        mesh.setColorAt(localIndex, color);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (typeof mesh.computeBoundingBox === 'function') mesh.computeBoundingBox();
    mesh.userData.sourceCastShadow = source.castShadow;
    mesh.userData.sourceReceiveShadow = source.receiveShadow;
    sourceParent.add(mesh);

    chunks.push({
      key: bucket.key,
      ix: bucket.ix,
      iz: bucket.iz,
      indices: Uint32Array.from(indices),
      center: mesh.boundingSphere ? mesh.boundingSphere.center.clone() :
        new THREE.Vector3(originX + (bucket.ix + .5) * tileSize, 1, originZ + (bucket.iz + .5) * tileSize),
      mesh
    });
  }

  sourceParent.remove(source);
  if (source.instanceMatrix && typeof source.instanceMatrix.dispose === 'function') source.instanceMatrix.dispose();
  if (source.instanceColor && typeof source.instanceColor.dispose === 'function') source.instanceColor.dispose();
  if (typeof source.dispose === 'function') source.dispose();

  return { chunks, tileSize, count: source.count };
}

// Build a lighter mesh for the exact same tile transforms. The high-detail
// representation remains available for close camera work; the lower-polygon
// version is used only when its surface detail is sub-pixel at field distance.
function createInstancedLodTiles(THREE, sourceSplit, geometry, material, suffix, dynamic = false) {
  return sourceSplit.chunks.map(tile => {
    const source = tile.mesh;
    const tileGeometry = typeof geometry === "function" ? geometry(tile) : geometry;
    const mesh = new THREE.InstancedMesh(tileGeometry, material, source.count);
    mesh.name = source.name + suffix;
    mesh.castShadow = false;
    mesh.receiveShadow = source.receiveShadow;
    mesh.frustumCulled = true;
    mesh.renderOrder = source.renderOrder;
    mesh.layers.mask = source.layers.mask;
    mesh.instanceMatrix.setUsage(dynamic ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let index = 0; index < source.count; index++) {
      source.getMatrixAt(index, matrix);
      mesh.setMatrixAt(index, matrix);
      if (source.instanceColor) {
        source.getColorAt(index, color);
        mesh.setColorAt(index, color);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (typeof mesh.computeBoundingBox === 'function') mesh.computeBoundingBox();
    mesh.visible = false;
    source.parent.add(mesh);
    return {
      key: tile.key,
      spatialKey: tile.spatialKey || tile.key,
      family: tile.family,
      indices: tile.indices,
      center: tile.center.clone(),
      mesh
    };
  });
}

function makeCloudTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  const haze = ctx.createRadialGradient(384, 192, 20, 384, 192, 350);
  haze.addColorStop(0, "rgba(255,255,255,.92)");
  haze.addColorStop(.32, "rgba(255,255,255,.72)");
  haze.addColorStop(.72, "rgba(255,255,255,.24)");
  haze.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.filter = "blur(22px)";
  for (let i = 0; i < 28; i++) {
    const x = 85 + (i % 7) * 94 + Math.sin(i * 1.7) * 24;
    const y = 120 + Math.floor(i / 7) * 35 + Math.cos(i * 2.1) * 20;
    const rx = 40 + (i % 4) * 15;
    const ry = 24 + (i % 3) * 10;
    const gradient = ctx.createRadialGradient(x, y, 3, x, y, rx);
    gradient.addColorStop(0, "rgba(255,255,255,.62)");
    gradient.addColorStop(.72, "rgba(255,255,255,.4)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, .04 * Math.sin(i), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createAtmosphere(THREE, scene, random) {
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 2048;
  skyCanvas.height = 1024;
  const ctx = skyCanvas.getContext("2d");
  const sky = ctx.createLinearGradient(0, 0, 0, skyCanvas.height);
  sky.addColorStop(0, "#294e70");
  sky.addColorStop(.28, "#527f9b");
  sky.addColorStop(.55, "#90b1b8");
  sky.addColorStop(.77, "#c9c6ac");
  sky.addColorStop(1, "#e5d7b9");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, skyCanvas.width, skyCanvas.height);

  const haze = ctx.createLinearGradient(0, 570, 0, 1024);
  haze.addColorStop(0, "rgba(228,219,190,0)");
  haze.addColorStop(.6, "rgba(226,215,184,.26)");
  haze.addColorStop(1, "rgba(224,210,177,.48)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 550, skyCanvas.width, 474);

  // Fine atmospheric grain avoids a synthetic, perfectly flat gradient.
  const grainCanvas = document.createElement("canvas");
  grainCanvas.width = 512;
  grainCanvas.height = 256;
  const grainCtx = grainCanvas.getContext("2d");
  const grainImage = grainCtx.createImageData(512, 256);
  for (let i = 0; i < grainImage.data.length; i += 4) {
    const v = Math.floor(random() * 255);
    grainImage.data[i] = grainImage.data[i + 1] = grainImage.data[i + 2] = v;
    grainImage.data[i + 3] = 22;
  }
  grainCtx.putImageData(grainImage, 0, 0);
  ctx.globalAlpha = .13;
  ctx.drawImage(grainCanvas, 0, 0, skyCanvas.width, skyCanvas.height);
  ctx.globalAlpha = 1;

  const skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  skyTexture.anisotropy = 4;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(420, 64, 40),
    new THREE.MeshBasicMaterial({
      map: skyTexture,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false
    })
  );
  skyDome.name = "BNC / Natural Atmospheric Sky";
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -1000;
  scene.add(skyDome);

  const cloudTexture = makeCloudTexture(THREE);
  const clouds = [];
  for (let i = 0; i < 24; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTexture,
      color: i % 5 === 0 ? 0xe8edf0 : 0xffffff,
      transparent: true,
      opacity: .38 + random() * .32,
      depthWrite: false,
      fog: false
    }));
    const x = (random() - .5) * 260;
    const y = 17 + random() * 26;
    const z = -38 - random() * 150;
    const width = 20 + random() * 34;
    sprite.position.set(x, y, z);
    sprite.scale.set(width, width * (.28 + random() * .18), 1);
    sprite.userData.baseX = x;
    sprite.userData.baseY = y;
    sprite.userData.baseZ = z;
    sprite.userData.phase = random() * Math.PI * 2;
    sprite.userData.speed = .14 + random() * .2;
    sprite.name = "BNC / Atmospheric Cloud " + String(i + 1).padStart(2, "0");
    clouds.push(sprite);
    scene.add(sprite);
  }

  const sunCanvas = document.createElement("canvas");
  sunCanvas.width = sunCanvas.height = 512;
  const sunContext = sunCanvas.getContext("2d");
  const sunHalo = sunContext.createRadialGradient(256, 256, 6, 256, 256, 250);
  sunHalo.addColorStop(0, "rgba(255,246,222,.98)");
  sunHalo.addColorStop(.08, "rgba(255,238,202,.88)");
  sunHalo.addColorStop(.22, "rgba(248,219,169,.42)");
  sunHalo.addColorStop(.55, "rgba(237,207,160,.12)");
  sunHalo.addColorStop(1, "rgba(237,207,160,0)");
  sunContext.fillStyle = sunHalo;
  sunContext.fillRect(0, 0, 512, 512);
  const sunTexture = new THREE.CanvasTexture(sunCanvas);
  sunTexture.colorSpace = THREE.SRGBColorSpace;
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture,
    transparent: true,
    opacity: .74,
    depthWrite: false,
    fog: false,
    toneMapped: false
  }));
  sunSprite.position.set(-66, 44, -148);
  sunSprite.scale.set(58, 58, 1);
  sunSprite.name = "BNC / Diffused Sun Through Haze";
  scene.add(sunSprite);

  const horizonHaze = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 42),
    new THREE.MeshBasicMaterial({
      color: 0xd7cdb4,
      transparent: true,
      opacity: .08,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide
    })
  );
  horizonHaze.position.set(0, 8, -185);
  horizonHaze.name = "BNC / Distant Atmospheric Haze";
  scene.add(horizonHaze);

  return {
    skyDome, clouds, sunSprite, horizonHaze,
    update(time, reducedMotion = false) {
      const t = reducedMotion ? 0 : time;
      for (const cloud of clouds) {
        cloud.position.x = cloud.userData.baseX + Math.sin(t * .035 + cloud.userData.phase) * cloud.userData.speed;
        cloud.position.y = cloud.userData.baseY + Math.sin(t * .022 + cloud.userData.phase) * .22;
      }
      sunSprite.material.opacity = reducedMotion ? .72 : .69 + Math.sin(t * .045) * .025;
    }
  };
}

export function createTerrain(THREE, random) {
  const width = 300;
  const depth = 340;
  const segmentsX = 220;
  const segmentsZ = 250;
  const geometry = new THREE.PlaneGeometry(width, depth, segmentsX, segmentsZ);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i) - 65;
    position.setY(i, fieldHeight(x, z));
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const size = 1024;
  const soilCanvas = document.createElement("canvas");
  soilCanvas.width = soilCanvas.height = size;
  const soil = soilCanvas.getContext("2d");
  const base = soil.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, "#51442f");
  base.addColorStop(.38, "#66543a");
  base.addColorStop(.74, "#4a3c2b");
  base.addColorStop(1, "#3c3328");
  soil.fillStyle = base;
  soil.fillRect(0, 0, size, size);

  for (let i = 0; i < 52000; i++) {
    const x = random() * size, y = random() * size;
    const radius = .35 + random() * 2.8;
    const light = random() > .56;
    soil.fillStyle = light
      ? "rgba(190,158,112," + (.018 + random() * .1) + ")"
      : "rgba(20,19,15," + (.02 + random() * .13) + ")";
    soil.beginPath();
    soil.ellipse(x, y, radius * (1 + random() * 1.8), radius * (.42 + random() * .34),
      random() * Math.PI, 0, Math.PI * 2);
    soil.fill();
  }

  // Short, irregular soil fibres and tiny root traces break up the uniform grain.
  for (let i = 0; i < 1250; i++) {
    const x = random() * size, y = random() * size;
    const length = 2 + random() * 15;
    const angle = (random() - .5) * Math.PI;
    soil.strokeStyle = random() > .52
      ? "rgba(205,174,128," + (.025 + random() * .055) + ")"
      : "rgba(25,21,15," + (.035 + random() * .07) + ")";
    soil.lineWidth = .35 + random() * .9;
    soil.beginPath();
    soil.moveTo(x, y);
    soil.quadraticCurveTo(
      x + Math.cos(angle) * length * .52,
      y + Math.sin(angle) * length * .52 + (random() - .5) * 2,
      x + Math.cos(angle) * length,
      y + Math.sin(angle) * length
    );
    soil.stroke();
  }

  // Wrapped multi-scale value noise gives the bump and roughness maps soft structure.
  const makeNoiseGrid = gridSize => {
    const values = new Float32Array(gridSize * gridSize);
    for (let i = 0; i < values.length; i++) values[i] = random();
    return { values, size: gridSize };
  };
  const sampleNoise = (grid, u, v) => {
    const gx = u * grid.size, gy = v * grid.size;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const tx = gx - x0, ty = gy - y0;
    const at = (x, y) => grid.values[((y % grid.size + grid.size) % grid.size) * grid.size +
      ((x % grid.size + grid.size) % grid.size)];
    const top = lerp(at(x0, y0), at(x0 + 1, y0), tx);
    const bottom = lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), tx);
    return lerp(top, bottom, ty);
  };
  const coarseNoise = makeNoiseGrid(24);
  const mediumNoise = makeNoiseGrid(72);
  const fineNoise = makeNoiseGrid(216);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = roughCanvas.height = 512;
  const rough = roughCanvas.getContext("2d");
  const roughImage = rough.createImageData(512, 512);
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = bumpCanvas.height = 512;
  const bump = bumpCanvas.getContext("2d");
  const bumpImage = bump.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = x / 512, v = y / 512, offset = (y * 512 + x) * 4;
      const coarse = sampleNoise(coarseNoise, u, v);
      const medium = sampleNoise(mediumNoise, u, v);
      const fine = sampleNoise(fineNoise, u, v);
      const micro = random();
      const relief = clamp(128 + (coarse - .5) * 58 + (medium - .5) * 34 +
        (fine - .5) * 19 + (micro - .5) * 12, 28, 232);
      const roughness = clamp(182 + (coarse - .5) * 22 + (medium - .5) * 28 +
        (fine - .5) * 18 + (micro - .5) * 12, 92, 245);
      for (let channel = 0; channel < 3; channel++) {
        roughImage.data[offset + channel] = roughness;
        bumpImage.data[offset + channel] = relief;
      }
      roughImage.data[offset + 3] = 255;
      bumpImage.data[offset + 3] = 255;
    }
  }
  rough.putImageData(roughImage, 0, 0);
  bump.putImageData(bumpImage, 0, 0);
  const colorMap = new THREE.CanvasTexture(soilCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(18, 20);
  colorMap.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(18, 20);
  roughnessMap.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(18, 20);
  bumpMap.anisotropy = 4;

  const ground = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colorMap,
      roughnessMap,
      bumpMap,
      bumpScale: .065,
      roughness: .97,
      metalness: 0
    })
  );
  ground.position.z = -65;
  ground.receiveShadow = true;
  ground.name = "BNC / Natural Field Soil";

  const horizon = new THREE.Group();
  horizon.name = "BNC / Distant Field Edge";
  const trunkGeometry = new THREE.CylinderGeometry(.12, .2, 1.8, 9, 1);
  const crownGeometry = new THREE.SphereGeometry(1, 14, 10);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x55402c, roughness: 1 });
  const crownMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x355b3e, roughness: .98 }),
    new THREE.MeshStandardMaterial({ color: 0x466b42, roughness: .98 }),
    new THREE.MeshStandardMaterial({ color: 0x5d7948, roughness: .98 })
  ];
  for (let i = 0; i < 74; i++) {
    const tree = new THREE.Group();
    const x = -140 + i * 3.8 + (random() - .5) * 1.9;
    const z = -190 + (random() - .5) * 7;
    const scale = .6 + random() * 1.3;
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = .85 * scale;
    trunk.scale.setScalar(scale);
    tree.add(trunk);
    for (let crown = 0; crown < 4; crown++) {
      const canopy = new THREE.Mesh(crownGeometry, crownMaterials[Math.floor(random() * crownMaterials.length)]);
      canopy.position.set((random() - .5) * 1.6 * scale, (1.65 + random() * 1.2) * scale, (random() - .5) * 1.4 * scale);
      canopy.scale.set((.8 + random() * .8) * scale, (.8 + random() * .85) * scale, (.8 + random() * .8) * scale);
      tree.add(canopy);
    }
    tree.position.set(x, fieldHeight(x, z), z);
    horizon.add(tree);
  }

  return { ground, horizon, colorMap, roughnessMap, bumpMap };
}


function createTaperedTube(THREE, curve, radiusStart, radiusEnd, segments = 34, radialSegments = 7) {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = [], indices = [], uvs = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const normalFrame = frames.normals[i];
    const binormalFrame = frames.binormals[i];
    const radius = lerp(radiusStart, radiusEnd, Math.pow(t, .83));
    for (let j = 0; j <= radialSegments; j++) {
      const angle = j / radialSegments * Math.PI * 2;
      const normal = normalFrame.clone().multiplyScalar(Math.cos(angle))
        .add(binormalFrame.clone().multiplyScalar(Math.sin(angle)));
      const point = center.clone().addScaledVector(normal, radius);
      positions.push(point.x, point.y, point.z);
      uvs.push(t, j / radialSegments);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = a + radialSegments + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}


export function createGrassGeometry(THREE, random) {
  const positions = [], uvs = [], colors = [], indices = [];
  const bladeCount = 5, rows = 7, cols = 2;
  for (let blade = 0; blade < bladeCount; blade++) {
    const angle = blade / bladeCount * Math.PI * 2 + (random() - .5) * .5;
    const length = .62 + random() * .86;
    const width = .036 + random() * .026;
    const spread = .055 + random() * .14;
    const lean = .055 + random() * .22;
    const phase = random() * Math.PI * 2;
    const offset = positions.length / 3;
    const axisX = Math.sin(angle), axisZ = Math.cos(angle);
    const sideX = Math.cos(angle), sideZ = -Math.sin(angle);
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const taper = Math.pow(1 - t, .72) * Math.sin(Math.PI * Math.pow(t, .72)) * .68 + (1 - t) * .32;
      const halfWidth = width * Math.max(.035, taper);
      const bend = lean * t * t;
      for (let col = 0; col <= cols; col++) {
        const side = col / cols * 2 - 1;
        positions.push(
          spread * axisX + axisX * bend + sideX * side * halfWidth,
          t * length,
          spread * axisZ + axisZ * bend + sideZ * side * halfWidth
        );
        uvs.push(col / cols, t);
        const shade = .48 + t * .35 + Math.sin(phase) * .05;
        colors.push(.48 + shade * .12, .48 + shade * .22, .28 + shade * .12);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const a = offset + row * (cols + 1) + col;
        const b = a + cols + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createGrassField(THREE, parent, random) {
  const geometry = createGrassGeometry(THREE, random);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: .88,
    sheen: .18,
    sheenRoughness: .9,
    side: THREE.DoubleSide
  });
  const near = new THREE.InstancedMesh(geometry, material, 12500);
  const far = new THREE.InstancedMesh(geometry, material, 5200);
  near.name = "BNC / Natural Foreground Grasses";
  far.name = "BNC / Field-edge Grasses";
  near.castShadow = false;
  near.receiveShadow = true;
  far.castShadow = false;
  far.receiveShadow = false;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let nearBase = null;
  function populate(mesh, isFar) {
    const base = new Float32Array(mesh.count * 12);
    for (let i = 0; i < mesh.count; i++) {
      const x = (random() - .5) * (isFar ? 160 : 142);
      const z = -140 + random() * 150;
      const height = isFar ? .18 + random() * .38 : .2 + random() * .62;
      const yaw = random() * Math.PI * 2;
      dummy.position.set(x, fieldHeight(x, z) + .005, z);
      dummy.quaternion.copy(fieldRotation(THREE, x, z, yaw));
      dummy.scale.set(.62 + random() * .72, height, .62 + random() * .72);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const hue = .235 + random() * .07;
      tint.setHSL(hue, .24 + random() * .22, isFar ? .2 + random() * .1 : .23 + random() * .16);
      mesh.setColorAt(i, tint);

      const offset = i * 12;
      base[offset] = dummy.position.x;
      base[offset + 1] = dummy.position.y;
      base[offset + 2] = dummy.position.z;
      base[offset + 3] = dummy.quaternion.x;
      base[offset + 4] = dummy.quaternion.y;
      base[offset + 5] = dummy.quaternion.z;
      base[offset + 6] = dummy.quaternion.w;
      base[offset + 7] = dummy.scale.x;
      base[offset + 8] = dummy.scale.y;
      base[offset + 9] = dummy.scale.z;
      base[offset + 10] = random() * Math.PI * 2;
      base[offset + 11] = .55 + random() * .8;
    }
    if (!isFar) nearBase = base;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  const chunkRoot = new THREE.Group();
  chunkRoot.name = "BNC / Culling-aware Grass Tiles";
  parent.add(chunkRoot);
  chunkRoot.add(far, near);
  populate(far, true);
  populate(near, false);

  const nearTiles = partitionInstancedMesh(THREE, near, {
    tileSize: 48, originX: -96, originZ: -160, dynamic: true
  });
  const farTiles = partitionInstancedMesh(THREE, far, {
    tileSize: 48, originX: -96, originZ: -160
  });

  const windEuler = new THREE.Euler();
  const windQuaternion = new THREE.Quaternion();
  const fieldWind = value => Math.sin(value) * .68 + Math.sin(value * .43 + 1.1) * .32;
  let lastWindUpdate = -Infinity;
  let lastReducedMotion = false;

  return {
    near: nearTiles.chunks.map(tile => tile.mesh),
    far: farTiles.chunks.map(tile => tile.mesh),
    nearTiles,
    farTiles,
    material,
    update(time, reducedMotion = false, camera = null) {
      if (!reducedMotion && time - lastWindUpdate < 1 / 24) return;
      if (reducedMotion && lastReducedMotion) return;
      lastWindUpdate = time;
      lastReducedMotion = reducedMotion;
      const t = reducedMotion ? 0 : time;
      const windRangeSq = 46 * 46;

      // Distant grass keeps its authored shape. Only nearby tile matrices receive wind.
      for (const tile of nearTiles.chunks) {
        if (!reducedMotion && camera) {
          const dx = camera.position.x - tile.center.x;
          const dy = camera.position.y - tile.center.y;
          const dz = camera.position.z - tile.center.z;
          if (dx * dx + dy * dy + dz * dz > windRangeSq) continue;
        }
        const mesh = tile.mesh;
        for (let localIndex = 0; localIndex < tile.indices.length; localIndex++) {
          const i = tile.indices[localIndex];
          const offset = i * 12;
          const x = nearBase[offset], z = nearBase[offset + 2];
          const phase = nearBase[offset + 10];
          const strength = nearBase[offset + 11];
          const wave = reducedMotion ? 0 : fieldWind(t * .78 + phase + z * .032 + x * .012);
          const gust = .62 + .38 * (.5 + .5 * Math.sin(t * .2 + z * .011 - x * .006));
          const bend = wave * .032 * strength * gust;
          windEuler.set(bend * .42, wave * .008 * strength, bend);
          windQuaternion.setFromEuler(windEuler);

          dummy.position.set(nearBase[offset], nearBase[offset + 1], nearBase[offset + 2]);
          dummy.quaternion.set(
            nearBase[offset + 3], nearBase[offset + 4], nearBase[offset + 5], nearBase[offset + 6]
          ).multiply(windQuaternion);
          dummy.scale.set(nearBase[offset + 7], nearBase[offset + 8], nearBase[offset + 9]);
          dummy.updateMatrix();
          mesh.setMatrixAt(localIndex, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      material.userData.windTime = t;
    }
  };
}

function createLeaf(THREE, length, width, index) {
  const root = new THREE.Group();
  const positions = [], uvs = [], colors = [], indices = [];
  const rows = 56, cols = 24;
  const baseColor = new THREE.Color([0x587a36,0x789746,0x63843a,0x87994b,0x56753a,0x9a9e55,0x6d8842][index % 7]);
  const edgeColor = new THREE.Color(0xb3b66c);
  const lobePhase = index * .61 + .24;

  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const widthCurve = Math.pow(Math.sin(Math.PI * Math.pow(t, .86)), .78);
    const basalLobes = .86 + .14 * Math.cos(t * Math.PI * 8 + lobePhase);
    const fineTeeth = (
      Math.sin(t * Math.PI * 43 + lobePhase) * .012 +
      Math.sin(t * Math.PI * 71 - lobePhase * .6) * .006
    ) * Math.pow(widthCurve, .48);
    const halfWidth = width * .5 * Math.max(.002, widthCurve * basalLobes + fineTeeth);
    const rise = Math.sin(t * Math.PI) * .155 + t * .14;
    const curl = Math.sin(t * Math.PI * 1.35) * .04;
    const asymmetry = .055 * Math.sin(t * Math.PI * 5 + lobePhase);

    for (let col = 0; col <= cols; col++) {
      const side = col / cols * 2 - 1;
      const folded = Math.abs(side);
      const sideWidth = side < 0 ? 1 + asymmetry : 1 - asymmetry;
      const rib = Math.exp(-folded * 11) * .032;
      let lateralVein = 0;
      for (let vein = 0; vein < 8; vein++) {
        const origin = .13 + vein * .095;
        const progress = (t - origin) / .12;
        if (progress >= 0 && progress <= 1) {
          const veinSide = progress * .88;
          lateralVein += Math.exp(-Math.pow((folded - veinSide) * 19, 2)) *
            Math.sin(progress * Math.PI) * .0085;
        }
      }
      const edgeWave = Math.sin(t * 38 + index * .7) * folded * .004;
      positions.push(length * t, rise + folded * curl + rib + lateralVein + edgeWave, side * halfWidth * sideWidth);
      uvs.push(t, col / cols);

      const color = baseColor.clone().lerp(
        edgeColor,
        .12 + folded * .17 + Math.exp(-folded * 24) * .22 + Math.min(.14, lateralVein * 14)
      );
      color.multiplyScalar(.86 + .14 * Math.sin(t * Math.PI));
      colors.push(color.r, color.g, color.b);
    }
  }

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = row * (cols + 1) + col, b = a + cols + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, roughness: .56, metalness: 0,
    sheen: .3, sheenColor: new THREE.Color(0x8ea95b), sheenRoughness: .8,
    side: THREE.DoubleSide
  });
  const blade = new THREE.Mesh(geometry, material);
  blade.castShadow = true;
  blade.receiveShadow = true;
  root.add(blade);

  const centerPoints = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    centerPoints.push(new THREE.Vector3(
      length * t,
      Math.sin(t * Math.PI) * .155 + t * .14 + .037,
      0
    ));
  }
  root.add(new THREE.Mesh(
    createTaperedTube(THREE, new THREE.CatmullRomCurve3(centerPoints), .009, .0018, 48, 6),
    new THREE.MeshStandardMaterial({ color: 0xc4c987, roughness: .72, transparent: true, opacity: .82 })
  ));

  const secondaryMaterial = new THREE.MeshStandardMaterial({
    color: 0xd1d29a, roughness: .8, transparent: true, opacity: .34
  });
  for (let vein = 0; vein < 11; vein++) {
    const t = .15 + vein * .067;
    const x = length * t;
    const y = Math.sin(t * Math.PI) * .155 + t * .14 + .027;
    const halfWidth = width * .5 * Math.pow(Math.sin(Math.PI * Math.pow(t, .86)), .78);
    for (const side of [-1, 1]) {
      const endT = Math.min(.975, t + .11 + (vein % 3) * .012);
      const endWidth = width * .5 * Math.pow(Math.sin(Math.PI * Math.pow(endT, .86)), .78);
      const points = [
        new THREE.Vector3(x, y, 0),
        new THREE.Vector3(x + length * .035, y + .012, side * halfWidth * .36),
        new THREE.Vector3(length * endT, Math.sin(endT * Math.PI) * .155 + endT * .14 + .012, side * endWidth * .88)
      ];
      root.add(new THREE.Mesh(
        createTaperedTube(THREE, new THREE.CatmullRomCurve3(points), .0028, .0006, 12, 4),
        secondaryMaterial
      ));
    }
  }
  return root;
}

export function createPlant(THREE, random) {
  const group = new THREE.Group();
  group.name = "BNC / Mature Mustard Specimen";
  group.userData.leaves = [];
  group.userData.branches = [];
  group.userData.flowerClusters = [];

  const stemMaterial = new THREE.MeshStandardMaterial({
    color: 0x638047, roughness: .9, metalness: 0
  });
  const branchMaterial = new THREE.MeshStandardMaterial({
    color: 0x708b4a, roughness: .92
  });
  const nodeMaterial = new THREE.MeshStandardMaterial({
    color: 0x82944d, roughness: .86
  });
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(.012, .42, -.012),
    new THREE.Vector3(-.026, .96, .004),
    new THREE.Vector3(.018, 1.47, .02),
    new THREE.Vector3(.078, 2.02, -.012),
    new THREE.Vector3(.11, 2.38, -.018)
  ]);
  const stem = new THREE.Mesh(
    createTaperedTube(THREE, stemCurve, .035, .009, 88, 12),
    stemMaterial
  );
  stem.castShadow = true;
  stem.receiveShadow = true;
  group.add(stem);

  for (const nodeSpec of [
    [.26, -.006, 0], [.56, .002, -.004], [.91, -.018, .002],
    [1.25, .004, .012], [1.58, .035, .01], [1.9, .07, -.01]
  ]) {
    const node = new THREE.Mesh(new THREE.SphereGeometry(.026, 14, 10), nodeMaterial);
    node.position.set(nodeSpec[1], nodeSpec[0], nodeSpec[2]);
    node.scale.set(1, .78, 1);
    group.add(node);
  }

  // Broad basal foliage narrows gradually as the flowering stem rises.
  const leafSpecs = [
    { y: .18, length: 1.62, width: .43, angle: .15, droop: -.28 },
    { y: .27, length: 1.58, width: .41, angle: 2.82, droop: -.2 },
    { y: .39, length: 1.48, width: .38, angle: 4.72, droop: -.3 },
    { y: .54, length: 1.43, width: .34, angle: 1.45, droop: -.17 },
    { y: .76, length: 1.3, width: .31, angle: 3.76, droop: -.15 },
    { y: .96, length: 1.17, width: .27, angle: .55, droop: -.12 },
    { y: 1.17, length: 1.04, width: .24, angle: 2.55, droop: -.08 },
    { y: 1.38, length: .88, width: .21, angle: 4.86, droop: -.06 },
    { y: 1.58, length: .72, width: .17, angle: 1.72, droop: -.04 }
  ];

  leafSpecs.forEach((spec, index) => {
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(spec.y * 1.4) * .018, spec.y, Math.cos(spec.y * 1.2) * .012);
    pivot.rotation.y = spec.angle;
    pivot.rotation.z = spec.droop;
    pivot.userData.baseZ = spec.droop;
    pivot.userData.baseY = spec.angle;
    pivot.userData.phase = random() * Math.PI * 2;
    pivot.userData.windWeight = .72 + random() * .58;

    const petioleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.025, -.006, 0),
      new THREE.Vector3(spec.length * .08, .018, .006),
      new THREE.Vector3(spec.length * .19, .035, 0)
    ]);
    const petiole = new THREE.Mesh(
      createTaperedTube(THREE, petioleCurve, .02, .006, 24, 7),
      branchMaterial
    );
    pivot.add(petiole);
    pivot.add(createLeaf(THREE, spec.length, spec.width, index));
    group.add(pivot);
    group.userData.leaves.push(pivot);
  });

  const branchSpecs = [
    { y: 1.18, angle: .62, length: .61, rise: .31 },
    { y: 1.34, angle: 2.68, length: .57, rise: .3 },
    { y: 1.51, angle: 4.55, length: .5, rise: .29 },
    { y: 1.68, angle: 5.72, length: .42, rise: .25 }
  ];
  const flowerPetalGeometry = createMustardPetalGeometry(THREE);
  const petalMaterials = [
    new THREE.MeshPhysicalMaterial({ color: 0xf3d65c, roughness: .52, sheen: .14 }),
    new THREE.MeshPhysicalMaterial({ color: 0xe9c849, roughness: .57, sheen: .1 })
  ];
  const flowerCenterMaterial = new THREE.MeshStandardMaterial({ color: 0xb98b35, roughness: .75 });
  const budMaterial = new THREE.MeshStandardMaterial({ color: 0x8e9e57, roughness: .85 });

  const addFlower = (parent, x, y, z, scale, phase = 0) => {
    const flower = new THREE.Group();
    flower.position.set(x, y, z);
    flower.rotation.y = phase;
    for (let petal = 0; petal < 4; petal++) {
      const angle = petal * Math.PI * .5 + phase;
      const mesh = new THREE.Mesh(flowerPetalGeometry, petalMaterials[petal % 2]);
      mesh.position.set(Math.cos(angle) * scale * .18, .002, Math.sin(angle) * scale * .18);
      mesh.scale.set(scale * .44, scale * .09, scale * .23);
      mesh.rotation.y = -angle;
      mesh.rotation.z = (random() - .5) * .12;
      flower.add(mesh);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(scale * .085, 9, 7), flowerCenterMaterial);
    flower.add(center);
    parent.add(flower);
    return flower;
  };

  branchSpecs.forEach((spec, branchIndex) => {
    const pivot = new THREE.Group();
    pivot.position.set(Math.sin(spec.y * 1.6) * .022, spec.y, Math.cos(spec.y * 1.4) * .012);
    pivot.rotation.y = spec.angle;
    pivot.rotation.z = -.12 - random() * .08;
    pivot.userData.baseZ = pivot.rotation.z;
    pivot.userData.phase = random() * Math.PI * 2;
    pivot.userData.windWeight = .72 + random() * .48;

    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(spec.length * .28, spec.rise * .18, 0),
      new THREE.Vector3(spec.length * .64, spec.rise * .62, .014),
      new THREE.Vector3(spec.length, spec.rise, .006)
    ]);
    pivot.add(new THREE.Mesh(
      createTaperedTube(THREE, branchCurve, .014, .0032, 40, 8),
      branchMaterial
    ));

    const raceme = new THREE.Group();
    raceme.position.set(spec.length * .85, spec.rise * .83, .006);
    const racemeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(.014, .11, 0),
      new THREE.Vector3(.004, .24, -.006),
      new THREE.Vector3(-.012, .36, 0)
    ]);
    raceme.add(new THREE.Mesh(
      createTaperedTube(THREE, racemeCurve, .006, .0017, 32, 6),
      branchMaterial
    ));
    for (let bloom = 0; bloom < 8; bloom++) {
      const t = bloom / 7;
      const radius = .028 * (1 - t * .48);
      const angle = bloom * 2.399 + branchIndex;
      addFlower(
        raceme,
        Math.cos(angle) * radius,
        .045 + t * .29,
        Math.sin(angle) * radius,
        .072 - t * .015,
        angle
      );
    }
    for (let bud = 0; bud < 5; bud++) {
      const closed = new THREE.Mesh(new THREE.IcosahedronGeometry(.018, 1), budMaterial);
      closed.position.set((random() - .5) * .045, .28 + bud * .035, (random() - .5) * .035);
      closed.scale.set(.8, 1.15, .8);
      raceme.add(closed);
    }
    pivot.add(raceme);
    group.add(pivot);
    group.userData.branches.push(pivot);
    group.userData.flowerClusters.push(raceme);
  });

  // A long terminal raceme carries the newest flowers and tightly closed buds.
  const terminal = new THREE.Group();
  terminal.position.set(.11, 2.04, -.018);
  const terminalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(.018, .16, 0),
    new THREE.Vector3(-.008, .35, -.006),
    new THREE.Vector3(-.018, .52, -.01)
  ]);
  terminal.add(new THREE.Mesh(
    createTaperedTube(THREE, terminalCurve, .011, .002, 50, 8),
    branchMaterial
  ));
  for (let bloom = 0; bloom < 26; bloom++) {
    const t = bloom / 25;
    const angle = bloom * 2.399;
    const radius = .018 + (1 - t) * .075;
    addFlower(
      terminal,
      Math.cos(angle) * radius,
      .025 + t * .43,
      Math.sin(angle) * radius,
      .077 - t * .025,
      angle
    );
  }
  for (let bud = 0; bud < 12; bud++) {
    const closed = new THREE.Mesh(new THREE.IcosahedronGeometry(.016 + random() * .006, 1), budMaterial);
    closed.position.set((random() - .5) * .06, .38 + bud * .026, (random() - .5) * .05);
    closed.scale.set(.82, 1.18, .82);
    terminal.add(closed);
  }
  group.add(terminal);
  group.userData.flowerClusters.push(terminal);

  // Young siliques are thin, tapered and held at slight angles from the stem.
  const podMaterial = new THREE.MeshStandardMaterial({ color: 0x8da05d, roughness: .88 });
  for (let pod = 0; pod < 7; pod++) {
    const y = .84 + pod * .14;
    const angle = pod * 2.29 + .4;
    const length = .18 + random() * .13;
    const start = new THREE.Vector3(Math.sin(y * 1.3) * .02, y, 0);
    const end = start.clone().add(new THREE.Vector3(Math.cos(angle) * length, .04 + random() * .06, Math.sin(angle) * length));
    const curve = new THREE.CatmullRomCurve3([
      start,
      start.clone().lerp(end, .5).add(new THREE.Vector3(0, .018, 0)),
      end
    ]);
    group.add(new THREE.Mesh(
      createTaperedTube(THREE, curve, .009, .0012, 24, 6),
      podMaterial
    ));
  }

  return group;
}
export function createFieldDetails(THREE, parent, random) {
  const group = new THREE.Group();
  group.name = "BNC / Natural Field-floor Details";

  const stoneGeometry = new THREE.DodecahedronGeometry(1, 0);
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 1, vertexColors: true, flatShading: true
  });
  const stones = new THREE.InstancedMesh(stoneGeometry, stoneMaterial, 620);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < stones.count; i++) {
    const x = (random() - .5) * 145;
    const z = -135 + random() * 145;
    const size = .018 + Math.pow(random(), 2.8) * .105;
    dummy.position.set(x, fieldHeight(x, z) + size * .24, z);
    dummy.rotation.set(random() * .6, random() * Math.PI, random() * .5);
    dummy.scale.set(size * (1.2 + random()), size * (.5 + random() * .45), size);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    tint.setHSL(.08 + random() * .055, .08 + random() * .15, .26 + random() * .23);
    stones.setColorAt(i, tint);
  }
  stones.instanceMatrix.needsUpdate = true;
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
  group.add(stones);

  const weedStem = new THREE.CylinderGeometry(.004, .009, 1, 5, 1);
  const weedMaterial = new THREE.MeshStandardMaterial({ color: 0x71804a, roughness: .93 });
  const weeds = new THREE.InstancedMesh(weedStem, weedMaterial, 420);
  for (let i = 0; i < weeds.count; i++) {
    const x = (random() - .5) * 150;
    const z = -138 + random() * 148;
    const height = .12 + random() * .44;
    dummy.position.set(x, fieldHeight(x, z) + height * .5, z);
    dummy.quaternion.copy(fieldRotation(THREE, x, z, random() * Math.PI * 2));
    dummy.scale.set(1, height, 1);
    dummy.updateMatrix();
    weeds.setMatrixAt(i, dummy.matrix);
  }
  weeds.instanceMatrix.needsUpdate = true;
  group.add(weeds);

  // Fallen mustard leaves and old plant fragments gather between crop rows.
  const residuePositions = [], residueColors = [], residueIndices = [];
  const residueRows = 22, residueColumns = 8;
  for (let row = 0; row <= residueRows; row++) {
    const t = row / residueRows;
    const taper = Math.pow(Math.sin(Math.PI * t), .76);
    const halfWidth = .155 * taper * (.84 + .16 * Math.cos(t * Math.PI * 8));
    for (let column = 0; column <= residueColumns; column++) {
      const side = column / residueColumns * 2 - 1;
      const fold = 1 - Math.abs(side);
      residuePositions.push(
        t * .92,
        .008 + Math.sin(t * Math.PI) * .012 + fold * .013,
        side * halfWidth
      );
      const dry = new THREE.Color(0x817047).lerp(new THREE.Color(0xb39a5e),
        .18 + fold * .24 + Math.sin(t * Math.PI) * .12);
      residueColors.push(dry.r, dry.g, dry.b);
    }
  }
  for (let row = 0; row < residueRows; row++) {
    for (let column = 0; column < residueColumns; column++) {
      const a = row * (residueColumns + 1) + column;
      const b = a + residueColumns + 1;
      residueIndices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const residueGeometry = new THREE.BufferGeometry();
  residueGeometry.setAttribute("position", new THREE.Float32BufferAttribute(residuePositions, 3));
  residueGeometry.setAttribute("color", new THREE.Float32BufferAttribute(residueColors, 3));
  residueGeometry.setIndex(residueIndices);
  residueGeometry.computeVertexNormals();
  residueGeometry.computeBoundingSphere();
  const residueMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: .98, side: THREE.DoubleSide
  });
  const residues = new THREE.InstancedMesh(residueGeometry, residueMaterial, 2400);
  residues.name = "BNC / Fallen Mustard Leaves and Crop Residue";
  residues.castShadow = false;
  residues.receiveShadow = true;
  for (let i = 0; i < residues.count; i++) {
    const x = (random() - .5) * 138;
    const z = -114 + random() * 122;
    const yaw = random() * Math.PI * 2;
    dummy.position.set(x, fieldHeight(x, z) + .018, z);
    dummy.quaternion.copy(fieldRotation(THREE, x, z, yaw));
    const size = .22 + Math.pow(random(), 1.5) * .7;
    dummy.scale.set(size, .72 + random() * .4, .58 + random() * .7);
    dummy.updateMatrix();
    residues.setMatrixAt(i, dummy.matrix);
    tint.setHSL(.085 + random() * .055, .19 + random() * .18, .25 + random() * .18);
    residues.setColorAt(i, tint);
  }
  residues.instanceMatrix.needsUpdate = true;
  if (residues.instanceColor) residues.instanceColor.needsUpdate = true;
  group.add(residues);

  const tileOptions = { tileSize: 48, originX: -96, originZ: -160 };
  const stoneTiles = partitionInstancedMesh(THREE, stones, tileOptions);
  const weedTiles = partitionInstancedMesh(THREE, weeds, tileOptions);
  const residueTiles = partitionInstancedMesh(THREE, residues, tileOptions);
  group.userData.spatialTileCount = Math.max(stoneTiles.chunks.length, weedTiles.chunks.length, residueTiles.chunks.length);

  parent.add(group);
  return {
    group,
    update(time, reducedMotion = false) {
      group.rotation.y = reducedMotion ? 0 : Math.sin(time * .09) * .00012;
    }
  };
}
function createMustardPetalGeometry(THREE, rows = 20, columns = 14) {
  const positions = [], uvs = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const fullness = Math.pow(Math.sin(Math.PI * Math.pow(t, .88)), .58);
    const halfWidth = .49 * fullness * (.76 + .24 * t);
    for (let column = 0; column <= columns; column++) {
      const side = column / columns * 2 - 1;
      const dome = .11 * Math.sin(Math.PI * t) * (1 - side * side);
      const cup = .018 * Math.sin(t * Math.PI * 2) * side * side;
      positions.push(t, dome + cup, side * halfWidth);
      uvs.push(t, column / columns);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function createMustardSiliquaGeometry(THREE) {
  const positions = [], indices = [];
  const rows = 28, radial = 12;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const taper = Math.pow(Math.sin(Math.PI * t), .58);
    const radius = .022 * Math.max(.018, taper);
    const centerX = Math.sin(t * Math.PI) * .008;
    const centerZ = Math.sin(t * Math.PI * 2) * .002;
    for (let ring = 0; ring <= radial; ring++) {
      const angle = ring / radial * Math.PI * 2;
      const rib = 1 + .055 * Math.cos(angle * 3);
      positions.push(
        centerX + Math.cos(angle) * radius * rib,
        t - .5,
        centerZ + Math.sin(angle) * radius * .76 * rib
      );
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let ring = 0; ring < radial; ring++) {
      const a = row * (radial + 1) + ring;
      const b = a + radial + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function createMustardLeafGeometry(THREE, rows = 64, columns = 28) {
  const positions = [], colors = [], uvs = [], indices = [];
  const base = new THREE.Color(0x47733b);
  const highlight = new THREE.Color(0x819a4a);
  const vein = new THREE.Color(0xb0b976);
  const lobePhase = .36;

  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const blade = Math.pow(Math.sin(Math.PI * Math.pow(t, .84)), .74);
    const lobes = .84 + .16 * Math.cos(t * Math.PI * 8.5 + lobePhase);
    const teeth = (
      Math.sin(t * Math.PI * 45 + lobePhase) * .012 +
      Math.sin(t * Math.PI * 73 - .7) * .005
    ) * Math.pow(blade, .52);
    const halfWidth = .32 * Math.max(.002, blade * lobes + teeth);
    const centerLift = .018 + Math.sin(t * Math.PI) * .045 + t * .018;
    const asymmetry = .05 * Math.sin(t * Math.PI * 5.4 + lobePhase);

    for (let column = 0; column <= columns; column++) {
      const side = column / columns * 2 - 1;
      const folded = Math.abs(side);
      const rib = Math.exp(-folded * 10.5) * .036;
      const curl = folded * Math.sin(t * Math.PI * 1.4) * .04;
      const marginWave = Math.sin(t * 42 + side * 2.2) * folded * .004;
      const sideWidth = side < 0 ? 1 + asymmetry : 1 - asymmetry;
      let lateralVein = 0;

      for (let index = 0; index < 9; index++) {
        const origin = .11 + index * .087;
        const progress = (t - origin) / .115;
        if (progress >= 0 && progress <= 1) {
          const veinSide = progress * .9;
          lateralVein += Math.exp(-Math.pow((folded - veinSide) * 18, 2)) *
            Math.sin(progress * Math.PI) * .008;
        }
      }

      positions.push(
        t * 1.18,
        centerLift + rib + curl + lateralVein + marginWave,
        side * halfWidth * sideWidth
      );
      uvs.push(t, column / columns);

      const color = base.clone().lerp(highlight, .12 + folded * .15 + Math.sin(t * Math.PI) * .1);
      const veinStrength = Math.exp(-folded * 25) * .28 + Math.min(.18, lateralVein * 16);
      color.lerp(vein, veinStrength);
      const mottling = .96 + .035 * Math.sin(t * 31 + column * 2.7) * Math.cos(row * .77 + column);
      color.multiplyScalar(mottling);
      colors.push(color.r, color.g, color.b);
    }
  }

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
export function createMustardField(THREE, parent, random, specimenAssets) {
  if (!specimenAssets || !specimenAssets.leafFamilies || !specimenAssets.flowers ||
      !specimenAssets.silique || !specimenAssets.petiole || !specimenAssets.primaryBranch ||
      !specimenAssets.secondaryBranch || !specimenAssets.racemeAxis || !specimenAssets.flowerPedicel) {
    throw new Error("BNC mustard field requires the complete metre-derived botanical asset set.");
  }
  const metresToScene = specimenAssets.worldUnitsPerMetre || 3.125;
  const group = new THREE.Group();
  group.name = "BNC / Dense Brassica juncea Crop";

  const fieldColumns = 90;
  const fieldRows = 80;
  const plantCount = fieldColumns * fieldRows;
  const leavesPerPlant = 6;
  const maxPrimaryBranches = 4;
  const secondaryBranchesPerPrimary = 2;
  const maxSecondaryBranches = maxPrimaryBranches * secondaryBranchesPerPrimary;
  const maxRacemesPerPlant = 1 + maxPrimaryBranches + maxSecondaryBranches;
  const bloomsPerPlant = 8;
  const leafCapacity = plantCount * leavesPerPlant;
  const branchCapacity = plantCount * maxPrimaryBranches;
  const secondaryBranchCapacity = plantCount * maxSecondaryBranches;
  const racemeCapacity = plantCount * maxRacemesPerPlant;
  const bloomCapacity = plantCount * bloomsPerPlant;
  const budCapacity = racemeCapacity;
  const podCapacity = Math.ceil(plantCount * .24) * 3;
  const nodeCapacity = leafCapacity + branchCapacity + secondaryBranchCapacity;

  const stemGeometry = new THREE.CylinderGeometry(.0028, .0072, 1, 8, 3);
  const stemMaterial = new THREE.MeshStandardMaterial({
    color: 0x6b8244, roughness: .91, vertexColors: true
  });
  const stems = new THREE.InstancedMesh(stemGeometry, stemMaterial, plantCount);
  stems.name = "BNC / Tapered Mustard Main Stems";
  stems.castShadow = false;
  stems.receiveShadow = false;

  const collarGeometry = new THREE.CylinderGeometry(.009, .025, .05, 9, 2);
  const collarMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: .96, vertexColors: true
  });
  const rootCollars = new THREE.InstancedMesh(collarGeometry, collarMaterial, plantCount);
  rootCollars.name = "BNC / Soil-level Root Collars";
  rootCollars.castShadow = false;
  rootCollars.receiveShadow = false;

  const primaryBranchMaterial = new THREE.MeshStandardMaterial({
    color: 0x72894a, roughness: .92, vertexColors: true
  });
  const branches = new THREE.InstancedMesh(
    specimenAssets.primaryBranch, primaryBranchMaterial, branchCapacity
  );
  branches.name = "BNC / Primary Mustard Branches";
  branches.castShadow = false;
  branches.receiveShadow = false;

  const secondaryBranches = new THREE.InstancedMesh(
    specimenAssets.secondaryBranch, primaryBranchMaterial, secondaryBranchCapacity
  );
  secondaryBranches.name = "BNC / Secondary Mustard Branches";
  secondaryBranches.castShadow = false;
  secondaryBranches.receiveShadow = false;

  const leafMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: .81,
    metalness: 0,
    sheen: .12,
    sheenRoughness: .94,
    side: THREE.DoubleSide
  });
  const leafFamilyNames = ["lower", "middle", "upper"];
  const leafFamilyMeshes = {};
  const leafFamilyCounts = { lower: 0, middle: 0, upper: 0 };
  const leafGlobalIndices = { lower: [], middle: [], upper: [] };
  for (const family of leafFamilyNames) {
    const mesh = new THREE.InstancedMesh(
      specimenAssets.leafFamilies[family].high,
      leafMaterial,
      Math.ceil(leafCapacity / 3)
    );
    mesh.name = "BNC / " + family + " Mustard Leaf LOD";
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    leafFamilyMeshes[family] = mesh;
  }

  const petioleMaterial = new THREE.MeshStandardMaterial({
    color: 0x78914e, roughness: .89, vertexColors: true
  });
  const petioles = new THREE.InstancedMesh(specimenAssets.petiole, petioleMaterial, leafCapacity);
  petioles.name = "BNC / Attached Leaf Petioles";
  petioles.castShadow = false;
  petioles.receiveShadow = false;

  const nodeMaterial = new THREE.MeshStandardMaterial({ color: 0x81914e, roughness: .9, vertexColors: true });
  const nodes = new THREE.InstancedMesh(specimenAssets.stemNode, nodeMaterial, nodeCapacity);
  nodes.name = "BNC / Stem, Leaf and Branch Nodes";
  nodes.castShadow = false;
  nodes.receiveShadow = false;

  const flowerMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: .58, metalness: 0,
    sheen: .1, sheenColor: new THREE.Color(0xe2c45a),
    side: THREE.DoubleSide
  });
  const petals = new THREE.InstancedMesh(specimenAssets.flowers.high, flowerMaterial, bloomCapacity);
  petals.name = "BNC / Four-petal Brassica Flowers";
  petals.castShadow = false;
  petals.receiveShadow = true;

  const centerMaterial = new THREE.MeshStandardMaterial({ color: 0xc39a42, roughness: .82 });
  const centers = new THREE.InstancedMesh(specimenAssets.center, centerMaterial, bloomCapacity);
  centers.name = "BNC / Flower Centers";

  const flowerPedicelMaterial = new THREE.MeshStandardMaterial({ color: 0x748c4c, roughness: .92 });
  const flowerPedicels = new THREE.InstancedMesh(
    specimenAssets.flowerPedicel, flowerPedicelMaterial, bloomCapacity
  );
  flowerPedicels.name = "BNC / Individual Flower Pedicels";
  flowerPedicels.castShadow = false;
  flowerPedicels.receiveShadow = false;

  const racemeMaterial = new THREE.MeshStandardMaterial({ color: 0x71894b, roughness: .91 });
  const racemeAxes = new THREE.InstancedMesh(specimenAssets.racemeAxis, racemeMaterial, racemeCapacity);
  racemeAxes.name = "BNC / Terminal and Lateral Raceme Axes";
  racemeAxes.castShadow = false;
  racemeAxes.receiveShadow = false;

  const budMaterial = new THREE.MeshStandardMaterial({ color: 0x8b9c51, roughness: .88 });
  const buds = new THREE.InstancedMesh(specimenAssets.bud, budMaterial, budCapacity);
  buds.name = "BNC / Raceme-tip Flower Buds";

  const podMaterial = new THREE.MeshStandardMaterial({ color: 0x8fa356, roughness: .88 });
  const pods = new THREE.InstancedMesh(specimenAssets.silique, podMaterial, podCapacity);
  pods.name = "BNC / 42.5 mm Mustard Siliques";

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3(1, 0, 0);
  const segmentVector = new THREE.Vector3();
  const leafDirection = new THREE.Vector3();
  const petioleTip = new THREE.Vector3();
  const petiolePosition = new THREE.Vector3();
  const branchStart = new THREE.Vector3();
  const branchEnd = new THREE.Vector3();
  const baseQuaternion = new THREE.Quaternion();
  const leafQuaternion = new THREE.Quaternion();
  const windQuaternion = new THREE.Quaternion();
  const windEuler = new THREE.Euler();
  const leafBase = new Float32Array(leafCapacity * 12);
  const primaryBranchPoints = new Float32Array(branchCapacity * 6);
  const secondaryBranchPoints = new Float32Array(secondaryBranchCapacity * 6);

  let leafIndex = 0;
  let primaryBranchIndex = 0;
  let secondaryBranchIndex = 0;
  let racemeIndex = 0;
  let bloomIndex = 0;
  let flowerPedicelIndex = 0;
  let budIndex = 0;
  let podIndex = 0;
  let nodeIndex = 0;
  let plantIndex = 0;

  const writeSegment = (mesh, index, start, end, radialScale = 1) => {
    segmentVector.copy(end).sub(start);
    const segmentLength = segmentVector.length();
    if (segmentLength < .0001) return;
    dummy.position.copy(start).add(end).multiplyScalar(.5);
    dummy.quaternion.setFromUnitVectors(up, segmentVector.multiplyScalar(1 / segmentLength));
    dummy.scale.set(metresToScene * radialScale, segmentLength, metresToScene * radialScale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  };

  const writeNode = (position, radiusScale = 1) => {
    dummy.position.copy(position);
    dummy.quaternion.identity();
    dummy.scale.setScalar(metresToScene * radiusScale);
    dummy.updateMatrix();
    nodes.setMatrixAt(nodeIndex++, dummy.matrix);
  };

  const writeRacemeAxis = (start, direction, lengthMetres, localRacemes) => {
    const unitDirection = direction.clone().normalize();
    const end = start.clone().addScaledVector(unitDirection, lengthMetres * metresToScene);
    writeSegment(racemeAxes, racemeIndex++, start, end);
    const axis = { start: start.clone(), end, direction: unitDirection };
    localRacemes.push(axis);
    return axis;
  };

  for (let row = 0; row < fieldRows; row++) {
    for (let col = 0; col < fieldColumns; col++) {
      const x = -57.5 + col * 1.29 + (row % 2) * .645 + (random() - .5) * .2;
      const z = -112 + row * 1.48 + (random() - .5) * .2 + Math.sin(col * .13) * .12;
      const groundY = fieldHeight(x, z);
      const heightMetres = .82 + Math.pow(random(), .72) * .48;
      const height = heightMetres * metresToScene;
      const maturity = random();
      const primaryBranchCount = maturity < .12 ? 2 : maturity < .62 ? 3 : 4;
      const secondaryPerPrimary = maturity < .24 ? 1 : 2;
      const bloomCountForPlant = maturity < .055 ? 0 :
        maturity < .18 ? 3 : maturity > .91 ? 5 : bloomsPerPlant;
      const podsForPlant = maturity > .93 ? 3 :
        maturity > .84 ? 2 : maturity > .76 ? 1 : 0;
      const yaw = random() * Math.PI * 2;
      baseQuaternion.copy(fieldRotation(THREE, x, z, yaw));

      dummy.position.set(x, groundY + height * .5, z);
      dummy.quaternion.copy(baseQuaternion);
      const stemSpread = .92 + random() * .16;
      dummy.scale.set(metresToScene * stemSpread, height, metresToScene * stemSpread);
      dummy.updateMatrix();
      stems.setMatrixAt(plantIndex, dummy.matrix);
      tint.setHSL(.25 + random() * .05, .2 + random() * .18, .25 + random() * .12);
      stems.setColorAt(plantIndex, tint);

      dummy.position.set(x, groundY + .025 * metresToScene, z);
      dummy.quaternion.copy(baseQuaternion);
      const collarScale = .84 + random() * .32;
      dummy.scale.set(metresToScene * collarScale, metresToScene, metresToScene * collarScale);
      dummy.updateMatrix();
      rootCollars.setMatrixAt(plantIndex, dummy.matrix);
      tint.setHSL(.235 + random() * .035, .2 + random() * .14, .29 + random() * .1);
      rootCollars.setColorAt(plantIndex, tint);

      const localRacemes = [];
      const terminalStart = new THREE.Vector3(x, groundY + height * .72, z);
      writeRacemeAxis(
        terminalStart,
        new THREE.Vector3((random() - .5) * .06, 1, (random() - .5) * .06),
        .25 + random() * .04,
        localRacemes
      );

      for (let branch = 0; branch < primaryBranchCount; branch++) {
        const angle = yaw + branch * (Math.PI * 2 / primaryBranchCount) + (random() - .5) * .32;
        const startHeight = height * (.37 + branch * .055);
        const branchLengthMetres = .13 + random() * .10;
        const branchRiseMetres = .075 + random() * .065;
        branchStart.set(x, groundY + startHeight, z);
        branchEnd.set(
          x + Math.cos(angle) * branchLengthMetres * metresToScene,
          groundY + startHeight + branchRiseMetres * metresToScene,
          z + Math.sin(angle) * branchLengthMetres * metresToScene
        );
        writeSegment(branches, primaryBranchIndex, branchStart, branchEnd, .92 + random() * .16);
        const primaryOffset = primaryBranchIndex * 6;
        primaryBranchPoints.set(
          [branchStart.x, branchStart.y, branchStart.z, branchEnd.x, branchEnd.y, branchEnd.z],
          primaryOffset
        );
        primaryBranchIndex++;
        writeNode(branchStart, .9 + random() * .2);

        const branchAxisDirection = new THREE.Vector3(
          Math.cos(angle) * .28, .94, Math.sin(angle) * .28
        ).normalize();
        writeRacemeAxis(branchEnd, branchAxisDirection, .145 + random() * .04, localRacemes);

        for (let secondary = 0; secondary < secondaryPerPrimary; secondary++) {
          const t = secondary === 0 ? .48 : .78;
          const sideAngle = angle + (secondary === 0 ? -.88 : .88) + (random() - .5) * .22;
          const secondaryStart = branchStart.clone().lerp(branchEnd, t);
          const secondaryLengthMetres = .075 + random() * .055;
          const secondaryRiseMetres = .035 + random() * .04;
          const secondaryEnd = secondaryStart.clone().add(new THREE.Vector3(
            Math.cos(sideAngle) * secondaryLengthMetres * metresToScene,
            secondaryRiseMetres * metresToScene,
            Math.sin(sideAngle) * secondaryLengthMetres * metresToScene
          ));
          writeSegment(secondaryBranches, secondaryBranchIndex, secondaryStart, secondaryEnd, .88 + random() * .2);
          const secondaryOffset = secondaryBranchIndex * 6;
          secondaryBranchPoints.set(
            [secondaryStart.x, secondaryStart.y, secondaryStart.z, secondaryEnd.x, secondaryEnd.y, secondaryEnd.z],
            secondaryOffset
          );
          secondaryBranchIndex++;
          writeNode(secondaryStart, .72 + random() * .2);

          const secondaryAxisDirection = new THREE.Vector3(
            Math.cos(sideAngle) * .36, .92, Math.sin(sideAngle) * .36
          ).normalize();
          writeRacemeAxis(secondaryEnd, secondaryAxisDirection, .095 + random() * .035, localRacemes);
        }
      }

      const leafHeights = [.13, .22, .34, .46, .58, .68];
      for (let leaf = 0; leaf < leavesPerPlant; leaf++) {
        const family = leaf < 2 ? "lower" : leaf < 4 ? "middle" : "upper";
        const familySpec = specimenAssets.leafFamilies[family];
        const familyLocalIndex = leafFamilyCounts[family]++;
        const familyLength = familySpec.length[0] + random() * (familySpec.length[1] - familySpec.length[0]);
        const familyWidth = familySpec.width[0] + random() * (familySpec.width[1] - familySpec.width[0]);
        const angle = leaf * (Math.PI * 2 / leavesPerPlant) + (random() - .5) * .48;
        const leafHeight = height * leafHeights[leaf];
        const stemNode = new THREE.Vector3(x, groundY + leafHeight, z);
        const droop = family === "lower" ? -.34 - random() * .18 :
          family === "middle" ? -.19 - random() * .12 : -.07 - random() * .08;
        leafQuaternion.copy(baseQuaternion).multiply(
          new THREE.Quaternion().setFromEuler(new THREE.Euler(
            (random() - .5) * .22, angle, droop
          ))
        );

        petiolePosition.copy(stemNode);
        petioleTip.set(.058 * metresToScene, 0, 0).applyQuaternion(leafQuaternion).add(petiolePosition);
        dummy.position.copy(petiolePosition);
        dummy.quaternion.copy(leafQuaternion);
        dummy.scale.setScalar(metresToScene);
        dummy.updateMatrix();
        petioles.setMatrixAt(leafIndex, dummy.matrix);

        writeNode(stemNode, .92 + random() * .18);
        dummy.position.copy(petioleTip);
        dummy.quaternion.copy(leafQuaternion);
        dummy.scale.set(
          familyLength * metresToScene,
          metresToScene,
          familyWidth * metresToScene / familySpec.baseWidth
        );
        dummy.updateMatrix();
        leafFamilyMeshes[family].setMatrixAt(familyLocalIndex, dummy.matrix);
        leafGlobalIndices[family].push(leafIndex);
        tint.setHSL(.245 + random() * .055, .2 + random() * .2, .25 + random() * .15);
        leafFamilyMeshes[family].setColorAt(familyLocalIndex, tint);

        const offset = leafIndex * 12;
        leafBase[offset] = dummy.position.x;
        leafBase[offset + 1] = dummy.position.y;
        leafBase[offset + 2] = dummy.position.z;
        leafBase[offset + 3] = dummy.quaternion.x;
        leafBase[offset + 4] = dummy.quaternion.y;
        leafBase[offset + 5] = dummy.quaternion.z;
        leafBase[offset + 6] = dummy.quaternion.w;
        leafBase[offset + 7] = dummy.scale.x;
        leafBase[offset + 8] = dummy.scale.y;
        leafBase[offset + 9] = dummy.scale.z;
        leafBase[offset + 10] = random() * Math.PI * 2;
        leafBase[offset + 11] = .55 + random() * .6;
        leafIndex++;
      }

      // Flowers follow the terminal and lateral raceme axes rather than floating
      // as an evenly spaced ring around the central stem.
      for (let bloom = 0; bloom < bloomCountForPlant; bloom++) {
        const lateralCount = Math.max(1, localRacemes.length - 1);
        const axisIndex = bloom < 4 ? 0 : 1 + ((bloom - 4) % lateralCount);
        const axis = localRacemes[axisIndex];
        const along = bloom < 4 ? .42 + bloom * .135 : .55 + ((bloom - 4) % 2) * .2;
        const axisPoint = axis.start.clone().lerp(axis.end, along);
        const flowerAngle = yaw + bloom * 2.399 + random() * .18;
        const outward = new THREE.Vector3(Math.cos(flowerAngle), 0, Math.sin(flowerAngle));
        const flowerPosition = axisPoint.clone()
          .addScaledVector(outward, (.0035 + random() * .003) * metresToScene)
          .add(new THREE.Vector3(0, (.001 + random() * .002) * metresToScene, 0));
        writeSegment(flowerPedicels, flowerPedicelIndex++, axisPoint, flowerPosition, .85 + random() * .2);
        const flowerNormal = new THREE.Vector3(
          outward.x * .62, .78, outward.z * .62
        ).normalize();
        dummy.position.copy(flowerPosition);
        dummy.quaternion.setFromUnitVectors(up, flowerNormal)
          .multiply(new THREE.Quaternion().setFromAxisAngle(up, flowerAngle));
        dummy.scale.setScalar(metresToScene);
        dummy.updateMatrix();
        petals.setMatrixAt(bloomIndex, dummy.matrix);
        tint.setHSL(.125 + random() * .02, .68 + random() * .14, .57 + random() * .1);
        petals.setColorAt(bloomIndex, tint);

        dummy.position.copy(flowerPosition);
        dummy.scale.setScalar(metresToScene);
        dummy.updateMatrix();
        centers.setMatrixAt(bloomIndex, dummy.matrix);
        bloomIndex++;
      }

      // A small closed bud marks the growing tip of each flowering axis.
      if (bloomCountForPlant > 0) {
        for (const axis of localRacemes) {
          dummy.position.copy(axis.start).lerp(axis.end, .965);
          dummy.quaternion.setFromUnitVectors(up, axis.direction);
          dummy.scale.setScalar(metresToScene * (.82 + random() * .28));
          dummy.updateMatrix();
          buds.setMatrixAt(budIndex++, dummy.matrix);
        }
      }

      // Developing fruits attach to the lower half of lateral racemes.
      for (let pod = 0; pod < podsForPlant; pod++) {
        const lateralCount = Math.max(1, localRacemes.length - 1);
        const axis = localRacemes[1 + (pod % lateralCount)];
        const along = .16 + random() * .34;
        const position = axis.start.clone().lerp(axis.end, along);
        const direction = axis.direction.clone()
          .add(new THREE.Vector3((random() - .5) * .18, .18, (random() - .5) * .18))
          .normalize();
        dummy.position.copy(position);
        dummy.quaternion.setFromUnitVectors(up, direction);
        dummy.scale.setScalar(metresToScene * (.92 + random() * .16));
        dummy.updateMatrix();
        pods.setMatrixAt(podIndex++, dummy.matrix);
      }

      plantIndex++;
    }
  }

  stems.count = plantIndex;
  rootCollars.count = plantIndex;
  branches.count = primaryBranchIndex;
  secondaryBranches.count = secondaryBranchIndex;
  petioles.count = leafIndex;
  nodes.count = nodeIndex;
  racemeAxes.count = racemeIndex;
  petals.count = bloomIndex;
  centers.count = bloomIndex;
  flowerPedicels.count = flowerPedicelIndex;
  buds.count = budIndex;
  pods.count = podIndex;

  for (const family of leafFamilyNames) {
    leafFamilyMeshes[family].count = leafFamilyCounts[family];
    leafFamilyMeshes[family].instanceMatrix.needsUpdate = true;
    if (leafFamilyMeshes[family].instanceColor) leafFamilyMeshes[family].instanceColor.needsUpdate = true;
    group.add(leafFamilyMeshes[family]);
  }

  const sourceMeshes = {
    stems, rootCollars, branches, secondaryBranches, petioles, nodes,
    racemeAxes, petals, centers, flowerPedicels, buds, pods
  };
  for (const mesh of Object.values(sourceMeshes)) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  const tileOptions = { tileSize: 36, originX: -72, originZ: -120 };
  const meshTiles = {};
  for (const [name, mesh] of Object.entries(sourceMeshes)) {
    meshTiles[name] = partitionInstancedMesh(THREE, mesh, tileOptions);
  }

  const leafChunks = [];
  for (const family of leafFamilyNames) {
    const split = partitionInstancedMesh(THREE, leafFamilyMeshes[family], { ...tileOptions, dynamic: true });
    for (const tile of split.chunks) {
      tile.family = family;
      tile.spatialKey = tile.key;
      tile.indices = Uint32Array.from(tile.indices, localIndex => leafGlobalIndices[family][localIndex]);
      tile.key = family + "|" + tile.key;
      leafChunks.push(tile);
    }
  }
  meshTiles.leaves = { chunks: leafChunks, count: leafIndex, tileSize: tileOptions.tileSize };

  const lowLeafTiles = createInstancedLodTiles(
    THREE, meshTiles.leaves, tile => specimenAssets.leafFamilies[tile.family].low,
    leafMaterial, " / Distant Leaf LOD", true
  );
  const lowPetalTiles = createInstancedLodTiles(
    THREE, meshTiles.petals, specimenAssets.flowers.low, flowerMaterial, " / Distant Blossom LOD"
  );
  const fieldTiles = meshTiles.stems.chunks;
  const leafTiles = meshTiles.leaves.chunks;
  group.userData.spatialTileSize = tileOptions.tileSize;
  group.userData.spatialTileCount = fieldTiles.length;
  group.userData.botanicalIdentity = "Brassica juncea / BARI Sarisha-11";
  group.userData.architecture = {
    leafFamilies: ["lower", "middle", "upper"],
    primaryBranches: [2, maxPrimaryBranches],
    secondaryBranchesPerPrimary: [1, secondaryBranchesPerPrimary],
    metreAuthoredOrgans: true,
    plantHeightMetres: [.82, 1.30],
    racemeAxes: "terminal + primary + secondary"
  };
  parent.add(group);

  const wind = value => Math.sin(value) * .68 + Math.sin(value * .43 + 1.1) * .32;
  let lastWindUpdate = -Infinity;
  let lastReducedMotion = false;
  return {
    group,
    count: plantIndex,
    leafCount: leafIndex,
    bloomCount: bloomIndex,
    primaryBranchCount: primaryBranchIndex,
    secondaryBranchCount: secondaryBranchIndex,
    petioleCount: leafIndex,
    racemeCount: racemeIndex,
    meshTiles,
    lowLeafTiles,
    lowPetalTiles,
    update(time, reducedMotion = false, camera = null) {
      if (!reducedMotion && time - lastWindUpdate < 1 / 24) return;
      if (reducedMotion && lastReducedMotion) return;
      lastWindUpdate = time;
      lastReducedMotion = reducedMotion;
      const t = reducedMotion ? 0 : time;
      const highDetailRangeSq = 42 * 42;
      const windRangeSq = 66 * 66;
      const shadowRangeSq = 38 * 38;
      const receiveRangeSq = 72 * 72;
      const petalTilesByKey = new Map(meshTiles.petals.chunks.map(tile => [tile.key, tile]));
      const lowPetalTilesByKey = new Map(lowPetalTiles.map(tile => [tile.spatialKey || tile.key, tile]));

      for (const [name, split] of Object.entries(meshTiles)) {
        for (const tile of split.chunks) {
          let distanceSq = 0;
          if (camera) {
            const dx = camera.position.x - tile.center.x;
            const dy = camera.position.y - tile.center.y;
            const dz = camera.position.z - tile.center.z;
            distanceSq = dx * dx + dy * dy + dz * dz;
          }
          const cast = tile.mesh.userData.sourceCastShadow && (!camera || distanceSq < shadowRangeSq);
          const receive = tile.mesh.userData.sourceReceiveShadow && (!camera || distanceSq < receiveRangeSq);
          if (tile.mesh.castShadow !== cast) tile.mesh.castShadow = cast;
          if (tile.mesh.receiveShadow !== receive) tile.mesh.receiveShadow = receive;
        }
      }

      // The standalone hero specimen keeps its full botanical mesh detail.
      // Field high/low tiles share specimen-derived lower, middle and upper leaf
      // silhouettes plus matching four-petal flower forms and identical transforms.
      // Petioles, junctions and raceme axes keep every visible organ attached to a branch.
      for (let tileIndex = 0; tileIndex < leafTiles.length; tileIndex++) {
        const tile = leafTiles[tileIndex];
        let distanceSq = 0;
        if (camera) {
          const dx = camera.position.x - tile.center.x;
          const dy = camera.position.y - tile.center.y;
          const dz = camera.position.z - tile.center.z;
          distanceSq = dx * dx + dy * dy + dz * dz;
        }
        const highDetail = !camera || distanceSq < highDetailRangeSq;
        const lowLeaves = lowLeafTiles[tileIndex];
        const spatialKey = tile.spatialKey || tile.key;
        const lowPetals = lowPetalTilesByKey.get(spatialKey);
        const petalTile = petalTilesByKey.get(spatialKey);
        if (tile.mesh.visible !== highDetail) tile.mesh.visible = highDetail;
        if (lowLeaves.mesh.visible === highDetail) lowLeaves.mesh.visible = !highDetail;
        if (petalTile && petalTile.mesh.visible !== highDetail) petalTile.mesh.visible = highDetail;
        if (lowPetals && lowPetals.mesh.visible === highDetail) lowPetals.mesh.visible = !highDetail;
        const lowReceive = !camera || distanceSq < receiveRangeSq;
        if (lowLeaves.mesh.receiveShadow !== lowReceive) lowLeaves.mesh.receiveShadow = lowReceive;
        if (lowPetals && lowPetals.mesh.receiveShadow !== lowReceive) lowPetals.mesh.receiveShadow = lowReceive;

        if (!reducedMotion && camera && distanceSq > windRangeSq) continue;
        const targets = reducedMotion ? [tile.mesh, lowLeaves.mesh] :
          [highDetail ? tile.mesh : lowLeaves.mesh];
        for (const mesh of targets) {
          for (let localIndex = 0; localIndex < tile.indices.length; localIndex++) {
            const i = tile.indices[localIndex];
            const offset = i * 12;
            const phase = leafBase[offset + 10];
            const strength = leafBase[offset + 11];
            const x = leafBase[offset], z = leafBase[offset + 2];
            const travellingWave = reducedMotion ? 0 : wind(t * .78 + phase + z * .034 + x * .013);
            const gust = .62 + .38 * (.5 + .5 * Math.sin(t * .2 + z * .012 - x * .006));
            const sway = travellingWave * .052 * strength * gust;
            windEuler.set(
              travellingWave * .009 * strength * gust,
              travellingWave * .012 * strength,
              sway
            );
            windQuaternion.setFromEuler(windEuler);
            dummy.position.set(x, leafBase[offset + 1], z);
            dummy.quaternion.set(
              leafBase[offset + 3], leafBase[offset + 4],
              leafBase[offset + 5], leafBase[offset + 6]
            ).multiply(windQuaternion);
            dummy.scale.set(leafBase[offset + 7], leafBase[offset + 8], leafBase[offset + 9]);
            dummy.updateMatrix();
            mesh.setMatrixAt(localIndex, dummy.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
    }
  };
}
export function createPollen(THREE, random) {
  const count=1050,positions=[],phases=[],sizes=[];
  for(let i=0;i<count;i++){
    const radius=2.2+random()*23,angle=random()*Math.PI*2;
    positions.push(Math.cos(angle)*radius,.08+random()*7.2,Math.sin(angle)*radius);
    phases.push(random()*Math.PI*2);
    sizes.push(.55+random()*1.55);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("aPhase",new THREE.Float32BufferAttribute(phases,1));
  geometry.setAttribute("aSize",new THREE.Float32BufferAttribute(sizes,1));
  const material=new THREE.PointsMaterial({
    color:0xd5b76c,size:.026,transparent:true,opacity:.22,
    depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true
  });
  const points=new THREE.Points(geometry,material);
  points.name="BNC / Airborne Pollen and Dust";
  return {
    points,material,
    update(time,reducedMotion=false){
      points.rotation.y=reducedMotion?0:time*.012;
      material.opacity=reducedMotion ? .2 : .2 + .1 * Math.sin(time * .18);
    }
  };
}
