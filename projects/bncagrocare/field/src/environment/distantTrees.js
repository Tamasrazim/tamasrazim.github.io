import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Random } from '../utils/seededRandom.js';
import { noise2 } from '../utils/noise.js';
import { MeshBuilder, addTube, addGrid, clamp, lerp, srgb } from '../utils/geometryUtils.js';
import { baseHeight } from './terrain.js';
import { patchWindMaterial } from '../animation/wind.js';

const V3 = THREE.Vector3;

function addBlob(b, c, rx, ry, rz, seed, dark, light, H, ph) {
  let g = new THREE.IcosahedronGeometry(1, 3);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, base = b.vertexCount;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.2 * noise2(x * 2.6 + seed, y * 2.6 + z * 2.1) + 0.1 * noise2(x * 6.1 - seed, z * 6.3 + y * 4);
    const px = c.x + x * rx * n, py = c.y + y * ry * n, pz = c.z + z * rz * n;
    const t = clamp(y * 0.5 + 0.5, 0, 1), lum = 0.55 + 0.45 * t;
    const sp = 0.85 + 0.3 * noise2(px * 1.3, pz * 1.3 + py);
    b.vertex(px, py, pz, lerp(dark[0], light[0], lum) * sp, lerp(dark[1], light[1], lum) * sp, lerp(dark[2], light[2], lum) * sp, 0, 0, clamp(py / H, 0, 1), 0.3, ph, 0.5);
  }
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) b.tri(base + ix[i], base + ix[i + 1], base + ix[i + 2]);
  g.dispose();
}

function buildTree(kind, seed) {
  const r = new Random(seed), b = new MeshBuilder();
  const bark = srgb('#4b3a2a');
  const dark = srgb(kind === 1 ? '#2c4d20' : '#2a4a1d'), light = srgb(kind === 1 ? '#6a8f3c' : '#5f8c34');
  if (kind === 0) { // broad, round canopy (mango / neem like)
    const H = r.range(10, 13), th = r.range(3, 4.2);
    addTube(b, [new V3(0, -0.3, 0), new V3(0.1, th * 0.5, 0), new V3(0, th, 0.1)], { sides: 6, radius: (t) => 0.38 * (1 - 0.45 * t), color: () => bark, wind: { H, fl: 0, w: 0, ph: 0 } });
    const n = r.int(6, 8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r.range(-0.4, 0.4), rad = i === 0 ? 0 : r.range(1.6, 3.2);
      addBlob(b, new V3(Math.cos(a) * rad, th + r.range(1.5, 4.8), Math.sin(a) * rad), r.range(2.3, 3.4), r.range(1.8, 2.6), r.range(2.3, 3.4), seed + i, dark, light, H, r.range(0, 6));
    }
  } else if (kind === 1) { // tall columnar tree
    const H = r.range(14, 20), th = 2.5;
    addTube(b, [new V3(0, -0.3, 0), new V3(0, th, 0), new V3(0, H * 0.7, 0)], { sides: 5, radius: (t) => 0.28 * (1 - 0.7 * t), color: () => bark, wind: { H, fl: 0, w: 0, ph: 0 } });
    for (let i = 0; i < 6; i++) addBlob(b, new V3(r.range(-0.4, 0.4), th + 1.5 + i * (H - th - 3) / 5, r.range(-0.4, 0.4)), 1.7 - i * 0.12, 2.6, 1.7 - i * 0.12, seed + i, dark, light, H, r.range(0, 6));
  } else { // palm
    const H = r.range(10, 14), pts = [];
    const lean = r.range(-0.6, 0.6);
    for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new V3(lean * t * t * 2, -0.3 + (H + 0.3) * t, lean * 0.4 * t * t)); }
    addTube(b, pts, { sides: 6, radius: (t) => 0.22 * (1 - 0.35 * t), color: () => srgb('#6e5c45'), wind: { H, fl: 0, w: 0, ph: 0 } });
    const top = pts[8], fr = srgb('#3f6f22'), fr2 = srgb('#6d9a3a');
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.283 + r.range(-0.2, 0.2), L = r.range(3.8, 5), dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx, up = r.range(0.4, 0.9);
      addGrid(b, 6, 2, (iu, iv, o) => {
        const t = iu / 6, s = iv - 1, hw = 0.55 * Math.sin(Math.PI * Math.pow(t, 0.8)) + 0.03;
        const out = L * t, ph = up * L * t - 1.9 * L * t * t;
        o[0] = top.x + dx * out + sx * s * hw; o[1] = top.y + ph - Math.abs(s) * hw * 0.35; o[2] = top.z + dz * out + sz * s * hw;
        o[3] = lerp(fr[0], fr2[0], t); o[4] = lerp(fr[1], fr2[1], t); o[5] = lerp(fr[2], fr2[2], t); o[6] = 0; o[7] = 0;
        o[8] = clamp(o[1] / H, 0, 1); o[9] = 0.6 * t; o[10] = i; o[11] = 0.8;
      });
    }
  }
  return b.toGeometry();
}

/** Hedgerows, groves and palms in the middle distance; fogged into atmospheric silhouettes. */
export function createDistantTrees(windUniforms, count, seed = 7) {
  const group = new THREE.Group(); group.name = 'distant-trees';
  const rng = new Random(seed * 13 + 5);
  const geos = [buildTree(0, 11), buildTree(0, 12), buildTree(1, 13), buildTree(2, 14), buildTree(2, 15)];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  patchWindMaterial(mat, windUniforms, { amp: 0.28 });
  const spots = [];
  // hedgerows along field boundaries
  const lines = [[-330, 80, -330, -620], [380, 60, 380, -640], [-420, -520, 420, -560], [-420, 230, -150, 250]];
  for (const [x0, z0, x1, z1] of lines) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 9);
    for (let i = 0; i < n; i++) {
      const t = i / n, x = lerp(x0, x1, t) + rng.range(-5, 5), z = lerp(z0, z1, t) + rng.range(-5, 5);
      if (rng.chance(0.82)) spots.push([x, z]);
    }
  }
  // groves
  while (spots.length < count) {
    const a = rng.range(0, 6.283), d = rng.range(420, 1300), cx = Math.cos(a) * d, cz = Math.sin(a) * d - 150;
    const m = rng.int(8, 22);
    for (let i = 0; i < m && spots.length < count; i++) spots.push([cx + rng.gauss() * 26, cz + rng.gauss() * 26]);
  }
  const buckets = geos.map(() => []);
  for (const [x, z] of spots) {
    if (Math.abs(x) < 160 && z > -330 && z < 150) continue; // keep the foreground clear
    buckets[rng.int(0, geos.length - 1)].push([x, z]);
  }
  const m4 = new THREE.Matrix4(), qn = new THREE.Quaternion(), e = new THREE.Euler(), sc = new V3(), ps = new V3(), col = new THREE.Color();
  geos.forEach((g, gi) => {
    const list = buckets[gi];
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(g, mat, list.length);
    const inst = new Float32Array(list.length * 4);
    list.forEach(([x, z], i) => {
      const s = rng.range(0.7, 1.45);
      e.set(0, rng.range(0, 6.283), 0); qn.setFromEuler(e); sc.set(s, s * rng.range(0.9, 1.15), s); ps.set(x, baseHeight(x, z), z);
      mesh.setMatrixAt(i, m4.compose(ps, qn, new V3(s, s, s)));
      const t = rng.range(0.82, 1.15); col.setRGB(t, t * rng.range(0.95, 1.05), t * 0.95); mesh.setColorAt(i, col);
      inst[i * 4] = rng.range(0, 6.28); inst[i * 4 + 1] = rng.range(0.6, 1.2);
    });
    g.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    mesh.frustumCulled = false; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  });
  return { group, dispose() { geos.forEach((g) => g.dispose()); mat.dispose(); } };
}
