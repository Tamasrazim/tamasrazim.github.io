import * as THREE from 'three';
import windVertexSrc from '../shaders/windVertex.glsl?raw';
import windFragmentSrc from '../shaders/windFragment.glsl?raw';

const split = (src) => {
  const [pars, apply] = src.split('// ---APPLY---');
  return { pars: pars.replace('// ---PARS---', ''), apply };
};
const VERT = split(windVertexSrc);
const FRAG = split(windFragmentSrc);

/** Shared atmospheric wind state for every wind-driven material in one scene. */
export function createWindUniforms() {
  return {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(1, 0.3) },
    uWindSpeed: { value: 0.82 },
    uWindStrength: { value: 1 },
    uGust: { value: 0.42 },
    uWetness: { value: 0 },
    uSunDirView: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(1, 0.9, 0.75) },
  };
}

/**
 * A slow, deterministic synoptic wind with local gust fronts.
 * Speed and direction are shared by the crop, canopy and cloud advection.
 */
export function updateWindUniforms(u, time, strength = 1, weather = null) {
  const angle =
    0.82 +
    0.052 * Math.sin(time * 0.008 + 0.4) +
    0.022 * Math.sin(time * 0.021 + 1.7);
  u.uWindDir.value.set(Math.cos(angle), Math.sin(angle));

  const synoptic =
    0.82 +
    0.12 * Math.sin(time * 0.034 + 0.8) +
    0.065 * Math.sin(time * 0.011 + 2.3);
  const gustEnvelope =
    0.43 +
    0.15 * Math.sin(time * 0.105 + 0.2) +
    0.095 * Math.sin(time * 0.047 + 2.1) +
    0.045 * Math.sin(time * 0.017 + 4.0);

  const stormLoad = weather
    ? THREE.MathUtils.clamp(weather.overcast * 0.38 + weather.precipitation * 1.15, 0, 0.82)
    : 0;
  u.uWindSpeed.value = THREE.MathUtils.clamp(synoptic * (1 + stormLoad * 0.22), 0.58, 1.30);
  u.uGust.value = THREE.MathUtils.clamp(gustEnvelope + stormLoad * 0.18, 0.16, 0.92);
  u.uWetness.value = weather?.wetness ?? 0;
  u.uWindStrength.value = strength;
  u.uTime.value = time;
}

/** Inject the shared wind displacement and optional leaf translucency into a standard material. */
export function patchWindMaterial(material, uniforms, { amp = 0.2, translucency = 0, depth = false } = {}) {
  const key = 'wind-' + amp + '-' + translucency + '-' + depth;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: uniforms.uTime,
      uWindDir: uniforms.uWindDir,
      uWindSpeed: uniforms.uWindSpeed,
      uWindStrength: uniforms.uWindStrength,
      uGust: uniforms.uGust,
      uWetness: uniforms.uWetness,
    });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', '#define WIND_AMP ' + amp.toFixed(4) + '\n' + VERT.pars + '\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT.apply);
    if (translucency > 0 && !depth) {
      shader.uniforms.uSunDirView = uniforms.uSunDirView;
      shader.uniforms.uSunColor = uniforms.uSunColor;
      shader.uniforms.uTrans = { value: translucency };
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', FRAG.pars + '\nvoid main() {')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG.apply);
    }
  };
  material.needsUpdate = true;
  return material;
}

export function createWindDepthMaterial(uniforms, amp = 0.2) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  return patchWindMaterial(m, uniforms, { amp, depth: true });
}
