import * as THREE from 'three';
import { fbm2, noise2 } from '../utils/noise.js';
import { clamp, smoothstep } from '../utils/geometryUtils.js';

export const LANE_SPACING = 12;   // tram lines every 12 m
export const LANE_HALF = 0.55;
export const ROW_SPACING = 0.45;
export const NEAR = { x0: -8, x1: 8, z0: -36, z1: 28 }; // detailed soil patch (multiples of 4)

export const laneOffset = (x) => x - Math.round(x / LANE_SPACING) * LANE_SPACING;

/** Large scale terrain: gentle undulation, rolling hills far away. */
export function baseHeight(x, z) {
  const r = Math.hypot(x, z);
  let y = 0.45 * fbm2(x * 0.011 + 3.1, z * 0.011 - 1.7, 3) + 0.05 * fbm2(x * 0.07, z * 0.07, 2);
  y += smoothstep(550, 1900, r) * (7 + 20 * (fbm2(x * 0.0016, z * 0.0016, 3) * 0.5 + 0.5));
  return y;
}

/** Base terrain + tram line ruts + raised crop rows. */
export function soilHeight(x, z) {
  let y = baseHeight(x, z);
  const ld = Math.abs(laneOffset(x));
  const inLane = 1 - smoothstep(0.5, 0.8, ld);
  const rut = Math.exp(-Math.pow((ld - 0.42) / 0.11, 2)) * inLane;
  y -= 0.05 * rut;
  y += (1 - inLane) * 0.028 * (0.5 + 0.5 * Math.cos((x / ROW_SPACING) * Math.PI * 2));
  return y;
}

/** Clod scale relief that only the high-resolution patch resolves. */
export function microHeight(x, z) {
  return 0.04 * fbm2(x * 3.2, z * 3.2, 3) + 0.014 * noise2(x * 5.7, z * 5.7);
}
export const groundY = (x, z) => soilHeight(x, z) + microHeight(x, z);

function soilTint(x, z) {
  const wet = fbm2(x * 0.35 + 8, z * 0.35, 3) * 0.5 + 0.5;
  const patch = fbm2(x * 0.05, z * 0.05 + 4, 2) * 0.5 + 0.5;
  return 0.78 + 0.34 * wet - 0.12 * (1 - patch);
}

/** High resolution soil around the camera path. */
export function createNearSoil(material, cell) {
  const { x0, x1, z0, z1 } = NEAR;
  const nx = Math.round((x1 - x0) / cell), nz = Math.round((z1 - z0) / cell);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), col = new Float32Array((nx + 1) * (nz + 1) * 3);
  let k = 0;
  for (let j = 0; j <= nz; j++) {
    const z = z0 + (j / nz) * (z1 - z0);
    for (let i = 0; i <= nx; i++) {
      const x = x0 + (i / nx) * (x1 - x0);
      const edge = Math.min(x - x0, x1 - x, z - z0, z1 - z);
      const fade = smoothstep(0, 1.6, edge);
      const bh = baseHeight(x, z);
      const y = bh + (soilHeight(x, z) - bh + microHeight(x, z)) * fade;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      uv[k * 2] = x / 2.4; uv[k * 2 + 1] = z / 2.4;
      const t = soilTint(x, z);
      col[k * 3] = t; col[k * 3 + 1] = t * 0.99; col[k * 3 + 2] = t * 0.97;
      k++;
    }
  }
  const idx = new Uint32Array(nx * nz * 6);
  let m = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx[m++] = a; idx[m++] = c; idx[m++] = d; idx[m++] = a; idx[m++] = d; idx[m++] = b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  mesh.name = 'soil-near';
  return mesh;
}

/** Medium range ground (4 m cells, 1 km wide) with a hole where the near patch lies. */
export function createMidGround(material) {
  const size = 1000, cell = 4, n = size / cell, half = size / 2;
  const pos = new Float32Array((n + 1) * (n + 1) * 3), uv = new Float32Array((n + 1) * (n + 1) * 2), col = new Float32Array((n + 1) * (n + 1) * 3);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -half + i * cell, z = -half + j * cell, k = j * (n + 1) + i;
    pos[k * 3] = x; pos[k * 3 + 1] = baseHeight(x, z); pos[k * 3 + 2] = z;
    uv[k * 2] = x / 2.4; uv[k * 2 + 1] = z / 2.4;
    const t = soilTint(x, z);
    col[k * 3] = t; col[k * 3 + 1] = t * 0.99; col[k * 3 + 2] = t * 0.97;
  }
  const idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const xa = -half + i * cell, za = -half + j * cell;
    if (xa >= NEAR.x0 && xa + cell <= NEAR.x1 && za >= NEAR.z0 && za + cell <= NEAR.z1) continue;
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    idx.push(a, c, d, a, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  mesh.name = 'ground-mid';
  return mesh;
}

/** Far ground: patchwork of other fields and low hills out to the horizon. */
export function createFarGround(material) {
  const size = 16000, n = 160, half = size / 2, cell = size / n;
  const pos = new Float32Array((n + 1) * (n + 1) * 3), col = new Float32Array((n + 1) * (n + 1) * 3);
  const palette = [[0.045, 0.12, 0.03], [0.07, 0.15, 0.035], [0.22, 0.17, 0.05], [0.12, 0.09, 0.045], [0.5, 0.33, 0.02], [0.09, 0.2, 0.05]];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -half + i * cell, z = -half + j * cell, k = j * (n + 1) + i;
    pos[k * 3] = x; pos[k * 3 + 1] = baseHeight(x, z) - 0.6; pos[k * 3 + 2] = z;
    const v = (fbm2(x * 0.0021 + 20, z * 0.0021, 2) * 0.5 + 0.5) * palette.length;
    const c = palette[Math.min(palette.length - 1, Math.floor(v))];
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
  }
  const idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    idx.push(a, c, d, a, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'ground-far';
  return mesh;
}
