import * as THREE from 'three';
import { Random } from '../utils/seededRandom.js';
import { fbm2 } from '../utils/noise.js';

const VERT = /* glsl */ \`
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}\`;

const FRAG = /* glsl */ \`
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uCamPos;
uniform vec3 uHaze;
uniform float uCover;
uniform float uScale;
uniform vec2 uWindDir;
uniform float uWindSpeed;
uniform float uCloudCover;
uniform float uSunVisibility;
uniform float uHumidity;
uniform vec2 uStretch;
uniform float uOpacity;
varying vec3 vWorld;

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(3.7, 1.9); a *= 0.5; } return s; }
float density(vec2 p) {
  vec2 q = p * uStretch;
  vec2 w = vec2(fbm(q * 0.6 + 3.1), fbm(q * 0.6 + 8.3)) - 0.5;
  q += w * 1.4;
  float base = fbm(q);
  float detail = fbm(q * 3.3 + uTime * 0.004);
  return base * 0.82 + detail * 0.24 - 0.04;
}
void main() {
  vec3 v = vWorld - uCamPos;
  float dist = max(length(v), 0.001);
  vec3 vd = v / dist;
  if (vd.y < 0.012) discard;

  // Cloud advection uses the same prevailing wind as the crop canopy and plant stems.
  float cloudDrift = 3.5 + uWindSpeed * 3.0;
  vec2 p = (vWorld.xz - uWindDir * uTime * cloudDrift) * uScale;
  float d = density(p);
  float coverThreshold = clamp(uCover + (0.52 - uCloudCover) * 0.30, 0.30, 0.68);
  float cov = smoothstep(coverThreshold, coverThreshold + 0.2, d);
  if (cov < 0.003) discard;

  vec2 sd = normalize(uSunDir.xz + vec2(1e-4)) * 0.05;
  float d1 = density(p + sd), d2 = density(p + sd * 2.6);
  float shadow = clamp((d1 - d) * 4.5 + (d2 - d) * 2.5, 0.0, 1.0);
  float core = smoothstep(coverThreshold + 0.08, coverThreshold + 0.5, d);
  vec3 lit = vec3(1.45, 1.40, 1.32);
  vec3 shade = vec3(0.57, 0.66, 0.78);
  vec3 col = mix(lit, shade, shadow * 0.78 + core * 0.28);
  col *= 0.78 + 0.22 * uSunVisibility;
  float sunAlign = pow(max(dot(vd, uSunDir), 0.0), 5.0);
  col += uSunColor * (0.30 * uSunVisibility) * (1.0 - core) * sunAlign;
  float haze = 1.0 - smoothstep(0.02, 0.4, vd.y);
  col = mix(col, uHaze, haze * (0.48 + 0.24 * uHumidity));
  float alpha = cov * uOpacity * smoothstep(0.012, 0.16, vd.y);
  alpha *= 0.86 + 0.14 * uCloudCover;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}\`;

function puffTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x / S - 0.5) * 2, v = (y / S - 0.5) * 2, r = Math.hypot(u, v);
    const n = fbm2(u * 2.4 + 5, v * 2.4 - 3, 4);
    const a = 1 - Math.min(1, Math.max(0, (r + 0.38 * n - 0.38) / 0.62));
    const k = a * a * (3 - 2 * a);
    const i = (y * S + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = k * 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Billboard cumulus clusters with the same wind direction and weather shading as the cloud deck. */
function createCumulus(sunDir, hazeColor, windUniforms, weatherUniforms) {
  const rng = new Random(2024), offs = [], sizes = [];
  const nCl = 22;
  for (let c = 0; c < nCl; c++) {
    const a = rng.range(0, Math.PI * 2), D = rng.range(3200, 9000);
    const base = THREE.MathUtils.clamp(D * Math.tan(rng.range(0.05, 0.2)) * 0.5, 600, 1500);
    const cx = Math.cos(a) * D, cz = Math.sin(a) * D, W = rng.range(700, 1600), n = rng.int(16, 30);
    for (let i = 0; i < n; i++) {
      const u = rng.range(-1, 1), v = rng.next();
      const dome = 1 - u * u;
      const h = v * dome * W * 0.55;
      const sz = rng.range(0.35, 0.65) * W * (0.6 + 0.6 * dome) * (1 - 0.35 * v);
      offs.push(cx + u * W * 0.5 + rng.range(-120, 120), base + h + sz * 0.15, cz + rng.range(-W * 0.2, W * 0.2));
      sizes.push(sz, THREE.MathUtils.clamp(v * 0.9 + 0.1, 0, 1));
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(offs), 3));
  geo.setAttribute('aSizeShade', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 2));
  geo.instanceCount = sizes.length / 2;
  const tex = puffTexture();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTex: { value: tex },
      uShift: { value: new THREE.Vector3() },
      uSunScreen: { value: new THREE.Vector2(0.6, 0.6) },
      uHaze: { value: new THREE.Color(hazeColor) },
      uCloudCover: weatherUniforms.uCloudCover,
      uSunVisibility: weatherUniforms.uSunVisibility,
    },
    vertexShader: \`
      attribute vec3 aOffset; attribute vec2 aSizeShade; uniform vec3 uShift;
      varying vec2 vUv; varying float vShade; varying float vDist;
      void main() {
        vec3 c = aOffset + uShift;
        c.x = mod(c.x + 12000.0, 24000.0) - 12000.0;
        c.z = mod(c.z + 12000.0, 24000.0) - 12000.0;
        vec4 mv = viewMatrix * vec4(c, 1.0);
        vDist = length(mv.xyz);
        mv.xy += position.xy * aSizeShade.x;
        gl_Position = projectionMatrix * mv;
        vUv = uv; vShade = aSizeShade.y;
      }\`,
    fragmentShader: \`
      uniform sampler2D uTex; uniform vec2 uSunScreen; uniform vec3 uHaze;
      uniform float uCloudCover; uniform float uSunVisibility;
      varying vec2 vUv; varying float vShade; varying float vDist;
      void main() {
        float a = texture2D(uTex, vUv).a;
        if (a < 0.01) discard;
        float side = dot((vUv - 0.5) * 2.0, uSunScreen) * 0.5 + 0.5;
        float lit = clamp(vShade * 0.75 + side * 0.42 - 0.12, 0.0, 1.0);
        vec3 col = mix(vec3(0.54, 0.63, 0.75), vec3(1.5, 1.45, 1.36), lit);
        col *= 0.76 + 0.24 * uSunVisibility;
        col = mix(col, uHaze, clamp(vDist / 14000.0, 0.0, 0.55));
        gl_FragColor = vec4(col, a * (0.68 + 0.24 * uCloudCover));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }\`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.name = 'cumulus';
  return { mesh, mat, dispose: () => { geo.dispose(); mat.dispose(); tex.dispose(); } };
}

/** Layered cloud decks: density, sunlight and advection all follow the same weather state. */
export function createClouds(sunDir, sunColor, layerCount, hazeColor, windUniforms, weatherUniforms) {
  const group = new THREE.Group();
  group.name = 'clouds';
  const layers = [
    { y: 1100, scale: 1 / 2300, cover: 0.46, stretch: [1, 1], opacity: 1.0 },
    { y: 650, scale: 1 / 1300, cover: 0.50, stretch: [1, 1.15], opacity: 0.95 },
    { y: 2600, scale: 1 / 2000, cover: 0.52, stretch: [0.45, 1.9], opacity: 0.4 },
  ].slice(0, layerCount);

  const cumulus = createCumulus(sunDir, hazeColor, windUniforms, weatherUniforms);
  group.add(cumulus.mesh);
  const sunV = new THREE.Vector3();

  const mats = layers.map((layer, i) => {
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDir.clone() },
        uSunColor: { value: sunColor.clone() },
        uCamPos: { value: new THREE.Vector3() },
        uHaze: { value: new THREE.Color(hazeColor) },
        uCover: { value: layer.cover },
        uScale: { value: layer.scale },
        uWindDir: windUniforms.uWindDir,
        uWindSpeed: windUniforms.uWindSpeed,
        uCloudCover: weatherUniforms.uCloudCover,
        uSunVisibility: weatherUniforms.uSunVisibility,
        uHumidity: weatherUniforms.uHumidity,
        uStretch: { value: new THREE.Vector2(...layer.stretch) },
        uOpacity: { value: layer.opacity },
      },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000, 1, 1).rotateX(-Math.PI / 2), m);
    mesh.position.y = layer.y;
    mesh.renderOrder = 3 + i;
    mesh.frustumCulled = false;
    group.add(mesh);
    return m;
  });

  return {
    group,
    update(time, camera) {
      const direction = windUniforms.uWindDir.value;
      const speed = windUniforms.uWindSpeed.value;
      const drift = time * (3.5 + speed * 3.0);
      cumulus.mat.uniforms.uShift.value.set(direction.x * drift, 0, direction.y * drift);
      sunV.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      cumulus.mat.uniforms.uSunScreen.value.set(sunV.x, sunV.y).normalize();
      for (const m of mats) {
        m.uniforms.uTime.value = time;
        m.uniforms.uCamPos.value.copy(camera.position);
        m.uniforms.uSunColor.value.copy(sunColor);
      }
      group.children.forEach((child) => {
        if (child !== cumulus.mesh) {
          child.position.x = camera.position.x;
          child.position.z = camera.position.z;
        }
      });
    },
    dispose() {
      group.children.forEach((child) => {
        if (child !== cumulus.mesh) {
          child.geometry.dispose();
          child.material.dispose();
        }
      });
      cumulus.dispose();
    },
  };
}
