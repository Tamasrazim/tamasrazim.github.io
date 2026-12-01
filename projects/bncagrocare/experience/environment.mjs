/* BNC FIELD ENVIRONMENT — deterministic procedural sky, vegetation and soil. */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function createAtmosphere(THREE, scene, random) {
  const sunDirection = new THREE.Vector3(-.33, .2, -.92).normalize();
  const uniforms = { uSunDirection: { value: sunDirection }, uTime: { value: 0 } };
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
    vertexShader: [
      "varying vec3 vSkyDirection;",
      "void main() {",
      "  vSkyDirection = normalize(position);",
      "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uSunDirection;",
      "uniform float uTime;",
      "varying vec3 vSkyDirection;",
      "void main() {",
      "  vec3 direction = normalize(vSkyDirection);",
      "  float height = clamp(direction.y * 0.5 + 0.5, 0.0, 1.0);",
      "  vec3 horizon = vec3(0.17, 0.155, 0.105);",
      "  vec3 upper = vec3(0.012, 0.021, 0.016);",
      "  vec3 middle = vec3(0.055, 0.082, 0.061);",
      "  vec3 sky = mix(horizon, middle, smoothstep(0.0, 0.36, height));",
      "  sky = mix(sky, upper, smoothstep(0.04, 0.9, height) * 0.88);",
      "  float warmBand = exp(-abs(direction.y - 0.105) * 8.0);",
      "  sky += vec3(0.19, 0.12, 0.045) * warmBand;",
      "  float sunDot = max(dot(direction, normalize(uSunDirection)), 0.0);",
      "  sky += vec3(0.34, 0.22, 0.09) * pow(sunDot, 9.0) * 0.42;",
      "  sky += vec3(0.92, 0.69, 0.34) * pow(sunDot, 54.0) * 0.88;",
      "  sky += vec3(0.045, 0.037, 0.019) * exp(-abs(direction.y - 0.015) * 15.0);",
      "  gl_FragColor = vec4(sky, 1.0);",
      "}"
    ].join("\n")
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 64, 40), skyMaterial);
  sky.name = "BNC / Procedural Sky Dome";
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  scene.add(sky);

  const sunCanvas = document.createElement("canvas");
  sunCanvas.width = sunCanvas.height = 256;
  const sunContext = sunCanvas.getContext("2d");
  const sunGradient = sunContext.createRadialGradient(128, 128, 2, 128, 128, 126);
  sunGradient.addColorStop(0, "rgba(255,231,176,.98)");
  sunGradient.addColorStop(.08, "rgba(255,215,145,.88)");
  sunGradient.addColorStop(.23, "rgba(250,192,111,.35)");
  sunGradient.addColorStop(.52, "rgba(229,172,91,.12)");
  sunGradient.addColorStop(1, "rgba(214,165,91,0)");
  sunContext.fillStyle = sunGradient;
  sunContext.fillRect(0, 0, 256, 256);
  const sunTexture = new THREE.CanvasTexture(sunCanvas);
  sunTexture.colorSpace = THREE.SRGBColorSpace;

  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture, color: 0xffdf9c, transparent: true, opacity: .8,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  }));
  sunGlow.position.set(-13.5, 7.8, -38);
  sunGlow.scale.set(18, 18, 1);
  sunGlow.name = "BNC / Sun Halo";
  scene.add(sunGlow);

  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(.62, 32, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe4ac, fog: false })
  );
  sunCore.position.set(-13.5, 7.8, -37.6);
  sunCore.scale.set(1, 1, .38);
  sunCore.name = "BNC / Solar Disc";
  scene.add(sunCore);

  const cloudGeometry = new THREE.SphereGeometry(1, 24, 16);
  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xe6e0cf, roughness: 1, metalness: 0, transparent: true,
    opacity: .37, depthWrite: false
  });
  const cloudUnderMaterial = new THREE.MeshBasicMaterial({
    color: 0xa99c7d, transparent: true, opacity: .11, depthWrite: false, fog: false
  });
  const clouds = [];
  for (let bank = 0; bank < 11; bank++) {
    const cloud = new THREE.Group();
    const width = 3.2 + random() * 5.6;
    const puffCount = 11 + Math.floor(random() * 11);
    const puffs = new THREE.InstancedMesh(cloudGeometry, cloudMaterial, puffCount);
    const under = new THREE.Mesh(cloudGeometry, cloudUnderMaterial);
    under.scale.set(width * .62, .28 + random() * .24, .54 + random() * .36);
    under.position.y = -.27;
    cloud.add(under);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < puffCount; i++) {
      const t = i / Math.max(1, puffCount - 1);
      const lateral = (t - .5) * width * 1.25 + (random() - .5) * .7;
      const height = (random() - .45) * .72;
      const depth = (random() - .5) * .8;
      const size = .42 + random() * .72;
      dummy.position.set(lateral, height, depth);
      dummy.rotation.set(random() * .4, random() * Math.PI, random() * .4);
      dummy.scale.set(size * 1.12, size * (.52 + random() * .25), size * (.65 + random() * .35));
      dummy.updateMatrix();
      puffs.setMatrixAt(i, dummy.matrix);
    }
    puffs.instanceMatrix.needsUpdate = true;
    cloud.add(puffs);
    cloud.position.set((random() - .5) * 58, 7.1 + random() * 5.1, -19 - random() * 25);
    cloud.scale.set(.8 + random() * .72, .8 + random() * .35, .8 + random() * .8);
    cloud.userData.phase = random() * Math.PI * 2;
    cloud.userData.baseX = cloud.position.x;
    cloud.userData.baseY = cloud.position.y;
    cloud.name = "BNC / Cloud Bank " + String(bank + 1).padStart(2, "0");
    clouds.push(cloud);
    scene.add(cloud);
  }

  const horizonHaze = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture, color: 0x9f895c, transparent: true, opacity: .12,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  }));
  horizonHaze.position.set(0, 1.7, -39);
  horizonHaze.scale.set(68, 16, 1);
  scene.add(horizonHaze);

  const ridges = new THREE.Group();
  ridges.name = "BNC / Distant Field Ridges";
  const ridgeColors = [0x252b1b, 0x1a2116, 0x11170f];
  const ridgeZ = [-38, -33, -29];
  for (let layer = 0; layer < 3; layer++) {
    const shape = new THREE.Shape();
    const startY = -8.5 + layer * .25;
    shape.moveTo(-100, -15);
    shape.lineTo(-100, startY + 6);
    for (let i = 0; i <= 80; i++) {
      const x = -100 + i * 2.5;
      const wave = Math.sin(x * (.026 + layer * .004) + layer * 2.2) * (.55 + layer * .16) +
        Math.sin(x * .083 + layer * 1.5) * .22 + Math.cos(x * .014 + layer) * .4;
      shape.lineTo(x, startY + wave);
    }
    shape.lineTo(100, -15);
    shape.closePath();
    const ridge = new THREE.Mesh(new THREE.ShapeGeometry(shape, 2), new THREE.MeshBasicMaterial({
      color: ridgeColors[layer], transparent: true, opacity: .82 + layer * .05,
      depthWrite: true, side: THREE.DoubleSide, fog: true
    }));
    ridge.position.z = ridgeZ[layer];
    ridge.renderOrder = -layer - 2;
    ridges.add(ridge);
  }
  scene.add(ridges);

  return {
    sky, clouds, sunGlow,
    update(time, reducedMotion = false) {
      const t = reducedMotion ? 0 : time;
      skyMaterial.uniforms.uTime.value = t;
      clouds.forEach(cloud => {
        const phase = cloud.userData.phase;
        cloud.position.x = cloud.userData.baseX + Math.sin(t * .026 + phase) * 1.2;
        cloud.position.y = cloud.userData.baseY + Math.sin(t * .06 + phase) * .12;
      });
      sunGlow.material.opacity = .76 + Math.sin(t * .12) * .035;
    }
  };
}

function createSoilTexture(THREE, random) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 768;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#49321f";
  ctx.fillRect(0, 0, 768, 768);
  const base = ctx.createLinearGradient(0, 0, 768, 768);
  base.addColorStop(0, "rgba(117,78,43,.30)");
  base.addColorStop(.45, "rgba(41,29,19,.06)");
  base.addColorStop(1, "rgba(13,12,9,.42)");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 768, 768);

  for (let i = 0; i < 39000; i++) {
    const x = random() * 768, y = random() * 768;
    const radius = .35 + random() * 2.4;
    const alpha = .045 + random() * .23;
    ctx.fillStyle = random() > .52
      ? "rgba(177,130,74," + alpha + ")"
      : "rgba(8,8,7," + alpha + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, radius * (1.4 + random()), radius * .62, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 440; i++) {
    const x = random() * 768, y = random() * 768;
    const length = 2 + random() * 16;
    ctx.strokeStyle = random() > .5 ? "rgba(190,151,97,.16)" : "rgba(8,8,6,.18)";
    ctx.lineWidth = .45 + random() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (random() - .5) * 5, y + length * .5, x + (random() - .5) * 7, y + length);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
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
      if (Math.hypot(x, z) < 4.12) continue;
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

function createSoilSlice(THREE, random, texture) {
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
    color: 0x99734a, map: texture, bumpMap: texture, bumpScale: .095,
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
  const texture = createSoilTexture(THREE, random);
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x3e4930, roughness: .98, metalness: 0, side: THREE.DoubleSide
  });
  const ground = new THREE.Mesh(createGroundGeometry(THREE, random), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.045;
  ground.receiveShadow = true;
  ground.name = "BNC / Undulating Field Ground";

  const surfaceMaterial = new THREE.MeshStandardMaterial({
    color: 0x9b744c, map: texture, bumpMap: texture, bumpScale: .12,
    roughness: 1, metalness: 0, transparent: true, opacity: .98, depthWrite: false
  });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(4.12, 128), surfaceMaterial);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = -.034;
  surface.receiveShadow = true;
  surface.name = "BNC / Topsoil Surface";
  const slice = createSoilSlice(THREE, random, texture);

  return {
    ground, surface, slice, soilTexture: texture,
    update(progress) {
      const reveal = smooth(.68, .91, progress);
      surfaceMaterial.opacity = lerp(.98, .015, reveal);
    }
  };
}

export function createGrassGeometry(THREE, random) {
  const positions = [], uvs = [], colors = [], indices = [];
  const bladeCount = 7, rows = 9, cols = 2;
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
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: .83, metalness: 0, side: THREE.DoubleSide, vertexColors: true
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uFieldTime = { value: 0 };
    shader.vertexShader = "uniform float uFieldTime;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", [
      "#include <begin_vertex>",
      "#ifdef USE_INSTANCING",
      "float bncPhase = instanceMatrix[3].x * 0.19 + instanceMatrix[3].z * 0.17;",
      "float bncSway = sin(uFieldTime * 1.05 + bncPhase) * 0.18 + sin(uFieldTime * 0.53 + bncPhase * 1.7) * 0.085;",
      "transformed.x += bncSway * uv.y * uv.y;",
      "transformed.z += cos(uFieldTime * 0.82 + bncPhase) * 0.045 * uv.y * uv.y;",
      "#endif"
    ].join("\n"));
    material.userData.shader = shader;
  };
  material.customProgramCacheKey = () => "bnc-natural-grass-clumps-v3";

  const near = new THREE.InstancedMesh(geometry, material, 25500);
  const far = new THREE.InstancedMesh(geometry, material, 15500);
  near.name = "BNC / Foreground Grass Clumps";
  far.name = "BNC / Distant Grass Clumps";
  near.castShadow = true;
  near.receiveShadow = true;
  far.castShadow = false;
  far.receiveShadow = true;
  const dummy = new THREE.Object3D(), tint = new THREE.Color();

  function populate(mesh, isFar) {
    let placed = 0, attempts = 0;
    while (placed < mesh.count && attempts < mesh.count * 3) {
      attempts++;
      const x = (random() - .5) * (isFar ? 84 : 61);
      const z = (random() - .5) * (isFar ? 84 : 70);
      const distance = Math.hypot(x, z);
      if (distance < 4.18 || distance > (isFar ? 58 : 38)) continue;
      const rowBias = clamp((z + 35) / 70, 0, 1);
      const scale = isFar ? .4 + random() * .85 : .72 + random() * 1.85;
      dummy.position.set(x, -.018 + Math.sin(x * .19) * .025 + Math.cos(z * .16) * .03, z);
      dummy.rotation.set((random() - .5) * .09, random() * Math.PI * 2, (random() - .5) * .08);
      dummy.scale.set(.76 + random() * .62, scale * (1 - rowBias * .2), .76 + random() * .62);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      tint.setHSL(.17 + random() * .055, .28 + random() * .26,
        isFar ? .25 + random() * .12 : .3 + random() * .22);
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
  group.name = "BNC / Procedural Crop Seedling";
  group.userData.leaves = [];
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,-.02,0), new THREE.Vector3(.022,.48,-.015),
    new THREE.Vector3(-.028,1.04,0), new THREE.Vector3(.014,1.62,.014),
    new THREE.Vector3(.105,2.22,0)
  ]);
  const stem = new THREE.Mesh(
    createTaperedTube(THREE, stemCurve, .041, .022, 72, 12),
    new THREE.MeshStandardMaterial({ color: 0x526d36, roughness: .63 })
  );
  stem.castShadow = true;
  group.add(stem);

  const nodeMaterial = new THREE.MeshStandardMaterial({ color: 0x83904b, roughness: .66 });
  for (const y of [.35,.72,1.09,1.45,1.78]) {
    const node = new THREE.Mesh(new THREE.TorusGeometry(.027,.007,8,24), nodeMaterial);
    node.rotation.x = Math.PI / 2;
    node.position.set(.006 + Math.sin(y*1.7)*.02,y,0);
    group.add(node);
  }

  const leaves = [
    {y:.39,length:1.48,width:.255,angle:-.15,z:-.3},
    {y:.67,length:1.76,width:.29,angle:2.76,z:-.18},
    {y:.96,length:1.68,width:.27,angle:.78,z:-.055},
    {y:1.25,length:1.56,width:.245,angle:4.27,z:.13},
    {y:1.53,length:1.31,width:.22,angle:1.77,z:.27},
    {y:1.78,length:1.08,width:.185,angle:5.17,z:.48},
    {y:1.99,length:.79,width:.135,angle:3.45,z:.64}
  ];
  leaves.forEach((spec,index) => {
    const pivot = new THREE.Group();
    pivot.position.set(.004 + Math.sin(spec.y*1.7)*.015,spec.y,0);
    pivot.rotation.y = spec.angle;
    pivot.rotation.z = spec.z;
    pivot.userData.baseZ = spec.z;
    pivot.userData.baseY = spec.angle;
    pivot.userData.phase = random() * Math.PI * 2;
    pivot.userData.windWeight = .7 + random() * .65;
    pivot.add(createLeaf(THREE,spec.length,spec.width,index));
    group.add(pivot);
    group.userData.leaves.push(pivot);
  });

  const sheathMaterial = new THREE.MeshStandardMaterial({ color: 0x627d3c, roughness: .73, side: THREE.DoubleSide });
  for (const y of [.52,.91,1.29,1.62]) {
    const sheath = new THREE.Mesh(new THREE.SphereGeometry(.085,14,10),sheathMaterial);
    sheath.scale.set(.52,1.55,.55);
    sheath.position.set(0,y,0);
    group.add(sheath);
  }
  createRootSystem(THREE,group,random);
  return group;
}

export function createFieldDetails(THREE, parent, random) {
  const group = new THREE.Group();
  group.name = "BNC / Field Floor Details";
  parent.add(group);
  const stoneGeometry = new THREE.IcosahedronGeometry(1,1);
  const stones = new THREE.InstancedMesh(stoneGeometry,new THREE.MeshStandardMaterial({
    color:0x8c8066,roughness:.98,metalness:0
  }),720);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  let placed = 0;
  while (placed < stones.count) {
    const x=(random()-.5)*65,z=(random()-.5)*65,d=Math.hypot(x,z);
    if(d<4.2||d>33)continue;
    const size=.018+Math.pow(random(),2.6)*.105;
    dummy.position.set(x,-.005+Math.sin(x*.19)*.025+Math.cos(z*.16)*.03,z);
    dummy.rotation.set(random()*1.8,random()*Math.PI,random()*1.8);
    dummy.scale.set(size*(1.1+random()),size*.55,size*.86);
    dummy.updateMatrix();
    stones.setMatrixAt(placed,dummy.matrix);
    tint.setHSL(.09+random()*.035,.08+random()*.13,.28+random()*.22);
    stones.setColorAt(placed,tint);
    placed++;
  }
  stones.instanceMatrix.needsUpdate=true;
  if(stones.instanceColor)stones.instanceColor.needsUpdate=true;
  group.add(stones);

  const stems = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(.004,.009,1,5,1),
    new THREE.MeshStandardMaterial({color:0x7d8a4c,roughness:.9}),
    310
  );
  const heads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1,8,6),
    new THREE.MeshStandardMaterial({color:0xc5a764,roughness:.8}),
    310
  );
  const headColors=new THREE.Color(),up=new THREE.Vector3(0,1,0);
  for(let i=0;i<stems.count;i++){
    let x=(random()-.5)*53,z=(random()-.5)*53;
    if(Math.hypot(x,z)<4.8){x=6+random()*25;z=6+random()*25;}
    const height=.19+random()*.46;
    const lean=new THREE.Vector3((random()-.5)*.23,height,(random()-.5)*.23);
    dummy.position.set(x,-.02,z).add(lean.clone().multiplyScalar(.5));
    dummy.quaternion.setFromUnitVectors(up,lean.clone().normalize());
    dummy.scale.set(1,lean.length(),1);
    dummy.updateMatrix();
    stems.setMatrixAt(i,dummy.matrix);
    const top=new THREE.Vector3(x,-.02,z).add(lean);
    const size=.018+random()*.025;
    dummy.position.copy(top);
    dummy.quaternion.identity();
    dummy.scale.set(size*1.4,size,size*1.4);
    dummy.updateMatrix();
    heads.setMatrixAt(i,dummy.matrix);
    headColors.setHSL(.105+random()*.04,.25+random()*.25,.43+random()*.2);
    heads.setColorAt(i,headColors);
  }
  stems.instanceMatrix.needsUpdate=true;
  heads.instanceMatrix.needsUpdate=true;
  if(heads.instanceColor)heads.instanceColor.needsUpdate=true;
  group.add(stems,heads);

  return {
    group,
    update(time,reducedMotion=false){
      const t=reducedMotion?0:time;
      group.rotation.y=Math.sin(t*.05)*.0018;
      stems.position.y=0;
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
