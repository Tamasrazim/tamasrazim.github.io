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
 * Deterministic, slowly veering prevailing wind with a broad, smooth speed envelope.
 * Local gust fronts are advected in the vertex shader so the crop does not pulse as one.
 */
export function updateWindUniforms(u, time, strength) {
  const angle =
    0.82 +
    0.065 * Math.sin(time * 0.010) +
    0.026 * Math.sin(time * 0.031 + 1.1);
  u.uWindDir.value.set(Math.cos(angle), Math.sin(angle));

  const envelope =
    0.50 +
    0.24 * Math.sin(time * 0.16 + 0.4) +
    0.15 * Math.sin(time * 0.29 + 2.0) +
    0.08 * Math.sin(time * 0.071 + 4.2);
  u.uGust.value = Math.max(0, Math.min(1, envelope));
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
