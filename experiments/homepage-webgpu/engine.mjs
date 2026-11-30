/*
 * Tamasrazim homepage WebGPU study
 * One persistent Three.js renderer adds a real 3D depth layer to the existing 2.5D hero.
 * The HTML remains the accessible, primary experience; this canvas is decorative enhancement.
 */

import * as THREE from "three/webgpu";
import { Fn, mix, sin, time, uv, vec3 } from "three/tsl";

const canvas = document.getElementById("webgpuCanvas");
const stage = document.getElementById("depthStage") || document.getElementById("kineticStage");

if (canvas instanceof HTMLCanvasElement && stage instanceof HTMLElement) {
  boot().catch((error) => {
    console.warn("[homepage-webgpu] The 3D layer could not start; the 2.5D layout remains active.", error);
    canvas.classList.remove("is-ready");
    stage.classList.remove("is-webgpu-ready");
    canvas.dataset.state = "unavailable";
  });
}

async function boot() {
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerQuery = window.matchMedia("(pointer: fine)");
  const reducedMotion = { value: reducedQuery.matches };
  const finePointer = finePointerQuery.matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0, 8.4);
  camera.lookAt(0, 0, 0);

  const sceneRoot = new THREE.Group();
  const mark = new THREE.Group();
  const orbitSystem = new THREE.Group();
  const particles = new THREE.Group();
  scene.add(sceneRoot);
  sceneRoot.add(orbitSystem, mark, particles);

  scene.add(new THREE.AmbientLight(0xffffff, 1.05));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
  keyLight.position.set(-3.2, 4.4, 6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0xc8c8c0, 13, 15);
  rimLight.position.set(3.5, -2.2, 3.2);
  scene.add(rimLight);

  // A shallow extruded T, repeated as separate depth slices rather than a downloaded model.
  const glyph = new THREE.Shape();
  glyph.moveTo(-1.18, 1.12);
  glyph.lineTo(1.18, 1.12);
  glyph.lineTo(1.18, 0.55);
  glyph.lineTo(0.31, 0.55);
  glyph.lineTo(0.31, -1.14);
  glyph.lineTo(-0.31, -1.14);
  glyph.lineTo(-0.31, 0.55);
  glyph.lineTo(-1.18, 0.55);
  glyph.closePath();

  const glyphGeometry = new THREE.ExtrudeGeometry(glyph, {
    depth: 0.22,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.045,
    curveSegments: 4
  });
  glyphGeometry.computeVertexNormals();
  const sceneGeometries = [glyphGeometry];
  const sceneMaterials = [];

  for (let layer = 7; layer >= 0; layer -= 1) {
    const isFront = layer === 0;
    const shade = isFront ? 0.78 : 0.19 + (7 - layer) * 0.055;
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setRGB(shade, shade, shade * 0.98),
      metalness: isFront ? 0.48 : 0.28,
      roughness: isFront ? 0.3 : 0.43
    });
    sceneMaterials.push(material);
    const slice = new THREE.Mesh(glyphGeometry, material);
    slice.position.set(-layer * 0.018, layer * 0.014, -layer * 0.045);
    mark.add(slice);
  }

  mark.scale.setScalar(1.72);
  mark.rotation.z = -0.095;
  mark.position.z = -0.08;

  // The orbital material is a small TSL shader: a slow moving highlight travels around each ring.
  const ringMaterial = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    opacity: 0.58,
    depthWrite: false
  });
  ringMaterial.colorNode = Fn(() => {
    const scan = sin(uv().x.mul(22).add(time.mul(0.13))).mul(0.5).add(0.5);
    return mix(
      vec3(0.19, 0.19, 0.18),
      vec3(0.9, 0.9, 0.86),
      scan.mul(0.34)
    );
  })();

  sceneMaterials.push(ringMaterial);

  const ringSpecs = [
    { radius: 2.68, tube: 0.012, rotation: [1.12, 0.12, -0.38] },
    { radius: 2.28, tube: 0.008, rotation: [0.46, 1.08, 0.54] },
    { radius: 1.84, tube: 0.007, rotation: [1.38, -0.58, 0.18] }
  ];

  for (const spec of ringSpecs) {
    const geometry = new THREE.TorusGeometry(spec.radius, spec.tube, 8, 220);
    sceneGeometries.push(geometry);
    const ring = new THREE.Mesh(geometry, ringMaterial);
    ring.rotation.set(...spec.rotation);
    orbitSystem.add(ring);
  }

  const satelliteMaterial = new THREE.MeshBasicMaterial({
    color: 0xe8e8e1,
    transparent: true,
    opacity: 0.8
  });
  const satelliteGeometry = new THREE.SphereGeometry(0.034, 12, 10);
  sceneGeometries.push(satelliteGeometry);
  sceneMaterials.push(satelliteMaterial);
  const satellitePositions = [
    [2.55, 1.18, 0.52],
    [-2.45, -0.92, -0.24],
    [0.72, 2.45, 0.18],
    [-1.62, 1.95, -0.38],
    [2.22, -1.74, 0.32]
  ];

  for (const position of satellitePositions) {
    const satellite = new THREE.Mesh(satelliteGeometry, satelliteMaterial);
    satellite.position.set(...position);
    orbitSystem.add(satellite);
  }

  // A deterministic point field. It does not regenerate on resize or on every frame.
  const pointCount = 92;
  const pointPositions = new Float32Array(pointCount * 3);
  for (let index = 0; index < pointCount; index += 1) {
    const angle = index * 2.399963229728653;
    const radius = 2.85 + ((index * 17) % 31) / 100;
    pointPositions[index * 3] = Math.cos(angle) * radius;
    pointPositions[index * 3 + 1] = Math.sin(angle) * radius * 0.78;
    pointPositions[index * 3 + 2] = Math.sin(index * 1.71) * 0.7;
  }

  const pointGeometry = new THREE.BufferGeometry();
  sceneGeometries.push(pointGeometry);
  pointGeometry.setAttribute("position", new THREE.Float32BufferAttribute(pointPositions, 3));
  const pointMaterial = new THREE.PointsMaterial({
    color: 0xd9d9d2,
    size: 0.018,
    transparent: true,
    opacity: 0.46,
    sizeAttenuation: true,
    depthWrite: false
  });
  sceneMaterials.push(pointMaterial);
  particles.add(new THREE.Points(pointGeometry, pointMaterial));

  const rendererOptions = {
    canvas,
    antialias: false,
    alpha: true,
    powerPreference: "high-performance"
  };

  let renderer;
  try {
    renderer = new THREE.WebGPURenderer(rendererOptions);
    await renderer.init();
  } catch (webgpuError) {
    console.info("[homepage-webgpu] WebGPU initialization failed; trying the WebGL2 backend.", webgpuError);
    renderer?.dispose();
    renderer = new THREE.WebGPURenderer({
      ...rendererOptions,
      forceWebGL: true
    });
    await renderer.init();
  }

  renderer.setClearColor(0x000000, 0);
  renderer.setClearAlpha(0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const backend = renderer.backend?.isWebGPUBackend === true ? "webgpu" : "webgl2";
  canvas.dataset.renderer = backend;
  canvas.dataset.state = "initializing";
  document.documentElement.dataset.homepageRenderer = backend;

  let disposed = false;
  let inView = true;
  let frameId = 0;
  let scrollFrameId = 0;
  let lastFrameAt = 0;
  let elapsed = 0;

  const motion = {
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    scroll: 0
  };

  function resize() {
    if (disposed) return;
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    const aspect = width / height;

    const maxDpr = width < 680 ? 1.1 : 1.4;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height, false);

    camera.aspect = aspect;
    camera.fov = aspect < 0.82 ? 43 : 38;
    camera.updateProjectionMatrix();

    const orbitFit = Math.min(1, Math.max(0.72, aspect * 0.96));
    orbitSystem.scale.setScalar(orbitFit);
    renderStatic();
  }

  function updateScrollTarget() {
    const bounds = stage.getBoundingClientRect();
    const progress = clamp((window.innerHeight - bounds.top) / (window.innerHeight + bounds.height), 0, 1);
    motion.scroll = (progress - 0.5) * 2;
    requestFrame();
  }

  function scheduleScrollUpdate() {
    if (scrollFrameId || disposed) return;
    scrollFrameId = window.requestAnimationFrame(() => {
      scrollFrameId = 0;
      updateScrollTarget();
    });
  }

  function updateScene(delta) {
    const settle = reducedMotion.value ? 1 : Math.min(1, delta * 8.5);
    motion.currentX += (motion.targetX - motion.currentX) * settle;
    motion.currentY += (motion.targetY - motion.currentY) * settle;

    sceneRoot.rotation.x = motion.currentY * 0.12 + motion.scroll * 0.025;
    sceneRoot.rotation.y = motion.currentX * 0.16 + motion.scroll * 0.045 + elapsed * 0.018;
    mark.rotation.y = motion.currentX * 0.035;
    mark.rotation.x = -motion.currentY * 0.028;
    orbitSystem.rotation.z = elapsed * 0.009;
    particles.rotation.y = -elapsed * 0.006;

    camera.position.x = motion.currentX * 0.14;
    camera.position.y = -motion.currentY * 0.1 - motion.scroll * 0.055;
    camera.lookAt(0, 0, 0);
  }

  function renderStatic() {
    if (disposed || !renderer) return;
    updateScene(1 / 60);
    renderer.render(scene, camera);
  }

  function tick(now) {
    frameId = 0;
    if (disposed || !inView || document.visibilityState === "hidden") return;

    const delta = lastFrameAt ? Math.min(0.05, (now - lastFrameAt) / 1000) : 1 / 60;
    lastFrameAt = now;

    if (!reducedMotion.value) elapsed += delta;
    updateScene(delta);
    renderer.render(scene, camera);

    if (!reducedMotion.value) {
      frameId = window.requestAnimationFrame(tick);
    } else {
      lastFrameAt = 0;
    }
  }

  function requestFrame() {
    if (disposed || !renderer || !inView || document.visibilityState === "hidden" || frameId) return;
    frameId = window.requestAnimationFrame(tick);
  }

  function stopFrames() {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrameAt = 0;
  }

  function onPointerMove(event) {
    if (!finePointer || reducedMotion.value) return;
    const bounds = stage.getBoundingClientRect();
    const outside =
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom;

    if (outside) {
      onPointerLeave();
      return;
    }

    motion.targetX = clamp((event.clientX - bounds.left - bounds.width / 2) / Math.max(1, bounds.width / 2), -1, 1);
    motion.targetY = clamp((event.clientY - bounds.top - bounds.height / 2) / Math.max(1, bounds.height / 2), -1, 1);
    requestFrame();
  }

  function onPointerLeave() {
    motion.targetX = 0;
    motion.targetY = 0;
    requestFrame();
  }

  function onVisibilityChange() {
    if (document.visibilityState === "hidden") {
      stopFrames();
    } else {
      requestFrame();
    }
  }

  // Do not destroy the renderer when the browser puts this page in the back/forward cache.
  function onPageHide(event) {
    if (event.persisted) {
      stopFrames();
      return;
    }
    dispose();
  }

  function onPageShow(event) {
    if (event.persisted) requestFrame();
  }

  function onMotionPreferenceChange(event) {
    reducedMotion.value = event.matches;
    if (reducedMotion.value) {
      stopFrames();
      renderStatic();
    } else {
      requestFrame();
    }
  }

  function onDeviceLost(info) {
    console.warn("[homepage-webgpu] GPU device lost; the CSS 2.5D scene is still available.", info?.message || info);
    stopFrames();
    canvas.classList.remove("is-ready");
    stage.classList.remove("is-webgpu-ready");
    canvas.dataset.state = "lost";
  }

  renderer.onDeviceLost = onDeviceLost;

  // Compile this small scene before revealing it, so first interaction does not pay the shader setup cost.
  if (typeof renderer.compileAsync === "function") {
    const warmup = renderer.compileAsync(scene, camera).catch((error) => {
      console.info("[homepage-webgpu] Shader warm-up was skipped.", error);
    });
    await Promise.race([
      warmup,
      new Promise((resolve) => window.setTimeout(resolve, 1800))
    ]);
  }

  if (disposed) return;

  const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(stage);
  else window.addEventListener("resize", resize, { passive: true });

  const visibilityObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView) requestFrame();
        else stopFrames();
      }, { threshold: 0.01 })
    : null;

  visibilityObserver?.observe(stage);

  // Listen on the window so the renderer also responds when its parent is a decorative,
  // pointer-transparent stage in the main homepage layout.
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("blur", onPointerLeave);
  window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  reducedQuery.addEventListener?.("change", onMotionPreferenceChange);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopFrames();
    if (scrollFrameId) window.cancelAnimationFrame(scrollFrameId);
    resizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    if (!resizeObserver) window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("blur", onPointerLeave);
    window.removeEventListener("scroll", scheduleScrollUpdate);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    reducedQuery.removeEventListener?.("change", onMotionPreferenceChange);
    renderer.dispose();
    for (const geometry of sceneGeometries) geometry.dispose();
    for (const material of sceneMaterials) material.dispose();
  }

  resize();
  updateScrollTarget();
  stage.classList.add("is-webgpu-ready");
  canvas.classList.add("is-ready");
  canvas.dataset.state = "ready";
  renderStatic();
  requestFrame();

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }
}
