/* BNC FIELD ENVIRONMENT — deterministic procedural sky, vegetation and soil. */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

const PLANET_RADIUS = 48;
const planetHeight = (x, z, offset = 0) =>
  Math.sqrt(Math.max(0, PLANET_RADIUS * PLANET_RADIUS - x * x - z * z)) - PLANET_RADIUS + offset;
const planetNormal = (THREE, x, z) =>
  new THREE.Vector3(x, Math.sqrt(Math.max(0, PLANET_RADIUS * PLANET_RADIUS - x * x - z * z)), z).normalize();
const planetPoint = (THREE, x, z, offset = 0) =>
  new THREE.Vector3(x, planetHeight(x, z, offset), z);
const planetRotation = (THREE, x, z, yaw = 0, tiltX = 0, tiltZ = 0) => {
  const up = new THREE.Vector3(0, 1, 0);
  const orientation = new THREE.Quaternion().setFromUnitVectors(up, planetNormal(THREE, x, z));
  const local = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, yaw, tiltZ));
  return orientation.multiply(local);
};

export function createAtmosphere(THREE, scene, random) {
  // The sky is deliberately oversized: the camera pulls away from the planet,
  // so the viewer must remain inside the sky dome through the final orbit.
  const skyGeometry = new THREE.SphereGeometry(360, 112, 72);
  const skyPositions = skyGeometry.attributes.position;
  const skyColors = new Float32Array(skyPositions.count * 3);
  const skyDirection = new THREE.Vector3();
  const zenithColor = new THREE.Color(0x4b94b6);
  const upperColor = new THREE.Color(0x86c9c7);
  const horizonColor = new THREE.Color(0xd4e3c3);
  const skyColor = new THREE.Color();
  const sunDirection = new THREE.Vector3(-.42, .3, -.86).normalize();
  const smoothRange = (low, high, value) => {
    const t = clamp((value - low) / (high - low), 0, 1);
    return t * t * (3 - 2 * t);
  };

  for (let i = 0; i < skyPositions.count; i++) {
    skyDirection.fromBufferAttribute(skyPositions, i).normalize();
    const elevation = clamp(skyDirection.y * .5 + .5, 0, 1);
    skyColor.copy(horizonColor).lerp(upperColor, smoothRange(0, .48, elevation));
    skyColor.lerp(zenithColor, smoothRange(.34, .98, elevation) * .88);

    const sunDot = Math.max(skyDirection.dot(sunDirection), 0);
    const warmHalo = Math.pow(sunDot, 9) * .11;
    const sunDisc = Math.pow(sunDot, 64) * .2;
    const highTint = Math.exp(-Math.abs(skyDirection.y - .42) * 4.1);
    skyColor.r += warmHalo * .72 + sunDisc * .9 + highTint * .018;
    skyColor.g += warmHalo * .82 + sunDisc * .82 + highTint * .035;
    skyColor.b += warmHalo * .62 + sunDisc * .55 + highTint * .045;

    skyColors[i * 3] = skyColor.r;
    skyColors[i * 3 + 1] = skyColor.g;
    skyColors[i * 3 + 2] = skyColor.b;
  }
  skyGeometry.setAttribute("color", new THREE.BufferAttribute(skyColors, 3));

  const skyMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    fog: false
  });
  const sky = new THREE.Mesh(skyGeometry, skyMaterial);
  sky.name = "BNC / Turquoise Illustrated Sky";
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  scene.add(sky);

  // A flat sun disc with an ink edge reads like part of the illustrated world.
  const sunPosition = new THREE.Vector3(-52, 38, -84);
  const sunGlowCanvas = document.createElement("canvas");
  sunGlowCanvas.width = sunGlowCanvas.height = 256;
  const sunContext = sunGlowCanvas.getContext("2d");
  const glowGradient = sunContext.createRadialGradient(128, 128, 5, 128, 128, 126);
  glowGradient.addColorStop(0, "rgba(249,226,159,.54)");
  glowGradient.addColorStop(.3, "rgba(249,226,159,.2)");
  glowGradient.addColorStop(1, "rgba(249,226,159,0)");
  sunContext.fillStyle = glowGradient;
  sunContext.fillRect(0, 0, 256, 256);
  const sunTexture = new THREE.CanvasTexture(sunGlowCanvas);
  sunTexture.colorSpace = THREE.SRGBColorSpace;

  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture,
    color: 0xf4d68d,
    transparent: true,
    opacity: .5,
    depthWrite: false,
    fog: false,
    toneMapped: false
  }));
  sunGlow.position.copy(sunPosition).add(new THREE.Vector3(0, 0, -.2));
  sunGlow.scale.set(28, 28, 1);
  sunGlow.name = "BNC / Soft Sun Atmosphere";
  scene.add(sunGlow);

  const sunOutline = new THREE.Mesh(
    new THREE.CircleGeometry(3.45, 48),
    new THREE.MeshBasicMaterial({ color: 0x477f7a, fog: false, toneMapped: false })
  );
  sunOutline.position.copy(sunPosition);
  sunOutline.name = "BNC / Sun Ink Ring";
  scene.add(sunOutline);

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(3.12, 48),
    new THREE.MeshBasicMaterial({ color: 0xf4d98e, fog: false, toneMapped: false })
  );
  sunDisc.position.copy(sunPosition).add(new THREE.Vector3(0, 0, .025));
  sunDisc.name = "BNC / Flat Illustrated Sun";
  scene.add(sunDisc);

  // Low-poly puff geometry with separate enlarged silhouettes for the
  // fine dark edging used throughout the miniature-world illustration.
  const cloudGeometry = new THREE.IcosahedronGeometry(1, 1);
  const cloudPositions = cloudGeometry.attributes.position;
  const cloudColors = [];
  for (let i = 0; i < cloudPositions.count; i++) {
    const normal = new THREE.Vector3().fromBufferAttribute(cloudPositions, i).normalize();
    const variation =
      Math.sin(normal.x * 4.6 + normal.z * 3.1) *
      Math.cos(normal.y * 4.2 - normal.x * 2.4);
    const radius = 1 + variation * .035 + Math.sin(normal.z * 8.1 + normal.y * 3.7) * .012;
    cloudPositions.setXYZ(i, normal.x * radius, normal.y * radius, normal.z * radius);
    const top = THREE.MathUtils.smoothstep(normal.y, -.18, .85);
    const shade = .91 + top * .09;
    cloudColors.push(shade, shade * .99, shade * .93);
  }
  cloudGeometry.setAttribute("color", new THREE.Float32BufferAttribute(cloudColors, 3));
  cloudGeometry.computeVertexNormals();
  cloudGeometry.computeBoundingSphere();

  const cloudOutlineMaterial = new THREE.MeshBasicMaterial({
    color: 0x477d79,
    flatShading: true,
    fog: false,
    toneMapped: false
  });
  const cloudMaterial = new THREE.MeshLambertMaterial({
    color: 0xf8f2df,
    vertexColors: true,
    flatShading: true
  });
  const cloudShadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x7eaaa0,
    transparent: true,
    opacity: .26,
    depthWrite: false,
    fog: false,
    toneMapped: false
  });
  const clouds = [];
  const cloudBankCount = 22;

  for (let bank = 0; bank < cloudBankCount; bank++) {
    const cloud = new THREE.Group();
    const width = 5.2 + random() * 8.2;
    const depth = 2.1 + random() * 3.4;
    const puffCount = 11 + Math.floor(random() * 9);

    const outlineMesh = new THREE.InstancedMesh(cloudGeometry, cloudOutlineMaterial, puffCount);
    outlineMesh.name = "BNC / Cloud Silhouette";
    outlineMesh.castShadow = false;
    outlineMesh.receiveShadow = false;

    const puffMesh = new THREE.InstancedMesh(cloudGeometry, cloudMaterial, puffCount);
    puffMesh.name = "BNC / Cel-shaded Cloud Puffs";
    puffMesh.castShadow = false;
    puffMesh.receiveShadow = false;

    const underlay = new THREE.Mesh(cloudGeometry, cloudShadowMaterial);
    underlay.scale.set(width * .66, .28 + random() * .16, depth * .54);
    underlay.position.y = -.25;
    cloud.add(underlay);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < puffCount; i++) {
      const t = i / Math.max(1, puffCount - 1);
      const taper = Math.sin(Math.PI * t);
      const lateral = (t - .5) * width * 1.1 + (random() - .5) * .75;
      const vertical = (random() - .44) * (.62 + taper * .4);
      const depthOffset = (random() - .5) * depth;
      const crown = .44 + random() * .66 + taper * .15;

      dummy.position.set(lateral, vertical, depthOffset);
      dummy.rotation.set(random() * .26, random() * Math.PI, random() * .26);
      dummy.scale.set(
        crown * (1.18 + random() * .28),
        crown * (.68 + random() * .25),
        crown * (.82 + random() * .35)
      );
      dummy.updateMatrix();
      puffMesh.setMatrixAt(i, dummy.matrix);

      dummy.scale.multiplyScalar(1.075);
      dummy.updateMatrix();
      outlineMesh.setMatrixAt(i, dummy.matrix);

      tint.setHSL(.115 + random() * .018, .13 + random() * .1, .9 + random() * .07);
      puffMesh.setColorAt(i, tint);
    }
    puffMesh.instanceMatrix.needsUpdate = true;
    outlineMesh.instanceMatrix.needsUpdate = true;
    if (puffMesh.instanceColor) puffMesh.instanceColor.needsUpdate = true;
    cloud.add(outlineMesh, puffMesh);

    const angle = bank / cloudBankCount * Math.PI * 2 + (random() - .5) * .12;
    const radius = 55 + random() * 21;
    const baseY = 9.5 + random() * 11;
    cloud.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
    cloud.rotation.y = angle + Math.PI * .5;
    cloud.scale.set(.78 + random() * .82, .74 + random() * .38, .82 + random() * .7);

    cloud.userData.baseAngle = angle;
    cloud.userData.baseRadius = radius;
    cloud.userData.baseY = baseY;
    cloud.userData.phase = random() * Math.PI * 2;
    cloud.userData.drift = .002 + random() * .0035;
    cloud.userData.verticalDrift = .08 + random() * .17;
    cloud.name = "BNC / Cloud Bank " + String(bank + 1).padStart(2, "0");
    clouds.push(cloud);
    scene.add(cloud);
  }

  // Fine high-altitude strokes give the sky a hand-drawn layered finish.
  const cirrus = new THREE.Group();
  cirrus.name = "BNC / High Atmospheric Strokes";
  const wispMaterial = new THREE.MeshBasicMaterial({
    color: 0xe7f1dc,
    transparent: true,
    opacity: .25,
    depthWrite: false,
    fog: false,
    toneMapped: false
  });
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * Math.PI * 2 + random() * .2;
    const radius = 78 + random() * 17;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const length = 6 + random() * 11;
    const start = new THREE.Vector3(x, 17 + random() * 9, z).addScaledVector(tangent, -length * .5);
    const middle = start.clone().addScaledVector(tangent, length * .54).add(new THREE.Vector3(0, .25 + random() * .35, 0));
    const end = start.clone().addScaledVector(tangent, length).add(new THREE.Vector3(0, .04, -.25));
    const curve = new THREE.CatmullRomCurve3([start, middle, end]);
    const wisp = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, .018 + random() * .018, 4, false),
      wispMaterial
    );
    wisp.name = "BNC / Painted Sky Stroke";
    cirrus.add(wisp);
  }
  scene.add(cirrus);

  const ridges = new THREE.Group();
  ridges.name = "BNC / Distant Pastel Atmosphere";
  const hazeRing = new THREE.Mesh(
    new THREE.TorusGeometry(80, .2, 5, 160),
    new THREE.MeshBasicMaterial({
      color: 0xc5d9b8,
      transparent: true,
      opacity: .11,
      depthWrite: false,
      fog: false,
      toneMapped: false
    })
  );
  hazeRing.rotation.x = Math.PI * .5;
  hazeRing.position.y = 10;
  ridges.add(hazeRing);
  scene.add(ridges);

  return {
    sky, clouds, sunGlow, sunDisc, cirrus, ridges,
    update(time, reducedMotion = false) {
      const t = reducedMotion ? 0 : time;
      clouds.forEach(cloud => {
        const angle = cloud.userData.baseAngle + t * cloud.userData.drift;
        cloud.position.set(
          Math.cos(angle) * cloud.userData.baseRadius,
          cloud.userData.baseY + Math.sin(t * .24 + cloud.userData.phase) * cloud.userData.verticalDrift,
          Math.sin(angle) * cloud.userData.baseRadius
        );
        cloud.rotation.y = angle + Math.PI * .5;
      });
      sunGlow.material.opacity = reducedMotion ? .46 : .44 + Math.sin(t * .12) * .025;
      hazeRing.rotation.z = reducedMotion ? 0 : Math.sin(t * .035) * .018;
    }
  };
}

function createSoilTexture(THREE, random) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  canvas.width = canvas.height = bumpCanvas.width = bumpCanvas.height = size;
  const ctx = canvas.getContext("2d");
  const bump = bumpCanvas.getContext("2d");

  ctx.fillStyle = "#49321f";
  ctx.fillRect(0, 0, size, size);
  bump.fillStyle = "#777777";
  bump.fillRect(0, 0, size, size);

  const base = ctx.createLinearGradient(0, 0, size, size);
  base.addColorStop(0, "rgba(130,88,47,.38)");
  base.addColorStop(.43, "rgba(62,43,28,.12)");
  base.addColorStop(1, "rgba(18,15,11,.48)");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 62000; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = .35 + random() * 3.15;
    const warm = random() > .53;
    const alpha = .05 + random() * .26;
    const shade = Math.round(76 + random() * 145);
    ctx.fillStyle = warm
      ? "rgba(177,130,74," + alpha + ")"
      : "rgba(8,8,7," + alpha + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, radius * (1.15 + random() * 1.5), radius * .62, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    bump.fillStyle = "rgba(" + shade + "," + shade + "," + shade + "," + (.14 + alpha * .6) + ")";
    bump.beginPath();
    bump.ellipse(x, y, radius * (1.15 + random() * 1.5), radius * .62, 0, 0, Math.PI * 2);
    bump.fill();
  }

  for (let i = 0; i < 980; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 2 + random() * 21;
    const curve = (random() - .5) * 7;
    ctx.strokeStyle = random() > .5 ? "rgba(205,161,103,.18)" : "rgba(8,8,6,.21)";
    ctx.lineWidth = .45 + random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + curve, y + length * .5, x + curve * .6, y + length);
    ctx.stroke();

    const gray = Math.round(74 + random() * 120);
    bump.strokeStyle = "rgba(" + gray + "," + gray + "," + gray + ",.24)";
    bump.lineWidth = .45 + random() * 1.05;
    bump.beginPath();
    bump.moveTo(x, y);
    bump.quadraticCurveTo(x + curve, y + length * .5, x + curve * .6, y + length);
    bump.stroke();
  }

  const colorTexture = new THREE.CanvasTexture(canvas);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  colorTexture.wrapS = THREE.RepeatWrapping;
  colorTexture.wrapT = THREE.RepeatWrapping;
  colorTexture.anisotropy = 8;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.colorSpace = THREE.NoColorSpace;
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.RepeatWrapping;
  bumpTexture.anisotropy = 8;
  return { color: colorTexture, bump: bumpTexture };
}

function createGroundGeometry(THREE, random) {
  const size = 180, divisions = 144;
  const positions = [], uvs = [], indices = [];
  for (let row = 0; row <= divisions; row++) {
    const z = size * .5 - size * row / divisions;
    for (let col = 0; col <= divisions; col++) {
      const x = -size * .5 + size * col / divisions;
      const wave = Math.sin(x * .19) * .025 + Math.cos(z * .16) * .034 +
        Math.sin((x + z) * .067) * .045 + (random() - .5) * .004;
      positions.push(x, z, wave);
      uvs.push(col / divisions * 24, row / divisions * 24);
    }
  }
  for (let row = 0; row < divisions; row++) {
    for (let col = 0; col < divisions; col++) {
      const x = -size * .5 + size * (col + .5) / divisions;
      const z = -size * .5 + size * (row + .5) / divisions;
      if (Math.hypot(x, z) < 2.72) continue;
      const a = row * (divisions + 1) + col;
      const b = a + divisions + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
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

function createSoilSlice(THREE, random, textures) {
  const shape = new THREE.Shape();
  shape.moveTo(-5.1, -.02);
  shape.bezierCurveTo(-4.1, -.14, -3.4, .035, -2.3, -.055);
  shape.bezierCurveTo(-1.4, -.14, -.4, .02, .65, -.055);
  shape.bezierCurveTo(1.6, -.13, 2.65, .06, 3.55, -.045);
  shape.bezierCurveTo(4.25, -.11, 4.8, -.025, 5.1, -.08);
  shape.lineTo(5.15, -4.65);
  shape.bezierCurveTo(2.4, -4.9, -1.7, -4.78, -5.15, -4.58);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: .48, bevelEnabled: true, bevelSegments: 3, steps: 1,
    bevelSize: .055, bevelThickness: .075, curveSegments: 18
  });
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: 0x99734a, map: textures.color, bumpMap: textures.bump, bumpScale: .16,
    roughness: .99, metalness: 0, side: THREE.DoubleSide
  });
  const wall = new THREE.Group();
  wall.name = "BNC / Soil Profile";
  const slab = new THREE.Mesh(geometry, material);
  slab.position.z = -.12;
  slab.castShadow = true;
  slab.receiveShadow = true;
  wall.add(slab);

  const stratumColors = [0x9e7b4f, 0x251b12, 0x9a7044, 0x1b1711, 0x80603b, 0x211910, 0x775737];
  for (let layer = 0; layer < 12; layer++) {
    const y = -.48 - layer * .315 - random() * .09;
    const points = [];
    for (let i = 0; i <= 34; i++) {
      const x = -4.9 + 9.8 * i / 34;
      const wave = Math.sin(x * (1.05 + layer * .06) + layer) * (.025 + layer * .002) +
        Math.sin(x * 3.1 + layer * 1.7) * .012;
      points.push(new THREE.Vector3(x, y + wave, .405));
    }
    wall.add(new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, .006 + random() * .009, 5, false),
      new THREE.MeshStandardMaterial({
        color: stratumColors[layer % stratumColors.length], roughness: 1,
        transparent: true, opacity: .2 + random() * .2
      })
    ));
  }

  const pebbleGeometry = new THREE.IcosahedronGeometry(1, 1);
  const pebbleMaterial = new THREE.MeshStandardMaterial({ color: 0x87765e, roughness: .94 });
  const pebbles = new THREE.InstancedMesh(pebbleGeometry, pebbleMaterial, 210);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  for (let i = 0; i < pebbles.count; i++) {
    const x = (random() - .5) * 9.7;
    const y = -.24 - random() * 4.22;
    const z = .43 + random() * .025;
    const scale = .012 + Math.pow(random(), 2.2) * .09;
    dummy.position.set(x, y, z);
    dummy.rotation.set(random() * 2.4, random() * Math.PI, random() * 2.4);
    dummy.scale.set(scale * (1.1 + random()), scale * .62, scale * .7);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    tint.setHSL(.085 + random() * .045, .11 + random() * .16, .3 + random() * .3);
    pebbles.setColorAt(i, tint);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  wall.add(pebbles);

  const pockets = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const pocket = new THREE.Mesh(
      new THREE.SphereGeometry(.2 + random() * .35, 12, 8),
      new THREE.MeshStandardMaterial({
        color: random() > .5 ? 0x261d14 : 0x694a2d,
        roughness: 1, transparent: true, opacity: .38
      })
    );
    pocket.position.set((random() - .5) * 8.6, -.35 - random() * 4, .38);
    pocket.scale.set(1.4 + random(), .25 + random() * .3, .1);
    pockets.add(pocket);
  }
  wall.add(pockets);
  wall.position.set(0, 0, -2.55);
  return wall;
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
    const shape = new THREE.Shape();
    shape.moveTo(plot.points[0][0], plot.points[0][1]);
    for (let i = 1; i < plot.points.length; i++) {
      shape.lineTo(plot.points[i][0], plot.points[i][1]);
    }
    shape.closePath();
    const patchGeometry = new THREE.ShapeGeometry(shape, 12);
    const patchPositions = patchGeometry.attributes.position;
    for (let i = 0; i < patchPositions.count; i++) {
      const px = patchPositions.getX(i);
      const pz = patchPositions.getY(i);
      patchPositions.setXYZ(i, px, planetHeight(px, pz, .085), pz);
    }
    patchGeometry.computeVertexNormals();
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

  const slice = new THREE.Group();
  slice.name = "BNC / Hidden Soil Profile (not in primary planet view)";
  const clods = new THREE.Group();
  clods.name = "BNC / Planet Ground Details";

  return {
    ground, outline, surface, slice, clods,
    update(progress) {
      surface.rotation.y = Math.sin(progress * Math.PI * 2) * .0012;
    }
  };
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

function createRootSystem(THREE, group, random) {
  const materials = [0x9d8053,0xc0a16c,0x876a43,0xd0b17a].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: .94, metalness: 0, transparent: true, opacity: .92 })
  );
  const tapRootPoints = [
    new THREE.Vector3(0,-.03,0), new THREE.Vector3(.015,-.44,.025),
    new THREE.Vector3(-.02,-1.05,.015), new THREE.Vector3(.045,-1.72,-.025),
    new THREE.Vector3(-.04,-2.3,.015)
  ];
  const tapRoot = new THREE.Mesh(
    createTaperedTube(THREE, new THREE.CatmullRomCurve3(tapRootPoints), .055, .006, 70, 10),
    materials[1]
  );
  tapRoot.castShadow = true;
  group.add(tapRoot);

  for (let i = 0; i < 18; i++) {
    const angle = i / 18 * Math.PI * 2 + (random() - .5) * .38;
    const length = .72 + random() * 1.18;
    const depth = .5 + random() * 1.05;
    const startY = -.17 - random() * .32;
    const bend = (random() - .5) * .42;
    const points = [
      new THREE.Vector3(0,startY,0),
      new THREE.Vector3(Math.cos(angle)*length*.26,startY-depth*.28,Math.sin(angle)*length*.26),
      new THREE.Vector3(Math.cos(angle+bend)*length*.66,startY-depth*.67,Math.sin(angle+bend)*length*.66),
      new THREE.Vector3(Math.cos(angle+bend*1.7)*length,startY-depth,Math.sin(angle+bend*1.7)*length)
    ];
    const curve = new THREE.CatmullRomCurve3(points);
    group.add(new THREE.Mesh(
      createTaperedTube(THREE, curve, .027 + random() * .012, .0028, 44, 7),
      materials[Math.floor(random() * materials.length)]
    ));
    for (let branch = 0; branch < 4; branch++) {
      const t = .27 + branch * .14 + random() * .035;
      const origin = curve.getPointAt(t);
      const side = random() > .5 ? 1 : -1;
      const branchAngle = angle + side * (.42 + random() * .72);
      const branchLength = .28 + random() * .53;
      const end = origin.clone().add(new THREE.Vector3(
        Math.cos(branchAngle)*branchLength, -.18-random()*.4, Math.sin(branchAngle)*branchLength
      ));
      const branchCurve = new THREE.CatmullRomCurve3([
        origin, origin.clone().lerp(end,.44).add(new THREE.Vector3(0,-.04,0)), end
      ]);
      group.add(new THREE.Mesh(
        createTaperedTube(THREE, branchCurve, .008 + random() * .004, .0009, 18, 5),
        materials[Math.floor(random() * materials.length)]
      ));
    }
  }

  const hairMaterial = new THREE.MeshStandardMaterial({
    color: 0xc5a878, roughness: 1, transparent: true, opacity: .57
  });
  for (let i = 0; i < 82; i++) {
    const angle = random() * Math.PI * 2;
    const radius = .22 + random() * 1.18;
    const y = -.2 - random() * 1.35;
    const start = new THREE.Vector3(Math.cos(angle)*radius*.55,y,Math.sin(angle)*radius*.55);
    const end = start.clone().add(new THREE.Vector3(
      Math.cos(angle+(random()-.5)*.7)*(.11+random()*.25),
      -.13-random()*.31,
      Math.sin(angle+(random()-.5)*.7)*(.11+random()*.25)
    ));
    const curve = new THREE.CatmullRomCurve3([
      start, start.clone().lerp(end,.55).add(new THREE.Vector3(0,-.035,0)), end
    ]);
    group.add(new THREE.Mesh(createTaperedTube(THREE, curve, .0027, .00025, 10, 4), hairMaterial));
  }

  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(.105, 22, 16),
    new THREE.MeshStandardMaterial({ color: 0xa18759, roughness: .95 })
  );
  crown.position.set(0, -.085, 0);
  crown.scale.set(1.08, .68, 1.08);
  group.add(crown);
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
    bloomCount,
    update(time, reducedMotion = false) {
      const t = reducedMotion ? 0 : time;
      if (!reducedMotion) {
        for (let i = 0; i < leafIndex; i++) {
          const offset = i * 12;
          const phase = leafBase[offset + 10];
          const strength = leafBase[offset + 11];
          const sway = smoothWind(t * (.88 + strength * .24) + phase) * .072 * strength;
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
      }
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
