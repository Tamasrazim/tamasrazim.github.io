import * as THREE from 'three';
import { fbm2, noise2 } from '../utils/noise.js';
import { hashInts } from '../utils/seededRandom.js';
import { LANE_SPACING, ROW_SPACING } from './terrain.js';

/** Tileable procedural soil albedo + bump: brown / dark brown / lighter dry crust, grains, tiny stones. */
export function createSoilTextures(anisotropy) {
  const S = 512;
  const a = document.createElement('canvas'); a.width = a.height = S;
  const b = document.createElement('canvas'); b.width = b.height = S;
  const ca = a.getContext('2d'), cb = b.getContext('2d');
  const ia = ca.createImageData(S, S), ib = cb.createImageData(S, S);
  const dark = [48, 34, 23], mid = [96, 72, 51], light = [138, 108, 77], crust = [160, 133, 100];
  // periodic low-frequency noise by 4-corner blending
  const tile = (x, y, f) => {
    const u = x / S, v = y / S;
    const n = (px, py) => fbm2(px * f / S * 6, py * f / S * 6, 3);
    return n(x, y) * (1 - u) * (1 - v) + n(x - S, y) * u * (1 - v) + n(x, y - S) * (1 - u) * v + n(x - S, y - S) * u * v;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const clump = tile(x, y, 1) * 0.5 + 0.5;
      const mottle = tile(x + 97, y + 211, 3.4) * 0.5 + 0.5;
      const grain = hashInts(x, y, 3);
      const grain2 = hashInts(x >> 1, y >> 1, 9);
      let t = clump * 0.6 + mottle * 0.4;
      let c = t < 0.5 ? [0, 1, 2].map((i) => dark[i] + (mid[i] - dark[i]) * (t / 0.5)) : [0, 1, 2].map((i) => mid[i] + (light[i] - mid[i]) * Math.min(1, (t - 0.5) / 0.4));
      const crustK = Math.max(0, mottle - 0.62) * 2.2;
      c = c.map((v, i) => v + (crust[i] - v) * Math.min(1, crustK));
      let g = 0.82 + 0.36 * grain * 0.7 + 0.2 * grain2;
      if (grain > 0.985) g *= 1.45;            // sand / pebble speckle
      if (grain < 0.03) g *= 0.6;              // dark organic specks
      const i = (y * S + x) * 4;
      ia.data[i] = Math.min(255, c[0] * g); ia.data[i + 1] = Math.min(255, c[1] * g); ia.data[i + 2] = Math.min(255, c[2] * g); ia.data[i + 3] = 255;
      const h = 0.5 + 0.3 * (clump - 0.5) + 0.35 * (grain - 0.5) * 0.9 + 0.2 * (grain2 - 0.5) + (grain > 0.985 ? 0.25 : 0);
      const hv = Math.max(0, Math.min(1, h)) * 255;
      ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = hv; ib.data[i + 3] = 255;
    }
  }
  ca.putImageData(ia, 0, 0); cb.putImageData(ib, 0, 0);
  const mk = (c, srgbSpace) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy;
    t.colorSpace = srgbSpace ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  return { map: mk(a, true), bump: mk(b, false) };
}

/** Soil material: two scales of the albedo, tram line ruts / compaction and row mounds shaded in world space. */
export function createSoilMaterial(tex, { polygonOffset = false, weatherUniforms = null } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: tex.map, bumpMap: tex.bump, bumpScale: 4.0, vertexColors: true, roughness: 0.97, metalness: 0,
    polygonOffset, polygonOffsetFactor: 3, polygonOffsetUnits: 3,
  });
  m.customProgramCacheKey = () => 'soil-v2-weather-wetness';
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vSoilPos;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoilPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.uniforms.uRainIntensity = weatherUniforms ? (weatherUniforms.uWetness ?? weatherUniforms.uPrecipitation) : { value: 0 };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec3 vSoilPos;\nuniform float uRainIntensity;\nvoid main() {')
      .replace('#include <map_fragment>', /* glsl */ `
        vec4 s1 = texture2D(map, vMapUv);
        vec4 s2 = texture2D(map, vMapUv * 0.213 + vec2(0.37, 0.11));
        vec4 s3 = texture2D(map, vMapUv * 3.1 + vec2(0.7, 0.3));
        vec3 soilTex = mix(s1.rgb, s2.rgb, 0.4) * (0.72 + 0.56 * dot(s3.rgb, vec3(0.33)) / max(dot(s1.rgb, vec3(0.33)), 0.02) * 0.5);
        diffuseColor.rgb *= soilTex;
        // Rain and lingering surface moisture darken compacted earth and lower roughness.
        diffuseColor.rgb *= 1.0 - 0.18 * uRainIntensity;
        {
          float x = vSoilPos.x;
          float ld = abs(mod(x + ${(LANE_SPACING / 2).toFixed(1)}, ${LANE_SPACING.toFixed(1)}) - ${(LANE_SPACING / 2).toFixed(1)});
          float fw = fwidth(x);
          float fine = 1.0 - smoothstep(0.08, 0.30, fw / ${ROW_SPACING.toFixed(2)});
          float lane = 1.0 - smoothstep(0.5, 0.78, ld);
          float rut = exp(-pow((ld - 0.42) / 0.11, 2.0)) * lane;
          float rowp = 0.5 + 0.5 * cos(6.2831853 * x / ${ROW_SPACING.toFixed(2)});
          diffuseColor.rgb *= mix(1.0, 1.10, lane * 0.7);                      // compacted, drier track
          diffuseColor.rgb *= 1.0 - 0.38 * rut * fine;                           // darker, moister wheel ruts
          diffuseColor.rgb *= mix(1.0, mix(0.72, 1.08, rowp), (1.0 - lane) * fine); // furrows vs mounds
        }
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.54, clamp(uRainIntensity * 1.15, 0.0, 0.65));');
  };
  return m;
}

export function createFarGroundMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
}
