/*
 * FRACTURE — Three.js world and weapon layer.
 * Shares the original WebGL2 context and depth buffer. The custom renderer
 * continues to own movement, collision, objectives and gameplay simulation.
 */
(async () => {
  "use strict";

  const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js");
  const canvas = document.getElementById("c");
  const gl = canvas?.getContext("webgl2");
  if (!canvas || !gl) throw new Error("FRACTURE Three.js layer needs the existing WebGL2 canvas.");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    powerPreference: "high-performance",
    antialias: true
  });
  renderer.autoClear = false;
  renderer.autoClearColor = false;
  renderer.autoClearDepth = false;
  renderer.autoClearStencil = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.sortObjects = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(78, 1, 0.1, 650);
  scene.add(camera);

  const hemisphereLight = new THREE.HemisphereLight(0xc8d6e7, 0x25231d, 1.45);
  scene.add(hemisphereLight);
  const keyLight = new THREE.DirectionalLight(0xffedcf, 2.0);
  keyLight.position.set(-9, 18, 11);
  scene.add(keyLight);
  const coolFill = new THREE.DirectionalLight(0x9cb9d7, 0.72);
  coolFill.position.set(12, 7, -14);
  scene.add(coolFill);
  const warmBounce = new THREE.PointLight(0xffb36d, 0.65, 28);
  warmBounce.position.set(-4, 5, -6);
  scene.add(warmBounce);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  const lowSphereGeo = new THREE.SphereGeometry(1, 12, 8);
  const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, false);
  const smallCylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
  const torusGeo = new THREE.TorusGeometry(1, 0.035, 8, 36);
  const icoGeo = new THREE.IcosahedronGeometry(1, 2);
  const dodecaGeo = new THREE.DodecahedronGeometry(1, 1);

  const mat = (color, metalness = 0.65, roughness = 0.42, emissive = 0x000000, intensity = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity: intensity
    });

  function seeded(seed) {
    let state = seed | 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) | 0;
      return (state >>> 0) / 4294967296;
    };
  }

  function noiseTexture(base, seed = 1, repeat = 2) {
    const size = 256;
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = size;
    textureCanvas.height = size;
    const ctx = textureCanvas.getContext("2d", { alpha: false });
    const image = ctx.createImageData(size, size);
    const rand = seeded(seed);
    const hex = base.replace("#", "");
    const br = parseInt(hex.slice(0, 2), 16);
    const bg = parseInt(hex.slice(2, 4), 16);
    const bb = parseInt(hex.slice(4, 6), 16);
    for (let i = 0; i < size * size; i++) {
      const grain = (rand() - 0.5) * 34;
      const fleck = rand() > 0.992 ? (rand() > 0.5 ? 26 : -24) : 0;
      const j = i * 4;
      image.data[j] = Math.max(0, Math.min(255, br + grain + fleck));
      image.data[j + 1] = Math.max(0, Math.min(255, bg + grain + fleck * 0.78));
      image.data[j + 2] = Math.max(0, Math.min(255, bb + grain + fleck * 0.56));
      image.data[j + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    for (let i = 0; i < 90; i++) {
      const x = rand() * size, y = rand() * size;
      ctx.strokeStyle = "rgba(12,12,12," + (0.025 + rand() * 0.08) + ")";
      ctx.lineWidth = 0.4 + rand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 22, y + (rand() - 0.5) * 22);
      ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    return texture;
  }

  const gunMetalMap = noiseTexture("#30363b", 901, 2);
  const gunPolymerMap = noiseTexture("#25282b", 902, 2);
  const gunM = {
    metal: new THREE.MeshStandardMaterial({ color: 0xb4bdc4, map: gunMetalMap, metalness: 0.82, roughness: 0.37 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x66717a, map: gunMetalMap, metalness: 0.86, roughness: 0.43 }),
    polymer: new THREE.MeshStandardMaterial({ color: 0x85898c, map: gunPolymerMap, metalness: 0.08, roughness: 0.86 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x222528, map: gunPolymerMap, metalness: 0.02, roughness: 0.96 }),
    black: mat(0x101316, 0.72, 0.48),
    brass: mat(0x9c7844, 0.74, 0.33),
    accent: mat(0xc2a36b, 0.55, 0.36),
    status: mat(0xffb45e, 0.22, 0.3, 0x9c4a16, 0.8),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x6d9aa4,
      metalness: 0.22,
      roughness: 0.12,
      transmission: 0.18,
      transparent: true,
      opacity: 0.78,
      clearcoat: 1,
      clearcoatRoughness: 0.08
    }),
    lens: new THREE.MeshPhysicalMaterial({
      color: 0x203a42,
      metalness: 0.35,
      roughness: 0.08,
      transmission: 0.35,
      transparent: true,
      opacity: 0.68,
      clearcoat: 1
    })
  };

  const M = {
    droneShell: mat(0x39434b, 0.72, 0.43),
    dronePlate: mat(0x777b78, 0.66, 0.42),
    droneDark: mat(0x161a1d, 0.48, 0.58),
    droneCore: mat(0x8bd2d8, 0.32, 0.23, 0x267b84, 1.65),
    droneRed: mat(0xff5b48, 0.25, 0.27, 0xb5261f, 1.7),
    droneStun: mat(0x82f3df, 0.3, 0.23, 0x2acdb9, 2.0),
    crateSteel: mat(0x53606a, 0.72, 0.48),
    crateLid: mat(0x737a7d, 0.62, 0.52),
    crateDark: mat(0x1b2023, 0.5, 0.62),
    crateEdge: mat(0xa2a29a, 0.75, 0.38),
    crateCyan: mat(0x75c4c3, 0.25, 0.28, 0x3f9d9a, 1.2),
    crateAmber: mat(0xc99756, 0.28, 0.35, 0x8b531c, 0.9),
    crateViolet: mat(0x9385ae, 0.28, 0.36, 0x57416f, 0.9)
  };

  function mesh(parent, geometry, material, position, scale, rotation) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(position[0], position[1], position[2]);
    object.scale.set(scale[0], scale[1], scale[2]);
    if (rotation) object.rotation.set(rotation[0] || 0, rotation[1] || 0, rotation[2] || 0);
    object.castShadow = false;
    object.receiveShadow = false;
    parent.add(object);
    return object;
  }

  function beam(parent, material, position, length, radius, axis = "z") {
    return mesh(parent, cylinderGeo, material, position,
      [radius, length, radius], axis === "z" ? [Math.PI / 2, 0, 0] : null);
  }

  function extrudedProfile(points, depth, bevel = 0.012) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      steps: 1,
      bevelEnabled: bevel > 0,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel
    });
    geometry.translate(0, 0, -depth * 0.5);
    return geometry;
  }

  function mergeStaticMeshes(group, excluded = []) {
    group.updateMatrixWorld(true);
    const excludedSet = new Set(excluded);
    const inverseGroup = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const batches = new Map();
    const originals = [];

    group.traverse((object) => {
      if (!object.isMesh) return;
      let parent = object;
      while (parent && parent !== group) {
        if (excludedSet.has(parent)) return;
        parent = parent.parent;
      }
      const geometry = object.geometry.clone();
      const relative = new THREE.Matrix4().multiplyMatrices(inverseGroup, object.matrixWorld);
      geometry.applyMatrix4(relative);
      const material = object.material;
      if (!batches.has(material)) batches.set(material, []);
      batches.get(material).push(geometry);
      originals.push(object);
    });

    for (const object of originals) object.parent?.remove(object);

    for (const [material, geometries] of batches) {
      const positions = [], normals = [], uvs = [], indices = [];
      let vertexOffset = 0;
      for (const geometry of geometries) {
        const position = geometry.getAttribute("position");
        const normal = geometry.getAttribute("normal");
        const uv = geometry.getAttribute("uv");
        for (let i = 0; i < position.array.length; i++) positions.push(position.array[i]);
        if (normal) {
          for (let i = 0; i < normal.array.length; i++) normals.push(normal.array[i]);
        }
        if (uv) {
          for (let i = 0; i < uv.array.length; i++) uvs.push(uv.array[i]);
        } else {
          for (let i = 0; i < position.count; i++) uvs.push(0, 0);
        }
        if (geometry.index) {
          for (const index of geometry.index.array) indices.push(index + vertexOffset);
        } else {
          for (let i = 0; i < position.count; i++) indices.push(i + vertexOffset);
        }
        vertexOffset += position.count;
        geometry.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      if (normals.length) merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      else merged.computeVertexNormals();
      merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      merged.setIndex(indices);
      merged.computeBoundingSphere();
      const result = new THREE.Mesh(merged, material);
      result.castShadow = false;
      result.receiveShadow = false;
      group.add(result);
    }
  }

  function makeRifle() {
    const root = new THREE.Group();
    root.name = "FRACTURE / machined service rifle";
    const body = new THREE.Group();
    root.add(body);

    const upperProfile = [
      [-0.145, -0.075], [-0.145, 0.07], [-0.095, 0.115],
      [0.105, 0.115], [0.15, 0.06], [0.15, -0.06],
      [0.085, -0.095], [-0.07, -0.095]
    ];
    const lowerProfile = [
      [-0.135, 0.04], [0.13, 0.04], [0.12, -0.075],
      [0.07, -0.13], [-0.055, -0.13], [-0.13, -0.07]
    ];
    mesh(body, extrudedProfile(upperProfile, 0.48, 0.018), gunM.metal, [0, 0.025, 0.03], [1, 1, 1]);
    mesh(body, extrudedProfile(lowerProfile, 0.31, 0.015), gunM.darkMetal, [0, -0.085, 0.16], [1, 1, 1]);

    mesh(body, boxGeo, gunM.polymer, [0, 0.012, -0.43], [0.29, 0.19, 0.61]);
    mesh(body, boxGeo, gunM.darkMetal, [0, 0.005, -0.43], [0.305, 0.045, 0.58]);
    beam(body, gunM.darkMetal, [0, 0.018, -0.73], 0.97, 0.045);
    beam(body, gunM.black, [0, 0.018, -1.12], 0.28, 0.072);
    beam(body, gunM.darkMetal, [0, 0.018, -1.275], 0.075, 0.085);
    beam(body, gunM.black, [0, 0.018, -1.318], 0.018, 0.054);
    beam(body, gunM.brass, [0, 0.018, -1.33], 0.012, 0.036);

    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const z = -0.2 - i * 0.075;
        mesh(body, boxGeo, gunM.black, [side * 0.151, 0.015, z], [0.012, 0.055, 0.042]);
        mesh(body, boxGeo, gunM.darkMetal, [side * 0.158, 0.015, z], [0.006, 0.012, 0.027]);
      }
      mesh(body, boxGeo, gunM.darkMetal, [side * 0.161, 0.0, -0.43], [0.025, 0.05, 0.54]);
      for (let i = 0; i < 8; i++) {
        mesh(body, boxGeo, gunM.black, [side * 0.176, 0.0, -0.64 + i * 0.06], [0.012, 0.025, 0.025]);
      }
    }

    mesh(body, boxGeo, gunM.black, [0, 0.145, -0.31], [0.17, 0.035, 0.76]);
    for (let i = 0; i < 13; i++) {
      mesh(body, boxGeo, gunM.darkMetal, [0, 0.168, -0.66 + i * 0.058], [0.18, 0.018, 0.022]);
    }

    const optic = new THREE.Group();
    optic.position.set(0, 0.218, -0.27);
    body.add(optic);
    beam(optic, gunM.black, [0, 0.015, 0], 0.27, 0.064);
    beam(optic, gunM.darkMetal, [0, 0.015, -0.095], 0.052, 0.075);
    beam(optic, gunM.darkMetal, [0, 0.015, 0.095], 0.052, 0.075);
    beam(optic, gunM.lens, [0, 0.015, -0.14], 0.012, 0.049);
    beam(optic, gunM.glass, [0, 0.015, 0.14], 0.012, 0.049);
    beam(optic, gunM.black, [0, 0.105, 0], 0.13, 0.037, "y");
    beam(optic, gunM.darkMetal, [0, 0.178, 0], 0.065, 0.058, "y");
    mesh(optic, boxGeo, gunM.black, [0, -0.075, 0], [0.23, 0.045, 0.21]);

    mesh(body, boxGeo, gunM.black, [0.157, 0.045, -0.015], [0.018, 0.075, 0.18]);
    mesh(body, boxGeo, gunM.darkMetal, [0.17, 0.045, -0.015], [0.012, 0.045, 0.12]);
    beam(body, gunM.darkMetal, [0.175, -0.025, 0.08], 0.045, 0.022, "x");
    for (const side of [-1, 1]) {
      for (const z of [-0.12, 0.1, 0.27]) {
        const pin = mesh(body, lowSphereGeo, gunM.darkMetal, [side * 0.163, -0.055, z], [0.022, 0.022, 0.022]);
        pin.rotation.x = Math.PI / 2;
      }
    }

    mesh(body, new THREE.TorusGeometry(0.085, 0.012, 8, 24, Math.PI), gunM.darkMetal,
      [0, -0.16, 0.205], [1, 1, 1], [0, 0, Math.PI]);
    mesh(body, extrudedProfile([
      [-0.075, 0.105], [0.075, 0.105], [0.067, -0.2],
      [0.03, -0.29], [-0.045, -0.29], [-0.082, -0.19]
    ], 0.17, 0.012), gunM.rubber, [0, -0.245, 0.23], [1, 1, 1], [0.13, 0, 0]);
    for (let i = 0; i < 5; i++) {
      mesh(body, boxGeo, gunM.black, [0, -0.22 - i * 0.034, 0.322], [0.105, 0.012, 0.012]);
    }

    const magazineRoot = new THREE.Group();
    magazineRoot.position.set(0, -0.19, 0.08);
    body.add(magazineRoot);
    mesh(magazineRoot, extrudedProfile([
      [-0.088, 0.12], [0.088, 0.12], [0.088, -0.1],
      [0.07, -0.24], [0.04, -0.34], [-0.055, -0.32],
      [-0.082, -0.22]
    ], 0.15, 0.012), gunM.black, [0, -0.13, 0], [1, 1, 1]);
    for (let i = 0; i < 6; i++) {
      mesh(magazineRoot, boxGeo, gunM.darkMetal, [0, -0.2 - i * 0.035, 0.082], [0.145, 0.012, 0.012]);
    }
    mesh(magazineRoot, boxGeo, gunM.brass, [0.09, -0.07, 0.0], [0.008, 0.09, 0.085]);
    mesh(magazineRoot, boxGeo, gunM.status, [0.095, -0.07, 0.0], [0.01, 0.03, 0.035]);

    beam(body, gunM.darkMetal, [0, 0.0, 0.38], 0.42, 0.052);
    for (let i = 0; i < 5; i++) {
      mesh(body, boxGeo, gunM.black, [0, 0.0, 0.21 + i * 0.065], [0.118, 0.012, 0.018]);
    }
    mesh(body, boxGeo, gunM.polymer, [0, 0.018, 0.61], [0.25, 0.19, 0.34]);
    mesh(body, boxGeo, gunM.rubber, [0, -0.005, 0.78], [0.265, 0.22, 0.045]);
    mesh(body, boxGeo, gunM.black, [0, 0.095, 0.59], [0.19, 0.035, 0.25]);

    mesh(body, boxGeo, gunM.black, [-0.157, 0.035, -0.045], [0.014, 0.075, 0.15]);
    mesh(body, boxGeo, gunM.status, [-0.167, 0.035, -0.045], [0.008, 0.018, 0.075]);
    mesh(body, new THREE.TorusGeometry(0.075, 0.011, 6, 18), gunM.darkMetal,
      [0, -0.03, 0.91], [1, 1, 1], [Math.PI / 2, 0, 0]);

    const muzzle = new THREE.Group();
    muzzle.position.set(0, 0.018, -1.345);
    body.add(muzzle);
    beam(muzzle, gunM.darkMetal, [0, 0, 0], 0.13, 0.086);
    for (const side of [-1, 1]) {
      mesh(muzzle, boxGeo, gunM.black, [side * 0.066, 0, 0], [0.028, 0.05, 0.075]);
      mesh(muzzle, boxGeo, gunM.darkMetal, [side * 0.068, 0, -0.025], [0.012, 0.018, 0.035]);
    }
    beam(muzzle, gunM.black, [0, 0, -0.071], 0.016, 0.055);

    mergeStaticMeshes(body, [magazineRoot]);
    mergeStaticMeshes(magazineRoot);

    root.position.set(0.34, -0.3, -0.61);
    root.rotation.set(-0.04, -0.025, -0.025);
    root.scale.setScalar(0.77);
    root.traverse((object) => {
      if (!object.isMesh) return;
      object.renderOrder = 10000;
      object.material = object.material.clone();
      object.material.depthTest = false;
      object.material.depthWrite = false;
    });
    camera.add(root);

    const flash = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffdfa5,
      transparent: true,
      opacity: 0.86,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const flashCore = mesh(flash, new THREE.ConeGeometry(0.09, 0.32, 8), flashMat,
      [0, 0, -0.13], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    flashCore.renderOrder = 10002;
    const flashLight = new THREE.PointLight(0xffbd75, 0, 4);
    flash.add(flashLight);
    flashLight.position.z = -0.12;
    flash.position.set(0.34, -0.285, -1.59);
    camera.add(flash);

    return { root, flash, flashLight, magazineRoot };
  }

  function makeSentinel(index) {
    const root = new THREE.Group();
    root.name = "FRACTURE / sentinel " + index;
    const shell = mesh(root, dodecaGeo, M.droneShell, [0, 0, 0], [0.53, 0.46, 0.49]);
    const lower = mesh(root, sphereGeo, M.droneDark, [0, -0.17, 0], [0.43, 0.22, 0.43]);
    const core = mesh(root, icoGeo, M.droneCore, [0, 0.02, -0.37], [0.25, 0.25, 0.18]);
    const lens = mesh(root, sphereGeo, M.droneRed, [0, 0.02, -0.48], [0.13, 0.13, 0.07]);
    const halo = mesh(root, torusGeo, M.droneCore, [0, 0, 0], [0.72, 0.72, 0.72], [Math.PI / 2.5, 0, 0]);
    const innerRing = mesh(root, torusGeo, M.dronePlate, [0, 0, 0], [0.53, 0.53, 0.53], [0, Math.PI / 2, 0]);
    const crown = mesh(root, sphereGeo, M.dronePlate, [0, 0.37, 0], [0.16, 0.09, 0.16]);
    const fins = [];
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2 + Math.PI / 4;
      fins.push(mesh(root, boxGeo, M.dronePlate,
        [Math.cos(angle) * 0.55, Math.sin(angle) * 0.22, 0.015],
        [0.38, 0.12, 0.26], [0, 0, angle]));
      mesh(root, smallCylinderGeo, M.droneDark,
        [Math.cos(angle) * 0.65, Math.sin(angle) * 0.25, 0.12],
        [0.13, 0.27, 0.13], [Math.PI / 2, 0, angle]);
      mesh(root, sphereGeo, M.droneCore,
        [Math.cos(angle) * 0.65, Math.sin(angle) * 0.25, 0.265],
        [0.075, 0.075, 0.075]);
    }
    mesh(root, smallCylinderGeo, M.dronePlate, [0, 0.52, 0.05], [0.035, 0.32, 0.035]);
    mesh(root, sphereGeo, M.droneCore, [0, 0.68, 0.05], [0.075, 0.075, 0.075]);
    root.userData = { shell, lower, core, lens, halo, innerRing, crown, fins, index };
    scene.add(root);
    return root;
  }

  function makeCrate(kind, index) {
    const root = new THREE.Group();
    root.name = "FRACTURE / " + kind + " supply crate " + index;
    const accent = kind === "ammo" ? M.crateAmber : kind === "surge" ? M.crateViolet : M.crateCyan;
    mesh(root, boxGeo, M.crateDark, [0, 0, 0], [1.02, 0.66, 0.88]);
    mesh(root, boxGeo, M.crateSteel, [0, 0.04, 0], [0.94, 0.57, 0.8]);
    mesh(root, boxGeo, M.crateLid, [0, 0.355, 0], [1.08, 0.12, 0.94]);
    mesh(root, boxGeo, M.crateDark, [0, 0.423, 0], [0.84, 0.025, 0.68]);
    mesh(root, boxGeo, accent, [0, 0.442, 0], [0.57, 0.016, 0.055]);
    mesh(root, boxGeo, M.crateEdge, [0, 0.442, 0], [0.045, 0.018, 0.34]);
    for (const x of [-0.47, 0.47]) {
      for (const z of [-0.39, 0.39]) {
        mesh(root, boxGeo, M.crateEdge, [x, 0.02, z], [0.105, 0.72, 0.105]);
        mesh(root, boxGeo, M.crateDark, [x, 0.39, z], [0.145, 0.11, 0.145]);
        mesh(root, lowSphereGeo, accent, [x, 0.455, z], [0.04, 0.04, 0.04]);
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = -0.3 + i * 0.15;
      mesh(root, boxGeo, M.crateDark, [x, 0.02, -0.445], [0.065, 0.19, 0.025]);
      mesh(root, boxGeo, M.crateDark, [x, 0.02, 0.445], [0.065, 0.19, 0.025]);
    }
    for (const side of [-1, 1]) {
      mesh(root, boxGeo, M.crateDark, [side * 0.515, 0.03, 0], [0.035, 0.18, 0.31]);
      mesh(root, boxGeo, M.crateEdge, [side * 0.54, 0.03, 0], [0.025, 0.09, 0.2]);
      mesh(root, boxGeo, accent, [side * 0.541, 0.04, 0], [0.012, 0.026, 0.12]);
    }
    const label = mesh(root, boxGeo, M.crateDark, [0, 0.13, -0.455], [0.31, 0.19, 0.025]);
    mesh(root, boxGeo, accent, [0, 0.14, -0.472], [0.2, 0.035, 0.012]);
    mesh(root, boxGeo, M.crateEdge, [0, 0.08, -0.472], [0.12, 0.012, 0.012]);
    mergeStaticMeshes(root);
    root.userData.kind = kind;
    scene.add(root);
    return root;
  }

  const atmospherePalette = [
    { fog: 0x9a9a8b, density: 0.0062, sky: 0xb9c7d1, ground: 0x37372f, key: 0xffdfb2, fill: 0x91a8c0, keyPower: 1.85, fillPower: 0.58 },
    { fog: 0x8aa17b, density: 0.0085, sky: 0xb8d2b0, ground: 0x293b2a, key: 0xffe0b2, fill: 0x8bb5a0, keyPower: 1.7, fillPower: 0.52 },
    { fog: 0xb99a73, density: 0.0052, sky: 0xd9c19a, ground: 0x493a2c, key: 0xffe0b5, fill: 0xc0a078, keyPower: 2.05, fillPower: 0.48 },
    { fog: 0x8b999e, density: 0.0068, sky: 0xc0d0d8, ground: 0x343b40, key: 0xe5f1ff, fill: 0x9bbbd4, keyPower: 1.55, fillPower: 0.72 },
    { fog: 0x8ba58a, density: 0.0098, sky: 0xc4d7c3, ground: 0x293c31, key: 0xffe5c3, fill: 0x9abfae, keyPower: 1.55, fillPower: 0.62 },
    { fog: 0xc2a96d, density: 0.0048, sky: 0xd9c59b, ground: 0x493b27, key: 0xffd69a, fill: 0xb7a17c, keyPower: 2.2, fillPower: 0.4 },
    { fog: 0x9eb9c7, density: 0.0074, sky: 0xd7e8f0, ground: 0x344650, key: 0xe6f4ff, fill: 0xa8c8df, keyPower: 1.65, fillPower: 0.82 },
    { fog: 0x8b6960, density: 0.0065, sky: 0xb98c76, ground: 0x302321, key: 0xffb77e, fill: 0x9d7065, keyPower: 2.15, fillPower: 0.36 }
  ];
  let atmosphereStats = { biome: -1, fogDensity: 0, fogColor: 0, lighting: "default" };
  function updateAtmosphere(biome) {
    const index = Math.max(0, Math.min(7, biome | 0));
    if (atmosphereStats.biome === index) return;
    const preset = atmospherePalette[index];
    const fogColor = new THREE.Color(preset.fog);
    if (!scene.fog || !(scene.fog instanceof THREE.FogExp2)) {
      scene.fog = new THREE.FogExp2(fogColor, preset.density);
    } else {
      scene.fog.color.copy(fogColor);
      scene.fog.density = preset.density;
    }
    hemisphereLight.color.setHex(preset.sky);
    hemisphereLight.groundColor.setHex(preset.ground);
    hemisphereLight.intensity = index === 6 ? 1.62 : 1.42;
    keyLight.color.setHex(preset.key);
    keyLight.intensity = preset.keyPower;
    coolFill.color.setHex(preset.fill);
    coolFill.intensity = preset.fillPower;
    atmosphereStats = {
      biome: index,
      fogDensity: preset.density,
      fogColor: "#" + preset.fog.toString(16).padStart(6, "0"),
      lighting: "biome-calibrated"
    };
  }

  const biomePalette = [
    { top: "#756d60", side: "#48433c", detail: 0x8f8475 },
    { top: "#496b43", side: "#3c4635", detail: 0x658b4d },
    { top: "#8a7358", side: "#554737", detail: 0x9c8462 },
    { top: "#656d70", side: "#41474b", detail: 0x858b8c },
    { top: "#536f47", side: "#344536", detail: 0x739052 },
    { top: "#827b43", side: "#524d32", detail: 0xb0a05b },
    { top: "#9aadb4", side: "#536872", detail: 0xc8dce2 },
    { top: "#5c4940", side: "#302b2a", detail: 0x8e5944 }
  ];
  const topTextures = biomePalette.map((p, i) => noiseTexture(p.top, 1200 + i, 3));
  const sideTextures = biomePalette.map((p, i) => noiseTexture(p.side, 1300 + i, 2));
  const topMaterials = topTextures.map((texture) => new THREE.MeshStandardMaterial({
    map: texture,
    bumpMap: texture,
    bumpScale: 0.022,
    roughness: 0.98,
    metalness: 0.015,
    color: 0xffffff
  }));
  const sideMaterials = sideTextures.map((texture) => new THREE.MeshStandardMaterial({
    map: texture,
    bumpMap: texture,
    bumpScale: 0.075,
    roughness: 0.96,
    metalness: 0.015,
    side: THREE.DoubleSide
  }));

  function platformTopGeometry(hx, hz, seed) {
    const divisions = 16;
    const positions = [], uvs = [], indices = [];
    const rand = seeded(seed + 41);
    for (let z = 0; z <= divisions; z++) {
      for (let x = 0; x <= divisions; x++) {
        const px = -hx + (2 * hx * x) / divisions;
        const pz = -hz + (2 * hz * z) / divisions;
        const edge = x === 0 || z === 0 || x === divisions || z === divisions;
        const y = edge ? 0 : (rand() - 0.5) * 0.026;
        positions.push(px, y, pz);
        uvs.push(px * 0.55, pz * 0.55);
      }
    }
    for (let z = 0; z < divisions; z++) {
      for (let x = 0; x < divisions; x++) {
        const a = z * (divisions + 1) + x;
        const b = a + 1;
        const c = a + divisions + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function platformSideGeometry(hx, hz, thickness, seed) {
    const segments = 16;
    const outline = [];
    for (let i = 0; i < segments; i++) outline.push([-hx + (2 * hx * i) / segments, -hz]);
    for (let i = 0; i < segments; i++) outline.push([hx, -hz + (2 * hz * i) / segments]);
    for (let i = 0; i < segments; i++) outline.push([hx - (2 * hx * i) / segments, hz]);
    for (let i = 0; i < segments; i++) outline.push([-hx, hz - (2 * hz * i) / segments]);
    const rand = seeded(seed + 83);
    const rings = [
      { scale: 1, y: 0 },
      { scale: 0.975, y: -thickness * 0.18 },
      { scale: 0.86, y: -thickness * 0.58 },
      { scale: 0.72, y: -thickness }
    ];
    const positions = [], uvs = [], indices = [];
    for (let ring = 0; ring < rings.length; ring++) {
      const r = rings[ring];
      for (let i = 0; i < outline.length; i++) {
        const [x, z] = outline[i];
        const jitter = ring === 0 ? 0 : (rand() - 0.5) * ring * 0.16;
        positions.push(
          x * r.scale + jitter,
          r.y + (ring === 0 ? 0 : (rand() - 0.5) * ring * 0.16),
          z * r.scale + jitter
        );
        uvs.push(i / outline.length * 4, ring * 0.7);
      }
    }
    const count = outline.length;
    for (let ring = 0; ring < rings.length - 1; ring++) {
      for (let i = 0; i < count; i++) {
        const a = ring * count + i;
        const b = ring * count + (i + 1) % count;
        const c = (ring + 1) * count + i;
        const d = (ring + 1) * count + (i + 1) % count;
        indices.push(a, b, c, b, d, c);
      }
    }
    const bottomCenter = positions.length / 3;
    positions.push(0, -thickness * 1.015, 0);
    uvs.push(2, 2);
    const last = (rings.length - 1) * count;
    for (let i = 0; i < count; i++) indices.push(last + i, last + (i + 1) % count, bottomCenter);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const terrainCapacity = 512;
  const terrainTopInstances = new THREE.InstancedMesh(
    platformTopGeometry(1, 1, 501),
    topMaterials[0],
    terrainCapacity
  );
  const terrainSideInstances = new THREE.InstancedMesh(
    platformSideGeometry(1, 1, 1, 907),
    sideMaterials[0],
    terrainCapacity
  );
  terrainTopInstances.name = "FRACTURE / batched terrain tops";
  terrainSideInstances.name = "FRACTURE / batched terrain cliffs";
  terrainTopInstances.frustumCulled = false;
  terrainSideInstances.frustumCulled = false;
  terrainTopInstances.count = 0;
  terrainSideInstances.count = 0;
  scene.add(terrainTopInstances, terrainSideInstances);

  const terrainRoots = [];
  const environmentObjects = [];
  let continuousLandscapeMeshes = [];
  let continuousLandscapeStats = {
    enabled: false, level: -1, biome: -1, meshCount: 0,
    vertices: 0, triangles: 0, width: 0, depth: 0, clearance: 0,
    details: { plants: 0, foliage: 0, rocks: 0, accents: 0, total: 0 }
  };
  let terrainStageKey = "";
  let terrainBuilds = 0;
  const windmillRotors = [];
  let environmentStats = {
    biome: -1,
    propCount: 0,
    trees: 0,
    landforms: 0,
    buildings: 0,
    buildingWindows: 0,
    towers: 0,
    ruins: 0,
    windmills: 0,
    grassPatches: 0,
    landmarks: 0
  };
  const detailCapacity = 2500;
  const grassGeo = new THREE.ConeGeometry(0.047, 0.34, 4);
  grassGeo.translate(0, 0.17, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x78915a, roughness: 0.97, metalness: 0 });
  const grassInstances = new THREE.InstancedMesh(grassGeo, grassMat, detailCapacity);
  grassInstances.frustumCulled = false;
  scene.add(grassInstances);
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x827d73, roughness: 0.98, metalness: 0, flatShading: true });
  const rockInstances = new THREE.InstancedMesh(rockGeo, rockMat, detailCapacity);
  rockInstances.frustumCulled = false;
  scene.add(rockInstances);
  const dummy = new THREE.Object3D();

  const hazardCapacity = 128;
  const hazardMetal = new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 0.78, roughness: 0.36
  });
  const hazardGlass = new THREE.MeshStandardMaterial({
    color: 0xffffff, metalness: 0.24, roughness: 0.22,
    emissive: 0x31515b, emissiveIntensity: 0.7
  });
  const hazardGlow = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false,
    side: THREE.DoubleSide
  });
  const ventPlumeMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false,
    side: THREE.DoubleSide
  });
  const hazardTint = {
    idle: new THREE.Color(0x61cbd5),
    warning: new THREE.Color(0xffb34f),
    active: new THREE.Color(0xff4658),
    vent: new THREE.Color(0xa7ff58)
  };
  const makeHazardBatch = (name, geometry, material, capacity = hazardCapacity) => {
    const batch = new THREE.InstancedMesh(geometry, material, capacity);
    batch.name = "FRACTURE / " + name;
    batch.frustumCulled = false;
    batch.count = 0;
    scene.add(batch);
    return batch;
  };
  const hazardMeshes = {
    laserPosts: makeHazardBatch("laser emitter housings", cylinderGeo, hazardMetal, hazardCapacity * 2),
    laserLenses: makeHazardBatch("laser emitter lenses", sphereGeo, hazardGlass, hazardCapacity * 2),
    laserBeams: makeHazardBatch("timed laser beams", boxGeo, hazardGlow),
    crusherRails: makeHazardBatch("crusher guide rails", cylinderGeo, hazardMetal, hazardCapacity * 2),
    crusherRams: makeHazardBatch("crusher hydraulic rams", cylinderGeo, hazardMetal),
    crusherHeads: makeHazardBatch("crusher impact heads", cylinderGeo, hazardMetal),
    crusherBands: makeHazardBatch("crusher warning collars", torusGeo, hazardGlow),
    ventRims: makeHazardBatch("vent retaining rings", torusGeo, hazardMetal),
    ventNozzles: makeHazardBatch("vent nozzle housings", cylinderGeo, hazardMetal),
    ventPlumes: makeHazardBatch("vent pressure plumes", new THREE.ConeGeometry(0.42, 1, 12, 1, true), ventPlumeMaterial)
  };
  const hazardStats = { laser: 0, crusher: 0, vent: 0, active: 0, warning: 0, total: 0 };

  function writeHazardInstance(batch, index, position, scale, rotation = [0, 0, 0], color = null) {
    dummy.position.set(position[0], position[1], position[2]);
    dummy.rotation.set(rotation[0], rotation[1], rotation[2]);
    dummy.scale.set(scale[0], scale[1], scale[2]);
    dummy.updateMatrix();
    batch.setMatrixAt(index, dummy.matrix);
    if (color) batch.setColorAt(index, color);
  }

  function finishHazardBatch(batch, count) {
    batch.count = count;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  }

  function clearHazards() {
    for (const batch of Object.values(hazardMeshes)) batch.count = 0;
    hazardStats.laser = hazardStats.crusher = hazardStats.vent = 0;
    hazardStats.active = hazardStats.warning = hazardStats.total = 0;
  }

  function syncHazards(view) {
    let laser = 0, crusher = 0, vent = 0, active = 0, warning = 0;
    let laserPostIndex = 0, laserLensIndex = 0, laserBeamIndex = 0;
    let crusherRailIndex = 0, crusherRamIndex = 0, crusherHeadIndex = 0, crusherBandIndex = 0;
    let ventRimIndex = 0, ventNozzleIndex = 0, ventPlumeIndex = 0;

    for (const p of view.platforms || []) {
      if (!p.on) continue;
      const gravity = p.gravity < 0 ? -1 : 1;
      const surface = p.surfaceY;
      const isActive = !!p.hazardOn;
      const isWarning = !!p.warnOn;
      if (isActive) active++;
      else if (isWarning) warning++;

      if (p.kind === 11) {
        laser++;
        const tint = isActive ? hazardTint.active : isWarning ? hazardTint.warning : hazardTint.idle;
        for (const side of [-1, 1]) {
          const x = p.x + side * p.hx * 0.82;
          writeHazardInstance(
            hazardMeshes.laserPosts, laserPostIndex++,
            [x, surface + gravity * 0.42, p.z],
            [0.22, 0.84, 0.22]
          );
          writeHazardInstance(
            hazardMeshes.laserLenses, laserLensIndex++,
            [x, surface + gravity * 0.88, p.z],
            [0.19, 0.19, 0.19], [0, 0, 0], tint
          );
        }
        writeHazardInstance(
          hazardMeshes.laserBeams, laserBeamIndex++,
          [p.x, surface + gravity * 0.72, p.z],
          [Math.max(1, p.hx * 1.64), 0.045, 0.075],
          [0, 0, 0], tint
        );
      } else if (p.kind === 12) {
        crusher++;
        const tint = isActive ? hazardTint.active : isWarning ? hazardTint.warning : hazardTint.idle;
        for (const side of [-1, 1]) {
          writeHazardInstance(
            hazardMeshes.crusherRails, crusherRailIndex++,
            [p.x + side * p.hx * 0.55, surface + gravity * 2.58, p.z],
            [0.075, 2.58, 0.075]
          );
        }
        const headY = Number.isFinite(p.crusherY) ? p.crusherY : surface + gravity * 3.2;
        const topY = surface + gravity * 5.45;
        const ramLength = Math.max(0.25, Math.abs(topY - headY));
        writeHazardInstance(
          hazardMeshes.crusherRams, crusherRamIndex++,
          [p.x, (topY + headY) * 0.5, p.z],
          [0.14, ramLength, 0.14]
        );
        writeHazardInstance(
          hazardMeshes.crusherHeads, crusherHeadIndex++,
          [p.x, headY, p.z],
          [1.18, 0.48, 1.18], [0, 0, 0], tint
        );
        writeHazardInstance(
          hazardMeshes.crusherBands, crusherBandIndex++,
          [p.x, headY + gravity * 0.29, p.z],
          [0.98, 1, 0.98], [Math.PI / 2, 0, 0], tint
        );
      } else if (p.kind === 13) {
        vent++;
        const tint = isActive ? hazardTint.vent : isWarning ? hazardTint.warning : hazardTint.idle;
        const rotation = [gravity < 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0];
        writeHazardInstance(
          hazardMeshes.ventRims, ventRimIndex++,
          [p.x, surface + gravity * 0.1, p.z],
          [1.16, 1, 1.16], rotation
        );
        writeHazardInstance(
          hazardMeshes.ventNozzles, ventNozzleIndex++,
          [p.x, surface + gravity * 0.25, p.z],
          [0.48, 0.34, 0.48], [0, 0, 0], tint
        );
        const plumeHeight = isActive ? 3.2 : isWarning ? 0.78 : 0.035;
        writeHazardInstance(
          hazardMeshes.ventPlumes, ventPlumeIndex++,
          [p.x, surface + gravity * (0.46 + plumeHeight * 0.5), p.z],
          [isActive ? 0.82 : 0.42, plumeHeight, isActive ? 0.82 : 0.42],
          [gravity < 0 ? Math.PI : 0, 0, (view.time || 0) * 0.22],
          tint
        );
      }
    }

    finishHazardBatch(hazardMeshes.laserPosts, laserPostIndex);
    finishHazardBatch(hazardMeshes.laserLenses, laserLensIndex);
    finishHazardBatch(hazardMeshes.laserBeams, laserBeamIndex);
    finishHazardBatch(hazardMeshes.crusherRails, crusherRailIndex);
    finishHazardBatch(hazardMeshes.crusherRams, crusherRamIndex);
    finishHazardBatch(hazardMeshes.crusherHeads, crusherHeadIndex);
    finishHazardBatch(hazardMeshes.crusherBands, crusherBandIndex);
    finishHazardBatch(hazardMeshes.ventRims, ventRimIndex);
    finishHazardBatch(hazardMeshes.ventNozzles, ventNozzleIndex);
    finishHazardBatch(hazardMeshes.ventPlumes, ventPlumeIndex);

    hazardStats.laser = laser;
    hazardStats.crusher = crusher;
    hazardStats.vent = vent;
    hazardStats.active = active;
    hazardStats.warning = warning;
    hazardStats.total = laser + crusher + vent;
  }

  let grassDefs = [];
  let rockDefs = [];

  function createContinuousLandscape(view, biome) {
    const platforms = view.platforms || [];
    if (!platforms.length) return;
    const minX = Math.min(...platforms.map((p) => p.x - p.hx));
    const maxX = Math.max(...platforms.map((p) => p.x + p.hx));
    const minZ = Math.min(...platforms.map((p) => p.z - p.hz));
    const maxZ = Math.max(...platforms.map((p) => p.z + p.hz));
    const lowestSurface = Math.min(...platforms.map((p) => p.surfaceY));
    const routeWidth = Math.max(1, maxX - minX);
    const routeDepth = Math.max(1, maxZ - minZ);
    const margin = Math.max(56, Math.min(112, Math.max(routeWidth, routeDepth) * 0.055 + 36));
    const worldMinX = minX - margin, worldMaxX = maxX + margin;
    const worldMinZ = minZ - margin, worldMaxZ = maxZ + margin;
    const width = worldMaxX - worldMinX, depth = worldMaxZ - worldMinZ;
    const segmentsX = Math.max(40, Math.min(84, Math.ceil(width / 7.5)));
    const segmentsZ = Math.max(40, Math.min(84, Math.ceil(depth / 7.5)));
    const baseY = lowestSurface - 48, bottomY = baseY - 52;
    const noiseSize = 14;
    const rand = seeded((view.level + 1) * 19081 + biome * 13007 + 431);
    const noiseField = Array.from({ length: (noiseSize + 1) * (noiseSize + 1) }, () => rand() * 2 - 1);
    const smooth = (value) => value * value * (3 - 2 * value);
    const sampleNoise = (u, v) => {
      const px = u * noiseSize, pz = v * noiseSize;
      const x0 = Math.min(noiseSize - 1, Math.floor(px)), z0 = Math.min(noiseSize - 1, Math.floor(pz));
      const x1 = x0 + 1, z1 = z0 + 1;
      const tx = smooth(px - x0), tz = smooth(pz - z0);
      const a = noiseField[z0 * (noiseSize + 1) + x0];
      const b = noiseField[z0 * (noiseSize + 1) + x1];
      const c = noiseField[z1 * (noiseSize + 1) + x0];
      const d = noiseField[z1 * (noiseSize + 1) + x1];
      const top = a + (b - a) * tx, lower = c + (d - c) * tx;
      return top + (lower - top) * tz;
    };
    const positions = [], uvs = [], indices = [];
    let maxTerrainY = -Infinity;
    const phase = rand() * Math.PI * 2;
    const terrainHeightAt = (u, v) => {
      const nx = u * 2 - 1, nz = v * 2 - 1;
      const edge = Math.max(Math.abs(nx), Math.abs(nz));
      const rim = smooth(Math.max(0, Math.min(1, (edge - 0.38) / 0.62)));
      const broadRidge = Math.sin((nx * 1.85 + nz * 0.62 + phase) * Math.PI) *
        Math.cos((nz * 2.35 - nx * 0.36 - phase) * Math.PI) * 1.35;
      return Math.min(lowestSurface - 24, baseY + rim * 14 + broadRidge + sampleNoise(u, v) * 2.2);
    };
    for (let z = 0; z <= segmentsZ; z++) {
      const v = z / segmentsZ, nz = v * 2 - 1;
      for (let x = 0; x <= segmentsX; x++) {
        const u = x / segmentsX, nx = u * 2 - 1;
        const y = terrainHeightAt(u, v);
        const worldX = worldMinX + u * width, worldZ = worldMinZ + v * depth;
        positions.push(worldX, y, worldZ);
        uvs.push((worldX - worldMinX) * 0.024, (worldZ - worldMinZ) * 0.024);
        maxTerrainY = Math.max(maxTerrainY, y);
      }
    }
    for (let z = 0; z < segmentsZ; z++) for (let x = 0; x < segmentsX; x++) {
      const a = z * (segmentsX + 1) + x, b = a + 1, c = a + segmentsX + 1, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
    const groundGeometry = new THREE.BufferGeometry();
    groundGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    groundGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    groundGeometry.setIndex(indices);
    groundGeometry.computeVertexNormals();
    groundGeometry.computeBoundingSphere();
    const groundMaterial = new THREE.MeshStandardMaterial({
      map: topTextures[biome], bumpMap: topTextures[biome], bumpScale: 0.11,
      roughness: 0.99, metalness: 0, side: THREE.DoubleSide
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.name = "FRACTURE / continuous biome valley";
    ground.frustumCulled = true;
    ground.receiveShadow = false;

    const perimeter = [];
    for (let x = 0; x <= segmentsX; x++) perimeter.push(x);
    for (let z = 1; z <= segmentsZ; z++) perimeter.push(z * (segmentsX + 1) + segmentsX);
    for (let x = segmentsX - 1; x >= 0; x--) perimeter.push(segmentsZ * (segmentsX + 1) + x);
    for (let z = segmentsZ - 1; z > 0; z--) perimeter.push(z * (segmentsX + 1));
    const cliffPositions = [], cliffUvs = [], cliffIndices = [];
    for (let i = 0; i < perimeter.length; i++) {
      const a = perimeter[i] * 3, b = perimeter[(i + 1) % perimeter.length] * 3;
      const offset = cliffPositions.length / 3;
      const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
      const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
      cliffPositions.push(ax, ay, az, bx, by, bz, ax, bottomY, az, bx, bottomY, bz);
      const distance = i / perimeter.length * 8;
      cliffUvs.push(distance, 0, distance + 0.08, 0, distance, 5, distance + 0.08, 5);
      cliffIndices.push(offset, offset + 2, offset + 1, offset + 1, offset + 2, offset + 3);
    }
    const cliffGeometry = new THREE.BufferGeometry();
    cliffGeometry.setAttribute("position", new THREE.Float32BufferAttribute(cliffPositions, 3));
    cliffGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(cliffUvs, 2));
    cliffGeometry.setIndex(cliffIndices);
    cliffGeometry.computeVertexNormals();
    cliffGeometry.computeBoundingSphere();
    const cliffMaterial = new THREE.MeshStandardMaterial({
      map: sideTextures[biome], bumpMap: sideTextures[biome], bumpScale: 0.075,
      roughness: 0.98, metalness: 0, side: THREE.DoubleSide
    });
    const cliffs = new THREE.Mesh(cliffGeometry, cliffMaterial);
    cliffs.name = "FRACTURE / continuous valley cutaway";
    cliffs.frustumCulled = true;
    scene.add(ground, cliffs);
    continuousLandscapeMeshes.push(ground, cliffs);

    /*
     * Ground-level biome dressing samples the same deterministic height field.
     * Four instanced batches keep the detail dense without creating object spam.
     */
    const detailProfiles = [
      { plants: 28, foliage: 0, rocks: 145, accents: 120 },
      { plants: 150, foliage: 110, rocks: 120, accents: 65 },
      { plants: 70, foliage: 25, rocks: 180, accents: 72 },
      { plants: 24, foliage: 0, rocks: 155, accents: 132 },
      { plants: 190, foliage: 160, rocks: 105, accents: 54 },
      { plants: 175, foliage: 90, rocks: 95, accents: 60 },
      { plants: 85, foliage: 0, rocks: 140, accents: 145 },
      { plants: 65, foliage: 0, rocks: 170, accents: 145 }
    ];
    const detailColors = [
      { plants: [0x526b48, 0x6c7d50], foliage: [0x455b3c], rocks: [0x505960, 0x727a7c, 0x333b41], accents: [0x354047, 0x687176] },
      { plants: [0x376b42, 0x5b8a4c, 0x7b9c55], foliage: [0x315c3c, 0x477449, 0x6c8b4e], rocks: [0x555b51, 0x77796a, 0x444b43], accents: [0x446a49, 0x678252] },
      { plants: [0x7f7449, 0xa09258, 0x9b8650], foliage: [0x77734b], rocks: [0x756b5d, 0x95836e, 0x554d45], accents: [0x78684f, 0x9a805c] },
      { plants: [0x526d4d, 0x7b8750], foliage: [0x455e4d], rocks: [0x555c60, 0x737a7c, 0x41484c], accents: [0x35434b, 0x66757b] },
      { plants: [0x286744, 0x3b8750, 0x62a05e], foliage: [0x245b3b, 0x32724a, 0x4f8c51], rocks: [0x4c6254, 0x6b7965, 0x354c42], accents: [0x2f6448, 0x4f8657] },
      { plants: [0x9b9149, 0xb7a451, 0xc1b76b], foliage: [0x817e43, 0xa49a4d], rocks: [0x69634b, 0x90815d, 0x514c3b], accents: [0x897944, 0xb2a153] },
      { plants: [0x82a8bc, 0xb1d1df, 0x6b91a8], foliage: [0x7398ac], rocks: [0x526e80, 0x7895a3, 0x3d5668], accents: [0x8bc6dc, 0xb7deeb] },
      { plants: [0x725046, 0x98604a, 0xb16a42], foliage: [0x5d493f], rocks: [0x393338, 0x5b4841, 0x29262b], accents: [0x6f3930, 0x9f4b32] }
    ];
    const profile = detailProfiles[biome];
    const colors = detailColors[biome];
    const detailRand = seeded((view.level + 1) * 48179 + biome * 3907 + 733);
    const makeDetailBatch = (name, geometry, material, capacity) => {
      const batch = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
      batch.name = "FRACTURE / valley " + name;
      batch.frustumCulled = false;
      scene.add(batch);
      continuousLandscapeMeshes.push(batch);
      return batch;
    };
    const plantGeometry = new THREE.ConeGeometry(0.13, 1, 5, 1);
    plantGeometry.translate(0, 0.5, 0);
    const plantMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.96, metalness: 0, flatShading: true
    });
    const plantBatch = makeDetailBatch("ground flora", plantGeometry, plantMaterial, profile.plants * 4);
    const foliageGeometry = new THREE.IcosahedronGeometry(1, 1);
    const foliageMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.98, metalness: 0, flatShading: true
    });
    const foliageBatch = makeDetailBatch("low shrubs and fern crowns", foliageGeometry, foliageMaterial, profile.foliage);
    const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
    const rockMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.99, metalness: 0.015, flatShading: true
    });
    const rockBatch = makeDetailBatch("scattered valley stones", rockGeometry, rockMaterial, profile.rocks);
    const accentGeometry = biome === 0 || biome === 3
      ? new THREE.BoxGeometry(1, 1, 1)
      : biome === 6
        ? new THREE.ConeGeometry(0.62, 1, 5, 1)
        : biome === 7
          ? new THREE.ConeGeometry(0.72, 1, 6, 2)
          : new THREE.IcosahedronGeometry(1, 0);
    const accentMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: biome === 6 ? 0.34 : 0.9,
      metalness: biome === 6 ? 0.14 : 0.025, flatShading: true
    });
    const accentBatch = makeDetailBatch("biome-specific ground accents", accentGeometry, accentMaterial, profile.accents);
    const pickColor = (list) => list[Math.floor(detailRand() * list.length)];
    const pointOnTerrain = () => {
      const u = 0.035 + detailRand() * 0.93, v = 0.035 + detailRand() * 0.93;
      return {
        x: worldMinX + u * width,
        y: terrainHeightAt(u, v),
        z: worldMinZ + v * depth
      };
    };
    let plantIndex = 0, foliageIndex = 0, rockIndex = 0, accentIndex = 0;
    for (let patch = 0; patch < profile.plants; patch++) {
      const point = pointOnTerrain();
      const blades = 2 + Math.floor(detailRand() * 3);
      for (let blade = 0; blade < blades; blade++) {
        const height = (biome === 5 ? 1.05 : biome === 4 ? 1.15 : 0.78) +
          detailRand() * (biome === 6 || biome === 7 ? 1.55 : 1.05);
        const spread = 0.22 + detailRand() * 0.62;
        dummy.position.set(
          point.x + (detailRand() - 0.5) * 1.15,
          point.y + height * 0.5 + 0.005,
          point.z + (detailRand() - 0.5) * 1.15
        );
        dummy.rotation.set(
          (detailRand() - 0.5) * (biome === 4 ? 0.76 : 0.3),
          detailRand() * Math.PI * 2,
          (detailRand() - 0.5) * 0.42
        );
        dummy.scale.set(spread, height, spread * (0.55 + detailRand() * 0.35));
        dummy.updateMatrix();
        plantBatch.setMatrixAt(plantIndex, dummy.matrix);
        plantBatch.setColorAt(plantIndex, new THREE.Color(pickColor(colors.plants)));
        plantIndex++;
      }
    }
    for (let i = 0; i < profile.foliage; i++) {
      const point = pointOnTerrain(), scale = 0.48 + detailRand() * 1.05;
      dummy.position.set(point.x, point.y + scale * 0.52, point.z);
      dummy.rotation.set(detailRand() * 0.3, detailRand() * Math.PI * 2, detailRand() * 0.3);
      dummy.scale.set(scale * (0.9 + detailRand() * 0.45), scale * (0.42 + detailRand() * 0.26), scale * (0.9 + detailRand() * 0.45));
      dummy.updateMatrix();
      foliageBatch.setMatrixAt(foliageIndex, dummy.matrix);
      foliageBatch.setColorAt(foliageIndex, new THREE.Color(pickColor(colors.foliage)));
      foliageIndex++;
    }
    for (let i = 0; i < profile.rocks; i++) {
      const point = pointOnTerrain();
      const sx = 0.25 + detailRand() * (biome === 2 || biome === 7 ? 1.9 : 1.35);
      const sy = 0.16 + detailRand() * (biome === 6 || biome === 7 ? 1.0 : 0.58);
      const sz = 0.25 + detailRand() * (biome === 2 || biome === 7 ? 1.55 : 1.15);
      dummy.position.set(point.x, point.y + sy * 0.68, point.z);
      dummy.rotation.set(detailRand() * 0.5, detailRand() * Math.PI * 2, detailRand() * 0.5);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rockBatch.setMatrixAt(rockIndex, dummy.matrix);
      rockBatch.setColorAt(rockIndex, new THREE.Color(pickColor(colors.rocks)));
      rockIndex++;
    }
    for (let i = 0; i < profile.accents; i++) {
      const point = pointOnTerrain();
      const sx = 0.24 + detailRand() * (biome === 0 || biome === 3 ? 1.45 : 0.92);
      const sy = 0.2 + detailRand() * (biome === 6 || biome === 7 ? 2.25 : 1.0);
      const sz = 0.24 + detailRand() * (biome === 0 || biome === 3 ? 1.25 : 0.88);
      dummy.position.set(point.x, point.y + sy * 0.48, point.z);
      dummy.rotation.set(detailRand() * 0.55, detailRand() * Math.PI * 2, detailRand() * 0.55);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      accentBatch.setMatrixAt(accentIndex, dummy.matrix);
      accentBatch.setColorAt(accentIndex, new THREE.Color(pickColor(colors.accents)));
      accentIndex++;
    }
    const detailBatches = [
      [plantBatch, plantIndex], [foliageBatch, foliageIndex],
      [rockBatch, rockIndex], [accentBatch, accentIndex]
    ];
    for (const [batch, count] of detailBatches) {
      batch.count = count;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
    continuousLandscapeStats = {
      enabled: true, level: view.level, biome, meshCount: continuousLandscapeMeshes.length,
      vertices: positions.length / 3,
      triangles: indices.length / 3 + cliffIndices.length / 3,
      width, depth, clearance: lowestSurface - maxTerrainY,
      details: {
        plants: plantIndex, foliage: foliageIndex,
        rocks: rockIndex, accents: accentIndex,
        total: plantIndex + foliageIndex + rockIndex + accentIndex
      }
    };
  }

  function rebuildTerrain(view) {
    for (const object of continuousLandscapeMeshes) {
      scene.remove(object);
      object.geometry.dispose();
      object.material.dispose();
    }
    continuousLandscapeMeshes = [];
    continuousLandscapeStats = {
      enabled: false, level: view.level, biome: view.biome,
      meshCount: 0, vertices: 0, triangles: 0, width: 0, depth: 0, clearance: 0
    };
    for (const object of environmentObjects) {
      scene.remove(object);
      object.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        const shared = child.material && (
          topMaterials.includes(child.material) ||
          sideMaterials.includes(child.material) ||
          Object.values(M).includes(child.material)
        );
        if (child.material && !shared) {
          const disposeMaterial = (material) => {
            if (material.map) material.map.dispose();
            if (material.bumpMap && material.bumpMap !== material.map) material.bumpMap.dispose();
            material.dispose();
          };
          if (Array.isArray(child.material)) child.material.forEach(disposeMaterial);
          else disposeMaterial(child.material);
        }
      });
    }
    environmentObjects.length = 0;
    windmillRotors.length = 0;
    environmentStats = {
    biome: -1,
    propCount: 0,
    trees: 0,
    landforms: 0,
    buildings: 0,
    buildingWindows: 0,
    towers: 0,
    ruins: 0,
    windmills: 0,
    grassPatches: 0,
    landmarks: 0
  };
    for (const root of terrainRoots) root.visible = false;
    terrainRoots.length = 0;
    terrainTopInstances.count = 0;
    terrainSideInstances.count = 0;
    grassDefs = [];
    rockDefs = [];
    const biome = Math.max(0, Math.min(7, view.biome | 0));
    createContinuousLandscape(view, biome);
    terrainTopInstances.material = topMaterials[biome];
    terrainSideInstances.material = sideMaterials[biome];
    for (const p of view.platforms || []) {
      terrainRoots.push({ visible: !!p.on });
      if (p.hx < 1.25 || p.hz < 1.25) continue;
      const rand = seeded((view.level + 1) * 100003 + p.id * 971 + biome * 811);
      const rockCount = Math.min(10, Math.max(2, Math.round((p.hx + p.hz) * 0.78)));
      for (let i = 0; i < rockCount; i++) {
        const edge = rand() < 0.5;
        const lx = edge ? (rand() < 0.5 ? -1 : 1) * p.hx * (0.66 + rand() * 0.25) : (rand() * 2 - 1) * p.hx * 0.72;
        const lz = edge ? (rand() * 2 - 1) * p.hz * 0.72 : (rand() < 0.5 ? -1 : 1) * p.hz * (0.66 + rand() * 0.25);
        rockDefs.push({
          platformId: p.id, x: lx, z: lz, scale: 0.07 + rand() * 0.2,
          sy: 0.06 + rand() * 0.13, rot: rand() * Math.PI * 2,
          color: biomePalette[biome].detail
        });
      }
      if ([1, 4, 5].includes(biome)) {
        const bladeCount = Math.min(36, Math.max(8, Math.round((p.hx * p.hz) * 1.05)));
        for (let i = 0; i < bladeCount; i++) {
          const side = i % 4;
          const lx = side === 0 ? -p.hx * (0.72 + rand() * 0.18) :
            side === 1 ? p.hx * (0.72 + rand() * 0.18) : (rand() * 2 - 1) * p.hx * 0.7;
          const lz = side === 2 ? -p.hz * (0.72 + rand() * 0.18) :
            side === 3 ? p.hz * (0.72 + rand() * 0.18) : (rand() * 2 - 1) * p.hz * 0.7;
          grassDefs.push({
            platformId: p.id, x: lx, z: lz, scale: 0.42 + rand() * 0.75,
            rot: rand() * Math.PI * 2,
            color: biome === 5 ? 0xa99a55 : biome === 4 ? 0x68844a : 0x5e8751
          });
        }
      }
    }

    const props = view.props || [];
    const trees = props.filter((p) => ["tree", "palm", "frostpine"].includes(p.type));
    const trunkGeometry = new THREE.CylinderGeometry(0.1, 0.18, 1, 7, 1);
    const trunkMaterial = mat(0x554433, 0, 0.95);
    const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, Math.max(1, trees.length));
    const canopyGeometry = new THREE.IcosahedronGeometry(1, 1);
    const canopyMaterial = new THREE.MeshStandardMaterial({ color: 0x6a8b54, roughness: 0.97, flatShading: true });
    const canopies = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, Math.max(1, trees.length * 3));
    let canopyIndex = 0, trunkIndex = 0;
    for (const tree of trees) {
      const height = Math.max(3, tree.h || 6);
      const scale = Math.max(0.8, tree.s || 1.2);
      const baseY = tree.y - height * 0.52;
      dummy.position.set(tree.x, baseY + height * 0.48, tree.z);
      dummy.rotation.set(0, tree.r || 0, 0);
      dummy.scale.set(0.15 * scale, height, 0.15 * scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(trunkIndex++, dummy.matrix);
      const foliageColor = tree.type === "frostpine" ? 0x93b2bd :
        biome === 5 ? 0x958b4d : biome === 4 ? 0x3e7045 : 0x436e45;
      for (let k = 0; k < 3; k++) {
        const angle = (k / 3) * Math.PI * 2 + (tree.r || 0);
        dummy.position.set(
          tree.x + Math.cos(angle) * scale * 0.32,
          tree.y + height * (k === 0 ? 0.05 : 0.16),
          tree.z + Math.sin(angle) * scale * 0.32
        );
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(scale * (k === 0 ? 0.86 : 0.72), height * (k === 0 ? 0.3 : 0.25), scale * (k === 0 ? 0.86 : 0.72));
        dummy.updateMatrix();
        canopies.setMatrixAt(canopyIndex, dummy.matrix);
        canopies.setColorAt(canopyIndex, new THREE.Color(foliageColor));
        canopyIndex++;
      }
    }
    trunks.count = trunkIndex;
    trunks.instanceMatrix.needsUpdate = true;
    canopies.count = canopyIndex;
    canopies.instanceMatrix.needsUpdate = true;
    scene.add(trunks, canopies);
    environmentObjects.push(trunks, canopies);

    const rocks = props.filter((p) => ["rock", "ice", "spire", "vent", "island"].includes(p.type));
    const landscapeGeometry = new THREE.IcosahedronGeometry(1, 1);
    const landscapeMaterial = new THREE.MeshStandardMaterial({ color: 0x8b8275, roughness: 0.98, flatShading: true });
    const landscape = new THREE.InstancedMesh(landscapeGeometry, landscapeMaterial, Math.max(1, rocks.length + 70));
    let landscapeIndex = 0;
    for (const item of rocks) {
      const island = item.type === "island";
      const sx = island ? item.sx : (item.s || 1) * 0.8;
      const sy = island ? item.sy : (item.h || item.s || 1) * 0.7;
      const sz = island ? item.sz : (item.s || 1) * 0.8;
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(item.r || 0, (item.r || 0) * 1.7, (item.r || 0) * 0.4);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      landscape.setMatrixAt(landscapeIndex, dummy.matrix);
      landscape.setColorAt(landscapeIndex, new THREE.Color(
        item.type === "ice" ? 0x7faab9 :
        item.type === "spire" || item.type === "vent" ? 0x765348 :
        biomePalette[biome].detail
      ));
      landscapeIndex++;
    }

    const platformList = view.platforms || [];
    const minX = Math.min(...platformList.map((p) => p.x), 0);
    const maxX = Math.max(...platformList.map((p) => p.x), 0);
    const minZ = Math.min(...platformList.map((p) => p.z), 0);
    const maxZ = Math.max(...platformList.map((p) => p.z), 0);
    const lowY = Math.min(...platformList.map((p) => p.surfaceY), 0) - 8;
    const centerX = (minX + maxX) * 0.5;
    const centerZ = (minZ + maxZ) * 0.5;
    const mountainGeometry = new THREE.ConeGeometry(1, 1, 8, 4);
    const mountainPos = mountainGeometry.attributes.position;
    const jitter = seeded((view.level + 1) * 919);
    for (let i = 0; i < mountainPos.count; i++) {
      const factor = 0.025 + jitter() * 0.075;
      mountainPos.setX(i, mountainPos.getX(i) * (1 + factor));
      mountainPos.setZ(i, mountainPos.getZ(i) * (1 + factor));
      if (Math.abs(mountainPos.getY(i)) < 0.49) mountainPos.setY(i, mountainPos.getY(i) + (jitter() - 0.5) * 0.035);
    }
    mountainGeometry.computeVertexNormals();
    const mountains = new THREE.InstancedMesh(mountainGeometry, sideMaterials[biome], 28);
    const mountainRand = seeded((view.level + 1) * 7331);
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2 + mountainRand() * 0.15;
      const rx = Math.max(42, (maxX - minX) * 0.5 + 35) * (0.88 + mountainRand() * 0.35);
      const rz = Math.max(55, (maxZ - minZ) * 0.5 + 44) * (0.88 + mountainRand() * 0.35);
      const h = 14 + mountainRand() * 30;
      dummy.position.set(centerX + Math.cos(angle) * rx, lowY + h * 0.42, centerZ + Math.sin(angle) * rz);
      dummy.rotation.set(0, mountainRand() * Math.PI, 0);
      dummy.scale.set(13 + mountainRand() * 18, h, 12 + mountainRand() * 20);
      dummy.updateMatrix();
      mountains.setMatrixAt(i, dummy.matrix);
    }
    landscape.count = landscapeIndex;
    landscape.instanceMatrix.needsUpdate = true;
    if (landscape.instanceColor) landscape.instanceColor.needsUpdate = true;
    scene.add(landscape, mountains);
    environmentObjects.push(landscape, mountains);

    /*
     * Biome architecture pass.
     * The level generator already supplies seeded building, ruin, windmill and
     * landmark records. Convert those records into a small set of instanced
     * geometry batches instead of leaving those prop families as invisible data.
     */
    const buildingProps = props.filter((p) => p.type === "building");
    const towerProps = props.filter((p) => p.type === "tower");
    const ruinProps = props.filter((p) => p.type === "ruin");
    const windmillProps = props.filter((p) => p.type === "windmill");
    const grassProps = props.filter((p) => p.type === "grass");
    const landmarkProps = props.filter((p) => [
      "skycrane", "rootgate", "solararray", "crystalspine", "fracturedobelisk", "stonearch"
    ].includes(p.type));

    const buildingBodies = [];
    const buildingRoofs = [];
    const buildingWindows = [];
    const towerBodies = [];
    const towerCaps = [];
    const ruinPillars = [];
    const ruinLintels = [];
    const windmillTowers = [];
    const windmillNacelles = [];
    const fieldGrass = [];
    const landmarkPillars = [];
    const landmarkBeams = [];
    const landmarkPanels = [];
    const landmarkSpines = [];
    const landmarkCables = [];

    const rotatedOffset = (prop, lx, lz) => {
      const yaw = prop.r || 0;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      return {
        x: prop.x + lx * c + lz * s,
        z: prop.z - lx * s + lz * c
      };
    };
    const addBoxDef = (list, prop, lx, ly, lz, sx, sy, sz, color, yaw = prop.r || 0) => {
      const point = rotatedOffset(prop, lx, lz);
      list.push({
        x: point.x, y: prop.y + ly, z: point.z,
        scale: [sx, sy, sz], rotation: [0, yaw, 0], color
      });
    };

    for (const prop of buildingProps) {
      const width = Math.max(2.8, (prop.s || 2.5) * 1.9);
      const depth = Math.max(2.4, (prop.s || 2.5) * 1.5);
      const height = Math.max(4.5, prop.h || 7);
      const yaw = prop.r || 0;
      buildingBodies.push({
        x: prop.x, y: prop.y + height * 0.5, z: prop.z,
        scale: [width, height, depth], rotation: [0, yaw, 0], color: prop.col || 0x3b4852
      });
      buildingRoofs.push({
        x: prop.x, y: prop.y + height + 0.08, z: prop.z,
        scale: [width * 1.07, 0.18, depth * 1.07], rotation: [0, yaw, 0], color: prop.col2 || 0x65727a
      });

      const rows = Math.max(2, Math.min(5, Math.floor(height / 2.4)));
      for (let row = 0; row < rows; row++) {
        const y = height * (0.2 + row * 0.66 / Math.max(1, rows - 1));
        for (let col = 0; col < 3; col++) {
          const x = (col - 1) * width * 0.27;
          for (const side of [-1, 1]) {
            const point = rotatedOffset(prop, x, side * (depth * 0.5 + 0.018));
            buildingWindows.push({
              x: point.x, y: prop.y + y, z: point.z,
              scale: [width * 0.145, 0.38, 0.045], rotation: [0, yaw, 0],
              color: row % 2 ? 0x8bc9d7 : 0xe2b875
            });
          }
        }
      }
    }

    for (const prop of towerProps) {
      const size = Math.max(1.2, prop.s || 1.5);
      const height = Math.max(5, prop.h || 8);
      towerBodies.push({
        x: prop.x, y: prop.y + height * 0.5, z: prop.z,
        scale: [size * 1.35, height, size * 1.35],
        rotation: [0, prop.r || 0, 0], color: prop.col || 0x394d60
      });
      towerCaps.push({
        x: prop.x, y: prop.y + height + 0.12, z: prop.z,
        scale: [size * 1.65, 0.28, size * 1.65],
        rotation: [0, prop.r || 0, 0], color: prop.col2 || 0x9db8c4
      });
    }

    for (const prop of ruinProps) {
      const size = Math.max(1.2, prop.s || 1.5);
      const height = Math.max(3, prop.h || 4);
      const yaw = prop.r || 0;
      for (const side of [-1, 1]) {
        const point = rotatedOffset(prop, side * size * 0.58, 0);
        ruinPillars.push({
          x: point.x, y: prop.y + height * (side < 0 ? 0.42 : 0.34), z: point.z,
          scale: [size * 0.27, height * (side < 0 ? 0.84 : 0.68), size * 0.27],
          rotation: [0, yaw + side * 0.035, side * 0.035], color: prop.col || 0x66584d
        });
      }
      addBoxDef(ruinLintels, prop, 0, height * 0.83, 0, size * 1.55, size * 0.2, size * 0.34, prop.col2 || 0xa48e76);
      addBoxDef(ruinLintels, prop, -size * 0.28, height * 0.98, size * 0.05, size * 0.55, size * 0.15, size * 0.36, prop.col || 0x66584d, yaw - 0.16);
    }

    for (const prop of windmillProps) {
      const size = Math.max(1, prop.s || 1.35);
      const height = Math.max(6, prop.h || 8);
      windmillTowers.push({
        x: prop.x, y: prop.y + height * 0.47, z: prop.z,
        scale: [size * 0.26, height * 0.94, size * 0.26],
        rotation: [0, prop.r || 0, 0], color: prop.col || 0x69747a
      });
      windmillNacelles.push({
        x: prop.x, y: prop.y + height * 0.91, z: prop.z,
        scale: [size * 0.5, size * 0.32, size * 0.95],
        rotation: [0, prop.r || 0, 0], color: prop.col2 || 0xc3d0d4
      });

      const rotor = new THREE.Group();
      rotor.name = "FRACTURE / windmill rotor";
      const rotorMaterial = new THREE.MeshStandardMaterial({
        color: prop.col2 || 0xa9c8d6, metalness: 0.56, roughness: 0.4
      });
      const bladeGeometry = new THREE.BoxGeometry(0.13, 1.42, 0.095);
      const blades = new THREE.InstancedMesh(bladeGeometry, rotorMaterial, 3);
      for (let blade = 0; blade < 3; blade++) {
        dummy.position.set(0, 0.7, 0);
        dummy.rotation.set(0, 0, (blade / 3) * Math.PI * 2);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        blades.setMatrixAt(blade, dummy.matrix);
      }
      blades.count = 3;
      blades.instanceMatrix.needsUpdate = true;
      const hubGeometry = new THREE.SphereGeometry(0.16, 12, 8);
      const hubMaterial = new THREE.MeshStandardMaterial({ color: 0x68757b, metalness: 0.72, roughness: 0.32 });
      const hub = new THREE.Mesh(hubGeometry, hubMaterial);
      rotor.add(blades, hub);
      rotor.position.set(prop.x, prop.y + height * 0.91, prop.z);
      rotor.rotation.y = prop.r || 0;
      scene.add(rotor);
      environmentObjects.push(rotor);
      windmillRotors.push({ root: rotor, speed: 0.52 + size * 0.045, phase: prop.r || 0 });
    }

    for (const prop of grassProps) {
      const bladeCount = 9;
      const rand = seeded(Math.round((prop.x * 31 + prop.z * 17 + prop.s * 101) * 1000));
      for (let blade = 0; blade < bladeCount; blade++) {
        const angle = rand() * Math.PI * 2;
        const radius = rand() * (prop.s || 1);
        const height = Math.max(0.45, (prop.h || 2) * (0.48 + rand() * 0.62));
        fieldGrass.push({
          x: prop.x + Math.cos(angle) * radius,
          y: prop.y + height * 0.42,
          z: prop.z + Math.sin(angle) * radius,
          scale: [0.12 + rand() * 0.1, height, 0.12 + rand() * 0.1],
          rotation: [0, angle, (rand() - 0.5) * 0.16],
          color: prop.col2 || prop.col || 0x9c9a55
        });
      }
    }

    for (const prop of landmarkProps) {
      const size = Math.max(1.1, prop.s || 2);
      const height = Math.max(6, prop.h || 10);
      const yaw = prop.r || 0;

      if (prop.type === "skycrane") {
        landmarkPillars.push({
          x: prop.x, y: prop.y + height * 0.5, z: prop.z,
          scale: [size * 0.16, height, size * 0.16], rotation: [0, yaw, 0], color: prop.col || 0x354b60
        });
        addBoxDef(landmarkBeams, prop, 0, height * 0.78, 0, height * 1.05, size * 0.18, size * 0.22, prop.col2 || 0x78b9c8);
        for (const side of [-1, 1]) {
          addBoxDef(landmarkCables, prop, side * height * 0.42, height * 0.43, 0, 0.055, height * 0.69, 0.055, 0x5d707c);
        }
      } else if (prop.type === "rootgate" || prop.type === "stonearch") {
        for (const side of [-1, 1]) {
          const point = rotatedOffset(prop, side * size * 0.72, 0);
          landmarkPillars.push({
            x: point.x, y: prop.y + height * 0.43, z: point.z,
            scale: [size * (prop.type === "rootgate" ? 0.3 : 0.39), height * 0.86, size * 0.35],
            rotation: [0, yaw + side * 0.035, side * (prop.type === "rootgate" ? 0.12 : 0.025)],
            color: prop.col || 0x3f5144
          });
        }
        addBoxDef(landmarkBeams, prop, 0, height * 0.87, 0, size * 1.9, size * 0.3, size * 0.42, prop.col2 || 0x8b9a72);
      } else if (prop.type === "solararray") {
        landmarkPillars.push({
          x: prop.x, y: prop.y + height * 0.43, z: prop.z,
          scale: [size * 0.12, height * 0.86, size * 0.12],
          rotation: [0, yaw, 0], color: prop.col || 0x5d5133
        });
        addBoxDef(landmarkPanels, prop, 0, height * 0.66, 0, size * 2.05, height * 0.35, 0.16, 0x456174, yaw + 0.16);
        addBoxDef(landmarkBeams, prop, 0, height * 0.43, 0, size * 1.45, 0.12, 0.16, 0xc4ae73);
      } else if (prop.type === "crystalspine" || prop.type === "fracturedobelisk") {
        const count = prop.type === "crystalspine" ? 4 : 1;
        for (let spike = 0; spike < count; spike++) {
          const spread = (spike - (count - 1) * 0.5) * size * 0.42;
          const point = rotatedOffset(prop, spread, (spike % 2) * size * 0.12);
          landmarkSpines.push({
            x: point.x, y: prop.y + height * (spike === 0 ? 0.48 : 0.38), z: point.z,
            scale: [size * (spike === 0 ? 0.52 : 0.3), height * (spike === 0 ? 0.96 : 0.7), size * 0.44],
            rotation: [0, yaw + spike * 0.24, spike === 0 ? 0.06 : (spike % 2 ? 0.12 : -0.12)],
            color: prop.col2 || 0x91cbd9
          });
        }
      }
      environmentStats.landmarks++;
    }

    const addEnvironmentBatch = (name, geometry, material, definitions) => {
      if (!definitions.length) {
        geometry.dispose();
        material.dispose();
        return 0;
      }
      const batch = new THREE.InstancedMesh(geometry, material, definitions.length);
      batch.name = "FRACTURE / " + name;
      batch.frustumCulled = false;
      for (let i = 0; i < definitions.length; i++) {
        const item = definitions[i];
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(
          item.rotation?.[0] || 0,
          item.rotation?.[1] || 0,
          item.rotation?.[2] || 0
        );
        dummy.scale.fromArray(item.scale || [1, 1, 1]);
        dummy.updateMatrix();
        batch.setMatrixAt(i, dummy.matrix);
        if (item.color != null) batch.setColorAt(i, new THREE.Color(item.color));
      }
      batch.count = definitions.length;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      scene.add(batch);
      environmentObjects.push(batch);
      return definitions.length;
    };

    const concreteMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, map: noiseTexture("#4a555d", (view.level + 1) * 71, 2),
      roughness: 0.91, metalness: 0.06
    });
    const glassMaterial = new THREE.MeshStandardMaterial({
      color: 0x8ac9d7, emissive: 0x183c49, emissiveIntensity: 0.45,
      metalness: 0.3, roughness: 0.22
    });
    const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x7d8586, roughness: 0.82, metalness: 0.16 });
    const towerMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.12 });
    const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.98, flatShading: true });
    const grassMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, side: THREE.DoubleSide });
    const beamMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, flatShading: true });
    const panelMaterial = new THREE.MeshStandardMaterial({
      color: 0x466578, metalness: 0.65, roughness: 0.3, emissive: 0x0b1a22, emissiveIntensity: 0.28
    });
    const spineMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 0.34, roughness: 0.28, flatShading: true
    });

    addEnvironmentBatch("building massing", new THREE.BoxGeometry(1, 1, 1), concreteMaterial, buildingBodies);
    addEnvironmentBatch("building roof caps", new THREE.BoxGeometry(1, 1, 1), roofMaterial, buildingRoofs);
    addEnvironmentBatch("building glazing", new THREE.BoxGeometry(1, 1, 1), glassMaterial, buildingWindows);
    addEnvironmentBatch("industrial towers", new THREE.CylinderGeometry(0.56, 0.82, 1, 10, 1), towerMaterial, towerBodies);
    addEnvironmentBatch("tower caps", new THREE.CylinderGeometry(0.76, 1.03, 1, 10, 1), roofMaterial, towerCaps);
    addEnvironmentBatch("ruin columns", new THREE.CylinderGeometry(0.7, 1, 1, 7, 1), stoneMaterial, ruinPillars);
    addEnvironmentBatch("ruin lintels", new THREE.BoxGeometry(1, 1, 1), beamMaterial, ruinLintels);
    addEnvironmentBatch("windmill towers", new THREE.CylinderGeometry(0.7, 1, 1, 9, 1), towerMaterial, windmillTowers);
    addEnvironmentBatch("windmill nacelles", new THREE.BoxGeometry(1, 1, 1), roofMaterial, windmillNacelles);
    addEnvironmentBatch("field grass", new THREE.ConeGeometry(0.48, 1, 5), grassMaterial, fieldGrass);
    addEnvironmentBatch("landmark pillars", new THREE.CylinderGeometry(0.7, 1, 1, 9, 1), stoneMaterial, landmarkPillars);
    addEnvironmentBatch("landmark beams", new THREE.BoxGeometry(1, 1, 1), beamMaterial, landmarkBeams);
    addEnvironmentBatch("solar panels", new THREE.BoxGeometry(1, 1, 1), panelMaterial, landmarkPanels);
    addEnvironmentBatch("landmark spines", new THREE.ConeGeometry(0.72, 1, 7, 2), spineMaterial, landmarkSpines);
    addEnvironmentBatch("landmark cables", new THREE.BoxGeometry(1, 1, 1), roofMaterial, landmarkCables);

    environmentStats = {
      biome,
      propCount: buildingProps.length + towerProps.length + ruinProps.length +
        windmillProps.length + grassProps.length + landmarkProps.length + trees.length + rocks.length,
      trees: trees.length,
      landforms: rocks.length,
      buildings: buildingProps.length,
      buildingWindows: buildingWindows.length,
      towers: towerProps.length,
      ruins: ruinProps.length,
      windmills: windmillProps.length,
      grassPatches: grassProps.length,
      landmarks: landmarkProps.length
    };
    terrainStageKey = String(view.level) + ":" + String((view.platforms || []).length) + ":" + String(biome);
    terrainBuilds++;
  }

  function syncTerrain(view) {
    for (const rotor of windmillRotors) {
      rotor.root.rotation.z = rotor.phase + (view.time || 0) * rotor.speed;
    }
    const platforms = view.platforms || [];
    const biome = Math.max(0, Math.min(7, view.biome | 0));
    const key = String(view.level) + ":" + String(platforms.length) + ":" + String(biome);
    if (terrainStageKey !== key) rebuildTerrain(view);
    for (const object of continuousLandscapeMeshes) object.visible = true;
    let topIndex = 0, sideIndex = 0;
    for (let i = 0; i < terrainRoots.length; i++) {
      const root = terrainRoots[i], p = platforms[i];
      if (!p) { root.visible = false; continue; }
      root.visible = !!p.on;
      if (!p.on || topIndex >= terrainCapacity) continue;

      const width = Math.max(0.7, p.hx);
      const depth = Math.max(0.7, p.hz);
      const thickness = Math.max(0.72, Math.min(2.2, p.hy * 2.2 + 0.38));
      dummy.position.set(p.x, p.surfaceY, p.z);
      dummy.rotation.set(p.gravity < 0 ? Math.PI : 0, 0, 0);
      dummy.scale.set(width, 1, depth);
      dummy.updateMatrix();
      terrainTopInstances.setMatrixAt(topIndex, dummy.matrix);
      dummy.scale.set(width, thickness, depth);
      dummy.updateMatrix();
      terrainSideInstances.setMatrixAt(sideIndex, dummy.matrix);
      topIndex++;
      sideIndex++;
    }
    terrainTopInstances.count = topIndex;
    terrainSideInstances.count = sideIndex;
    terrainTopInstances.instanceMatrix.needsUpdate = true;
    terrainSideInstances.instanceMatrix.needsUpdate = true;

    let gi = 0, ri = 0;
    for (const detail of grassDefs) {
      const p = platforms[detail.platformId];
      if (!p || !p.on || gi >= detailCapacity) continue;
      dummy.position.set(p.x + detail.x, p.surfaceY + p.gravity * 0.012, p.z + detail.z);
      dummy.rotation.set(p.gravity < 0 ? Math.PI : 0, detail.rot, 0);
      dummy.scale.set(detail.scale, detail.scale, detail.scale);
      dummy.updateMatrix();
      grassInstances.setMatrixAt(gi, dummy.matrix);
      grassInstances.setColorAt(gi, new THREE.Color(detail.color));
      gi++;
    }
    for (const detail of rockDefs) {
      const p = platforms[detail.platformId];
      if (!p || !p.on || ri >= detailCapacity) continue;
      dummy.position.set(p.x + detail.x, p.surfaceY + p.gravity * detail.sy * 0.52, p.z + detail.z);
      dummy.rotation.set(detail.rot, detail.rot * 0.65, 0);
      dummy.scale.set(detail.scale, detail.sy, detail.scale);
      dummy.updateMatrix();
      rockInstances.setMatrixAt(ri, dummy.matrix);
      rockInstances.setColorAt(ri, new THREE.Color(detail.color));
      ri++;
    }
    grassInstances.count = gi;
    grassInstances.instanceMatrix.needsUpdate = true;
    if (grassInstances.instanceColor) grassInstances.instanceColor.needsUpdate = true;
    rockInstances.count = ri;
    rockInstances.instanceMatrix.needsUpdate = true;
    if (rockInstances.instanceColor) rockInstances.instanceColor.needsUpdate = true;
  }

  const weapon = makeRifle();
  let rifleMeshCount = 0;
  weapon.root.traverse((object) => { if (object.isMesh) rifleMeshCount++; });
  const sentinels = [];
  const crates = [];
  const cameraTarget = new THREE.Vector3();
  let width = -1, height = -1, renderCalls = 0;
  let lastRenderView = { level: -1, biome: -1, state: "boot" };

  function syncSentinels(entries) {
    while (sentinels.length < entries.length) sentinels.push(makeSentinel(sentinels.length));
    for (let i = 0; i < sentinels.length; i++) {
      const model = sentinels[i], enemy = entries[i];
      if (!enemy) { model.visible = false; continue; }
      model.visible = !!enemy.alive;
      if (!enemy.alive) continue;
      model.position.set(enemy.x, enemy.y + Math.sin(enemy.phase * 1.7) * 0.045, enemy.z);
      model.lookAt(camera.position);
      const parts = model.userData;
      const stunned = enemy.stun > 0;
      parts.shell.material = stunned ? M.droneStun : M.droneShell;
      parts.core.material = stunned ? M.droneStun : M.droneCore;
      parts.lens.material = stunned ? M.droneStun : M.droneRed;
      parts.halo.material = stunned ? M.droneStun : M.droneCore;
      parts.innerRing.material = stunned ? M.droneStun : M.dronePlate;
      parts.halo.rotation.z = enemy.phase * (stunned ? 0.35 : 1.65);
      parts.innerRing.rotation.y = enemy.phase * -1.25;
      parts.crown.rotation.y = enemy.phase * 2.2;
      parts.core.scale.setScalar(0.22 + (enemy.cool < 0.42 && !stunned ? 0.055 * Math.sin(enemy.phase * 24) : 0));
      parts.lens.scale.setScalar(stunned ? 0.105 : 0.13);
      for (let j = 0; j < parts.fins.length; j++) {
        parts.fins[j].rotation.y = Math.sin(enemy.phase * 1.2 + j) * 0.08;
      }
    }
  }

  function syncCrates(entries) {
    while (crates.length < entries.length) {
      const entry = entries[crates.length];
      crates.push(makeCrate(entry?.type || "cell", crates.length));
    }
    for (let i = 0; i < crates.length; i++) {
      const model = crates[i], item = entries[i];
      if (!item) { model.visible = false; continue; }
      model.visible = !item.taken;
      if (item.taken) continue;
      const gravity = item.gravity || 1;
      model.position.set(item.x, item.crateY, item.z);
      model.rotation.set(gravity < 0 ? Math.PI : 0, item.phase * 0.035, 0);
      model.scale.setScalar(item.type === "surge" ? 0.93 : 1);
    }
  }

  function render(view) {
    updateAtmosphere(view.biome);
    const w = canvas.width, h = canvas.height;
    lastRenderView = {
      level: view.level,
      biome: view.biome,
      state: view.state
    };
    if (w !== width || h !== height) {
      width = w;
      height = h;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false);
    }
    renderer.setViewport(0, 0, w, h);
    camera.position.fromArray(view.position);
    camera.up.fromArray(view.up || [0, 1, 0]);
    cameraTarget.set(
      view.position[0] + view.forward[0],
      view.position[1] + view.forward[1],
      view.position[2] + view.forward[2]
    );
    camera.lookAt(cameraTarget);
    camera.fov = view.fov || 78;
    camera.aspect = w / Math.max(1, h);
    camera.near = 0.1;
    camera.far = 650;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    const menuState = view.state === "menu" || view.state === "select";
    const worldVisible = !menuState;
    weapon.root.visible = worldVisible;
    weapon.flash.visible = worldVisible && view.muzzle > 0.008;
    weapon.flash.scale.setScalar(0.72 + (view.muzzle || 0) * 8);
    weapon.flashLight.intensity = weapon.flash.visible ? 3.0 : 0;
    const speedFactor = Math.min(1, (view.speed || 0) / 15);
    const bob = worldVisible && view.grounded ? Math.sin((view.time || 0) * 11) * 0.012 * speedFactor : 0;
    weapon.root.position.x = 0.34 + bob;
    weapon.root.position.y = -0.3 - Math.abs(bob) * 0.55;
    weapon.root.position.z = -0.61 + (view.recoil || 0) * 0.13;
    weapon.root.rotation.x = -0.04 + (view.recoil || 0) * 0.11;
    weapon.root.rotation.z = -0.025 + Math.sin((view.time || 0) * 5) * 0.012 * speedFactor;
    const reload = Math.max(0, Math.min(1, view.reloadProgress || 0));
    weapon.magazineRoot.position.y = -0.19 - Math.sin(reload * Math.PI) * 0.2;
    weapon.magazineRoot.rotation.x = Math.sin(reload * Math.PI) * 0.16;

    if (worldVisible) {
      syncTerrain(view);
      syncHazards(view);
      syncSentinels(view.enemies || []);
      syncCrates(view.pickups || []);
    } else {
      for (const item of sentinels) item.visible = false;
      for (const item of crates) item.visible = false;
      for (const item of terrainRoots) item.visible = false;
      for (const object of continuousLandscapeMeshes) object.visible = false;
      clearHazards();
      terrainTopInstances.count = 0;
      terrainSideInstances.count = 0;
      grassInstances.count = 0;
      rockInstances.count = 0;
    }

    renderer.resetState();
    renderer.render(scene, camera);
    renderCalls = renderer.info.render.calls;
  }

  window.__fractureThreeModels = {
    ready: true,
    version: THREE.REVISION,
    render,
    status() {
      return {
        ready: true,
        version: THREE.REVISION,
        rifle: !!weapon.root,
        rifleParts: rifleMeshCount,
        terrainTiles: terrainRoots.length,
        terrainBuilds,
        continuousLandscape: { ...continuousLandscapeStats },
        atmosphere: { ...atmosphereStats },
        environmentStats: { ...environmentStats },
        hazardModels: { ...hazardStats },
        terrainVisible: terrainRoots.filter((root) => root.visible).length,
        grassInstances: grassInstances.count,
        rockInstances: rockInstances.count,
        sentinelModels: sentinels.length,
        visibleSentinels: sentinels.filter((item) => item.visible).length,
        supplyCrates: crates.length,
        visibleCrates: crates.filter((item) => item.visible).length,
        lastRenderView: { ...lastRenderView },
        renderCalls
      };
    }
  };

  window.dispatchEvent(new CustomEvent("fracture-three-ready", {
    detail: { version: THREE.REVISION }
  }));
})().catch((error) => {
  console.warn("FRACTURE Three.js layer unavailable; retaining the WebGL fallback.", error);
  window.__fractureThreeModels = { ready: false, error: String(error) };
});

/* If the pinned Three.js module cannot load, the original WebGL world remains playable. */
