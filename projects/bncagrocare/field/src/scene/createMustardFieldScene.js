import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { QUALITY_PRESETS, DEFAULT_OPTIONS } from './config.js';
import { createRenderer } from '../core/renderer.js';
import { createCamera } from '../core/camera.js';
import { createLighting, sunDirection } from '../core/lighting.js';
import { observeResize } from '../core/resize.js';
import { AnimationLoop } from '../core/animation.js';
import { CinematicCamera } from '../animation/cameraMotion.js';
import { createWindUniforms, updateWindUniforms } from '../animation/wind.js';
import { createWeatherUniforms, updateWeatherUniforms } from '../environment/weather.js';
import { createRain } from '../environment/rain.js';
import { createPlantMaterials } from '../plants/plantMaterials.js';
import { createSky } from '../environment/sky.js';
import { createClouds } from '../environment/clouds.js';
import { createAtmosphere } from '../environment/atmosphere.js';
import { createDistantTrees } from '../environment/distantTrees.js';
import { createGroundCover } from '../environment/groundCover.js';
import { createSoilTextures, createSoilMaterial, createFarGroundMaterial } from '../environment/soil.js';
import { createNearSoil, createMidGround, createFarGround } from '../environment/terrain.js';
import { createField } from '../field/generateField.js';
import { createBncHillsideLandmark } from '../environment/hillsideLandmark.js';

/**
 * Create the mustard field inside `container` (any element; it never touches the rest of the page).
 * Returns { update(time, dt), render(), resize(w, h), dispose(), renderer, scene, camera, ... }.
 */
export function createMustardFieldScene(container, options = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const quality = { ...(QUALITY_PRESETS[opts.quality] ?? QUALITY_PRESETS.high) };
  if (opts.plantCount) quality.plantCount = opts.plantCount;
  if (opts.pixelRatio) quality.pixelRatio = opts.pixelRatio;
  if (opts.preserveDrawingBuffer) quality.preserveDrawingBuffer = true;

  const width = container.clientWidth || 1280, height = container.clientHeight || 720;
  const renderer = createRenderer(container, quality);
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  const camera = createCamera(width / height);
  const windUniforms = createWindUniforms();
  const weatherUniforms = createWeatherUniforms();
  const sunDir = sunDirection(-52, 32);

  const lighting = createLighting(scene, renderer, quality, windUniforms, sunDir, weatherUniforms);
  const sky = createSky(sunDir, weatherUniforms);
  scene.add(sky.mesh);
  const atmosphere = createAtmosphere(scene, opts.hazeColor, 0.00135, weatherUniforms);
  scene.add(atmosphere.mesh);
  const clouds = createClouds(sunDir, lighting.sunColor, quality.cloudLayers, opts.hazeColor, windUniforms, weatherUniforms);
  scene.add(clouds.group);

  // ground
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const soilTex = createSoilTextures(aniso);
  const soilMat = createSoilMaterial(soilTex, { weatherUniforms });
  const soilMatBack = createSoilMaterial(soilTex, { polygonOffset: true, weatherUniforms });
  const farMat = createFarGroundMaterial();
  const ground = new THREE.Group(); ground.name = 'ground';
  ground.add(createNearSoil(soilMat, quality.soilCell), createMidGround(soilMatBack), createFarGround(farMat));
  scene.add(ground);

  const landmark = createBncHillsideLandmark();
  scene.add(landmark.group);

  const groundCover = createGroundCover(windUniforms, quality, opts.seed);
  scene.add(groundCover.group);
  const trees = createDistantTrees(windUniforms, quality.trees, opts.seed);
  scene.add(trees.group);

  const materials = createPlantMaterials(renderer, windUniforms, weatherUniforms);
  const field = createField({ windUniforms, materials, quality, seed: opts.seed, sunDir, plantCount: quality.plantCount });
  scene.add(field.group);

  const rain = createRain(weatherUniforms, windUniforms);
  scene.add(rain.group);

  // camera control
  const cinematic = new CinematicCamera(camera, opts.cinematicDuration);
  let orbit = null, mode = opts.cameraMode, time = 0, poseLocked = false;
  const setCameraMode = (m) => {
    mode = m;
    if (m === 'orbit') {
      if (!orbit) { orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.52; orbit.minDistance = 0.15; }
      orbit.target.set(-0.78, 0.8, 17.55); orbit.enabled = true; orbit.update();
    } else if (orbit) orbit.enabled = false;
  };
  if (mode === 'orbit') setCameraMode('orbit');

  function update(t, dt = 0) {
    time = t;
    const weather = updateWeatherUniforms(weatherUniforms, t);
    updateWindUniforms(windUniforms, t, opts.windStrength, weather);
    if (!poseLocked) {
      if (mode === 'cinematic') cinematic.update(t); else if (orbit) orbit.update();
    }
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    lighting.update(camera);
    sky.follow(camera);
    atmosphere.follow(camera);
    atmosphere.update();
    clouds.update(t, camera);
    rain.update(t, camera);
    field.update(camera);
  }
  const render = () => renderer.render(scene, camera);

  function resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const stopObserving = observeResize(container, resize);

  const loop = new AnimationLoop((t, dt) => { update(t, dt); render(); });
  if (opts.autoStart) loop.start();

  function dispose() {
    loop.stop(); stopObserving();
    orbit?.dispose();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    [lighting, sky, atmosphere, clouds, groundCover, trees, field, materials, rain, landmark].forEach((x) => x.dispose?.());
    [soilMat, soilMatBack, farMat, soilTex.map, soilTex.bump].forEach((x) => x.dispose());
    scene.environment?.dispose?.();
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    update, render, resize, dispose, renderer, scene, camera,
    start: (t0) => loop.start(t0), stop: () => loop.stop(),
    setCameraMode,
    /** Freeze the camera at an explicit pose (inspection / screenshots). Pass null to resume. */
    setPose(position, target) {
      if (!position) { poseLocked = false; return; }
      poseLocked = true; camera.position.copy(position); camera.lookAt(target);
    },
    get time() { return time; },
    stats: field.stats, field, weather: weatherUniforms, wind: windUniforms, rain, landmark,
  };
}
