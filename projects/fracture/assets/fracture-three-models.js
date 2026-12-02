/*
 * FRACTURE — Three.js model layer
 * Shares the game's existing WebGL2 context and depth buffer. The original
 * renderer remains responsible for terrain, physics and the 100-stage world.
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
    powerPreference: "high-performance"
  });
  renderer.autoClear = false;
  renderer.autoClearColor = false;
  renderer.autoClearDepth = false;
  renderer.autoClearStencil = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.sortObjects = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(78, 1, 0.1, 500);
  scene.add(camera);

  scene.add(new THREE.HemisphereLight(0xb7c9e5, 0x111522, 1.35));
  const keyLight = new THREE.DirectionalLight(0xe2efff, 2.15);
  keyLight.position.set(-5, 9, 7);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x50cfff, 0.8);
  rimLight.position.set(5, 2, -8);
  scene.add(rimLight);
  const warmFill = new THREE.PointLight(0xff9a55, 1.25, 12);
  warmFill.position.set(-2, 3, -4);
  scene.add(warmFill);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphereGeo = new THREE.SphereGeometry(1, 24, 16);
  const lowSphereGeo = new THREE.SphereGeometry(1, 12, 8);
  const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
  const smallCylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
  const torusGeo = new THREE.TorusGeometry(1, 0.045, 8, 48);
  const icoGeo = new THREE.IcosahedronGeometry(1, 2);
  const dodecaGeo = new THREE.DodecahedronGeometry(1, 1);

  const mat = (color, metalness = 0.65, roughness = 0.34, emissive = 0x000000, intensity = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity: intensity
    });

  const M = {
    gunDark: mat(0x111722, 0.82, 0.3),
    gunSteel: mat(0x596575, 0.88, 0.26),
    gunEdge: mat(0x9eabb9, 0.82, 0.25),
    gunRubber: mat(0x20252d, 0.16, 0.78),
    gunGlow: mat(0x47dfff, 0.45, 0.22, 0x18baff, 2.8),
    gunAmber: mat(0xffa34c, 0.42, 0.25, 0xff741e, 1.5),
    droneShell: mat(0x303d4d, 0.82, 0.29),
    dronePlate: mat(0x657589, 0.84, 0.25),
    droneDark: mat(0x111a26, 0.65, 0.36),
    droneCore: mat(0x59dfff, 0.4, 0.2, 0x2acfff, 3.1),
    droneRed: mat(0xff536b, 0.3, 0.2, 0xff233f, 2.4),
    droneStun: mat(0x6bfff1, 0.35, 0.2, 0x2cfff0, 2.6),
    crateSteel: mat(0x35475b, 0.82, 0.34),
    crateLid: mat(0x53667a, 0.75, 0.3),
    crateDark: mat(0x151e2a, 0.58, 0.5),
    crateEdge: mat(0xa4b3c3, 0.88, 0.25),
    crateCyan: mat(0x55eaff, 0.35, 0.2, 0x28cbff, 2.2),
    crateAmber: mat(0xffb45f, 0.35, 0.22, 0xff852c, 1.7),
    crateViolet: mat(0xc6a0ff, 0.35, 0.22, 0x9e60ff, 1.8)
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
    const object = mesh(parent, cylinderGeo, material, position,
      [radius, length, radius], axis === "z" ? [Math.PI / 2, 0, 0] : null);
    return object;
  }

  function makeRifle() {
    const root = new THREE.Group();
    root.name = "FRACTURE / three.js pulse rifle";
    const body = new THREE.Group();
    root.add(body);

    // One-piece receiver with a separate shroud and reinforcing rails.
    mesh(body, boxGeo, M.gunDark, [0, 0, 0.02], [0.27, 0.22, 0.72]);
    mesh(body, boxGeo, M.gunSteel, [0, 0.115, -0.04], [0.235, 0.045, 0.55]);
    mesh(body, boxGeo, M.gunEdge, [0, 0.03, -0.36], [0.205, 0.14, 0.13]);
    mesh(body, boxGeo, M.gunRubber, [0, -0.014, 0.27], [0.285, 0.18, 0.24]);

    // Long vented handguard and barrel assembly.
    beam(body, M.gunSteel, [0, 0.015, -0.67], 0.78, 0.047);
    beam(body, M.gunDark, [0, 0.015, -1.03], 0.24, 0.072);
    beam(body, M.gunEdge, [0, 0.015, -1.17], 0.035, 0.083);
    beam(body, M.gunDark, [0, 0.015, -1.193], 0.012, 0.055);
    mesh(body, boxGeo, M.gunSteel, [0, 0.14, -0.53], [0.23, 0.045, 0.46]);
    for (let i = 0; i < 6; i++) {
      const z = -0.36 - i * 0.09;
      mesh(body, boxGeo, i % 2 ? M.gunDark : M.gunEdge, [0.145, 0.02, z], [0.025, 0.105, 0.052]);
      mesh(body, boxGeo, i % 2 ? M.gunDark : M.gunEdge, [-0.145, 0.02, z], [0.025, 0.105, 0.052]);
    }

    // Top Picatinny rail, front post and compact optic.
    mesh(body, boxGeo, M.gunDark, [0, 0.17, -0.26], [0.19, 0.035, 0.63]);
    for (let i = 0; i < 9; i++) {
      mesh(body, boxGeo, M.gunEdge, [0, 0.195, -0.54 + i * 0.07], [0.18, 0.018, 0.024]);
    }
    beam(body, M.gunDark, [0, 0.245, -0.23], 0.22, 0.075);
    beam(body, M.gunEdge, [0, 0.245, -0.23], 0.16, 0.052);
    beam(body, M.gunGlow, [0, 0.245, -0.35], 0.012, 0.037);
    mesh(body, boxGeo, M.gunSteel, [0, 0.23, -0.72], [0.045, 0.13, 0.055]);

    // Magazine, pistol grip and stock are individual readable silhouettes.
    mesh(body, boxGeo, M.gunDark, [0, -0.205, -0.02], [0.16, 0.32, 0.22], [0.12, 0, 0]);
    mesh(body, boxGeo, M.gunRubber, [0, -0.37, 0.02], [0.17, 0.045, 0.2]);
    mesh(body, boxGeo, M.gunSteel, [0, -0.115, -0.035], [0.17, 0.045, 0.18]);
    mesh(body, boxGeo, M.gunRubber, [0, -0.19, 0.29], [0.17, 0.36, 0.16], [0.18, 0, 0]);
    mesh(body, boxGeo, M.gunDark, [0, -0.035, 0.55], [0.23, 0.18, 0.46]);
    mesh(body, boxGeo, M.gunRubber, [0, -0.035, 0.75], [0.25, 0.14, 0.2]);

    // Trigger guard, side power cell, bolts and engraved side plates.
    const trigger = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 8, 24, Math.PI), M.gunSteel);
    trigger.position.set(0, -0.125, 0.16);
    trigger.rotation.z = Math.PI;
    body.add(trigger);
    mesh(body, boxGeo, M.gunDark, [0.151, 0.035, 0.035], [0.035, 0.105, 0.34]);
    mesh(body, boxGeo, M.gunGlow, [0.174, 0.04, 0.02], [0.013, 0.035, 0.19]);
    mesh(body, boxGeo, M.gunAmber, [-0.174, 0.04, 0.02], [0.013, 0.026, 0.11]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const bolt = mesh(body, lowSphereGeo, M.gunEdge,
          [side * 0.145, 0.07, -0.22 + i * 0.13], [0.025, 0.025, 0.025]);
        bolt.rotation.x = Math.PI / 2;
      }
    }

    // First-person weapon is camera-mounted and intentionally depth-independent.
    root.position.set(0.36, -0.31, -0.56);
    root.rotation.set(-0.035, -0.025, -0.025);
    root.scale.setScalar(0.82);
    root.traverse((object) => {
      if (!object.isMesh) return;
      object.renderOrder = 10000;
      object.material = object.material.clone();
      object.material.depthTest = false;
      object.material.depthWrite = false;
    });
    camera.add(root);

    const flash = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.92, depthTest: false, depthWrite: false });
    const flashCore = mesh(flash, new THREE.SphereGeometry(0.09, 12, 8), flashMat, [0, 0, 0], [1, 1, 2.4]);
    flashCore.renderOrder = 10002;
    const flashLight = new THREE.PointLight(0x77ddff, 0, 3.5);
    flash.add(flashLight);
    flashLight.position.z = -0.08;
    flash.position.set(0.36, -0.295, -1.54);
    camera.add(flash);

    return { root, flash, flashLight };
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
      const fin = mesh(root, boxGeo, M.dronePlate,
        [Math.cos(angle) * 0.55, Math.sin(angle) * 0.22, 0.015],
        [0.38, 0.12, 0.26], [0, 0, angle]);
      fins.push(fin);
      const thruster = mesh(root, smallCylinderGeo, M.droneDark,
        [Math.cos(angle) * 0.65, Math.sin(angle) * 0.25, 0.12],
        [0.13, 0.27, 0.13], [Math.PI / 2, 0, angle]);
      thruster.userData.baseAngle = angle;
      mesh(root, sphereGeo, M.droneCore,
        [Math.cos(angle) * 0.65, Math.sin(angle) * 0.25, 0.265],
        [0.075, 0.075, 0.075]);
    }

    const antenna = mesh(root, smallCylinderGeo, M.droneEdge || M.dronePlate,
      [0, 0.52, 0.05], [0.035, 0.32, 0.035]);
    antenna.rotation.z = 0.12;
    mesh(root, sphereGeo, M.droneCore, [0, 0.68, 0.05], [0.075, 0.075, 0.075]);

    root.userData = { shell, lower, core, lens, halo, innerRing, crown, fins, index };
    root.traverse((object) => { if (object.isMesh) { object.frustumCulled = true; } });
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

    // Reinforced corners and exposed lid rails give the crate a machined silhouette.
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

    // Side handles, bolts and a recessed status window.
    for (const side of [-1, 1]) {
      mesh(root, boxGeo, M.crateDark, [side * 0.515, 0.03, 0], [0.035, 0.18, 0.31]);
      mesh(root, boxGeo, M.crateEdge, [side * 0.54, 0.03, 0], [0.025, 0.09, 0.2]);
      mesh(root, boxGeo, accent, [side * 0.541, 0.04, 0], [0.012, 0.026, 0.12]);
    }

    const label = mesh(root, boxGeo, M.crateDark, [0, 0.13, -0.455], [0.31, 0.19, 0.025]);
    mesh(root, boxGeo, accent, [0, 0.14, -0.472], [0.2, 0.035, 0.012]);
    mesh(root, boxGeo, M.crateEdge, [0, 0.08, -0.472], [0.12, 0.012, 0.012]);

    root.userData.kind = kind;
    root.userData.label = label;
    scene.add(root);
    return root;
  }

  const weapon = makeRifle();
  const sentinels = [];
  const crates = [];
  const cameraTarget = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  let width = -1, height = -1, renderCalls = 0;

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
    const w = canvas.width, h = canvas.height;
    if (w !== width || h !== height) {
      width = w; height = h;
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
    camera.far = 500;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    const playing = view.state === "play";
    weapon.root.visible = playing;
    weapon.flash.visible = playing && view.muzzle > 0.008;
    weapon.flash.scale.setScalar(0.7 + (view.muzzle || 0) * 8);
    weapon.flashLight.intensity = weapon.flash.visible ? 3.8 : 0;
    weapon.root.position.z = -0.56 + (view.recoil || 0) * 0.14;
    weapon.root.rotation.x = -0.035 + (view.recoil || 0) * 0.12;

    if (playing) {
      syncSentinels(view.enemies || []);
      syncCrates(view.pickups || []);
    } else {
      for (const item of sentinels) item.visible = false;
      for (const item of crates) item.visible = false;
    }

    // resetState is required because the game's original renderer and Three.js
    // intentionally share one WebGL2 context and one depth buffer.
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
        sentinelModels: sentinels.length,
        visibleSentinels: sentinels.filter(item => item.visible).length,
        supplyCrates: crates.length,
        visibleCrates: crates.filter(item => item.visible).length,
        renderCalls
      };
    }
  };

  window.dispatchEvent(new CustomEvent("fracture-three-ready", {
    detail: { version: THREE.REVISION }
  }));
})().catch((error) => {
  console.warn("FRACTURE Three.js models unavailable; retaining the original WebGL models.", error);
  window.__fractureThreeModels = { ready: false, error: String(error) };
});

/* The game keeps its original WebGL renderer as a complete fallback if the CDN fails. */
