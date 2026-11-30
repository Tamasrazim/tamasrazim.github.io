import * as THREE from "../../assets/vendor/three/r187/three.webgpu.js";
import * as TSL from "../../assets/vendor/three/r187/three.tsl.js";
import { createHomepageScene } from "./scene.mjs";

const stage = document.getElementById("depthStage");
const canvas = document.getElementById("webgpuCanvas");
const engineState = document.getElementById("engineState");

if (!stage || !canvas || !engineState) {
  throw new Error("Homepage WebGPU stage is missing required elements.");
}

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(pointer: fine)");

const state = {
  renderer: null,
  world: null,
  observer: null,
  resizeObserver: null,
  inView: true,
  visible: document.visibilityState !== "hidden",
  reducedMotion: reducedMotionQuery.matches,
  pointerX: 0,
  pointerY: 0,
  elapsed: 0,
  lastFrame: 0,
  sampleStart: 0,
  sampleFrames: 0,
  pixelRatio: 1,
  ready: false,
  stopped: false
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function setStatus(value) {
  engineState.textContent = value;
  stage.dataset.engineState = value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function initialPixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  const memory = Number(navigator.deviceMemory) || 8;
  const cores = Number(navigator.hardwareConcurrency) || 8;
  const deviceCap = memory <= 4 || cores <= 4 ? 1.15 : 1.5;
  return Math.max(0.85, Math.min(dpr, deviceCap));
}

function resize() {
  if (!state.renderer || state.stopped) return;
  const rect = stage.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  state.renderer.setPixelRatio(state.pixelRatio);
  state.renderer.setSize(width, height, false);
  if (state.world) state.world.resize(width, height);
}

function draw(timestamp) {
  if (!state.ready || state.stopped || !state.renderer || !state.world) return;

  const delta = state.lastFrame ? Math.min(0.05, Math.max(0, (timestamp - state.lastFrame) / 1000)) : 1 / 60;
  state.lastFrame = timestamp;
  state.elapsed += delta;

  const rect = stage.getBoundingClientRect();
  const progress = clamp((window.innerHeight - rect.top) / (window.innerHeight + rect.height), 0, 1);
  state.world.update({
    delta,
    time: state.elapsed,
    pointerX: state.reducedMotion ? 0 : state.pointerX,
    pointerY: state.reducedMotion ? 0 : state.pointerY,
    scroll: state.reducedMotion ? 0 : (progress - 0.5) * 2
  });
  state.renderer.render(state.world.scene, state.world.camera);

  // A light, one-way quality adjustment lowers pixel density if frame pacing is poor.
  state.sampleFrames += 1;
  if (!state.sampleStart) state.sampleStart = timestamp;
  if (timestamp - state.sampleStart >= 1800) {
    const fps = state.sampleFrames * 1000 / Math.max(1, timestamp - state.sampleStart);
    if (fps < 43 && state.pixelRatio > 0.9) {
      state.pixelRatio = Math.max(0.9, state.pixelRatio * 0.82);
      resize();
    }
    state.sampleStart = timestamp;
    state.sampleFrames = 0;
  }
}

function pause() {
  if (state.renderer) state.renderer.setAnimationLoop(null);
  state.lastFrame = 0;
}

function resume() {
  if (!state.ready || state.stopped || !state.renderer || !state.inView || !state.visible) return;
  if (state.reducedMotion) {
    state.world.update({
      delta: 0,
      time: 0,
      pointerX: 0,
      pointerY: 0,
      scroll: 0
    });
    state.renderer.render(state.world.scene, state.world.camera);
    state.renderer.setAnimationLoop(null);
    return;
  }
  state.renderer.setAnimationLoop(draw);
}

function fallback(reason) {
  if (state.renderer) {
    state.renderer.setAnimationLoop(null);
    state.renderer.dispose();
    state.renderer = null;
  }
  if (state.world) {
    state.world.dispose();
    state.world = null;
  }
  stage.classList.remove("is-webgpu-ready");
  stage.classList.add("is-fallback");
  setStatus("CSS 2.5D / FALLBACK");
  if (reason) console.info("[homepage-webgpu] Keeping the CSS depth scene:", reason);
}

async function boot() {
  if (!("gpu" in navigator)) {
    fallback("WebGPU is not exposed by this browser context.");
    return;
  }

  try {
    state.pixelRatio = initialPixelRatio();
    state.renderer = new THREE.WebGPURenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });

    await state.renderer.init();
    state.renderer.outputColorSpace = THREE.SRGBColorSpace;
    state.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    state.renderer.toneMappingExposure = 1;
    state.renderer.setClearColor("#050505", 0);

    state.world = createHomepageScene(THREE, TSL);
    resize();

    // Compile before revealing the GPU canvas, so the first visible frame is not also the shader build.
    if (typeof state.renderer.compileAsync === "function") {
      await Promise.race([
        state.renderer.compileAsync(state.world.scene, state.world.camera),
        new Promise((resolve) => window.setTimeout(resolve, 9000))
      ]);
    }

    if (state.stopped) return;
    state.ready = true;
    stage.classList.remove("is-fallback");
    stage.classList.add("is-webgpu-ready");
    setStatus("WEBGPU / TSL");
    resume();
  } catch (error) {
    fallback(error instanceof Error ? error.message : String(error));
  }
}

stage.addEventListener("pointermove", (event) => {
  if (state.reducedMotion || !finePointerQuery.matches) return;
  const rect = stage.getBoundingClientRect();
  state.pointerX = clamp((event.clientX - rect.left - rect.width / 2) / Math.max(1, rect.width / 2), -1, 1);
  state.pointerY = clamp((event.clientY - rect.top - rect.height / 2) / Math.max(1, rect.height / 2), -1, 1);
}, { passive: true });

stage.addEventListener("pointerleave", () => {
  state.pointerX = 0;
  state.pointerY = 0;
}, { passive: true });

document.addEventListener("visibilitychange", () => {
  state.visible = document.visibilityState !== "hidden";
  if (state.visible) resume();
  else pause();
});

reducedMotionQuery.addEventListener?.("change", (event) => {
  state.reducedMotion = event.matches;
  pause();
  if (state.ready) resume();
});

if ("IntersectionObserver" in window) {
  state.observer = new IntersectionObserver((entries) => {
    state.inView = entries.some((entry) => entry.isIntersecting);
    if (state.inView) resume();
    else pause();
  }, { threshold: 0.01 });
  state.observer.observe(stage);
}

if ("ResizeObserver" in window) {
  state.resizeObserver = new ResizeObserver(resize);
  state.resizeObserver.observe(stage);
} else {
  window.addEventListener("resize", resize, { passive: true });
}

window.addEventListener("pagehide", () => {
  state.stopped = true;
  pause();
  state.observer?.disconnect();
  state.resizeObserver?.disconnect();
  state.world?.dispose();
  state.renderer?.dispose();
}, { once: true });

setStatus("STARTING WEBGPU");
boot();
