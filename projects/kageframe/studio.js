import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const $ = (id) => document.getElementById(id);
const canvas = $("stage");
const loading = $("stageLoading");
const statusNode = $("stageStatus");
const sceneReadout = $("sceneReadout");
const fpsReadout = $("fpsReadout");
const modelStatus = $("modelStatus");
const modelMetric = $("modelMetric");
const clipSelect = $("clipSelect");
const timeline = $("timeline");
const timeReadout = $("timeReadout");
const powerInput = $("power");
const powerValue = $("powerValue");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x09080e);
scene.fog = new THREE.FogExp2(0x09080e, 0.035);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 90);
camera.position.set(0, 3.2, 9.3);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

scene.add(new THREE.HemisphereLight(0xb8a8d8, 0x19131e, 1.85));

const keyLight = new THREE.DirectionalLight(0xffe5ed, 3.1);
keyLight.position.set(4, 7, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 7;
keyLight.shadow.camera.bottom = -5;
scene.add(keyLight);

const violetRim = new THREE.PointLight(0x8b63ff, 30, 15, 2);
violetRim.position.set(-4, 3.5, -2);
scene.add(violetRim);

const redRim = new THREE.PointLight(0xff365e, 24, 14, 2);
redRim.position.set(4, 2.6, -3);
scene.add(redRim);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(10, 72),
  new THREE.MeshStandardMaterial({ color: 0x121018, roughness: 0.9, metalness: 0.12 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.07;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(22, 44, 0x40324e, 0x211d29);
grid.position.y = -0.055;
scene.add(grid);

const platform = new THREE.Mesh(
  new THREE.CylinderGeometry(3.3, 3.55, 0.14, 80),
  new THREE.MeshStandardMaterial({ color: 0x17131f, metalness: 0.42, roughness: 0.48 })
);
platform.position.y = 0.015;
platform.receiveShadow = true;
platform.castShadow = true;
scene.add(platform);

const platformRing = new THREE.Mesh(
  new THREE.TorusGeometry(3.3, 0.014, 6, 120),
  new THREE.MeshBasicMaterial({ color: 0x8b70b7, transparent: true, opacity: 0.72 })
);
platformRing.rotation.x = Math.PI / 2;
platformRing.position.y = 0.095;
scene.add(platformRing);

const stageRoot = new THREE.Group();
scene.add(stageRoot);
const effectsRoot = new THREE.Group();
scene.add(effectsRoot);

const state = {
  time: 0,
  idleTime: 0,
  sequencePreview: false,
  playing: false,
  selectedSpell: "lightning",
  power: 0.72,
  model: null,
  modelBaseX: -1.58,
  modelBaseY: 0,
  rival: null,
  mixer: null,
  actions: [],
  clipIndex: -1,
  external: false,
  drag: false,
  lastX: 0,
  lastY: 0,
  yaw: 0,
  pitch: 0.12,
  distance: 9.25,
  shake: 0,
  shakePower: 0,
  recording: false,
  frameCount: 0,
  fpsTime: 0,
  fps: 0,
  soundEnabled: true,
  audio: null,
  mediaRecorder: null,
  recordChunks: [],
  sequenceFlags: Object.create(null)
};

const effects = [];
const cameraTarget = new THREE.Vector3(0, 1.18, 0);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smooth(a, b, value) {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function pulse(value, a, b, c, d) {
  return smooth(a, b, value) * (1 - smooth(c, d, value));
}

function makeMaterial(color, roughness = 0.5, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function makeSegment(parent, position, length, radius, mat) {
  const pivot = new THREE.Group();
  pivot.position.set(position[0], position[1], position[2]);
  parent.add(pivot);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.82, radius, length, 14),
    mat
  );
  shaft.position.y = -length * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  pivot.add(shaft);

  const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.08, 14, 12), mat);
  joint.position.y = -length;
  joint.castShadow = true;
  pivot.add(joint);

  const end = new THREE.Group();
  end.position.y = -length;
  pivot.add(end);
  return { pivot, end, length };
}

function makeFighter(config = {}) {
  const root = new THREE.Group();
  root.name = config.name || "KageframeProceduralFighter";

  const ink = makeMaterial(config.ink ?? 0x17141f, 0.72);
  const cloth = makeMaterial(config.cloth ?? 0x25202e, 0.84);
  const dark = makeMaterial(config.dark ?? 0x0b0a10, 0.82);
  const skin = makeMaterial(config.skin ?? 0xe4b7a7, 0.72);
  const hair = makeMaterial(config.hair ?? 0x17131f, 0.4, 0.12);
  const accent = makeMaterial(config.accent ?? 0x9b78dc, 0.35, 0.42);
  const eye = new THREE.MeshBasicMaterial({ color: config.eye ?? 0x21101c });
  const metal = makeMaterial(config.metal ?? 0x777184, 0.28, 0.82);
  const glow = new THREE.MeshBasicMaterial({ color: config.glow ?? 0xbda9ff });

  const hips = new THREE.Group();
  hips.position.y = 1.3;
  root.add(hips);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.34), cloth);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const torso = new THREE.Group();
  torso.position.y = 0.18;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.56, 5, 14), cloth);
  chest.scale.set(1, 0.94, 0.75);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.075), ink);
  chestPlate.position.set(0, 0.035, 0.247);
  chestPlate.rotation.z = -0.045;
  chestPlate.castShadow = true;
  torso.add(chestPlate);

  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.035, 0.09), accent);
  chestTrim.position.set(0, -0.12, 0.258);
  chestPlate.add(chestTrim);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.055, 8, 28), dark);
  collar.position.set(0, 0.355, 0.015);
  collar.rotation.x = Math.PI / 2;
  torso.add(collar);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.075, 0.39), accent);
  sash.position.set(0, -0.19, 0.02);
  sash.rotation.z = -0.07;
  torso.add(sash);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 14), skin);
  neck.position.y = 0.55;
  torso.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.74, 0.025);
  torso.add(headPivot);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.235, 26, 22), skin);
  face.scale.set(0.84, 1.12, 0.8);
  face.castShadow = true;
  headPivot.add(face);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.17, 22, 18), skin);
  jaw.position.set(0, -0.11, 0.04);
  jaw.scale.set(0.9, 0.7, 0.82);
  headPivot.add(jaw);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 22, 18), hair);
  hairCap.position.set(0, 0.11, -0.015);
  hairCap.scale.set(1.02, 0.72, 0.96);
  headPivot.add(hairCap);

  const spikeCount = config.spikes || 9;
  for (let i = 0; i < spikeCount; i++) {
    const angle = (i / Math.max(1, spikeCount - 1)) * Math.PI - 0.18;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.3 + (i % 3) * 0.035, 8), hair);
    spike.position.set(Math.sin(angle) * 0.19, 0.19 + Math.cos(angle) * 0.05, 0.015);
    spike.rotation.z = -Math.sin(angle) * 0.55;
    spike.rotation.x = -0.22;
    spike.castShadow = true;
    headPivot.add(spike);
  }

  for (const x of [-0.085, 0.085]) {
    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10), eye);
    eyeMesh.position.set(x, 0.015, 0.185);
    eyeMesh.scale.set(1.25, 0.48, 0.5);
    headPivot.add(eyeMesh);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.009, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    glint.position.set(x - 0.008, 0.022, 0.202);
    headPivot.add(glint);
  }

  const browMaterial = makeMaterial(0x30202a);
  for (const x of [-0.09, 0.09]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.025), browMaterial);
    brow.position.set(x, 0.075, 0.19);
    brow.rotation.z = x > 0 ? 0.12 : -0.12;
    headPivot.add(brow);
  }

  const scarf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 9), accent);
  scarf.position.set(-0.32, 0.3, -0.13);
  scarf.rotation.z = -1.2;
  scarf.rotation.x = -0.5;
  torso.add(scarf);

  const coatTail = new THREE.Group();
  coatTail.position.set(0, -0.12, -0.2);
  torso.add(coatTail);
  for (let i = 0; i < 2; i++) {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.73 + i * 0.08, 0.07),
      i === 0 ? cloth : ink
    );
    panel.position.set(i === 0 ? -0.16 : 0.16, -0.36, -0.04);
    panel.rotation.z = i === 0 ? -0.13 : 0.13;
    panel.castShadow = true;
    coatTail.add(panel);
  }

  const upperArmL = makeSegment(torso, [-0.38, 0.29, 0], 0.43, 0.105, cloth);
  const upperArmR = makeSegment(torso, [0.38, 0.29, 0], 0.43, 0.105, cloth);
  const foreArmL = makeSegment(upperArmL.end, [0, 0, 0], 0.37, 0.075, ink);
  const foreArmR = makeSegment(upperArmR.end, [0, 0, 0], 0.37, 0.075, ink);

  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), skin);
  handL.position.set(0, -0.04, 0.035);
  foreArmL.end.add(handL);

  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), skin);
  handR.position.set(0, -0.04, 0.035);
  foreArmR.end.add(handR);

  const thighL = makeSegment(hips, [-0.17, -0.12, 0], 0.52, 0.14, dark);
  const thighR = makeSegment(hips, [0.17, -0.12, 0], 0.52, 0.14, dark);
  const shinL = makeSegment(thighL.end, [0, 0, 0], 0.48, 0.105, cloth);
  const shinR = makeSegment(thighR.end, [0, 0, 0], 0.48, 0.105, cloth);

  const shinGuardL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.36, 0.07), ink);
  shinGuardL.position.set(0, -0.27, 0.095);
  shinL.pivot.add(shinGuardL);

  const shinGuardR = shinGuardL.clone();
  shinR.pivot.add(shinGuardR);

  for (const shin of [shinL, shinR]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.15, 0.38), dark);
    boot.position.set(0, -0.025, 0.075);
    boot.castShadow = true;
    shin.end.add(boot);
  }

  for (const x of [-0.39, 0.39]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), ink);
    shoulder.position.set(x, 0.3, 0);
    shoulder.scale.set(1.1, 0.9, 1);
    shoulder.castShadow = true;
    torso.add(shoulder);
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.1, 0.24), accent);
    pauldron.position.set(x, 0.39, 0);
    pauldron.rotation.z = x < 0 ? -0.18 : 0.18;
    torso.add(pauldron);
  }

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.034, 7, 34), metal);
  belt.position.y = -0.16;
  belt.rotation.x = Math.PI / 2;
  hips.add(belt);

  const weapon = new THREE.Group();
  weapon.position.set(0, -0.02, 0.04);
  foreArmR.end.add(weapon);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.37, 9), dark);
  grip.rotation.z = -0.12;
  grip.position.y = -0.04;
  weapon.add(grip);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.035, 0.075), metal);
  guard.position.y = 0.15;
  weapon.add(guard);

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.98, 0.026),
    makeMaterial(0xcbd2e5, 0.2, 0.86)
  );
  blade.position.y = 0.68;
  blade.castShadow = true;
  weapon.add(blade);

  const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.9, 0.034), glow);
  bladeGlow.position.set(0, 0.68, 0.02);
  weapon.add(bladeGlow);

  root.userData = {
    hips,
    torso,
    headPivot,
    upperArmL: upperArmL.pivot,
    upperArmR: upperArmR.pivot,
    foreArmL: foreArmL.pivot,
    foreArmR: foreArmR.pivot,
    thighL: thighL.pivot,
    thighR: thighR.pivot,
    shinL: shinL.pivot,
    shinR: shinR.pivot,
    coatTail,
    weapon,
    baseHipY: 1.3
  };

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return root;
}

function disposeObject(object) {
  object.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => material.dispose());
    }
  });
}

function populateClips(animations) {
  clipSelect.innerHTML = "";
  if (!animations.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No embedded animation clips";
    clipSelect.appendChild(option);
    clipSelect.disabled = true;
    state.actions = [];
    state.clipIndex = -1;
    return;
  }

  animations.forEach((clip, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = clip.name || "Animation " + String(index + 1).padStart(2, "0");
    clipSelect.appendChild(option);
  });
  clipSelect.disabled = false;
}

function selectClip(index, crossFade = 0.22) {
  if (!state.mixer || !state.actions[index]) return;
  const next = state.actions[index];
  if (state.clipIndex === index) return;
  const previous = state.actions[state.clipIndex];
  next.reset().fadeIn(crossFade).play();
  if (previous) previous.fadeOut(crossFade);
  state.clipIndex = index;
  clipSelect.value = String(index);
  modelStatus.textContent = "Playing clip: " + (next.getClip().name || "Animation " + (index + 1));
}

function fitPrimaryModel(object) {
  object.rotation.set(0, Math.PI / 2, 0);
  object.position.set(0, 0, 0);
  object.scale.setScalar(1);
  object.updateMatrixWorld(true);

  const bounds = new THREE.Box3().setFromObject(object);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const height = Math.max(size.y, 0.1);
  const scale = 2.45 / height;

  object.scale.setScalar(scale);
  object.position.set(-1.58 - center.x * scale, 0.085 - bounds.min.y * scale, -center.z * scale);
}

function installModel(object, animations = []) {
  if (state.model) {
    stageRoot.remove(state.model);
    disposeObject(state.model);
  }

  state.model = object;
  state.external = object.userData.external === true;
  state.mixer = null;
  state.actions = [];
  state.clipIndex = -1;

  fitPrimaryModel(object);
  state.modelBaseX = object.position.x;
  state.modelBaseY = object.position.y;
  stageRoot.add(object);

  if (animations.length) {
    state.mixer = new THREE.AnimationMixer(object);
    state.actions = animations.map((clip) => state.mixer.clipAction(clip));
    populateClips(animations);
    selectClip(0, 0);
    modelMetric.textContent = "GLB / " + animations.length + " CLIPS";
    modelStatus.textContent = "Loaded " + animations.length + " embedded clip(s). Choose a clip above; fight choreography still drives the duel stage.";
  } else if (state.external) {
    populateClips([]);
    modelMetric.textContent = "CUSTOM GLB";
    modelStatus.textContent = "Model loaded without embedded clips. Import a rigged, animated GLB to preview skeletal motion.";
  } else {
    populateClips([]);
    modelMetric.textContent = "BUILT-IN";
  }
}

const playerFighter = makeFighter({
  name: "KageframeShadowRunner",
  accent: 0x9b78dc,
  glow: 0xc4a9ff
});
installModel(playerFighter);

const rivalFighter = makeFighter({
  name: "KageframeCrimsonWraith",
  cloth: 0x1d151e,
  ink: 0x100c14,
  dark: 0x09070c,
  skin: 0xc99589,
  hair: 0x351522,
  accent: 0xb74767,
  eye: 0xffb0bd,
  metal: 0x87717d,
  glow: 0xff7b9a,
  spikes: 7
});
rivalFighter.rotation.y = -Math.PI / 2;
rivalFighter.position.set(1.58, 0, 0);
stageRoot.add(rivalFighter);
state.rival = rivalFighter;

function makeCircle(color, opacity = 0.8, radius = 1) {
  const group = new THREE.Group();
  const ringMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const outer = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.012, 6, 96), ringMaterial);
  outer.rotation.x = Math.PI / 2;
  group.add(outer);

  const innerMaterial = ringMaterial.clone();
  const inner = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 0.006, 4, 80), innerMaterial);
  inner.rotation.x = Math.PI / 2;
  group.add(inner);

  for (let i = 0; i < 16; i++) {
    const markMaterial = ringMaterial.clone();
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.012, radius * 0.18), markMaterial);
    const angle = (i / 16) * Math.PI * 2;
    mark.position.set(Math.cos(angle) * radius * 0.86, 0.008, Math.sin(angle) * radius * 0.86);
    mark.rotation.y = -angle;
    group.add(mark);
  }
  return group;
}

const floorSigil = makeCircle(0x8a70ba, 0.32, 3.05);
floorSigil.position.y = 0.105;
scene.add(floorSigil);

function addEffect(object, duration, update) {
  effectsRoot.add(object);
  effects.push({ object, life: 0, duration, update });
}

function makeBurst(color, count = 36, spread = 1.2, speed = 2.2, origin = new THREE.Vector3()) {
  const particleCount = clamp(Math.round(count * (0.55 + state.power * 0.75)), 8, 150);
  const group = new THREE.Group();
  group.position.copy(origin);

  const geometry = new THREE.IcosahedronGeometry(0.026, 0);
  const particles = [];

  for (let i = 0; i < particleCount; i++) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.96,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(
      (Math.random() - 0.5) * spread * 0.12,
      (Math.random() - 0.5) * spread * 0.12,
      (Math.random() - 0.5) * spread * 0.12
    );
    group.add(mesh);

    const direction = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() * 0.8 + 0.08,
      Math.random() - 0.5
    ).normalize();
    particles.push({
      mesh,
      velocity: direction.multiplyScalar(speed * (0.45 + Math.random() * 0.8)),
      spin: (Math.random() - 0.5) * 9
    });
  }

  addEffect(group, 1.12, (effect, dt) => {
    for (const particle of particles) {
      particle.mesh.position.addScaledVector(particle.velocity, dt);
      particle.velocity.y -= 2.4 * dt;
      particle.mesh.rotation.x += particle.spin * dt;
      particle.mesh.rotation.y += particle.spin * dt * 0.6;
      const scale = Math.max(0.08, 1 - effect.life * 1.45);
      particle.mesh.scale.setScalar(scale);
      particle.mesh.material.opacity = Math.max(0, 1 - effect.life / effect.duration);
    }
  });
}

function makeShockwave(color = 0xbca6ff, origin = new THREE.Vector3()) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.035, 8, 64),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(origin);
  ring.position.y = Math.max(0.12, origin.y);
  addEffect(ring, 0.82, (effect) => {
    const t = effect.life / effect.duration;
    ring.scale.setScalar(0.45 + t * (3.3 + state.power * 2.8));
    ring.material.opacity = 1 - t;
    ring.position.y = 0.12 + t * 0.28;
  });
}

function makeLightning(color = 0xc6b5ff, origin = new THREE.Vector3()) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const paths = [];

  for (let branch = 0; branch < 9; branch++) {
    const points = [];
    let x = (Math.random() - 0.5) * 1.1;
    let z = (Math.random() - 0.5) * 0.55;
    points.push(new THREE.Vector3(x, 2.65, z));

    for (let i = 1; i < 9; i++) {
      x += (Math.random() - 0.5) * 0.43;
      z += (Math.random() - 0.5) * 0.28;
      points.push(new THREE.Vector3(x, 2.65 - i * 0.32, z));
    }

    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 })
    );
    group.add(line);
    paths.push(line);
  }

  addEffect(group, 0.48, (effect) => {
    const t = effect.life / effect.duration;
    paths.forEach((line, index) => {
      line.material.opacity = (1 - t) * (0.58 + (Math.sin(effect.life * 95 + index) + 1) * 0.2);
    });
  });
}

function makeSlashArc(color = 0xffd5df, origin = new THREE.Vector3(0, 1.45, 0)) {
  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.035, 8, 64, Math.PI * 1.22),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false })
  );
  arc.position.copy(origin);
  arc.rotation.set(0.38, 0.12, -0.55);
  addEffect(arc, 0.46, (effect) => {
    const t = effect.life / effect.duration;
    arc.scale.setScalar(0.55 + t * 1.65);
    arc.rotation.z = -0.55 - t * 1.2;
    arc.material.opacity = 1 - t;
  });
}

function makeDashStreaks(color = 0xbda9ff, origin = new THREE.Vector3()) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const lines = [];

  for (let i = 0; i < 13; i++) {
    const y = 0.45 + Math.random() * 1.7;
    const z = (Math.random() - 0.5) * 0.8;
    const length = 0.55 + Math.random() * 1.4;
    const points = [
      new THREE.Vector3(-length, y + 0.18, z),
      new THREE.Vector3(0, y, z),
      new THREE.Vector3(length * 0.45, y - 0.18, z)
    ];
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75 })
    );
    group.add(line);
    lines.push(line);
  }

  addEffect(group, 0.38, (effect) => {
    const t = effect.life / effect.duration;
    group.position.x += 0.015;
    lines.forEach((line) => { line.material.opacity = 0.78 * (1 - t); });
  });
}

function makeFireSpiral(origin = new THREE.Vector3()) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const flames = [];
  const colors = [0xff4f32, 0xff8a43, 0xffc36a];

  for (let i = 0; i < 24; i++) {
    const color = colors[i % colors.length];
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.075 + Math.random() * 0.045, 0.28 + Math.random() * 0.3, 7),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88, depthWrite: false })
    );
    const angle = (i / 24) * Math.PI * 4;
    const radius = 0.28 + (i / 24) * 0.48;
    flame.position.set(Math.cos(angle) * radius, 0.2 + (i / 24) * 2.4, Math.sin(angle) * radius);
    flame.rotation.z = -0.25;
    group.add(flame);
    flames.push({ mesh: flame, angle, radius });
  }

  addEffect(group, 1.3, (effect, dt) => {
    const t = effect.life / effect.duration;
    flames.forEach((flame, index) => {
      flame.angle += dt * (2.8 + index * 0.018);
      flame.mesh.position.x = Math.cos(flame.angle) * flame.radius * (1 - t * 0.2);
      flame.mesh.position.z = Math.sin(flame.angle) * flame.radius * (1 - t * 0.2);
      flame.mesh.position.y += dt * (0.55 + (index % 4) * 0.08);
      flame.mesh.material.opacity = 0.9 * (1 - t);
      flame.mesh.scale.multiplyScalar(Math.max(0.7, 1 - dt * 0.6));
    });
  });
}

function makeVoidVortex(origin = new THREE.Vector3()) {
  const group = new THREE.Group();
  group.position.copy(origin);
  const rings = [];

  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.45 + i * 0.17, 0.018 + i * 0.003, 7, 72),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0x6f48c5 : 0xc5a1ff,
        transparent: true,
        opacity: 0.82,
        depthWrite: false
      })
    );
    ring.position.y = 0.45 + i * 0.42;
    ring.rotation.x = Math.PI / 2 + i * 0.18;
    group.add(ring);
    rings.push(ring);
  }

  addEffect(group, 1.55, (effect, dt) => {
    const t = effect.life / effect.duration;
    rings.forEach((ring, index) => {
      ring.rotation.z += dt * (index % 2 ? -2.4 : 2.8);
      ring.scale.setScalar(0.65 + Math.sin(t * Math.PI) * 0.75);
      ring.material.opacity = 0.85 * (1 - t);
    });
    group.rotation.y += dt * 0.65;
  });
}

function castSpell() {
  const colorMap = {
    lightning: 0xbda9ff,
    fire: 0xff6542,
    arcane: 0x75d8ff,
    void: 0x9a5aff
  };
  const color = colorMap[state.selectedSpell] || colorMap.lightning;
  const origin = new THREE.Vector3(state.model ? state.model.position.x + 0.34 : -0.4, 0, 0.12);

  const sigil = makeCircle(color, 0.88, 0.9);
  sigil.position.copy(origin);
  sigil.position.y = 0.16;
  addEffect(sigil, 1.55, (effect) => {
    const t = effect.life / effect.duration;
    sigil.scale.setScalar(0.55 + t * (1.4 + state.power * 0.6));
    sigil.rotation.y = t * 4.6;
    sigil.children.forEach((child) => {
      child.material.opacity = 0.88 * (1 - t);
    });
  });

  if (state.selectedSpell === "lightning") {
    makeLightning(color, new THREE.Vector3(0.12, 0, 0));
    makeBurst(color, 62, 1.4, 3.5, origin.clone().add(new THREE.Vector3(0, 1.6, 0)));
    playSound("thunder");
  } else if (state.selectedSpell === "fire") {
    makeFireSpiral(origin.clone().add(new THREE.Vector3(0, 0.12, 0)));
    makeBurst(0xffa14f, 58, 1.7, 2.7, origin.clone().add(new THREE.Vector3(0, 1.1, 0)));
    makeShockwave(color, origin);
    playSound("fire");
  } else if (state.selectedSpell === "arcane") {
    makeBurst(color, 70, 1.5, 2.4, origin.clone().add(new THREE.Vector3(0, 1.35, 0)));
    makeShockwave(color, origin);
    makeSlashArc(0xc5f5ff, origin.clone().add(new THREE.Vector3(0, 1.4, 0)));
    playSound("magic");
  } else {
    makeVoidVortex(origin.clone().add(new THREE.Vector3(0, 0.1, 0)));
    makeBurst(color, 48, 1.2, 1.8, origin.clone().add(new THREE.Vector3(0, 1.4, 0)));
    playSound("void");
  }

  state.shake = 0.5;
  state.shakePower = 0.15 * state.power;
}

function swordClash() {
  const center = new THREE.Vector3(0, 1.45, 0);
  makeLightning(0xffd5df, center);
  makeBurst(0xffd5df, 50, 1.2, 4.1, center);
  makeSlashArc(0xffb8c5, center);
  makeShockwave(0xff8da2, new THREE.Vector3(0, 0.12, 0));
  state.shake = 0.4;
  state.shakePower = 0.16;
  playSound("clash");
}

function hitImpact() {
  const center = new THREE.Vector3(state.rival ? state.rival.position.x - 0.35 : 0.5, 1.2, 0);
  makeBurst(0xffa0b2, 70, 1.5, 3.8, center);
  makeShockwave(0xff5c79, new THREE.Vector3(center.x, 0.12, center.z));
  makeSlashArc(0xffd1df, center);
  state.shake = 0.36;
  state.shakePower = 0.17;
  playSound("impact");
}

function ensureAudio() {
  if (state.audio) return state.audio;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  const context = new AudioContextClass();
  const master = context.createGain();
  master.gain.value = 0.62;
  master.connect(context.destination);

  const recordDestination = context.createMediaStreamDestination();
  master.connect(recordDestination);

  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  state.audio = { context, master, recordDestination, noiseBuffer: buffer };
  return state.audio;
}

function playSound(type) {
  if (!state.soundEnabled) return;
  const audio = ensureAudio();
  if (!audio) return;

  const context = audio.context;
  if (context.state === "suspended") context.resume();

  const now = context.currentTime;
  const oscillator = (startHz, endHz, duration, waveform, gain, delay = 0) => {
    const source = context.createOscillator();
    const envelope = context.createGain();
    source.type = waveform;
    source.frequency.setValueAtTime(startHz, now + delay);
    source.frequency.exponentialRampToValueAtTime(Math.max(22, endHz), now + delay + duration);
    envelope.gain.setValueAtTime(0.0001, now + delay);
    envelope.gain.exponentialRampToValueAtTime(gain, now + delay + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
    source.connect(envelope);
    envelope.connect(audio.master);
    source.start(now + delay);
    source.stop(now + delay + duration + 0.04);
  };

  const noise = (duration, frequency, gain, filterType = "lowpass", delay = 0) => {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = audio.noiseBuffer;
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, now + delay);
    filter.Q.value = 0.8;
    envelope.gain.setValueAtTime(gain, now + delay);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(audio.master);
    source.start(now + delay);
    source.stop(now + delay + duration + 0.03);
  };

  if (type === "slash") {
    noise(0.24, 7200, 0.22, "highpass");
    oscillator(620, 82, 0.22, "sawtooth", 0.15);
    oscillator(115, 42, 0.18, "sine", 0.18, 0.02);
  } else if (type === "dash") {
    noise(0.2, 4700, 0.2, "highpass");
    oscillator(95, 420, 0.24, "triangle", 0.13);
    oscillator(48, 76, 0.18, "sine", 0.14, 0.05);
  } else if (type === "clash") {
    noise(0.32, 3900, 0.34, "bandpass");
    oscillator(880, 240, 0.34, "square", 0.11);
    oscillator(180, 38, 0.28, "sine", 0.3, 0.025);
    oscillator(1320, 720, 0.16, "triangle", 0.08, 0.035);
  } else if (type === "impact") {
    noise(0.42, 780, 0.42, "lowpass");
    oscillator(92, 28, 0.38, "sine", 0.38);
    oscillator(210, 58, 0.13, "triangle", 0.15);
  } else if (type === "magic") {
    oscillator(110, 680, 0.72, "sine", 0.18);
    oscillator(220, 930, 0.82, "triangle", 0.1, 0.04);
    oscillator(55, 165, 0.68, "sawtooth", 0.07, 0.08);
    noise(0.42, 3200, 0.08, "highpass", 0.12);
  } else if (type === "fire") {
    noise(0.62, 1800, 0.24, "lowpass");
    oscillator(72, 145, 0.45, "sawtooth", 0.1);
    oscillator(54, 32, 0.5, "sine", 0.12, 0.06);
  } else if (type === "thunder") {
    noise(0.56, 2700, 0.32, "highpass");
    oscillator(240, 34, 0.5, "square", 0.16);
    oscillator(64, 24, 0.62, "sine", 0.24, 0.02);
  } else if (type === "void") {
    oscillator(180, 25, 0.9, "sawtooth", 0.15);
    oscillator(440, 58, 0.72, "sine", 0.09, 0.04);
    noise(0.6, 620, 0.13, "lowpass", 0.1);
  }
}

function poseRig(root, time, role, progress, sequenceActive) {
  if (!root || root.userData.external) return;
  const rig = root.userData;
  if (!rig.hips) return;

  const breath = Math.sin(time * 2.4 + role * 0.8);
  const sway = Math.sin(time * 1.6 + role) * 0.025;

  rig.hips.position.y = rig.baseHipY + breath * 0.02;
  rig.torso.rotation.set(Math.sin(time * 1.25 + role) * 0.025, 0, sway);
  rig.headPivot.rotation.set(Math.sin(time * 1.7 + role) * 0.025, Math.sin(time * 1.1) * 0.075, 0);
  rig.upperArmL.rotation.set(-0.32 + Math.sin(time * 1.8) * 0.045, 0, 0.12);
  rig.upperArmR.rotation.set(-0.5 + Math.sin(time * 1.9 + 0.8) * 0.05, 0, -0.16);
  rig.foreArmL.rotation.set(-0.24, 0, 0.04);
  rig.foreArmR.rotation.set(-0.32, 0, -0.03);
  rig.thighL.rotation.set(Math.sin(time * 1.8) * 0.025, 0, 0);
  rig.thighR.rotation.set(-Math.sin(time * 1.8) * 0.025, 0, 0);
  rig.shinL.rotation.set(0.04, 0, 0);
  rig.shinR.rotation.set(0.04, 0, 0);
  rig.coatTail.rotation.x = Math.sin(time * 2.1 + role) * 0.06;

  if (!sequenceActive) return;

  const windup = pulse(progress, 0.13, 0.22, 0.27, 0.36);
  const clash = pulse(progress, 0.3, 0.36, 0.42, 0.48);
  const counter = pulse(progress, 0.48, 0.55, 0.61, 0.68);
  const spell = pulse(progress, 0.69, 0.75, 0.8, 0.87);
  const finish = smooth(0.86, 0.96, progress);

  if (role === 0) {
    rig.torso.rotation.x -= windup * 0.16 + clash * 0.2 + spell * 0.32;
    rig.torso.rotation.y += -windup * 0.18 + clash * 0.58 - counter * 0.48;
    rig.upperArmR.rotation.x += -windup * 0.95 - clash * 1.15 + spell * 1.25;
    rig.upperArmR.rotation.z += -windup * 0.36 - clash * 0.58;
    rig.foreArmR.rotation.x += -windup * 0.75 + clash * 0.65 - spell * 0.5;
    rig.upperArmL.rotation.x += clash * 0.8 + counter * 1.25;
    rig.foreArmL.rotation.x += clash * 0.7 + counter * 0.55;
    rig.thighR.rotation.x += -windup * 0.65 + clash * 0.85;
    rig.thighL.rotation.x += windup * 0.35 - clash * 0.35;
    rig.shinR.rotation.x += clash * 0.5;
    rig.coatTail.rotation.x -= windup * 0.3 + spell * 0.22;
    rig.headPivot.rotation.z += counter * 0.24;
    rig.torso.rotation.z += finish * 0.08;
  } else {
    rig.torso.rotation.x += windup * 0.12 - clash * 0.24 + counter * 0.3;
    rig.torso.rotation.y += windup * 0.14 - clash * 0.58 + counter * 0.5;
    rig.upperArmL.rotation.x += windup * 0.7 + clash * 1.2 - counter * 0.85;
    rig.upperArmL.rotation.z += windup * 0.36 + clash * 0.38;
    rig.foreArmL.rotation.x += clash * 0.85;
    rig.upperArmR.rotation.x += clash * 0.8 - counter * 1.15;
    rig.foreArmR.rotation.x += clash * 0.55 - counter * 0.55;
    rig.thighL.rotation.x += clash * 0.65 - counter * 0.75;
    rig.thighR.rotation.x += -clash * 0.28 + counter * 0.4;
    rig.shinL.rotation.x += counter * 0.6;
    rig.coatTail.rotation.x += clash * 0.32 + counter * 0.24;
    rig.headPivot.rotation.z -= counter * 0.28;
    rig.torso.rotation.z -= finish * 0.12;
  }
}

function updateFighters(time) {
  const sequenceActive = state.sequencePreview;
  const progress = sequenceActive ? clamp(state.time / 8, 0, 1) : 0;

  if (sequenceActive) {
    const approach = smooth(0.08, 0.28, progress);
    const clashPush = smooth(0.31, 0.42, progress);
    const enemyStagger = pulse(progress, 0.5, 0.62, 0.75, 0.9);
    const playerLeap = pulse(progress, 0.59, 0.69, 0.76, 0.85);

    if (state.model) {
      state.model.position.x = state.modelBaseX + approach * 0.72 - clashPush * 0.22;
      state.model.position.y = state.modelBaseY + playerLeap * 0.22;
    }
    if (state.rival) {
      state.rival.position.x = 1.58 - approach * 0.72 + enemyStagger * 0.62;
      state.rival.position.y = enemyStagger * 0.08;
    }
  } else {
    if (state.model) {
      state.model.position.x = state.modelBaseX;
      state.model.position.y = state.modelBaseY;
    }
    if (state.rival) {
      state.rival.position.x = 1.58;
      state.rival.position.y = 0;
    }
  }

  poseRig(state.model, time, 0, progress, sequenceActive);
  poseRig(state.rival, time, 1, progress, sequenceActive);
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const effect = effects[i];
    effect.life += dt;
    effect.update(effect, dt);
    if (effect.life >= effect.duration) {
      effectsRoot.remove(effect.object);
      disposeObject(effect.object);
      effects.splice(i, 1);
    }
  }
}

function updateCamera(dt) {
  const pitch = clamp(state.pitch, -0.24, 0.72);
  camera.position.set(
    cameraTarget.x + Math.sin(state.yaw) * Math.cos(pitch) * state.distance,
    cameraTarget.y + Math.sin(pitch) * state.distance,
    cameraTarget.z + Math.cos(state.yaw) * Math.cos(pitch) * state.distance
  );

  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt);
    const amount = state.shakePower * (state.shake / 0.5);
    camera.position.x += (Math.random() - 0.5) * amount;
    camera.position.y += (Math.random() - 0.5) * amount;
    camera.position.z += (Math.random() - 0.5) * amount;
  }
  camera.lookAt(cameraTarget);
}

function resize() {
  const width = canvas.clientWidth || 800;
  const height = canvas.clientHeight || 500;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(canvas.parentElement);
resize();

canvas.addEventListener("pointerdown", (event) => {
  state.drag = true;
  state.lastX = event.clientX;
  state.lastY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!state.drag) return;
  state.yaw -= (event.clientX - state.lastX) * 0.006;
  state.pitch += (event.clientY - state.lastY) * 0.004;
  state.lastX = event.clientX;
  state.lastY = event.clientY;
});

canvas.addEventListener("pointerup", () => { state.drag = false; });
canvas.addEventListener("pointercancel", () => { state.drag = false; });
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  state.distance = clamp(state.distance + event.deltaY * 0.008, 6.2, 14);
}, { passive: false });

function setStatus(value) {
  statusNode.textContent = value;
  sceneReadout.textContent = value;
}

function fireSequenceEvent(name, callback) {
  if (state.sequenceFlags[name]) return;
  state.sequenceFlags[name] = true;
  callback();
}

function playSequence() {
  state.time = 0;
  state.sequencePreview = true;
  state.playing = true;
  state.sequenceFlags = Object.create(null);
  timeline.value = "0";
  playSound("magic");
  setStatus("DUEL / PLAYING");
}

$("sequenceBtn").addEventListener("click", playSequence);
$("slashBtn").addEventListener("click", () => {
  makeDashStreaks(0xd6c5ff, new THREE.Vector3(-0.6, 0, 0));
  makeSlashArc(0xffc4d1, new THREE.Vector3(0, 1.45, 0));
  swordClash();
  setStatus("WEAPON / CLASH");
});
$("spellBtn").addEventListener("click", () => {
  castSpell();
  setStatus("ABILITY / " + state.selectedSpell.toUpperCase());
});
$("resetBtn").addEventListener("click", () => {
  state.playing = false;
  state.sequencePreview = false;
  state.time = 0;
  state.sequenceFlags = Object.create(null);
  timeline.value = "0";
  state.yaw = 0;
  state.pitch = 0.12;
  state.distance = 9.25;
  timeReadout.textContent = "00:00 / 00:08";
  setStatus("SCENE READY");
});
timeline.addEventListener("input", () => {
  state.playing = false;
  state.sequencePreview = true;
  state.time = Number(timeline.value);
  timeReadout.textContent = "00:" + String(Math.floor(state.time)).padStart(2, "0") + " / 00:08";
  setStatus("TIMELINE / SCRUB");
});

document.querySelectorAll("[data-spell]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-spell]").forEach((item) => item.classList.remove("is-selected"));
    button.classList.add("is-selected");
    state.selectedSpell = button.dataset.spell;
  });
});

powerInput.addEventListener("input", () => {
  state.power = Number(powerInput.value) / 100;
  powerValue.textContent = powerInput.value + "%";
});

$("soundToggle").addEventListener("click", (event) => {
  state.soundEnabled = !state.soundEnabled;
  event.currentTarget.classList.toggle("is-on", state.soundEnabled);
  event.currentTarget.setAttribute("aria-pressed", String(state.soundEnabled));
});

$("previewSlash").addEventListener("click", () => playSound("slash"));
$("previewImpact").addEventListener("click", () => playSound("impact"));
$("previewMagic").addEventListener("click", () => playSound("magic"));
$("previewDash").addEventListener("click", () => playSound("dash"));
$("previewThunder").addEventListener("click", () => playSound("thunder"));

clipSelect.addEventListener("change", () => {
  const index = Number(clipSelect.value);
  if (Number.isInteger(index)) selectClip(index);
});

$("modelInput").addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.name.toLowerCase().endsWith(".glb")) {
    modelStatus.textContent = "Choose a binary .glb file. External .gltf texture references are not bundled by this importer.";
    event.target.value = "";
    return;
  }

  const objectUrl = URL.createObjectURL(file);
  modelStatus.textContent = "Loading " + file.name + "…";
  setStatus("MODEL / LOADING");

  try {
    const gltf = await new GLTFLoader().loadAsync(objectUrl);
    gltf.scene.userData.external = true;
    installModel(gltf.scene, gltf.animations || []);
    modelStatus.textContent = "Loaded " + file.name + ". The imported model replaces Player 01; Player 02 stays in the duel.";
    setStatus("CUSTOM MODEL / READY");
  } catch (error) {
    console.error(error);
    modelStatus.textContent = "Could not load this GLB: " + (error.message || "unknown error");
    setStatus("MODEL / ERROR");
  } finally {
    URL.revokeObjectURL(objectUrl);
    event.target.value = "";
  }
});

$("recordBtn").addEventListener("click", () => {
  if (state.recording) {
    state.mediaRecorder.stop();
    return;
  }

  if (!canvas.captureStream || !window.MediaRecorder) {
    modelStatus.textContent = "Realtime WebM recording is not supported in this browser.";
    return;
  }

  const audio = ensureAudio();
  const videoStream = canvas.captureStream(60);
  const tracks = [...videoStream.getVideoTracks()];

  if (audio) {
    audio.recordDestination.stream.getAudioTracks().forEach((track) => tracks.push(track));
    if (audio.context.state === "suspended") audio.context.resume();
  }

  const stream = new MediaStream(tracks);
  const mimeType = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm"
  ].find((type) => MediaRecorder.isTypeSupported(type));

  try {
    state.recordChunks = [];
    state.mediaRecorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType, videoBitsPerSecond: 12000000 } : undefined
    );
    state.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size) state.recordChunks.push(event.data);
    };
    state.mediaRecorder.onerror = (event) => {
      modelStatus.textContent = "Recording error: " + (event.error?.message || "unknown MediaRecorder error");
      setStatus("RECORD / ERROR");
    };
    state.mediaRecorder.onstop = () => {
      const blob = new Blob(state.recordChunks, {
        type: state.mediaRecorder.mimeType || "video/webm"
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "kageframe-duel-" + Date.now() + ".webm";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 2500);
      stream.getTracks().forEach((track) => track.stop());
      state.recording = false;
      $("recordBtn").classList.remove("is-recording");
      $("recordBtn").textContent = "● RECORD WEBM";
      setStatus("CAPTURE SAVED");
    };

    state.mediaRecorder.start(250);
    state.recording = true;
    $("recordBtn").classList.add("is-recording");
    $("recordBtn").textContent = "■ STOP RECORDING";
    setStatus("RECORDING / WEBM");
  } catch (error) {
    modelStatus.textContent = "Recording failed: " + error.message;
    stream.getTracks().forEach((track) => track.stop());
  }
});

function updateSequenceEvents(progress) {
  if (!state.playing) return;
  if (progress > 0.12) {
    fireSequenceEvent("dash", () => {
      makeDashStreaks(0xc7b4ff, new THREE.Vector3(-0.9, 0, 0));
      playSound("dash");
      setStatus("DUEL / DASH");
    });
  }
  if (progress > 0.32) {
    fireSequenceEvent("clash", () => {
      swordClash();
      setStatus("DUEL / SWORD CLASH");
    });
  }
  if (progress > 0.52) {
    fireSequenceEvent("counter", () => {
      makeSlashArc(0xff708c, new THREE.Vector3(-0.2, 1.4, 0));
      makeBurst(0xff8ea6, 34, 1.0, 2.7, new THREE.Vector3(-0.2, 1.25, 0));
      playSound("slash");
      state.shake = 0.2;
      state.shakePower = 0.08;
      setStatus("DUEL / COUNTER");
    });
  }
  if (progress > 0.7) {
    fireSequenceEvent("spell", () => {
      castSpell();
      setStatus("DUEL / SPELL RELEASE");
    });
  }
  if (progress > 0.88) {
    fireSequenceEvent("finish", () => {
      hitImpact();
      setStatus("DUEL / FINISH");
    });
  }
}

let previous = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - previous) / 1000 || 0);
  previous = now;

  if (document.hidden) return;
  state.idleTime += reducedMotion && !state.playing ? 0 : dt;

  if (state.playing) {
    state.time += dt;
    if (state.time >= 8) {
      state.time = 8;
      state.playing = false;
      setStatus("DUEL / COMPLETE");
    }
  }

  const progress = state.sequencePreview ? clamp(state.time / 8, 0, 1) : 0;
  updateSequenceEvents(progress);

  if (state.mixer) state.mixer.update(dt);
  updateFighters(state.sequencePreview ? state.time : state.idleTime);
  updateEffects(dt);
  updateCamera(dt);

  platformRing.rotation.z += dt * 0.07;
  floorSigil.rotation.z -= dt * 0.025;
  renderer.render(scene, camera);

  state.frameCount++;
  state.fpsTime += dt;
  if (state.fpsTime >= 0.5) {
    state.fps = Math.round(state.frameCount / state.fpsTime);
    fpsReadout.textContent = state.fps + " FPS";
    state.frameCount = 0;
    state.fpsTime = 0;
  }

  if (state.playing) {
    timeline.value = String(state.time);
    timeReadout.textContent = "00:" + String(Math.floor(state.time)).padStart(2, "0") + " / 00:08";
  }
}

canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  setStatus("GRAPHICS / CONTEXT LOST");
  modelStatus.textContent = "The graphics context was lost. Reload the page to restore the stage.";
});

requestAnimationFrame(animate);
loading.classList.add("hidden");
setStatus("DUEL STAGE READY");

window.addEventListener("beforeunload", () => {
  resizeObserver.disconnect();
  if (state.mediaRecorder && state.recording) state.mediaRecorder.stop();
  if (state.audio) state.audio.context.close();
  renderer.dispose();
});
