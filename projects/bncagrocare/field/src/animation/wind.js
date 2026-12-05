import * as THREE from 'three';
import windVertexSrc from '../shaders/windVertex.glsl?raw';
import windFragmentSrc from '../shaders/windFragment.glsl?raw';

const split = (src) => {
  const [pars, apply] = src.split('// ---APPLY---');
  return { pars: pars.replace('// ---PARS---', ''), apply };
};
const VERT = split(windVertexSrc);
const FRAG = split(windFragmentSrc);

/** Uniforms shared by every wind-driven material in one scene. */
export function createWindUniforms() {
  return {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(1, 0.3) },
    uWindStrength: { value: 1 },
    uGust: { value: 0 },
    uSunDirView: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(1, 0.9, 0.75) },
  };
}

/**
 * Deterministic wind state: direction wanders slowly, gust envelope produces
 * occasional stronger wind. Pure function of time -> same time, same wind.
 */
export function updateWindUniforms(u, time, strength) {
  const a = 0.95 + 0.5 * Math.sin(time * 0.021) + 0.25 * Math.sin(time * 0.057 + 1.0) + 0.1 * Math.sin(time * 0.173 + 2.0);
  u.uWindDir.value.set(Math.cos(a), Math.sin(a));
  const e = 0.5 + 0.5 * Math.sin(time * 0.13 + 0.6) * Math.sin(time * 0.047 + 2.2);
  u.uGust.value = Math.pow(Math.max(0, e - 0.35) / 0.65, 2);
  u.uWindStrength.value = strength;
  u.uTime.value = time;
}

/** Inject the wind vertex displacement (and optional translucency) into a three standard material. */
export function patchWindMaterial(material, uniforms, { amp = 0.2, translucency = 0, depth = false } = {}) {
  const key = `wind-${amp}-${translucency}-${depth}`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: uniforms.uTime, uWindDir: uniforms.uWindDir, uWindStrength: uniforms.uWindStrength, uGust: uniforms.uGust,
    });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `#define WIND_AMP ${amp.toFixed(4)}\n${VERT.pars}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT.apply}`);
    if (translucency > 0 && !depth) {
      shader.uniforms.uSunDirView = uniforms.uSunDirView;
      shader.uniforms.uSunColor = uniforms.uSunColor;
      shader.uniforms.uTrans = { value: translucency };
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${FRAG.pars}\nvoid main() {`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG.apply}`);
    }
  };
  material.needsUpdate = true;
  return material;
}

export function createWindDepthMaterial(uniforms, amp = 0.2) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  return patchWindMaterial(m, uniforms, { amp, depth: true });
}
