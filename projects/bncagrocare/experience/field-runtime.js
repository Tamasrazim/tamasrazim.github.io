const mount = document.getElementById("mustard-field-engine");
if (mount) boot().catch(activateLegacyField);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smooth = (value) => value * value * (3 - 2 * value);
const cameraKeys = [
  { at: 0, pos: [0.08, 1.18, 19.6], target: [0.0, 0.96, 8.4], fov: 45 },
  { at: 0.18, pos: [-0.9, 1.34, 15.2], target: [-0.45, 1.02, 3.2], fov: 45 },
  { at: 0.40, pos: [-0.15, 1.72, 8.6], target: [0.12, 1.15, -7.5], fov: 46 },
  { at: 0.63, pos: [0.9, 2.35, 1.1], target: [0.1, 1.3, -25], fov: 47 },
  { at: 0.82, pos: [-2.2, 3.65, -5.2], target: [-0.1, 1.1, -58], fov: 49 },
  { at: 1, pos: [0.2, 7.4, -9.2], target: [0, 0.55, -145], fov: 52 }
];

function sampleCamera(progress) {
  const t = clamp(progress, 0, 1);
  let index = cameraKeys.length - 2;
  for (let i = 0; i < cameraKeys.length - 1; i++) {
    if (t >= cameraKeys[i].at && t <= cameraKeys[i + 1].at) {
      index = i;
      break;
    }
  }
  const a = cameraKeys[index], b = cameraKeys[index + 1];
  const u = smooth(clamp((t - a.at) / (b.at - a.at), 0, 1));
  const mix = (x, y) => x + (y - x) * u;
  return {
    pos: a.pos.map((value, i) => mix(value, b.pos[i])),
    target: a.target.map((value, i) => mix(value, b.target[i])),
    fov: mix(a.fov, b.fov)
  };
}

async function boot() {
  // The Vite-built module bundles Three.js and inlines the field's GLSL ?raw imports.
  const { THREE, createMustardFieldScene } = await import("../field/bnc-mustard-field-engine.js?v=20261205-weather02");
  const field = createMustardFieldScene(mount, {
    quality: "high",
    plantCount: 24000,
    windStrength: 1,
    cameraMode: "cinematic",
    autoStart: false,
    pixelRatio: Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1 : 1.5)
  });

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let running = false, failed = false, frameId = 0, previousTime = 0, lastRenderAt = 0;
  let scrollTarget = 0, cameraProgress = 0;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const cameraPosition = new THREE.Vector3(), cameraTarget = new THREE.Vector3();

  function updateScroll() {
    const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollTarget = clamp(window.scrollY / range, 0, 1);
  }
  function onPointerMove(event) {
    if (event.pointerType === "touch") return;
    pointer.targetX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.28;
    pointer.targetY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.12;
  }
  function stop() {
    running = false;
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
  }
  function renderFrame(now) {
    if (!running) return;
    frameId = requestAnimationFrame(renderFrame);
    if (document.hidden || now - lastRenderAt < 1000 / 60) return;
    try {
      lastRenderAt = now;
      const time = now * 0.001;
      const delta = previousTime ? Math.min(0.05, (now - previousTime) / 1000) : 1 / 60;
      previousTime = now;
      const reduced = motionQuery.matches;
      const follow = reduced ? 1 : 1 - Math.exp(-delta * 6.5);
      cameraProgress += (scrollTarget - cameraProgress) * follow;
      pointer.x += (pointer.targetX - pointer.x) * (reduced ? 1 : 0.035);
      pointer.y += (pointer.targetY - pointer.y) * (reduced ? 1 : 0.035);
      const pose = sampleCamera(cameraProgress);
      cameraPosition.set(pose.pos[0] + pointer.x, pose.pos[1] - pointer.y, pose.pos[2]);
      cameraTarget.set(pose.target[0] + pointer.x * 0.45, pose.target[1] - pointer.y * 0.3, pose.target[2]);
      if (Math.abs(field.camera.fov - pose.fov) > 0.02) {
        field.camera.fov = pose.fov;
        field.camera.updateProjectionMatrix();
      }
      field.setPose(cameraPosition, cameraTarget);
      field.update(reduced ? 0 : time, delta);
      field.render();
    } catch (error) {
      failed = true;
      stop();
      activateLegacyField(error);
    }
  }
  function start() {
    if (running || document.hidden || failed) return;
    running = true;
    previousTime = 0;
    frameId = requestAnimationFrame(renderFrame);
  }

  updateScroll();
  window.addEventListener("scroll", updateScroll, { passive: true });
  window.addEventListener("resize", updateScroll, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else start(); });
  window.addEventListener("pagehide", () => { stop(); field.dispose(); }, { once: true });
  const canvas = field.renderer.domElement;
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    failed = true;
    stop();
    activateLegacyField(new Error("The mustard-field WebGL context was lost."));
  }, { once: true });

  window.__BNC_FIELD_EXPERIENCE__ = {
    renderer: field.renderer,
    scene: field.scene,
    camera: field.camera,
    field,
    composition: "packaged-brassica-juncea-field",
    plantCount: field.stats.plants,
    get progress() { return cameraProgress; },
    get running() { return running; }
  };
  mount.dataset.ready = "true";
  start();
}

function activateLegacyField(error) {
  if (!mount || mount.dataset.failed === "true") return;
  console.error("Packaged BNC mustard-field renderer could not start; switching to the WebGPU compatibility field.", error);
  mount.dataset.failed = "true";
  mount.hidden = true;
  document.documentElement.classList.add("legacy-field-active");
  if (typeof window.__BNC_BOOT_LEGACY_FIELD__ === "function") {
    window.__BNC_BOOT_LEGACY_FIELD__();
  } else if (typeof window.startBNCFieldCanvasFallback === "function") {
    window.startBNCFieldCanvasFallback();
  }
}
