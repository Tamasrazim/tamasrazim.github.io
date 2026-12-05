import * as THREE from 'three';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** sRGB hex -> linear [r,g,b] (matches three's colour management). */
export function srgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/**
 * Accumulates indexed geometry with the attribute layout shared by every plant piece:
 * position, normal (computed), colour (vertex colour carries baked AO / tint),
 * uv and aWind = (height weight, flutter weight, organ phase, branchiness).
 */
export class MeshBuilder {
  constructor() {
    this.pos = []; this.col = []; this.uv = []; this.wind = []; this.idx = [];
  }
  get vertexCount() { return this.pos.length / 3; }
  vertex(x, y, z, r, g, b, u, v, w0, w1, w2, w3) {
    this.pos.push(x, y, z);
    this.col.push(r, g, b);
    this.uv.push(u, v);
    this.wind.push(w0, w1, w2, w3);
    return this.pos.length / 3 - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  get triangleCount() { return this.idx.length / 3; }
  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.wind, 4));
    g.setIndex(this.vertexCount > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Poly-line with arc-length parametrisation. */
export class Polyline {
  constructor(pts) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.length = this.cum[pts.length - 1];
  }
  at(f, p, tan) {
    const d = clamp(f, 0, 1) * this.length;
    let i = 1;
    while (i < this.pts.length - 1 && this.cum[i] < d) i++;
    const a = this.pts[i - 1], b = this.pts[i];
    const seg = this.cum[i] - this.cum[i - 1] || 1e-6;
    const k = clamp((d - this.cum[i - 1]) / seg, 0, 1);
    p.lerpVectors(a, b, k);
    if (tan) tan.subVectors(b, a).normalize();
    return p;
  }
  slice(f0, f1, n) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(this.at(lerp(f0, f1, i / (n - 1)), new THREE.Vector3()));
    return out;
  }
}

const _q = new THREE.Quaternion();
const _B = new THREE.Vector3();
const _N = new THREE.Vector3();

/**
 * Swept tube along `pts` with parallel-transport frames.
 * o = { radius(t), sides, color(t, a) -> [r,g,b], wind:{H, fl, w, ph}, capEnd, capStart, vScale }
 */
export function addTube(b, pts, o) {
  const n = pts.length, sides = o.sides ?? 5;
  const T = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(i - 1, 0)], c = pts[Math.min(i + 1, n - 1)];
    T[i] = new THREE.Vector3().subVectors(c, a).normalize();
  }
  const N = _N.set(Math.abs(T[0].y) > 0.9 ? 1 : 0, Math.abs(T[0].y) > 0.9 ? 0 : 1, 0);
  N.addScaledVector(T[0], -N.dot(T[0])).normalize();
  const base = b.vertexCount;
  const wd = o.wind ?? { H: 1.2, fl: 0, w: 0, ph: 0 };
  let len = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      _q.setFromUnitVectors(T[i - 1], T[i]);
      N.applyQuaternion(_q);
      N.addScaledVector(T[i], -N.dot(T[i])).normalize();
      len += pts[i].distanceTo(pts[i - 1]);
    }
    _B.crossVectors(T[i], N);
    const t = i / (n - 1), r = o.radius(t);
    const fl = typeof wd.fl === 'function' ? wd.fl(t) : wd.fl;
    for (let j = 0; j < sides; j++) {
      const ang = (j / sides) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
      const px = pts[i].x + (N.x * ca + _B.x * sa) * r;
      const py = pts[i].y + (N.y * ca + _B.y * sa) * r;
      const pz = pts[i].z + (N.z * ca + _B.z * sa) * r;
      const c = o.color(t, j / sides);
      b.vertex(px, py, pz, c[0], c[1], c[2], j / sides, len * (o.vScale ?? 10), clamp(py / wd.H, 0, 1), fl, wd.ph, wd.w);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = base + i * sides + j, bb = base + i * sides + ((j + 1) % sides);
      const c = base + (i + 1) * sides + ((j + 1) % sides), d = base + (i + 1) * sides + j;
      b.tri(a, bb, c); b.tri(a, c, d);
    }
  }
  if (o.capEnd) {
    const r = o.radius(1) * (o.capLen ?? 1.4), p = pts[n - 1], t = T[n - 1];
    const c = o.color(1, 0);
    const apex = b.vertex(p.x + t.x * r, p.y + t.y * r, p.z + t.z * r, c[0], c[1], c[2], 0.5, 1, clamp(p.y / wd.H, 0, 1), typeof wd.fl === 'function' ? wd.fl(1) : wd.fl, wd.ph, wd.w);
    const ring = base + (n - 1) * sides;
    for (let j = 0; j < sides; j++) b.tri(ring + j, ring + ((j + 1) % sides), apex);
  }
  if (o.capStart) {
    const r = o.radius(0) * 0.5, p = pts[0], t = T[0];
    const c = o.color(0, 0);
    const apex = b.vertex(p.x - t.x * r, p.y - t.y * r, p.z - t.z * r, c[0], c[1], c[2], 0.5, 0, clamp(p.y / wd.H, 0, 1), 0, wd.ph, wd.w);
    for (let j = 0; j < sides; j++) b.tri(base + ((j + 1) % sides), base + j, apex);
  }
}

/** Regular (nu+1) x (nv+1) surface. fn(iu, iv, out) fills out = [x,y,z, r,g,b, u,v, w0,w1,w2,w3]. u runs "forward", v runs "right". */
export function addGrid(b, nu, nv, fn) {
  const base = b.vertexCount, out = new Array(12);
  for (let iu = 0; iu <= nu; iu++) {
    for (let iv = 0; iv <= nv; iv++) {
      fn(iu, iv, out);
      b.vertex(out[0], out[1], out[2], out[3], out[4], out[5], out[6], out[7], out[8], out[9], out[10], out[11]);
    }
  }
  for (let iu = 0; iu < nu; iu++) {
    for (let iv = 0; iv < nv; iv++) {
      const a = base + iu * (nv + 1) + iv, bb = a + 1, d = a + (nv + 1), c = d + 1;
      b.tri(a, d, c); b.tri(a, c, bb);
    }
  }
}
