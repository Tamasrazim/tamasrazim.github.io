import { createMustardFieldScene } from "./bnc-mustard-field-engine.js?v=20261205-botany01";

const mount = document.getElementById("mustard-field");
const params = new URLSearchParams(location.search);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

try {
  const requestedPlants = params.has("plants") ? Number(params.get("plants")) : undefined;
  const experience = createMustardFieldScene(mount, {
    quality: ["ultra", "high", "medium", "low"].includes(params.get("quality")) ? params.get("quality") : "high",
    plantCount: Number.isFinite(requestedPlants) && requestedPlants > 0 ? clamp(Math.round(requestedPlants), 500, 42000) : undefined,
    windStrength: params.has("wind") ? clamp(Number(params.get("wind")) || 1, 0, 2.5) : 1,
    cameraMode: params.get("cam") === "orbit" ? "orbit" : "cinematic",
    autoStart: true
  });

  window.__mustard = experience;
  let orbiting = params.get("cam") === "orbit";
  window.addEventListener("keydown", event => {
    if (event.key.toLowerCase() === "o") {
      orbiting = !orbiting;
      experience.setCameraMode(orbiting ? "orbit" : "cinematic");
    }
  });
  window.addEventListener("pagehide", () => experience.dispose(), { once: true });
} catch (error) {
  console.error("Standalone mustard-field renderer could not start.", error);
  const status = document.getElementById("field-status");
  if (status) status.hidden = false;
  if (typeof window.startBNCFieldCanvasFallback === "function") {
    window.startBNCFieldCanvasFallback();
  }
}
