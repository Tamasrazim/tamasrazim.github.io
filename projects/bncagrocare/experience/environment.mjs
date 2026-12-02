/* BNC FIELD ENVIRONMENT — deterministic procedural sky, vegetation and soil. */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

// Flat agricultural ground with small, natural terrain variation.
const fieldHeight = (x, z) =>
  Math.sin(x * .022 + z * .011) * .36 +
  Math.cos(z * .031 - x * .014) * .27 +
  Math.sin((x + z) * .057) * .075 +
  Math.cos(x * .082) * .035;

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
  const grain = ctx.createImageData(skyCanvas.width, skyCanvas.height);
  for (let i = 0; i < grain.data.length; i += 4) {
    const v = (random() - .5) * 13;
    grain.data[i] = 128 + v;
    grain.data[i + 1] = 128 + v;
    grain.data[i + 2] = 128 + v;
    grain.data[i + 3] = 10;
  }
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
    const furrow = Math.pow(Math.max(0, Math.cos(x * Math.PI * 2 / 1.42)), 10) * .018;
    position.setY(i, fieldHeight(x, z) + furrow);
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

  for (let i = 0; i < 78000; i++) {
    const x = random() * size, y = random() * size;
    const radius = .3 + random() * 3.1;
    const light = random() > .54;
    soil.fillStyle = light
      ? "rgba(183,153,111," + (.025 + random() * .12) + ")"
      : "rgba(24,23,18," + (.025 + random() * .16) + ")";
    soil.beginPath();
    soil.ellipse(x, y, radius * (1 + random() * 1.9), radius * .62, random() * Math.PI, 0, Math.PI * 2);
    soil.fill();
  }
  for (let i = 0; i < 340; i++) {
    const y = random() * size;
    soil.strokeStyle = random() > .5 ? "rgba(177,151,105,.075)" : "rgba(28,26,20,.1)";
    soil.lineWidth = .5 + random() * 1.2;
    soil.beginPath();
    soil.moveTo(0, y);
    soil.bezierCurveTo(size * .28, y + (random() - .5) * 24,
      size * .68, y + (random() - .5) * 30, size, y + (random() - .5) * 18);
    soil.stroke();
  }

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = roughCanvas.height = 512;
  const rough = roughCanvas.getContext("2d");
  const roughImage = rough.createImageData(512, 512);
  for (let i = 0; i < roughImage.data.length; i += 4) {
    const v = 142 + Math.floor(random() * 90);
    roughImage.data[i] = roughImage.data[i + 1] = roughImage.data[i + 2] = v;
    roughImage.data[i + 3] = 255;
  }
  rough.putImageData(roughImage, 0, 0);
  const colorMap = new THREE.CanvasTexture(soilCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(26, 30);
  colorMap.anisotropy = 8;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(26, 30);
  roughnessMap.anisotropy = 4;

  const ground = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colorMap,
      roughnessMap,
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

  return { ground, horizon, colorMap, roughnessMap };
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

export function createTerrain(THREE, random) {
  const radius = PLANET_RADIUS;
  const geometry = new THREE.SphereGeometry(radius, 160, 112);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const topA = new THREE.Color(0x779a68);
  const topB = new THREE.Color(0x9cae76);
  const shore = new THREE.Color(0xc5b78b);
  const undersideA = new THREE.Color(0x8c7154);
  const undersideB = new THREE.Color(0x695644);
  const color = new THREE.Color();

  for (let i = 0; i < position.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(position, i).normalize();
    const variation = Math.sin(p.x * 18 + p.z * 11) * .035 +
      Math.cos(p.z * 23 - p.y * 7) * .025 +
      Math.sin(p.x * 39 + p.y * 19) * .012;
    if (p.y > .12) {
      color.copy(topA).lerp(topB, clamp(.42 + variation * 4 + p.x * .08, 0, 1));
    } else if (p.y > -.12) {
      color.copy(topA).lerp(shore, clamp((.12 - p.y) / .24, 0, 1));
    } else {
      color.copy(undersideA).lerp(undersideB, clamp(.5 + variation * 3 + p.y * .12, 0, 1));
    }
    color.multiplyScalar(1 + variation);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
    vertexColors: true, flatShading: true
  }));
  ground.position.set(0, -radius, 0);
  ground.receiveShadow = true;
  ground.name = "BNC / Small Living Planet";

  const outline = new THREE.Mesh(
    new THREE.SphereGeometry(radius + .34, 112, 80),
    new THREE.MeshBasicMaterial({ color: 0x25382f, side: THREE.BackSide })
  );
  outline.position.copy(ground.position);
  outline.name = "BNC / Planet Ink Outline";

  const surface = new THREE.Group();
  surface.name = "BNC / Planet Surface Details";

  // Uneven crop plots break up the globe into a readable, hand-composed
  // agricultural landscape rather than one uninterrupted green sphere.
  const plotDefinitions = [
    { color: 0x87a86b, points: [[-30,-17],[-23,-25],[-10,-23],[-5,-15],[-13,-8],[-26,-9]] },
    { color: 0x9caf72, points: [[-2,-25],[11,-27],[22,-19],[17,-9],[5,-10],[-5,-15]] },
    { color: 0x73995f, points: [[-30,3],[-17,-5],[-5,-3],[2,5],[-6,13],[-23,14]] },
    { color: 0xa5ad69, points: [[10,0],[25,-5],[30,6],[22,16],[10,13],[5,6]] },
    { color: 0x829f62, points: [[-18,23],[-4,16],[8,18],[11,28],[-1,32],[-14,29]] },
    { color: 0x9cab6c, points: [[15,22],[28,18],[34,26],[28,34],[16,33],[11,27]] }
  ];
  const plotOutlineMaterial = new THREE.MeshLambertMaterial({
    color: 0x526f4b, flatShading: true
  });
  plotDefinitions.forEach((plot, plotIndex) => {
    const minPlotX = Math.min(...plot.points.map(point => point[0]));
    const maxPlotX = Math.max(...plot.points.map(point => point[0]));
    const minPlotZ = Math.min(...plot.points.map(point => point[1]));
    const maxPlotZ = Math.max(...plot.points.map(point => point[1]));
    const columns = Math.max(12, Math.ceil((maxPlotX - minPlotX) / .72));
    const rows = Math.max(10, Math.ceil((maxPlotZ - minPlotZ) / .72));
    const plotPositions = [];
    const plotIndices = [];
    const insidePlot = (px, pz) => {
      let inside = false;
      for (let i = 0, j = plot.points.length - 1; i < plot.points.length; j = i++) {
        const [xi, zi] = plot.points[i];
        const [xj, zj] = plot.points[j];
        const crosses = ((zi > pz) !== (zj > pz)) &&
          (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-8) + xi);
        if (crosses) inside = !inside;
      }
      return inside;
    };
    for (let row = 0; row <= rows; row++) {
      const pz = lerp(minPlotZ, maxPlotZ, row / rows);
      for (let col = 0; col <= columns; col++) {
        const px = lerp(minPlotX, maxPlotX, col / columns);
        plotPositions.push(px, planetHeight(px, pz, .085), pz);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const centerX = lerp(minPlotX, maxPlotX, (col + .5) / columns);
        const centerZ = lerp(minPlotZ, maxPlotZ, (row + .5) / rows);
        if (!insidePlot(centerX, centerZ)) continue;
        const a = row * (columns + 1) + col;
        const b = a + 1;
        const c = a + columns + 1;
        const d = c + 1;
        plotIndices.push(a, c, b, b, c, d);
      }
    }
    const patchGeometry = new THREE.BufferGeometry();
    patchGeometry.setAttribute("position", new THREE.Float32BufferAttribute(plotPositions, 3));
    patchGeometry.setIndex(plotIndices);
    patchGeometry.computeVertexNormals();
    patchGeometry.computeBoundingSphere();
    const patch = new THREE.Mesh(
      patchGeometry,
      new THREE.MeshLambertMaterial({
        color: plot.color, flatShading: true, side: THREE.DoubleSide
      })
    );
    patch.name = "BNC / Crop Plot " + String(plotIndex + 1).padStart(2, "0");
    patch.receiveShadow = true;
    surface.add(patch);

    const outlinePoints = plot.points.map(([px, pz]) => planetPoint(THREE, px, pz, .115));
    outlinePoints.push(outlinePoints[0].clone());
    const outlineCurve = new THREE.CatmullRomCurve3(outlinePoints, false, "centripetal", .45);
    const edge = new THREE.Mesh(
      new THREE.TubeGeometry(outlineCurve, 96, .055, 5, false),
      plotOutlineMaterial
    );
    edge.name = "BNC / Plot Border " + String(plotIndex + 1).padStart(2, "0");
    surface.add(edge);

    // Faint cultivation lines make the map read as worked agricultural land.
    const rowMaterial = new THREE.MeshBasicMaterial({
      color: plotIndex % 2 ? 0x55754c : 0xd5c47d,
      transparent: true,
      opacity: .25,
      depthWrite: false
    });
    const minX = Math.min(...plot.points.map(point => point[0]));
    const maxX = Math.max(...plot.points.map(point => point[0]));
    const minZ = Math.min(...plot.points.map(point => point[1]));
    const maxZ = Math.max(...plot.points.map(point => point[1]));
    for (let row = 1; row < 5; row++) {
      const z = lerp(minZ, maxZ, row / 5);
      const x0 = lerp(minX, maxX, .13);
      const x1 = lerp(minX, maxX, .87);
      const rowCurve = new THREE.CatmullRomCurve3([
        planetPoint(THREE, x0, z, .13),
        planetPoint(THREE, (x0 + x1) * .5, z + Math.sin(row * 1.4 + plotIndex) * .35, .13),
        planetPoint(THREE, x1, z, .13)
      ]);
      surface.add(new THREE.Mesh(new THREE.TubeGeometry(rowCurve, 24, .022, 4, false), rowMaterial));
    }
  });

  const pathEdgeMaterial = new THREE.MeshLambertMaterial({ color: 0x58634a, flatShading: true });
  const pathMaterial = new THREE.MeshLambertMaterial({ color: 0xc5ad7b, flatShading: true });
  const paths = [
    [[-31,-9],[-25,-5],[-18,-1],[-10,3],[-2,7],[7,8],[16,7],[24,2],[31,-4]],
    [[-27,17],[-19,19],[-11,18],[-4,14],[4,12],[12,14],[20,18],[28,20]],
    [[-12,-29],[-8,-22],[-3,-17],[5,-14],[13,-14],[22,-18]]
  ];
  paths.forEach((coordinates, index) => {
    const points = coordinates.map(([x, z]) => planetPoint(THREE, x, z, .12 + index * .012));
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", .45);
    const edge = new THREE.Mesh(new THREE.TubeGeometry(curve, 140, .66, 8, false), pathEdgeMaterial);
    const track = new THREE.Mesh(new THREE.TubeGeometry(curve, 140, .48, 8, false), pathMaterial);
    edge.name = "BNC / Path Border " + (index + 1);
    track.name = "BNC / Winding Farm Path " + (index + 1);
    edge.castShadow = track.castShadow = false;
    surface.add(edge, track);
  });

  const pond = new THREE.Group();
  pond.name = "BNC / Small Field Pond";
  const pondX = 19, pondZ = -10;
  pond.position.copy(planetPoint(THREE, pondX, pondZ, .18));
  pond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), planetNormal(THREE, pondX, pondZ));
  const pondRim = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18),
    new THREE.MeshLambertMaterial({ color: 0x5a7863, flatShading: true })
  );
  pondRim.scale.set(3.1, .13, 2.1);
  pond.add(pondRim);
  const water = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18),
    new THREE.MeshLambertMaterial({ color: 0x6db8b4, flatShading: true })
  );
  water.scale.set(2.8, .12, 1.8);
  water.position.y = .045;
  pond.add(water);
  surface.add(pond);

  const treeTrunkGeometry = new THREE.CylinderGeometry(.15, .23, 1.65, 7, 1);
  const treeCanopyGeometry = new THREE.IcosahedronGeometry(1, 1);
  const trunkMaterial = new THREE.MeshLambertMaterial({ color: 0x795c43, flatShading: true });
  const canopyMaterials = [
    new THREE.MeshLambertMaterial({ color: 0x4f8255, flatShading: true }),
    new THREE.MeshLambertMaterial({ color: 0x63945c, flatShading: true }),
    new THREE.MeshLambertMaterial({ color: 0x86a66b, flatShading: true })
  ];
  const inkMaterial = new THREE.MeshBasicMaterial({ color: 0x2e4938, side: THREE.BackSide });
  for (let i = 0; i < 18; i++) {
    const angle = i / 18 * Math.PI * 2 + (random() - .5) * .16;
    const distance = 36.5 + random() * 4.2;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const tree = new THREE.Group();
    tree.name = "BNC / Illustrated Field Tree " + String(i + 1).padStart(2, "0");

    const trunk = new THREE.Mesh(treeTrunkGeometry, trunkMaterial);
    trunk.position.y = .82;
    trunk.scale.setScalar(.78 + random() * .38);
    trunk.castShadow = true;
    const trunkInk = new THREE.Mesh(treeTrunkGeometry, inkMaterial);
    trunkInk.position.copy(trunk.position);
    trunkInk.scale.copy(trunk.scale).multiplyScalar(1.035);

    tree.add(trunkInk, trunk);
    for (let crown = 0; crown < 3; crown++) {
      const blob = new THREE.Mesh(treeCanopyGeometry, canopyMaterials[(i + crown) % canopyMaterials.length]);
      blob.position.set((random() - .5) * .55, 1.75 + crown * .24, (random() - .5) * .48);
      blob.scale.set(.58 + random() * .32, .62 + random() * .38, .55 + random() * .32);
      blob.rotation.set(random() * .35, random() * Math.PI, random() * .35);
      blob.castShadow = true;
      const blobInk = new THREE.Mesh(treeCanopyGeometry, inkMaterial);
      blobInk.position.copy(blob.position);
      blobInk.quaternion.copy(blob.quaternion);
      blobInk.scale.copy(blob.scale).multiplyScalar(1.045);
      tree.add(blobInk, blob);
    }
    tree.position.copy(planetPoint(THREE, x, z, .02));
    tree.quaternion.copy(planetRotation(THREE, x, z, angle + Math.PI));
    tree.scale.setScalar(.88 + random() * .42);
    surface.add(tree);
  }

  return { ground, outline, surface };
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
  const material = new THREE.MeshLambertMaterial({
    color: 0xffffff, roughness: 1, side: THREE.DoubleSide, vertexColors: true, flatShading: true
  });
  const near = new THREE.InstancedMesh(geometry, material, 9000);
  const far = new THREE.InstancedMesh(geometry, material, 4500);
  near.name = "BNC / Illustrated Foreground Grass";
  far.name = "BNC / Illustrated Planet Grass";
  near.castShadow = false;
  near.receiveShadow = true;
  far.castShadow = false;
  far.receiveShadow = true;
  const dummy = new THREE.Object3D(), tint = new THREE.Color();

  function populate(mesh, isFar) {
    let placed = 0, attempts = 0;
    while (placed < mesh.count && attempts < mesh.count * 4) {
      attempts++;
      const x = (random() - .5) * 84;
      const z = (random() - .5) * 84;
      const distance = Math.hypot(x, z);
      if (distance < 2.82 || distance > 43.5) continue;
      const scale = isFar ? .42 + random() * .78 : .68 + random() * 1.62;
      dummy.position.set(x, planetHeight(x, z, .018), z);
      dummy.quaternion.copy(planetRotation(THREE, x, z, random() * Math.PI * 2,
        (random() - .5) * .06, (random() - .5) * .06));
      dummy.scale.set(.76 + random() * .62, scale, .76 + random() * .62);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      tint.setHSL(.255 + random() * .055, .24 + random() * .23,
        isFar ? .34 + random() * .12 : .32 + random() * .2);
      mesh.setColorAt(placed, tint);
      placed++;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  populate(near, false);
  populate(far, true);
  parent.add(far, near);
  return {
    near, far, material,
    update(time) {
      if (material.userData.shader) material.userData.shader.uniforms.uFieldTime.value = time;
    }
  };
}

function createLeaf(THREE, length, width, index) {
  const root = new THREE.Group();
  const positions = [], uvs = [], colors = [], indices = [];
  const rows = 42, cols = 14;
  const baseColor = new THREE.Color([0x587a36,0x789746,0x63843a,0x87994b,0x56753a,0x9a9e55,0x6d8842][index % 7]);
  const edgeColor = new THREE.Color(0xb3b66c);
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const widthCurve = Math.pow(Math.sin(Math.PI * Math.pow(t, .86)), .78);
    const halfWidth = width * .5 * Math.max(.002, widthCurve);
    const rise = Math.sin(t * Math.PI) * .155 + t * .14;
    const curl = Math.sin(t * Math.PI * 1.35) * .04;
    for (let col = 0; col <= cols; col++) {
      const side = col / cols * 2 - 1;
      const folded = Math.abs(side);
      const rib = Math.exp(-folded * 8) * .024;
      const edgeWave = Math.sin(t * 20 + index * .7) * folded * .012;
      positions.push(length * t, rise + folded * curl + rib + edgeWave, side * halfWidth);
      uvs.push(t, col / cols);
      const color = baseColor.clone().lerp(edgeColor, .12 + folded * .17 + (1 - t) * .06);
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
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    centerPoints.push(new THREE.Vector3(length * t, Math.sin(t * Math.PI) * .155 + t * .14 + .026, 0));
  }
  root.add(new THREE.Mesh(
    createTaperedTube(THREE, new THREE.CatmullRomCurve3(centerPoints), .011, .0022, 44, 6),
    new THREE.MeshStandardMaterial({ color: 0xc4c987, roughness: .72, transparent: true, opacity: .77 })
  ));

  const secondaryMaterial = new THREE.MeshStandardMaterial({
    color: 0xd1d29a, roughness: .8, transparent: true, opacity: .24
  });
  for (let vein = 0; vein < 11; vein++) {
    const t = .17 + vein * .066;
    const x = length * t;
    const y = Math.sin(t * Math.PI) * .155 + t * .14 + .018;
    const halfWidth = width * .5 * Math.pow(Math.sin(Math.PI * Math.pow(t, .86)), .78);
    for (const side of [-1, 1]) {
      const endT = Math.min(.975, t + .11 + (vein % 3) * .012);
      const endWidth = width * .5 * Math.pow(Math.sin(Math.PI * Math.pow(endT, .86)), .78);
      const points = [
        new THREE.Vector3(x, y, 0),
        new THREE.Vector3(x + length * .035, y + .022, side * halfWidth * .36),
        new THREE.Vector3(length * endT, Math.sin(endT * Math.PI) * .155 + endT * .14 + .009, side * endWidth * .88)
      ];
      root.add(new THREE.Mesh(
        createTaperedTube(THREE, new THREE.CatmullRomCurve3(points), .0028, .0007, 10, 4),
        secondaryMaterial
      ));
    }
  }
  return root;
}

export function createPlant(THREE, random) {
  const group = new THREE.Group();
  group.name = "BNC / Hero Mustard Plant";
  group.userData.leaves = [];
  group.userData.branches = [];
  group.userData.flowerClusters = [];

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -.02, 0),
    new THREE.Vector3(.022, .48, -.015),
    new THREE.Vector3(-.028, 1.04, 0),
    new THREE.Vector3(.014, 1.62, .014),
    new THREE.Vector3(.105, 2.22, 0)
  ]);
  const stem = new THREE.Mesh(
    createTaperedTube(THREE, stemCurve, .044, .018, 76, 12),
    new THREE.MeshLambertMaterial({ color: 0x5c7940, flatShading: true })
  );
  stem.castShadow = true;
  group.add(stem);

  const nodeMaterial = new THREE.MeshLambertMaterial({ color: 0x8d9b50, flatShading: true });
  for (const y of [.35, .72, 1.09, 1.45, 1.78]) {
    const node = new THREE.Mesh(new THREE.SphereGeometry(.034, 10, 7), nodeMaterial);
    node.scale.set(1, .72, 1);
    node.position.set(.006 + Math.sin(y * 1.7) * .02, y, 0);
    group.add(node);
  }

  const leaves = [
    { y: .34, length: 1.58, width: .31, angle: -.18, z: -.31 },
    { y: .57, length: 1.79, width: .32, angle: 2.78, z: -.24 },
    { y: .82, length: 1.74, width: .3, angle: .86, z: -.13 },
    { y: 1.06, length: 1.64, width: .27, angle: 4.18, z: .015 },
    { y: 1.29, length: 1.5, width: .25, angle: 1.8, z: .17 },
    { y: 1.5, length: 1.32, width: .22, angle: 5.16, z: .3 },
    { y: 1.72, length: 1.12, width: .19, angle: 3.45, z: .46 },
    { y: 1.91, length: .84, width: .15, angle: 2.12, z: .6 }
  ];
  leaves.forEach((spec, index) => {
    const pivot = new THREE.Group();
    pivot.position.set(.004 + Math.sin(spec.y * 1.7) * .015, spec.y, 0);
    pivot.rotation.y = spec.angle;
    pivot.rotation.z = spec.z;
    pivot.userData.baseZ = spec.z;
    pivot.userData.baseY = spec.angle;
    pivot.userData.phase = random() * Math.PI * 2;
    pivot.userData.windWeight = .72 + random() * .62;

    const petioleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.035, -.012, 0),
      new THREE.Vector3(spec.length * .075, .028, .006),
      new THREE.Vector3(spec.length * .17, .038, 0)
    ]);
    const petiole = new THREE.Mesh(
      createTaperedTube(THREE, petioleCurve, .024, .008, 18, 6),
      new THREE.MeshLambertMaterial({ color: 0x738947, flatShading: true })
    );
    pivot.add(petiole);
    pivot.add(createLeaf(THREE, spec.length, spec.width, index));
    group.add(pivot);
    group.userData.leaves.push(pivot);
  });

  // Side branches carry their own flower racemes and sway slightly behind the stem.
  const branchSpecs = [
    { y: .74, angle: .35, length: .62, rise: .3 },
    { y: .96, angle: 2.22, length: .57, rise: .28 },
    { y: 1.2, angle: 4.05, length: .52, rise: .25 },
    { y: 1.43, angle: 5.42, length: .43, rise: .23 }
  ];
  const branchMaterial = new THREE.MeshLambertMaterial({ color: 0x718d44, flatShading: true });
  branchSpecs.forEach((spec, branchIndex) => {
    const pivot = new THREE.Group();
    pivot.position.set(.012 + Math.sin(spec.y * 1.5) * .02, spec.y, 0);
    pivot.rotation.y = spec.angle;
    pivot.rotation.z = -.18 + branchIndex * .025;
    pivot.userData.baseZ = pivot.rotation.z;
    pivot.userData.phase = random() * Math.PI * 2;
    pivot.userData.windWeight = .8 + random() * .5;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(spec.length * .34, spec.rise * .32, .015),
      new THREE.Vector3(spec.length * .72, spec.rise * .74, .01),
      new THREE.Vector3(spec.length, spec.rise, 0)
    ]);
    pivot.add(new THREE.Mesh(
      createTaperedTube(THREE, curve, .018, .004, 28, 7),
      branchMaterial
    ));

    // Compact flowering raceme at the tip of every secondary branch.
    const raceme = new THREE.Group();
    raceme.position.set(spec.length * .82, spec.rise * .78, .01);
    const racemeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(.018, .12, 0),
      new THREE.Vector3(.012, .29, -.008)
    ]);
    raceme.add(new THREE.Mesh(
      createTaperedTube(THREE, racemeCurve, .007, .002, 20, 5),
      branchMaterial
    ));

    for (let bloom = 0; bloom < 6; bloom++) {
      const t = bloom / 5;
      const flower = new THREE.Group();
      flower.position.set(
        Math.sin(bloom * 1.75) * .035,
        .08 + t * .205,
        Math.cos(bloom * 1.2) * .02
      );
      for (let petalIndex = 0; petalIndex < 4; petalIndex++) {
        const angle = petalIndex * Math.PI * .5;
        const petal = new THREE.Mesh(
          new THREE.SphereGeometry(1, 9, 7),
          new THREE.MeshLambertMaterial({ color: 0xf1d34f, flatShading: true })
        );
        petal.position.set(Math.cos(angle) * .027, 0, Math.sin(angle) * .027);
        petal.scale.set(.04, .012, .022);
        petal.rotation.y = -angle;
        flower.add(petal);
      }
      const center = new THREE.Mesh(
        new THREE.SphereGeometry(.011, 7, 5),
        new THREE.MeshLambertMaterial({ color: 0xc79536, flatShading: true })
      );
      flower.add(center);
      raceme.add(flower);
    }

    for (let bud = 0; bud < 4; bud++) {
      const closed = new THREE.Mesh(
        new THREE.IcosahedronGeometry(.018, 0),
        new THREE.MeshLambertMaterial({ color: 0xa4ae62, flatShading: true })
      );
      closed.position.set(Math.sin(bud * 1.7) * .025, .28 + bud * .035, 0);
      closed.scale.set(.78, 1.15, .78);
      raceme.add(closed);
    }

    pivot.add(raceme);
    group.add(pivot);
    group.userData.branches.push(pivot);
    group.userData.flowerClusters.push(raceme);
  });

  // Elongated siliqua pods sit on the lower branches as a small mix of growth stages.
  const podMaterial = new THREE.MeshLambertMaterial({ color: 0xa4b36a, flatShading: true });
  for (let pod = 0; pod < 9; pod++) {
    const y = .77 + pod * .105;
    const angle = pod * 2.31 + .4;
    const length = .22 + random() * .16;
    const direction = new THREE.Vector3(Math.cos(angle), .24 + random() * .18, Math.sin(angle)).normalize();
    const start = new THREE.Vector3(
      Math.sin(y * 1.5) * .02,
      y,
      0
    );
    const end = start.clone().addScaledVector(direction, length);
    const curve = new THREE.CatmullRomCurve3([
      start,
      start.clone().lerp(end, .52).add(new THREE.Vector3(0, .025, 0)),
      end
    ]);
    group.add(new THREE.Mesh(
      createTaperedTube(THREE, curve, .014, .0018, 22, 6),
      podMaterial
    ));
  }

  // Main terminal raceme: buds at its tip and individual four-petal flowers below.
  const terminal = new THREE.Group();
  terminal.position.set(.105, 1.82, 0);
  const terminalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(.028, .22, .012),
    new THREE.Vector3(-.012, .48, -.008)
  ]);
  terminal.add(new THREE.Mesh(
    createTaperedTube(THREE, terminalCurve, .014, .0028, 40, 7),
    branchMaterial
  ));
  const petalGeometry = new THREE.SphereGeometry(1, 10, 8);
  const petalMaterial = new THREE.MeshLambertMaterial({ color: 0xf4d653, flatShading: true });
  const flowerCenterMaterial = new THREE.MeshLambertMaterial({ color: 0xc79536, flatShading: true });
  for (let bloom = 0; bloom < 23; bloom++) {
    const t = bloom / 22;
    const angle = bloom * 2.399;
    const radius = .018 + (1 - t) * .095;
    const flower = new THREE.Group();
    flower.position.set(Math.cos(angle) * radius, t * .36, Math.sin(angle) * radius);
    for (let petalIndex = 0; petalIndex < 4; petalIndex++) {
      const a = petalIndex * Math.PI * .5;
      const petal = new THREE.Mesh(petalGeometry, petalMaterial);
      petal.position.set(Math.cos(a) * .032, 0, Math.sin(a) * .032);
      petal.scale.set(.046, .013, .023);
      petal.rotation.y = -a;
      flower.add(petal);
    }
    flower.add(new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), flowerCenterMaterial));
    terminal.add(flower);
  }
  for (let bud = 0; bud < 9; bud++) {
    const closed = new THREE.Mesh(
      new THREE.IcosahedronGeometry(.019, 0),
      new THREE.MeshLambertMaterial({ color: 0xa3ad61, flatShading: true })
    );
    closed.position.set((random() - .5) * .075, .36 + bud * .035, (random() - .5) * .06);
    closed.scale.set(.8, 1.2, .8);
    terminal.add(closed);
  }
  group.add(terminal);
  group.userData.flowerClusters.push(terminal);

  return group;
}

export function createFieldDetails(THREE, parent, random) {
  const group = new THREE.Group();
  group.name = "BNC / Illustrated Planet Details";
  parent.add(group);

  const stoneGeometry = new THREE.IcosahedronGeometry(1, 1);
  const stones = new THREE.InstancedMesh(stoneGeometry, new THREE.MeshLambertMaterial({
    color: 0xffffff, vertexColors: true, flatShading: true
  }), 720);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  let placed = 0, attempts = 0;
  while (placed < stones.count && attempts < stones.count * 5) {
    attempts++;
    const x = (random() - .5) * 78, z = (random() - .5) * 78;
    const distance = Math.hypot(x, z);
    if (distance < 3.3 || distance > 43.2) continue;
    const size = .025 + Math.pow(random(), 2.6) * .12;
    dummy.position.set(x, planetHeight(x, z, .018), z);
    dummy.quaternion.copy(planetRotation(THREE, x, z, random() * Math.PI * 2));
    dummy.scale.set(size * (1.1 + random()), size * .55, size * .86);
    dummy.updateMatrix();
    stones.setMatrixAt(placed, dummy.matrix);
    tint.setHSL(.085 + random() * .045, .12 + random() * .13, .35 + random() * .22);
    stones.setColorAt(placed, tint);
    placed++;
  }
  stones.count = placed;
  stones.instanceMatrix.needsUpdate = true;
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
  group.add(stones);

  const weedGeometry = new THREE.CylinderGeometry(.006, .013, 1, 5, 1);
  const weedMaterial = new THREE.MeshLambertMaterial({ color: 0x7e9956, flatShading: true });
  const weeds = new THREE.InstancedMesh(weedGeometry, weedMaterial, 270);
  for (let i = 0; i < weeds.count; i++) {
    let x = (random() - .5) * 76, z = (random() - .5) * 76;
    if (Math.hypot(x, z) > 42 || Math.hypot(x, z) < 3.7) { x *= .74; z *= .74; }
    const height = .16 + random() * .42;
    dummy.position.set(x, planetHeight(x, z, height * .5), z);
    dummy.quaternion.copy(planetRotation(THREE, x, z, random() * Math.PI * 2,
      (random() - .5) * .16, (random() - .5) * .14));
    dummy.scale.set(1, height, 1);
    dummy.updateMatrix();
    weeds.setMatrixAt(i, dummy.matrix);
  }
  weeds.instanceMatrix.needsUpdate = true;
  group.add(weeds);

  return {
    group,
    update(time, reducedMotion = false) {
      const t = reducedMotion ? 0 : time;
      group.rotation.y = Math.sin(t * .05) * .0018;
    }
  };
}


function createMustardLeafGeometry(THREE) {
  const positions = [], colors = [], indices = [];
  const rows = 26, columns = 10;
  const base = new THREE.Color(0x548442);
  const highlight = new THREE.Color(0x91a94f);
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const taper = Math.pow(Math.sin(Math.PI * Math.pow(t, .82)), .72);
    const lobing = .76 + .24 * Math.cos(t * Math.PI * 8.5);
    const halfWidth = .235 * taper * lobing;
    for (let column = 0; column <= columns; column++) {
      const side = column / columns * 2 - 1;
      const folded = Math.abs(side);
      const rib = Math.exp(-folded * 9) * .024;
      const edge = Math.sin(t * 28) * folded * .012;
      positions.push(t * 1.12, .025 + Math.sin(t * Math.PI) * .045 + rib + edge, side * halfWidth);
      const color = base.clone().lerp(highlight, .13 + folded * .18 + .08 * Math.sin(t * Math.PI));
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
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createMustardField(THREE, parent, random) {
  const group = new THREE.Group();
  group.name = "BNC / Flowering Mustard Planet";

  const fieldColumns = 80;
  const fieldRows = 62;
  const plantCount = 4800;
  const leavesPerPlant = 7;
  const branchesPerPlant = 4;
  const bloomsPerPlant = 13;
  const bloomCount = plantCount * bloomsPerPlant;
  const leafCapacity = plantCount * leavesPerPlant;
  const branchCapacity = plantCount * branchesPerPlant;
  const podCapacity = plantCount * 2;

  const stemGeometry = new THREE.CylinderGeometry(.008, .02, 1, 7, 2);
  const stemMaterial = new THREE.MeshLambertMaterial({
    color: 0x648346, flatShading: true
  });
  const stems = new THREE.InstancedMesh(stemGeometry, stemMaterial, plantCount);
  stems.name = "BNC / Mustard Main Stems";
  stems.castShadow = false;
  stems.receiveShadow = true;

  const branchGeometry = new THREE.CylinderGeometry(.0055, .013, 1, 6, 1);
  const branchMaterial = new THREE.MeshLambertMaterial({
    color: 0x6c8c47, flatShading: true
  });
  const branches = new THREE.InstancedMesh(branchGeometry, branchMaterial, branchCapacity);
  branches.name = "BNC / Branched Mustard Stems";
  branches.castShadow = false;
  branches.receiveShadow = true;

  const leafGeometry = createMustardLeafGeometry(THREE);
  const leafMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    side: THREE.DoubleSide,
    flatShading: true
  });
  const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, leafCapacity);
  leaves.name = "BNC / Lobed Mustard Leaves";
  leaves.castShadow = false;
  leaves.receiveShadow = true;

  const flowerGeometry = new THREE.SphereGeometry(1, 9, 7);
  const flowerMaterial = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true
  });
  const petals = new THREE.InstancedMesh(flowerGeometry, flowerMaterial, bloomCount * 4);
  petals.name = "BNC / Four-petal Mustard Flowers";
  petals.castShadow = false;
  petals.receiveShadow = true;

  const centerGeometry = new THREE.SphereGeometry(1, 7, 5);
  const centerMaterial = new THREE.MeshLambertMaterial({ color: 0xc79536, flatShading: true });
  const centers = new THREE.InstancedMesh(centerGeometry, centerMaterial, bloomCount);
  centers.name = "BNC / Mustard Flower Centers";

  const budGeometry = new THREE.IcosahedronGeometry(1, 0);
  const budMaterial = new THREE.MeshLambertMaterial({ color: 0x9ba85b, flatShading: true });
  const buds = new THREE.InstancedMesh(budGeometry, budMaterial, branchCapacity);
  buds.name = "BNC / Unopened Flower Buds";

  const podGeometry = new THREE.SphereGeometry(1, 7, 5);
  const podMaterial = new THREE.MeshLambertMaterial({ color: 0xa8b66a, flatShading: true });
  const pods = new THREE.InstancedMesh(podGeometry, podMaterial, podCapacity);
  pods.name = "BNC / Young Mustard Seed Pods";

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  const tangentX = new THREE.Vector3();
  const tangentZ = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const root = new THREE.Vector3();
  const branchDirection = new THREE.Vector3();
  const branchStart = new THREE.Vector3();
  const branchEnd = new THREE.Vector3();
  const branchVector = new THREE.Vector3();
  const flowerPosition = new THREE.Vector3();
  const petalOffset = new THREE.Vector3();
  const frame = new THREE.Quaternion();
  const localQuaternion = new THREE.Quaternion();
  const windQuaternion = new THREE.Quaternion();
  const windAxis = new THREE.Vector3(0, 0, 1);
  const branchPoints = new Float32Array(branchCapacity * 6);
  // position(3), quaternion(4), scale(3), phase(1), strength(1)
  const leafBase = new Float32Array(leafCapacity * 12);

  let plantIndex = 0;
  let leafIndex = 0;
  let branchIndex = 0;
  let bloomIndex = 0;
  let budIndex = 0;
  let podIndex = 0;

  for (let row = 0; row < fieldRows && plantIndex < plantCount; row++) {
    for (let col = 0; col < fieldColumns && plantIndex < plantCount; col++) {
      const x = -31.2 + col * .79 + (random() - .5) * .22 + (row % 2) * .395;
      const z = -30.5 + row * .99 + (random() - .5) * .24;
      if (Math.hypot(x, z) < 3.05) continue;

      const groundY = planetHeight(x, z, .025);
      root.set(x, groundY, z);
      normal.copy(planetNormal(THREE, x, z));
      const height = 1.08 + random() * .62;
      const plantPhase = random() * Math.PI * 2;
      frame.copy(planetRotation(THREE, x, z, plantPhase));
      tangentX.set(1, 0, 0).applyQuaternion(frame).normalize();
      tangentZ.set(0, 0, 1).applyQuaternion(frame).normalize();

      // Upright central stem follows the normal of the curved ground.
      dummy.position.copy(root).addScaledVector(normal, height * .5);
      dummy.quaternion.copy(frame);
      dummy.scale.set(.9 + random() * .2, height, .9 + random() * .2);
      dummy.updateMatrix();
      stems.setMatrixAt(plantIndex, dummy.matrix);
      tint.setHSL(.265 + random() * .035, .27 + random() * .16, .34 + random() * .11);
      stems.setColorAt(plantIndex, tint);

      // Four real branch segments support the lower foliage and flower racemes.
      const thisPlantBranches = [];
      for (let branch = 0; branch < branchesPerPlant; branch++) {
        const branchAngle = plantPhase + branch * Math.PI * .5 + (random() - .5) * .42;
        const startHeight = height * (.3 + branch * .105);
        const length = .3 + random() * .25;
        const rise = height * (.09 + random() * .045);

        branchDirection.copy(tangentX).multiplyScalar(Math.cos(branchAngle))
          .addScaledVector(tangentZ, Math.sin(branchAngle)).normalize();
        branchStart.copy(root).addScaledVector(normal, startHeight);
        branchEnd.copy(branchStart)
          .addScaledVector(branchDirection, length)
          .addScaledVector(normal, rise);
        branchVector.copy(branchEnd).sub(branchStart);

        dummy.position.copy(branchStart).add(branchEnd).multiplyScalar(.5);
        dummy.quaternion.setFromUnitVectors(up, branchVector.clone().normalize());
        dummy.scale.set(.82 + random() * .18, branchVector.length(), .82 + random() * .18);
        dummy.updateMatrix();
        branches.setMatrixAt(branchIndex, dummy.matrix);
        tint.setHSL(.265 + random() * .035, .27 + random() * .15, .34 + random() * .1);
        branches.setColorAt(branchIndex, tint);

        const offset = branchIndex * 6;
        branchPoints[offset] = branchStart.x;
        branchPoints[offset + 1] = branchStart.y;
        branchPoints[offset + 2] = branchStart.z;
        branchPoints[offset + 3] = branchEnd.x;
        branchPoints[offset + 4] = branchEnd.y;
        branchPoints[offset + 5] = branchEnd.z;
        thisPlantBranches.push(branchIndex);

        // A narrow, pointed flower bud finishes each branch.
        dummy.position.copy(branchEnd).addScaledVector(normal, .045);
        dummy.quaternion.copy(frame);
        dummy.scale.set(.022, .035 + random() * .016, .022);
        dummy.updateMatrix();
        buds.setMatrixAt(budIndex, dummy.matrix);
        tint.setHSL(.22 + random() * .035, .28 + random() * .22, .42 + random() * .13);
        buds.setColorAt(budIndex, tint);
        budIndex++;

        branchIndex++;
      }

      // Broad lobed leaves are placed around the stem and animated independently.
      for (let leaf = 0; leaf < leavesPerPlant; leaf++) {
        const angle = plantPhase + leaf * (Math.PI * 2 / leavesPerPlant) + (random() - .5) * .42;
        const leafHeight = height * (.16 + leaf * .083);
        const length = .62 + random() * .36;
        const weight = .68 + random() * .62;
        const phase = random() * Math.PI * 2;

        dummy.position.copy(root).addScaledVector(normal, leafHeight);
        localQuaternion.setFromEuler(new THREE.Euler(
          (random() - .5) * .14,
          -angle,
          -.14 - random() * .38
        ));
        dummy.quaternion.copy(frame).multiply(localQuaternion);
        dummy.scale.set(length, .88 + random() * .22, .78 + random() * .36);
        dummy.updateMatrix();
        leaves.setMatrixAt(leafIndex, dummy.matrix);
        tint.setHSL(.265 + random() * .035, .28 + random() * .2, .36 + random() * .16);
        leaves.setColorAt(leafIndex, tint);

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
        leafBase[offset + 10] = phase;
        leafBase[offset + 11] = weight;
        leafIndex++;
      }

      // Five blossoms along the main raceme, plus two blossoms on each side branch.
      for (let bloom = 0; bloom < bloomsPerPlant; bloom++) {
        if (bloom < 5) {
          const t = .73 + bloom * .052;
          const smallOffset = (random() - .5) * .07;
          flowerPosition.copy(root)
            .addScaledVector(normal, height * t)
            .addScaledVector(tangentX, smallOffset)
            .addScaledVector(tangentZ, (random() - .5) * .07);
        } else {
          const branchSlot = Math.floor((bloom - 5) / 2);
          const bloomSlot = (bloom - 5) % 2;
          const infoIndex = thisPlantBranches[branchSlot];
          const offset = infoIndex * 6;
          branchStart.set(branchPoints[offset], branchPoints[offset + 1], branchPoints[offset + 2]);
          branchEnd.set(branchPoints[offset + 3], branchPoints[offset + 4], branchPoints[offset + 5]);
          flowerPosition.copy(branchStart).lerp(branchEnd, bloomSlot ? .94 : .76)
            .addScaledVector(normal, .025);
        }

        const flowerAngle = plantPhase + bloom * 2.399;
        for (let petal = 0; petal < 4; petal++) {
          const angle = flowerAngle + petal * Math.PI * .5;
          petalOffset.copy(tangentX).multiplyScalar(Math.cos(angle) * .03)
            .addScaledVector(tangentZ, Math.sin(angle) * .03);
          dummy.position.copy(flowerPosition).add(petalOffset);
          localQuaternion.setFromEuler(new THREE.Euler(
            (random() - .5) * .18,
            -angle,
            (random() - .5) * .14
          ));
          dummy.quaternion.copy(frame).multiply(localQuaternion);
          dummy.scale.set(.041 + random() * .007, .013 + random() * .004, .022 + random() * .004);
          dummy.updateMatrix();
          petals.setMatrixAt(bloomIndex * 4 + petal, dummy.matrix);
          tint.setHSL(.12 + random() * .018, .7 + random() * .15, .62 + random() * .08);
          petals.setColorAt(bloomIndex * 4 + petal, tint);
        }

        dummy.position.copy(flowerPosition).addScaledVector(normal, .004);
        dummy.quaternion.copy(frame);
        dummy.scale.set(.012, .012, .012);
        dummy.updateMatrix();
        centers.setMatrixAt(bloomIndex, dummy.matrix);
        bloomIndex++;
      }

      // A small mix of developing siliqua pods adds believable growth-stage variation.
      for (let pod = 0; pod < 2; pod++) {
        const infoIndex = thisPlantBranches[(plantIndex + pod) % branchesPerPlant];
        const offset = infoIndex * 6;
        branchStart.set(branchPoints[offset], branchPoints[offset + 1], branchPoints[offset + 2]);
        branchEnd.set(branchPoints[offset + 3], branchPoints[offset + 4], branchPoints[offset + 5]);
        const along = pod ? .52 : .36;
        flowerPosition.copy(branchStart).lerp(branchEnd, along);
        branchVector.copy(branchEnd).sub(branchStart).normalize();
        const podOrientation = new THREE.Quaternion().setFromUnitVectors(up, branchVector);
        dummy.position.copy(flowerPosition);
        dummy.quaternion.copy(podOrientation);
        dummy.scale.set(.013, .17 + random() * .08, .013);
        dummy.updateMatrix();
        pods.setMatrixAt(podIndex, dummy.matrix);
        tint.setHSL(.22 + random() * .04, .3 + random() * .22, .4 + random() * .17);
        pods.setColorAt(podIndex, tint);
        podIndex++;
      }

      plantIndex++;
    }
  }

  stems.count = plantIndex;
  branches.count = branchIndex;
  leaves.count = leafIndex;
  petals.count = bloomIndex * 4;
  centers.count = bloomIndex;
  buds.count = budIndex;
  pods.count = podIndex;
  for (const mesh of [stems, branches, leaves, petals, centers, buds, pods]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }
  parent.add(group);

  const swayQuaternion = new THREE.Quaternion();
  const localWindAxis = new THREE.Vector3(0, 0, 1);
  const smoothWind = value => Math.sin(value) * .72 + Math.sin(value * .47 + 1.4) * .28;

  return {
    group,
    count: plantIndex,
    leafCount: leafIndex,
    bloomCount: bloomIndex,
    branchCount: branchIndex,
    podCount: podIndex,
    update(time, reducedMotion = false) {
      const t = reducedMotion ? 0 : time;
      for (let i = 0; i < leafIndex; i++) {
        const offset = i * 12;
        const phase = leafBase[offset + 10];
        const strength = leafBase[offset + 11];
        const sway = reducedMotion ? 0 :
          smoothWind(t * (.88 + strength * .24) + phase) * .072 * strength;
        swayQuaternion.setFromAxisAngle(localWindAxis, sway);
        dummy.position.set(leafBase[offset], leafBase[offset + 1], leafBase[offset + 2]);
        dummy.quaternion.set(
          leafBase[offset + 3],
          leafBase[offset + 4],
          leafBase[offset + 5],
          leafBase[offset + 6]
        ).multiply(swayQuaternion);
        dummy.scale.set(leafBase[offset + 7], leafBase[offset + 8], leafBase[offset + 9]);
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
      group.rotation.y = reducedMotion ? 0 : Math.sin(t * .055) * .0008;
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
