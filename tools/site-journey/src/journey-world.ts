import * as THREE from "three";

export interface JourneyWorld {
  render(timeSeconds: number, progress: number, pointerX: number, pointerY: number, reducedMotion: boolean): void;
  resize(): void;
  dispose(): void;
}

interface PlanetSystem {
  orbitPivot: THREE.Group;
  planetFrame: THREE.Group;
  moonOrbit: THREE.Group;
  semiMajorAxis: number;
  eccentricity: number;
  meanMotion: number;
  phase: number;
  spin: number;
  moonRate: number;
}

interface PointField {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  material: THREE.ShaderMaterial;
}

const GALAXY_RADIUS = 205;
const ARM_COUNT = 4;
const WHITE = 0xe4e6eb;
const DARK = 0x030409;

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function gaussian(random: () => number): number {
  const u = Math.max(0.000001, random());
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function makePointField(
  positions: Float32Array,
  colors: Float32Array,
  sizes: Float32Array,
  phases: Float32Array
): PointField {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.computeBoundingSphere();

  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: [
      "uniform float uTime;",
      "attribute float aSize;",
      "attribute float aPhase;",
      "varying vec3 vColor;",
      "varying float vTwinkle;",
      "void main() {",
      "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);",
      "  gl_Position = projectionMatrix * mvPosition;",
      "  float depth = max(1.0, -mvPosition.z);",
      "  gl_PointSize = clamp(aSize * (260.0 / depth), 1.0, 8.0);",
      "  vColor = color;",
      "  vTwinkle = 0.72 + 0.28 * sin(uTime * 1.45 + aPhase);",
      "}"
    ].join("\n"),
    fragmentShader: [
      "varying vec3 vColor;",
      "varying float vTwinkle;",
      "void main() {",
      "  vec2 centered = gl_PointCoord - vec2(0.5);",
      "  float radius = length(centered);",
      "  float core = 1.0 - smoothstep(0.04, 0.5, radius);",
      "  float halo = 1.0 - smoothstep(0.12, 0.5, radius);",
      "  float alpha = core * 0.86 + halo * 0.14;",
      "  gl_FragColor = vec4(vColor * vTwinkle, alpha * vTwinkle);",
      "}"
    ].join("\n")
  });

  return { points: new THREE.Points(geometry, material), material };
}

function buildSpiralGalaxy(count: number): PointField {
  const random = seededRandom(731921);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const armTints = [
    new THREE.Color(0xdfe5ef),
    new THREE.Color(0xb7c0d1),
    new THREE.Color(0xd2d0cb),
    new THREE.Color(0x8e9aaf)
  ];

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    const coreStar = random() < 0.19;
    const radius = coreStar
      ? Math.sqrt(random()) * 48
      : 7 + Math.pow(random(), 0.84) * GALAXY_RADIUS;
    const arm = Math.floor(random() * ARM_COUNT);
    const winding = Math.log(Math.max(1, radius) / 7) / Math.tan(0.245);
    const scatter = gaussian(random) * (0.1 + radius * 0.0015);
    const angle = arm * (Math.PI * 2 / ARM_COUNT) + winding + scatter;
    const finalRadius = Math.max(1, radius + gaussian(random) * (0.5 + radius * 0.018));

    positions[offset] = Math.cos(angle) * finalRadius;
    positions[offset + 1] = gaussian(random) * (0.45 + radius * 0.009);
    positions[offset + 2] = Math.sin(angle) * finalRadius;

    const tint = armTints[arm];
    const brightness = 0.42 + random() * 0.58;
    colors[offset] = tint.r * brightness;
    colors[offset + 1] = tint.g * brightness;
    colors[offset + 2] = tint.b * brightness;
    sizes[index] = coreStar ? 1.6 + random() * 2.2 : 0.65 + random() * 1.75;
    phases[index] = random() * Math.PI * 2;
  }

  return makePointField(positions, colors, sizes, phases);
}

function buildDeepStarfield(count: number): PointField {
  const random = seededRandom(115009);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    const azimuth = random() * Math.PI * 2;
    const cosine = random() * 2 - 1;
    const sine = Math.sqrt(1 - cosine * cosine);
    const radius = 285 + random() * 250;

    positions[offset] = radius * sine * Math.cos(azimuth);
    positions[offset + 1] = radius * cosine;
    positions[offset + 2] = radius * sine * Math.sin(azimuth);

    const brightness = 0.34 + random() * 0.66;
    const cool = random() < 0.18;
    colors[offset] = brightness * (cool ? 0.66 : 0.94);
    colors[offset + 1] = brightness * (cool ? 0.76 : 0.95);
    colors[offset + 2] = brightness;
    sizes[index] = 0.4 + random() * 1.2;
    phases[index] = random() * Math.PI * 2;
  }

  return makePointField(positions, colors, sizes, phases);
}

function makeNebulaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context unavailable for nebula texture.");

  const gradient = context.createRadialGradient(128, 128, 2, 128, 128, 128);
  gradient.addColorStop(0, "rgba(222,228,242,0.25)");
  gradient.addColorStop(0.22, "rgba(144,158,184,0.16)");
  gradient.addColorStop(0.55, "rgba(80,91,118,0.07)");
  gradient.addColorStop(1, "rgba(30,34,48,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function buildPlanetTexture(seed: number): THREE.CanvasTexture {
  const random = seededRandom(seed);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context unavailable for planet texture.");

  const image = context.createImageData(canvas.width, canvas.height);
  const offsets = Array.from({ length: 7 }, () => random() * Math.PI * 2);

  for (let y = 0; y < canvas.height; y += 1) {
    const v = y / canvas.height;
    for (let x = 0; x < canvas.width; x += 1) {
      const u = x / canvas.width;
      const broad = Math.sin(u * 29 + Math.sin(v * 12 + offsets[0]) * 1.7 + offsets[1]);
      const detail = Math.sin(u * 93 + Math.sin(v * 37 + offsets[2]) * 1.1 + offsets[3]);
      const fine = Math.sin(u * 211 + v * 141 + offsets[4]);
      const ridges = Math.sin(u * 14 + v * 31 + Math.sin(u * 9 + offsets[5]) * 2);
      const noise = random() * 0.22;
      const value = Math.max(0, Math.min(1, 0.47 + broad * 0.16 + detail * 0.095 + fine * 0.04 + ridges * 0.11 + noise));
      const brightness = Math.floor(45 + value * 150);
      const pixel = (y * canvas.width + x) * 4;
      image.data[pixel] = brightness * 0.91;
      image.data[pixel + 1] = brightness * 0.95;
      image.data[pixel + 2] = brightness;
      image.data[pixel + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createFlightPath(): THREE.CatmullRomCurve3 {
  const points: THREE.Vector3[] = [];
  for (let index = 0; index <= 120; index += 1) {
    const progress = index / 120;
    const angle = -Math.PI * 0.5 + progress * Math.PI * 4.15;
    const radius = 190 - progress * 171;
    const elevation = Math.sin(progress * Math.PI * 4) * 14 + Math.sin(progress * Math.PI * 2) * 5;
    points.push(new THREE.Vector3(
      Math.cos(angle) * radius,
      elevation,
      Math.sin(angle) * radius
    ));
  }
  return new THREE.CatmullRomCurve3(points, false, "centripetal", 0.45);
}

function buildCore(scene: THREE.Scene): THREE.Group {
  const core = new THREE.Group();
  const horizon = new THREE.Mesh(
    new THREE.SphereGeometry(8.4, 64, 48),
    new THREE.MeshBasicMaterial({ color: 0x000000 })
  );
  core.add(horizon);

  const lensRing = new THREE.Mesh(
    new THREE.TorusGeometry(9.1, 0.19, 10, 160),
    new THREE.MeshBasicMaterial({
      color: 0xe6e8ef,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  lensRing.rotation.x = Math.PI * 0.5;
  core.add(lensRing);

  const disk = new THREE.Group();
  disk.rotation.x = -Math.PI * 0.5;
  core.add(disk);

  disk.add(new THREE.Mesh(
    new THREE.RingGeometry(11.5, 37, 220, 12),
    new THREE.MeshBasicMaterial({
      color: 0xb9c2d3,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  ));

  [13.5, 17, 22, 28, 34].forEach((radius, index) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, index % 2 === 0 ? 0.055 : 0.026, 6, 180),
      new THREE.MeshBasicMaterial({
        color: index % 2 === 0 ? 0xe4e7ee : 0x8e9aaf,
        transparent: true,
        opacity: 0.48 - index * 0.055,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    ring.rotation.x = Math.PI * 0.5;
    disk.add(ring);
  });

  const random = seededRandom(901);
  const particleCount = 1800;
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const sizes = new Float32Array(particleCount);
  const phases = new Float32Array(particleCount);

  for (let index = 0; index < particleCount; index += 1) {
    const offset = index * 3;
    const radius = 12 + random() * 26;
    const angle = random() * Math.PI * 2;
    positions[offset] = Math.cos(angle) * radius;
    positions[offset + 1] = (random() - 0.5) * 0.7;
    positions[offset + 2] = Math.sin(angle) * radius;
    const brightness = 0.48 + random() * 0.5;
    colors[offset] = brightness;
    colors[offset + 1] = brightness * 0.98;
    colors[offset + 2] = brightness * 0.94;
    sizes[index] = 0.65 + random() * 1.1;
    phases[index] = random() * Math.PI * 2;
  }

  const diskParticles = makePointField(positions, colors, sizes, phases);
  disk.add(diskParticles.points);
  core.add(disk);
  scene.add(core);
  core.userData.disk = disk;
  core.userData.lensRing = lensRing;
  core.userData.dustMaterial = diskParticles.material;
  return core;
}

function buildSecondaryBlackHole(scene: THREE.Scene, position: THREE.Vector3): THREE.Group {
  const blackHole = new THREE.Group();
  blackHole.position.copy(position);

  const horizon = new THREE.Mesh(
    new THREE.SphereGeometry(3.8, 48, 36),
    new THREE.MeshBasicMaterial({ color: 0x000000 })
  );
  blackHole.add(horizon);

  const lens = new THREE.Mesh(
    new THREE.TorusGeometry(4.15, 0.085, 8, 112),
    new THREE.MeshBasicMaterial({
      color: 0xdce3f0,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  lens.rotation.x = Math.PI * 0.5;
  blackHole.add(lens);

  const disk = new THREE.Group();
  disk.rotation.x = -Math.PI * 0.5;
  const diskMesh = new THREE.Mesh(
    new THREE.RingGeometry(5.2, 13.5, 120, 8),
    new THREE.MeshBasicMaterial({
      color: 0x9caac1,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  disk.add(diskMesh);
  [6.2, 8.1, 10.4, 12.8].forEach((radius, index) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.028, 5, 112),
      new THREE.MeshBasicMaterial({
        color: index % 2 === 0 ? 0xe2e6ef : 0x8492aa,
        transparent: true,
        opacity: 0.36 - index * 0.045,
        depthWrite: false
      })
    );
    ring.rotation.x = Math.PI * 0.5;
    disk.add(ring);
  });
  blackHole.add(disk);
  blackHole.userData.disk = disk;
  blackHole.userData.lens = lens;
  scene.add(blackHole);
  return blackHole;
}

function solveKepler(meanAnomaly: number, eccentricity: number): number {
  let eccentricAnomaly = meanAnomaly;
  for (let iteration = 0; iteration < 7; iteration += 1) {
    const residual = eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly;
    const derivative = 1 - eccentricity * Math.cos(eccentricAnomaly);
    eccentricAnomaly -= residual / Math.max(0.0001, derivative);
  }
  return eccentricAnomaly;
}

function createPlanetSystem(
  scene: THREE.Scene,
  path: THREE.CatmullRomCurve3,
  progress: number,
  index: number
): PlanetSystem {
  const station = path.getPointAt(progress);
  const tangent = path.getTangentAt(progress).normalize();
  const lateral = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
  if (lateral.lengthSq() < 0.001) lateral.set(1, 0, 0);

  const group = new THREE.Group();
  group.position.copy(station)
    .addScaledVector(lateral, index % 2 === 0 ? 18 : -18)
    .add(new THREE.Vector3(0, (index % 3 - 1) * 4, 0));

  const star = new THREE.Mesh(
    new THREE.SphereGeometry(1.6 + (index % 2) * 0.35, 28, 20),
    new THREE.MeshBasicMaterial({ color: index % 2 === 0 ? 0xe9edf5 : 0xb8c3d6 })
  );
  group.add(star);

  const stellarHalo = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.025, 4, 72),
    new THREE.MeshBasicMaterial({
      color: 0xb7c6e0,
      transparent: true,
      opacity: 0.26,
      depthWrite: false
    })
  );
  stellarHalo.rotation.x = Math.PI * 0.5;
  group.add(stellarHalo);

  const orbitPivot = new THREE.Group();
  group.add(orbitPivot);

  const semiMajorAxis = 13 + (index % 3) * 2.2;
  const eccentricity = 0.08 + (index % 4) * 0.035;
  const meanMotion = 0.12 - index * 0.008;
  const phase = index * 1.17;
  const orbitPoints: THREE.Vector3[] = [];
  for (let sample = 0; sample <= 160; sample += 1) {
    const anomaly = (sample / 160) * Math.PI * 2;
    const eccentricAnomaly = solveKepler(anomaly, eccentricity);
    orbitPoints.push(new THREE.Vector3(
      semiMajorAxis * (Math.cos(eccentricAnomaly) - eccentricity),
      0,
      semiMajorAxis * Math.sqrt(1 - eccentricity * eccentricity) * Math.sin(eccentricAnomaly)
    ));
  }
  const orbitGeometry = new THREE.BufferGeometry().setFromPoints(orbitPoints);
  const orbitLine = new THREE.Line(
    orbitGeometry,
    new THREE.LineBasicMaterial({
      color: 0x9aa8bf,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    })
  );
  orbitPivot.add(orbitLine);

  const planetFrame = new THREE.Group();
  orbitPivot.add(planetFrame);
  const radius = 5.2 + (index % 3) * 1.4;
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 64, 48),
    new THREE.MeshStandardMaterial({
      map: buildPlanetTexture(4501 + index * 127),
      roughness: 0.91,
      metalness: 0.06
    })
  );
  planetFrame.add(planet);

  planetFrame.add(new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.025, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0xc3cad8,
      transparent: true,
      opacity: 0.055,
      side: THREE.BackSide,
      depthWrite: false
    })
  ));

  if (index % 2 === 0) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.55, 0.075, 8, 160),
      new THREE.MeshBasicMaterial({
        color: 0xbac3d5,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      })
    );
    ring.rotation.x = 1.08 + index * 0.05;
    ring.rotation.y = 0.24;
    planetFrame.add(ring);
  }

  const moonOrbit = new THREE.Group();
  const moonDistance = radius * 1.95;
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.16, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xc4c8d0, roughness: 0.9, metalness: 0.02 })
  );
  moon.position.set(moonDistance, 0, 0);
  moonOrbit.add(moon);
  planetFrame.add(moonOrbit);

  group.add(new THREE.Mesh(
    new THREE.TorusGeometry(radius * 2.2, 0.018, 4, 160),
    new THREE.MeshBasicMaterial({
      color: WHITE,
      transparent: true,
      opacity: 0.17,
      depthWrite: false
    })
  ));

  scene.add(group);
  return {
    orbitPivot,
    planetFrame,
    moonOrbit,
    semiMajorAxis,
    eccentricity,
    meanMotion,
    phase,
    spin: 0.035 + index * 0.009,
    moonRate: 0.12 + index * 0.025
  };
}

function addNebulae(scene: THREE.Scene): THREE.Sprite[] {
  const texture = makeNebulaTexture();
  const sprites: THREE.Sprite[] = [];
  const positions = [
    new THREE.Vector3(-105, 13, -40),
    new THREE.Vector3(62, -17, 72),
    new THREE.Vector3(25, 20, -118),
    new THREE.Vector3(-155, 7, 30),
    new THREE.Vector3(115, 16, 18)
  ];

  positions.forEach((position, index) => {
    const material = new THREE.SpriteMaterial({
      map: texture,
      color: index % 2 === 0 ? 0xc1cadb : 0x8e9aad,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.copy(position);
    const scale = 72 + index * 12;
    sprite.scale.set(scale * 1.45, scale, 1);
    scene.add(sprite);
    sprites.push(sprite);
  });

  return sprites;
}

export function createJourneyWorld(canvas: HTMLCanvasElement): JourneyWorld | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
      depth: true,
      stencil: false
    });
  } catch (error) {
    console.warn("[Tamasrazim] Three.js galaxy could not initialize WebGL.", error);
    return null;
  }

  renderer.setClearColor(DARK, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.15 : 1.55));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(DARK);
  scene.fog = new THREE.FogExp2(DARK, 0.0007);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1400);
  camera.position.set(0, 0, 210);

  scene.add(new THREE.AmbientLight(0x8790a3, 1.0));
  const keyLight = new THREE.DirectionalLight(0xe2e6ef, 2.0);
  keyLight.position.set(-80, 110, 120);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x8798b5, 360, 240, 2);
  rimLight.position.set(0, 16, 0);
  scene.add(rimLight);

  const path = createFlightPath();
  const galaxyField = buildSpiralGalaxy(window.innerWidth < 720 ? 14500 : 28500);
  const deepField = buildDeepStarfield(window.innerWidth < 720 ? 4500 : 9000);
  scene.add(galaxyField.points, deepField.points);

  const nebulaSprites = addNebulae(scene);
  const systems: PlanetSystem[] = [];
  for (let index = 0; index < 6; index += 1) {
    systems.push(createPlanetSystem(scene, path, index / 6, index));
  }
  const secondaryProgress = 4 / 6;
  const secondaryPathPoint = path.getPointAt(secondaryProgress);
  const secondaryTangent = path.getTangentAt(secondaryProgress).normalize();
  const secondaryLateral = new THREE.Vector3(secondaryTangent.z, 0, -secondaryTangent.x).normalize();
  const secondaryBlackHole = buildSecondaryBlackHole(
    scene,
    secondaryPathPoint.clone().addScaledVector(secondaryLateral, -18).add(new THREE.Vector3(0, 5, 0))
  );
  const core = buildCore(scene);

  const pathPositions: THREE.Vector3[] = [];
  for (let index = 0; index <= 360; index += 1) pathPositions.push(path.getPointAt(index / 360));
  const pathGeometry = new THREE.BufferGeometry().setFromPoints(pathPositions);
  const pathLine = new THREE.Line(
    pathGeometry,
    new THREE.LineBasicMaterial({
      color: 0x8994a7,
      transparent: true,
      opacity: 0.11,
      depthWrite: false
    })
  );
  scene.add(pathLine);

  let width = Math.max(1, window.innerWidth);
  let height = Math.max(1, window.innerHeight);
  let previousProgress = 0;
  let lastTime = 0;
  let currentFov = 48;

  const resize = (): void => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 720 ? 1.15 : 1.55));
    renderer.setSize(width, height, false);
  };

  const render = (
    timeSeconds: number,
    progress: number,
    pointerX: number,
    pointerY: number,
    reducedMotion: boolean
  ): void => {
    const deltaTime = lastTime ? Math.max(0.001, Math.min(0.05, timeSeconds - lastTime)) : 1 / 60;
    lastTime = timeSeconds;
    const safeProgress = THREE.MathUtils.clamp(progress, 0, 1);
    const progressSpeed = Math.abs(safeProgress - previousProgress) / deltaTime;
    previousProgress = safeProgress;

    const position = path.getPointAt(safeProgress);
    const tangent = path.getTangentAt(safeProgress).normalize();
    const lateral = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    if (lateral.lengthSq() < 0.001) lateral.set(1, 0, 0);

    camera.position.copy(position)
      .addScaledVector(lateral, pointerX * 2.2)
      .add(new THREE.Vector3(0, pointerY * 1.7, 0));

    const lookTarget = path.getPointAt(Math.min(1, safeProgress + 0.018));
    if (safeProgress > 0.82) {
      const focus = THREE.MathUtils.smoothstep(safeProgress, 0.82, 1);
      lookTarget.lerp(new THREE.Vector3(0, 0, 0), focus * 0.72);
    }
    camera.lookAt(lookTarget);
    const banking = reducedMotion ? 0 : Math.sin(safeProgress * Math.PI * 3.6) * 0.035;
    camera.rotateZ(banking + pointerX * 0.012);

    const desiredFov = reducedMotion ? 48 : 48 - Math.min(12, progressSpeed * 90);
    currentFov += (desiredFov - currentFov) * (reducedMotion ? 1 : 1 - Math.exp(-deltaTime * 5));
    camera.fov = currentFov;
    camera.updateProjectionMatrix();

    if (!reducedMotion) {
      systems.forEach((system) => {
        const meanAnomaly = system.meanMotion * timeSeconds + system.phase;
        const eccentricAnomaly = solveKepler(meanAnomaly, system.eccentricity);
        const x = system.semiMajorAxis * (Math.cos(eccentricAnomaly) - system.eccentricity);
        const z = system.semiMajorAxis * Math.sqrt(1 - system.eccentricity * system.eccentricity) * Math.sin(eccentricAnomaly);
        system.orbitPivot.position.set(x, 0, z);
        system.planetFrame.rotation.y = timeSeconds * system.spin;
        system.moonOrbit.rotation.y = timeSeconds * system.moonRate;
      });
      core.userData.disk.rotation.y = -timeSeconds * 0.16;
      secondaryBlackHole.userData.disk.rotation.y = timeSeconds * 0.22;
      secondaryBlackHole.userData.lens.rotation.z = Math.sin(timeSeconds * 0.17) * 0.04;
      core.userData.lensRing.rotation.z = Math.sin(timeSeconds * 0.12) * 0.025;
      nebulaSprites.forEach((sprite, index) => {
        sprite.material.rotation = Math.sin(timeSeconds * (0.025 + index * 0.004)) * 0.035;
      });
    }

    galaxyField.material.uniforms.uTime.value = timeSeconds;
    deepField.material.uniforms.uTime.value = timeSeconds;
    (core.userData.dustMaterial as THREE.ShaderMaterial).uniforms.uTime.value = timeSeconds;
    renderer.render(scene, camera);
  };

  const dispose = (): void => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    scene.traverse((object) => {
      const renderable = object as THREE.Mesh | THREE.Line | THREE.Points | THREE.Sprite;
      if ("geometry" in renderable && renderable.geometry) geometries.add(renderable.geometry);
      if ("material" in renderable && renderable.material) {
        const current = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
        current.forEach((material) => {
          materials.add(material);
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) textures.add(value);
          }
        });
      }
    });

    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
    renderer.dispose();
  };

  resize();
  return { render, resize, dispose };
}
