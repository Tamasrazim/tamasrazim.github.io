import * as THREE from 'three';
import { fbm2 } from '../utils/noise.js';
import { patchWindMaterial, createWindDepthMaterial } from '../animation/wind.js';

/** Leaf albedo (blade + pale veins) and a bump map with sunken veins, drawn procedurally. */
function makeLeafTextures(anisotropy) {
  const W = 256, H = 512;
  const albedo = document.createElement('canvas'); albedo.width = W; albedo.height = H;
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  const a = albedo.getContext('2d'), b = bump.getContext('2d');

  const img = a.createImageData(W, H);
  const bimg = b.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = fbm2(x * 0.035, y * 0.035, 3) * 0.5 + 0.5;
      const cells = fbm2(x * 0.22, y * 0.22, 2) * 0.5 + 0.5;
      const v = 0.70 + 0.20 * n + 0.06 * cells;
      const i = (y * W + x) * 4;
      img.data[i] = v * 255 * 0.97; img.data[i + 1] = v * 255; img.data[i + 2] = v * 255 * 0.86; img.data[i + 3] = 255;
      const hv = 0.62 + 0.25 * cells + 0.1 * n;
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = hv * 255; bimg.data[i + 3] = 255;
    }
  }
  a.putImageData(img, 0, 0); b.putImageData(bimg, 0, 0);

  const veins = (ctx, color, mul) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    // midrib (leaf base is at the bottom of the canvas, tip at the top)
    ctx.lineWidth = 7 * mul; ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(W / 2, H * 0.06); ctx.stroke();
    ctx.lineWidth = 3 * mul; ctx.beginPath(); ctx.moveTo(W / 2, H * 0.06); ctx.lineTo(W / 2, 0); ctx.stroke();
    // secondary veins, arching toward the tip
    for (let k = 0; k < 11; k++) {
      const y0 = H * (0.97 - k * 0.082);
      for (const sgn of [-1, 1]) {
        const ex = W / 2 + sgn * W * (0.47 - k * 0.012), ey = y0 - H * (0.17 - k * 0.006);
        ctx.lineWidth = (3.0 - k * 0.15) * mul;
        ctx.beginPath(); ctx.moveTo(W / 2, y0);
        ctx.bezierCurveTo(W / 2 + sgn * W * 0.15, y0 - H * 0.025, W / 2 + sgn * W * 0.38, y0 - H * 0.06, ex, ey); ctx.stroke();
        // tertiary veins branching off the secondaries
        ctx.lineWidth = 1.1 * mul;
        for (let m = 1; m < 5; m++) {
          const f = m / 5, bx = W / 2 + sgn * W * 0.4 * f, by = y0 - H * (0.02 + 0.05 * f);
          ctx.beginPath(); ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + sgn * 12, by - 14, bx + sgn * 22 + (m % 2) * 6, by - 30); ctx.stroke();
        }
      }
    }
  };
  veins(a, 'rgba(255,255,236,0.92)', 1);
  a.globalAlpha = 0.18; a.strokeStyle = '#ffffff';
  a.globalAlpha = 1;
  veins(b, 'rgba(0,0,0,0.9)', 1.1);

  const tex = (c, srgbSpace) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgbSpace ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = anisotropy; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };
  return { map: tex(albedo, true), bump: tex(bump, false) };
}

function patchWeatherWetness(material, weatherUniforms, targetRoughness, response) {
  if (!weatherUniforms?.uWetness) return material;
  const compileWind = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `${cacheKey()}-wet-surface-${targetRoughness}`;
  material.onBeforeCompile = (shader) => {
    compileWind(shader);
    shader.uniforms.uPlantWetness = weatherUniforms.uWetness;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uPlantWetness;\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat cropWetness = clamp(uPlantWetness, 0.0, 1.0);\nroughnessFactor = mix(roughnessFactor, ${targetRoughness.toFixed(2)}, cropWetness * ${response.toFixed(2)});\ndiffuseColor.rgb *= 1.0 - cropWetness * 0.035;`);
  };
  material.needsUpdate = true;
  return material;
}

export function createPlantMaterials(renderer, windUniforms, weatherUniforms = null) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const leafTex = makeLeafTextures(aniso);

  const leaf = new THREE.MeshStandardMaterial({
    vertexColors: true, map: leafTex.map, bumpMap: leafTex.bump, bumpScale: 1.0,
    roughness: 0.6, metalness: 0, side: THREE.DoubleSide,
  });
  patchWindMaterial(leaf, windUniforms, { amp: 0.2, translucency: 0.85 });
  patchWeatherWetness(leaf, weatherUniforms, 0.26, 0.62);

  const stem = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  patchWindMaterial(stem, windUniforms, { amp: 0.2, translucency: 0.25 });
  patchWeatherWetness(stem, weatherUniforms, 0.30, 0.48);

  const flower = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  patchWindMaterial(flower, windUniforms, { amp: 0.2, translucency: 0.55 });
  patchWeatherWetness(flower, weatherUniforms, 0.28, 0.55);

  const depth = createWindDepthMaterial(windUniforms, 0.2);
  const dispose = () => { leaf.dispose(); stem.dispose(); flower.dispose(); depth.dispose(); leafTex.map.dispose(); leafTex.bump.dispose(); };
  return { leaf, stem, flower, depth, dispose };
}
