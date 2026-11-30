/* 2.5D scene composition: flat vector layers, shallow depth, and restrained parallax. */
export function createHomepageScene(THREE, TSL) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#050505");

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  camera.position.set(0, 0, 13.6);
  camera.lookAt(0, 0, 0);

  const root = new THREE.Group();
  scene.add(root);

  // Soft radial field, shaded by a TSL node graph rather than a texture image.
  const glowMaterial = new THREE.MeshBasicNodeMaterial();
  const radial = TSL.uv().sub(TSL.vec2(0.5, 0.5));
  const radius = TSL.length(radial);
  const glow = TSL.float(1).sub(TSL.smoothstep(TSL.float(0.02), TSL.float(0.57), radius)).mul(TSL.float(0.105));
  glowMaterial.colorNode = TSL.vec4(glow, glow, glow.mul(TSL.float(0.96)), TSL.float(1));
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), glowMaterial);
  glowPlane.position.set(0, 0, -3.1);
  scene.add(glowPlane);

  // One flat T silhouette, repeated as separate paper-like planes. No imported 3D model.
  const shape = new THREE.Shape();
  shape.moveTo(-1.85, 1.78);
  shape.lineTo(1.85, 1.78);
  shape.lineTo(1.85, 0.82);
  shape.lineTo(0.53, 0.82);
  shape.lineTo(0.53, -1.86);
  shape.lineTo(-0.53, -1.86);
  shape.lineTo(-0.53, 0.82);
  shape.lineTo(-1.85, 0.82);
  shape.closePath();

  const glyphGeometry = new THREE.ShapeGeometry(shape, 32);
  glyphGeometry.computeVertexNormals();

  const depthTones = [
    "#111110", "#151514", "#1a1a18", "#20201e",
    "#272724", "#2f2f2b", "#383833", "#41413b",
    "#4a4a44", "#53534d", "#5c5c55", "#66665f"
  ];

  depthTones.forEach((tone, index) => {
    const material = new THREE.MeshBasicMaterial({
      color: tone,
      side: THREE.DoubleSide
    });
    const layer = new THREE.Mesh(glyphGeometry, material);
    layer.position.set((index + 1) * 0.021, -(index + 1) * 0.014, -(index + 1) * 0.047);
    root.add(layer);
  });

  // The front face receives a time-varying TSL gradient. It stays monochrome.
  const faceMaterial = new THREE.MeshBasicNodeMaterial();
  faceMaterial.side = THREE.DoubleSide;
  const faceUv = TSL.uv();
  const sweep = TSL.sin(faceUv.y.mul(TSL.float(8.5)).add(TSL.time.mul(TSL.float(0.34))))
    .mul(TSL.float(0.5)).add(TSL.float(0.5));
  const faceTone = sweep.mul(TSL.float(0.075)).add(TSL.float(0.875));
  faceMaterial.colorNode = TSL.vec4(faceTone, faceTone, faceTone.mul(TSL.float(0.97)), TSL.float(1));
  const face = new THREE.Mesh(glyphGeometry, faceMaterial);
  face.position.set(0, 0, 0.12);
  root.add(face);

  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(glyphGeometry, 1),
    new THREE.LineBasicMaterial({ color: "#d1d1c9", transparent: true, opacity: 0.24 })
  );
  outline.position.set(0, 0, 0.135);
  root.add(outline);

  // Two thin, flat orbit rings sit behind the mark and turn at different rates.
  const orbitA = new THREE.Mesh(
    new THREE.TorusGeometry(3.12, 0.009, 8, 240),
    new THREE.MeshBasicMaterial({ color: "#a4a49c", transparent: true, opacity: 0.36 })
  );
  orbitA.rotation.set(1.13, 0.18, -0.42);
  orbitA.position.z = -0.72;
  root.add(orbitA);

  const orbitB = new THREE.Mesh(
    new THREE.TorusGeometry(2.72, 0.006, 8, 220),
    new THREE.MeshBasicMaterial({ color: "#777770", transparent: true, opacity: 0.28 })
  );
  orbitB.rotation.set(1.13, -0.26, 0.58);
  orbitB.position.z = -0.9;
  root.add(orbitB);

  // Sparse, seeded points keep the scene deterministic between visits.
  let seed = 0x73a5d19b;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }

  const pointCount = 92;
  const pointPositions = new Float32Array(pointCount * 3);
  for (let i = 0; i < pointCount; i += 1) {
    pointPositions[i * 3] = (random() - 0.5) * 10.5;
    pointPositions[i * 3 + 1] = (random() - 0.5) * 7.2;
    pointPositions[i * 3 + 2] = -1.7 - random() * 1.8;
  }

  const pointGeometry = new THREE.BufferGeometry();
  pointGeometry.setAttribute("position", new THREE.BufferAttribute(pointPositions, 3));
  const points = new THREE.Points(
    pointGeometry,
    new THREE.PointsMaterial({
      color: "#b8b8af",
      size: 0.018,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      sizeAttenuation: true
    })
  );
  scene.add(points);

  const pointer = { x: 0, y: 0 };

  function resize(width, height) {
    camera.aspect = Math.max(0.1, width / Math.max(1, height));
    camera.position.z = camera.aspect < 0.86 ? 14.8 : 13.6;
    camera.updateProjectionMatrix();
  }

  function update({ delta, time, pointerX, pointerY, scroll }) {
    const ease = 1 - Math.exp(-Math.max(0, delta) * 4.4);
    pointer.x += (pointerX - pointer.x) * ease;
    pointer.y += (pointerY - pointer.y) * ease;

    root.rotation.x = pointer.y * -0.075;
    root.rotation.y = pointer.x * 0.105;
    root.rotation.z = Math.sin(time * 0.15) * 0.008;
    root.position.y = -scroll * 0.12;
    orbitA.rotation.z = -0.42 + time * 0.013;
    orbitB.rotation.z = 0.58 - time * 0.018;
    points.rotation.y = time * 0.006;
  }

  function dispose() {
    const disposed = new Set();
    scene.traverse((object) => {
      if (object.geometry && !disposed.has(object.geometry)) {
        object.geometry.dispose();
        disposed.add(object.geometry);
      }
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if (!disposed.has(material)) {
            material.dispose();
            disposed.add(material);
          }
        });
      }
    });
  }

  return { scene, camera, resize, update, dispose };
}
