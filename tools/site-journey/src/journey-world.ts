import * as THREE from "three";

export interface JourneyWorld {
  render(timeSeconds: number, progress: number, pointerX: number, pointerY: number, reducedMotion: boolean): void;
  resize(): void;
  dispose(): void;
}

interface PortalRecord {
  x: number;
  y: number;
  z: number;
  radiusX: number;
  radiusY: number;
  rotation: number;
}

const WORLD_LENGTH = 620;
const WHITE = 0xf0f0ec;

function appendLine(
  target: number[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): void {
  target.push(ax, ay, az, bx, by, bz);
}

function appendRing(
  target: number[],
  cx: number,
  cy: number,
  cz: number,
  radiusX: number,
  radiusY: number,
  segments: number,
  phase = 0
): void {
  let previousX = cx + Math.cos(phase) * radiusX;
  let previousY = cy + Math.sin(phase) * radiusY;

  for (let index = 1; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2 + phase;
    const nextX = cx + Math.cos(angle) * radiusX;
    const nextY = cy + Math.sin(angle) * radiusY;

    appendLine(target, previousX, previousY, cz, nextX, nextY, cz);
    previousX = nextX;
    previousY = nextY;
  }
}

function buildRailGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  let previousLeft: THREE.Vector3 | null = null;
  let previousRight: THREE.Vector3 | null = null;

  for (let index = 0; index <= 1500; index += 1) {
    const t = index / 1500;
    const z = 8 - t * WORLD_LENGTH;
    const angle = t * Math.PI * 2 * 8;
    const radius = 3.2 + 1.25 * Math.sin(t * Math.PI * 8);

    const left = new THREE.Vector3(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      z
    );
    const right = new THREE.Vector3(
      Math.cos(angle + Math.PI) * radius,
      Math.sin(angle + Math.PI) * radius,
      z
    );

    if (previousLeft && previousRight) {
      appendLine(
        positions,
        previousLeft.x, previousLeft.y, previousLeft.z,
        left.x, left.y, left.z
      );
      appendLine(
        positions,
        previousRight.x, previousRight.y, previousRight.z,
        right.x, right.y, right.z
      );
    }

    if (index % 18 === 0) {
      appendLine(positions, left.x, left.y, left.z, right.x, right.y, right.z);
    }

    previousLeft = left;
    previousRight = right;
  }

  for (let gridX = -5; gridX <= 5; gridX += 1) {
    const x = gridX * 5;
    appendLine(positions, x, -9, 10, x, -9, -WORLD_LENGTH - 10);
  }

  for (let gridZ = 0; gridZ < 90; gridZ += 1) {
    const z = 8 - gridZ * 7.2;
    appendLine(positions, -26, -9, z, 26, -9, z);
  }

  for (let portal = 0; portal < 12; portal += 1) {
    const z = -24 - portal * 52;
    const x = Math.sin(portal * 0.73) * 3.5;
    const y = Math.cos(portal * 0.47) * 1.8;
    appendRing(
      positions,
      x,
      y,
      z,
      10 + (portal % 3) * 2.2,
      5.8 + (portal % 4) * 1.3,
      84,
      portal * 0.16
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

function buildDustGeometry(): THREE.BufferGeometry {
  let seed = 17321;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const count = window.innerWidth < 720 ? 1250 : 2200;
  const positions = new Float32Array(count * 3);

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    positions[offset] = (random() - 0.5) * 100;
    positions[offset + 1] = (random() - 0.5) * 64;
    positions[offset + 2] = 18 - random() * (WORLD_LENGTH + 55);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

function buildPortals(group: THREE.Group): THREE.InstancedMesh {
  const records: PortalRecord[] = [];

  for (let index = 0; index < 12; index += 1) {
    const z = -24 - index * 52;
    const x = Math.sin(index * 0.73) * 3.5;
    const y = Math.cos(index * 0.47) * 1.8;

    records.push({
      x,
      y,
      z,
      radiusX: 10 + (index % 3) * 2.2,
      radiusY: 5.8 + (index % 4) * 1.3,
      rotation: index * 0.16
    });
    records.push({
      x,
      y,
      z: z - 1.4,
      radiusX: 8.6 + (index % 2),
      radiusY: 4.9 + (index % 3),
      rotation: -index * 0.12
    });
  }

  const geometry = new THREE.TorusGeometry(1, 0.012, 4, 80);
  const material = new THREE.MeshBasicMaterial({
    color: WHITE,
    transparent: true,
    opacity: 0.27,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(geometry, material, records.length);
  const dummy = new THREE.Object3D();

  records.forEach((record, index) => {
    dummy.position.set(record.x, record.y, record.z);
    dummy.rotation.set(0, 0, record.rotation);
    dummy.scale.set(record.radiusX, record.radiusY, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

function buildCubes(group: THREE.Group): THREE.InstancedMesh {
  const records: Array<{ position: THREE.Vector3; size: number; rotation: THREE.Euler }> = [];

  for (let level = 0; level < 12; level += 1) {
    const baseZ = -36 - level * 50;
    const spin = level * 0.19;

    for (let side = 0; side < 4; side += 1) {
      const angle = (side / 4) * Math.PI * 2 + spin;
      records.push({
        position: new THREE.Vector3(Math.cos(angle) * 8.5, Math.sin(angle) * 5.2, baseZ),
        size: 2.4 + (level % 3),
        rotation: new THREE.Euler(spin + angle, angle * 0.25, spin + angle)
      });
    }
  }

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({
    color: 0xc9c9c4,
    wireframe: true,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(geometry, material, records.length);
  const dummy = new THREE.Object3D();

  records.forEach((record, index) => {
    dummy.position.copy(record.position);
    dummy.rotation.copy(record.rotation);
    dummy.scale.setScalar(record.size);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

function buildSpheres(group: THREE.Group): THREE.InstancedMesh {
  const count = 10;
  const geometry = new THREE.SphereGeometry(1, 16, 12);
  const material = new THREE.MeshBasicMaterial({
    color: 0xdededa,
    wireframe: true,
    transparent: true,
    opacity: 0.12,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();

  for (let index = 0; index < count; index += 1) {
    const z = -47 - index * 61;
    dummy.position.set(
      Math.sin(index * 0.83) * 2,
      Math.cos(index * 0.71) * 1.4,
      z - 13
    );
    dummy.rotation.set(index * 0.13, index * 0.21, index * 0.08);
    dummy.scale.setScalar(5.6 + (index % 3) * 0.8);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }

  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

function buildShards(group: THREE.Group): THREE.InstancedMesh {
  const count = 28;
  const geometry = new THREE.OctahedronGeometry(1, 0);
  const material = new THREE.MeshBasicMaterial({
    color: 0xe9e9e4,
    wireframe: true,
    transparent: true,
    opacity: 0.26,
    depthWrite: false
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();

  for (let index = 0; index < count; index += 1) {
    const z = -15 - index * 22.5;
    const angle = index * 2.399963229728653;
    const radius = 5.8 + (index % 4) * 1.65;

    dummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.58, z);
    dummy.rotation.set(angle * 0.4, angle, angle * 0.28);
    dummy.scale.setScalar(0.32 + (index % 3) * 0.12);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }

  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

export function createJourneyWorld(canvas: HTMLCanvasElement): JourneyWorld | null {
  let renderer: THREE.WebGLRenderer;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      depth: true,
      stencil: false
    });
  } catch (error) {
    console.warn("[Tamasrazim] Three.js could not initialize WebGL.", error);
    return null;
  }

  renderer.setClearColor(0x050505, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.2 : 1.5));

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050505, 0.00135);

  const camera = new THREE.PerspectiveCamera(
    44,
    Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
    0.1,
    900
  );
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, -24);

  const architecture = new THREE.Group();
  const portals = new THREE.Group();
  const orbitals = new THREE.Group();
  scene.add(architecture, orbitals);

  buildPortals(portals);
  const cubes = buildCubes(architecture);
  const spheres = buildSpheres(architecture);
  const shards = buildShards(architecture);
  architecture.add(portals);

  const coreGeometry = new THREE.TorusKnotGeometry(1.35, 0.016, 240, 7, 2, 3);
  const coreMaterial = new THREE.MeshBasicMaterial({
    color: 0xf2f2ee,
    wireframe: true,
    transparent: true,
    opacity: 0.2,
    depthWrite: false
  });
  const core = new THREE.Mesh(coreGeometry, coreMaterial);
  core.position.set(0, 0, -29);
  orbitals.add(core);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.009, 3, 128),
    new THREE.MeshBasicMaterial({ color: 0xe1e1dc, transparent: true, opacity: 0.15, depthWrite: false })
  );
  innerRing.position.set(0, 0, -29);
  innerRing.rotation.set(0.7, 0.25, -0.2);
  orbitals.add(innerRing);

  const railGeometry = buildRailGeometry();
  const railMaterial = new THREE.LineBasicMaterial({
    color: 0xbebeb8,
    transparent: true,
    opacity: 0.17,
    depthWrite: false
  });
  const rails = new THREE.LineSegments(railGeometry, railMaterial);
  scene.add(rails);

  const dustGeometry = buildDustGeometry();
  const dustMaterial = new THREE.PointsMaterial({
    color: 0xe8e8e4,
    size: 0.045,
    transparent: true,
    opacity: 0.46,
    sizeAttenuation: true,
    depthWrite: false
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  scene.add(dust);

  let width = Math.max(1, window.innerWidth);
  let height = Math.max(1, window.innerHeight);

  const resize = (): void => {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 720 ? 1.2 : 1.5));
    renderer.setSize(width, height, false);
  };

  let previousProgress = -1;
  let zoomImpulse = 0;
  const cameraLookTarget = new THREE.Vector3(0, 0, -22);

  const render = (
    timeSeconds: number,
    progress: number,
    pointerX: number,
    pointerY: number,
    reducedMotion: boolean
  ): void => {
    const safeProgress = THREE.MathUtils.clamp(progress, 0, 1);
    if (previousProgress < 0 || Math.abs(safeProgress - previousProgress) > 0.0001) {
      if (previousProgress >= 0) zoomImpulse = 1;
      previousProgress = safeProgress;
    }

    const travel = 10 - safeProgress * WORLD_LENGTH;
    const sway = reducedMotion ? 0 : Math.sin(timeSeconds * 0.18) * 0.72;
    const desiredX = Math.sin(safeProgress * Math.PI * 5.5) * 2.7 + pointerX * 1.55 + sway;
    const desiredY = Math.cos(safeProgress * Math.PI * 2.7) * 0.85 + pointerY * 0.9;
    const smoothing = reducedMotion ? 1 : 0.085;

    camera.position.x += (desiredX - camera.position.x) * smoothing;
    camera.position.y += (desiredY - camera.position.y) * smoothing;
    camera.position.z += (travel - camera.position.z) * smoothing;

    const desiredLookX = Math.sin((safeProgress + 0.025) * Math.PI * 5.5) * 2.7 + pointerX * 0.35;
    const desiredLookY = Math.cos((safeProgress + 0.025) * Math.PI * 2.7) * 0.42;
    const desiredLookZ = travel - 32;
    cameraLookTarget.x += (desiredLookX - cameraLookTarget.x) * smoothing;
    cameraLookTarget.y += (desiredLookY - cameraLookTarget.y) * smoothing;
    cameraLookTarget.z += (desiredLookZ - cameraLookTarget.z) * smoothing;
    camera.lookAt(cameraLookTarget);

    const targetFov = 44 - (reducedMotion ? 0 : zoomImpulse * 10);
    camera.fov += (targetFov - camera.fov) * (reducedMotion ? 1 : 0.14);
    camera.updateProjectionMatrix();
    zoomImpulse *= reducedMotion ? 0 : 0.91;

    if (!reducedMotion) {
      portals.rotation.z = Math.sin(timeSeconds * 0.12) * 0.025;
      cubes.rotation.z = Math.sin(timeSeconds * 0.1) * 0.018;
      spheres.rotation.y = timeSeconds * 0.016;
      shards.rotation.y = -timeSeconds * 0.024;
      shards.rotation.x = Math.sin(timeSeconds * 0.11) * 0.025;
      core.rotation.x = timeSeconds * 0.12;
      core.rotation.y = timeSeconds * 0.16;
      innerRing.rotation.z = -timeSeconds * 0.055;
      dust.rotation.y = pointerX * 0.012;
      dust.rotation.x = pointerY * 0.008;
    }

    renderer.render(scene, camera);
  };

  const dispose = (): void => {
    const disposedGeometries = new Set<THREE.BufferGeometry>();
    const disposedMaterials = new Set<THREE.Material>();

    scene.traverse((object) => {
      const renderable = object as THREE.Mesh | THREE.LineSegments | THREE.Points;
      if ("geometry" in renderable && renderable.geometry && !disposedGeometries.has(renderable.geometry)) {
        disposedGeometries.add(renderable.geometry);
        renderable.geometry.dispose();
      }

      if ("material" in renderable && renderable.material) {
        const materials = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
        materials.forEach((material) => {
          if (!disposedMaterials.has(material)) {
            disposedMaterials.add(material);
            material.dispose();
          }
        });
      }
    });

    renderer.dispose();
  };

  resize();

  return {
    render,
    resize,
    dispose
  };
}
