import * as THREE from 'three';
import { LANE_SPACING } from '../environment/terrain.js';

/** Radial soft alpha texture for contact shadows under each plant. */
export function createContactShadowTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)'); grad.addColorStop(0.35, 'rgba(0,0,0,0.55)'); grad.addColorStop(0.7, 'rgba(0,0,0,0.18)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const GLSL_COMMON = /* glsl */ `
varying vec3 vCanopyPos;
uniform float uTime;
uniform vec2 uWindDir;
uniform float uWindSpeed;
uniform float uGust;
uniform vec2 uFocus;
uniform float uInner;
float cHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * cNoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
// crown height field with footprint-based octave fading (no shimmer, no moire at distance)
float canopyH(vec2 p, float px) {
  float v1 = 1.0 - smoothstep(0.35, 1.4, px), v2 = 1.0 - smoothstep(0.08, 0.45, px), v3 = 1.0 - smoothstep(0.03, 0.16, px);
  float crown = mix(0.5, cFbm(p * 1.15 + 3.0), v1);
  float clus = mix(0.5, cNoise(p * 4.6 + 11.0), v2);
  float fine = mix(0.5, cNoise(p * 17.0 + 5.0), v3);
  return crown * 0.6 + clus * 0.3 + fine * 0.1;
}
`;

/** Far field canopy: lit surface with procedural leaves + flower clusters, wind ripples and tram lines. */
export function createCanopyMaterial(windUniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  const uniforms = { uFocus: { value: new THREE.Vector2() }, uInner: { value: 22 } };
  m.customProgramCacheKey = () => 'canopy-v2-shared-weather-wind';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime; shader.uniforms.uWindDir = windUniforms.uWindDir;
    shader.uniforms.uWindSpeed = windUniforms.uWindSpeed; shader.uniforms.uGust = windUniforms.uGust;
    shader.uniforms.uFocus = uniforms.uFocus; shader.uniforms.uInner = uniforms.uInner;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vCanopyPos;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCanopyPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${GLSL_COMMON}\nvoid main() {`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 cp = vCanopyPos.xz;
        float dF = length(cp - uFocus);
        float ld = abs(mod(cp.x + ${(LANE_SPACING / 2).toFixed(1)}, ${LANE_SPACING.toFixed(1)}) - ${(LANE_SPACING / 2).toFixed(1)});
        if (dF < uInner + 5.0) { float kk = smoothstep(uInner - 4.0, uInner + 5.0, dF); if (cHash(floor(gl_FragCoord.xy) + 0.5) > kk) discard; }
        if (ld < 0.52 && dF < 170.0) discard;
        float px = max(max(fwidth(cp.x), fwidth(cp.y)), 0.004);
        float v1 = 1.0 - smoothstep(0.35, 1.4, px), v2 = 1.0 - smoothstep(0.08, 0.45, px), v3 = 1.0 - smoothstep(0.03, 0.16, px);
        float patchN = cFbm(cp * 0.035 + 20.0);
        float h = canopyH(cp, px);
        float clus = mix(0.5, cNoise(cp * 4.6 + 11.0), v2), fine = mix(0.5, cNoise(cp * 17.0 + 5.0), v3), crown = mix(0.5, cFbm(cp * 1.15 + 3.0), v1);
        float yel = smoothstep(0.30, 0.60, crown * 0.5 + clus * 0.32 + fine * 0.18 + (patchN - 0.5) * 0.7 + 0.02);
        vec3 leafCol = vec3(0.05, 0.14, 0.02) * (0.4 + 1.2 * h);
        vec3 flowerCol = mix(vec3(0.62, 0.36, 0.006), vec3(0.80, 0.52, 0.012), cNoise(cp * 2.3));
        flowerCol *= 0.8 + 0.5 * h;
        float rowF = 1.0 - smoothstep(0.1, 0.45, px);
        float rows = 0.5 + 0.5 * cos(6.2831853 * cp.x / 0.45);
        yel *= 1.0 - 0.22 * (1.0 - rows) * rowF;
        yel *= 0.80 + 0.35 * smoothstep(0.35, 0.7, cFbm(cp * 0.012 + 40.0));
        vec3 canCol = mix(leafCol, flowerCol, clamp(yel, 0.0, 1.0));
        // Shared advected gust front: same spatial frequency, direction and travel rate as plant stems.
        vec2 wd = normalize(uWindDir);
        float along = dot(cp, wd), across = dot(cp, vec2(-wd.y, wd.x));
        float speed = uWindSpeed;
        float wave = 0.5 + 0.5 * sin(along * 0.075 - uTime * (0.23 + speed * 0.24) + 1.15 * sin(across * 0.026 + uTime * 0.052));
        float advect = 0.09 + speed * 0.045;
        float patchNow = cNoise(vec2(along * 0.026 - uTime * advect, across * 0.038 + uTime * 0.022));
        float patchBefore = cNoise(vec2(along * 0.026 - (uTime - 0.48) * advect, across * 0.038 + (uTime - 0.48) * 0.022));
        float gust = mix(smoothstep(0.55, 0.82, patchBefore), smoothstep(0.55, 0.82, patchNow), 0.34);
        float aerodynamicLoad = clamp((0.28 + 0.19 * uGust + 0.20 * wave + 0.43 * gust) * (0.68 + 0.56 * speed), 0.12, 1.24);
        canCol *= 0.78 + 0.5 * cFbm(cp * 0.06 + 7.0);
        canCol *= 0.62 + 0.75 * smoothstep(0.22, 0.78, crown * 0.7 + clus * 0.3);
        canCol *= 1.0 + 0.14 * (wave - 0.5) * (1.0 - 0.6 * smoothstep(50.0, 400.0, dF)) + 0.12 * gust * aerodynamicLoad;
        // far tram lines: averaged over the pixel footprint
        float laneM = 1.0 - smoothstep(0.45, 0.75, ld);
        float laneAvg = mix(laneM, 0.10, smoothstep(0.8, 3.0, px));
        canCol = mix(canCol, vec3(0.14, 0.095, 0.05), laneAvg * 0.85);
        diffuseColor.rgb *= canCol;
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        {
          float k = 0.55 * (1.0 - smoothstep(0.15, 1.2, px));
          float e = 0.1;
          float hx = canopyH(cp + vec2(e, 0.0), px), hz = canopyH(cp + vec2(0.0, e), px);
          vec3 nw = inverseTransformDirection(normal, viewMatrix);
          nw.xz -= vec2(hx - h, hz - h) / e * k;
          nw.xz += wd * gust * 0.075 * (wave - 0.3) * aerodynamicLoad;
          normal = normalize(transformDirection(normalize(nw), viewMatrix));
        }
      `);
  };
  return { material: m, uniforms };
}
