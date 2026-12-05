import * as THREE from 'three';
import { addGrid, addTube, clamp, lerp, smoothstep, srgb, mix3 } from '../utils/geometryUtils.js';

const CLAW = srgb('#dcc92c');
const LIMB = srgb('#fbca00');
const LIMB_HI = srgb('#ffd90a');
const EDGE = srgb('#fde652');
const SEPAL = srgb('#6d8a2a');
const BUD_G = srgb('#56751c');
const BUD_Y = srgb('#c3b02a');
const ANTHER = srgb('#d88a0c');
const FILAMENT = srgb('#c9c850');
const PISTIL = srgb('#7c9a2c');

const _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3(), _d = new THREE.Vector3(), _l = new THREE.Vector3(), _h = new THREE.Vector3();

function basis(axis) {
  _h.set(Math.abs(axis.y) < 0.9 ? 0 : 1, Math.abs(axis.y) < 0.9 ? 1 : 0, 0);
  _e1.crossVectors(_h, axis).normalize();
  _e2.crossVectors(axis, _e1).normalize();
}

/** Obovate petal: narrow claw, broad rounded limb. */
const petalProfile = (t) => {
  if (t < 0.68) return 0.14 + 0.86 * Math.pow(smoothstep(0, 0.68, t), 0.9);
  const x = (t - 0.68) / 0.32;
  return Math.sqrt(Math.max(0, 1 - x * x));
};

function addPetal(b, f, d, nu, nv) {
  const Lp = f.size, Wp = Lp * 0.66;
  const tilt0 = lerp(1.3, 0.28, f.open), bend = lerp(0.25, 0.9, f.open);
  const axis = f.axis;
  const lat = _l.crossVectors(axis, d).normalize().clone();
  const dd = d.clone();
  const C = [], Nn = [];
  const cur = new THREE.Vector3().copy(f.pos).addScaledVector(axis, 0.0006);
  const step = Lp / nu;
  for (let i = 0; i <= nu; i++) {
    const t = i / nu, pitch = tilt0 - bend * t;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    C.push(cur.clone());
    Nn.push(new THREE.Vector3().copy(axis).multiplyScalar(cp).addScaledVector(dd, -sp));
    cur.addScaledVector(dd, cp * step).addScaledVector(axis, sp * step);
  }
  addGrid(b, nu, nv, (iu, iv, o) => {
    const t = iu / nu, s = -1 + (2 * iv) / nv, a = Math.abs(s);
    const hw = Wp * 0.5 * petalProfile(t);
    const cup = 0.24 * a * a * hw + (t > 0.9 ? -0.05 * Lp * (1 - a) * (t - 0.9) * 10 : 0);
    const c = C[iu];
    o[0] = c.x + lat.x * s * hw + Nn[iu].x * cup;
    o[1] = c.y + lat.y * s * hw + Nn[iu].y * cup;
    o[2] = c.z + lat.z * s * hw + Nn[iu].z * cup;
    const base = mix3(CLAW, mix3(LIMB, LIMB_HI, f.hue), smoothstep(0.05, 0.5, t));
    const col = mix3(base, EDGE, smoothstep(0.65, 1, a) * 0.22 * t);
    const ao = (0.72 + 0.28 * Math.pow(t, 0.55)) * f.ao * (0.95 + 0.05 * (1 - a));
    o[3] = col[0] * ao; o[4] = col[1] * ao; o[5] = col[2] * ao;
    o[6] = 0.5 + 0.5 * s; o[7] = t;
    o[8] = clamp(o[1] / f.H, 0, 1); o[9] = 0.9 * (0.3 + 0.7 * t); o[10] = f.ph; o[11] = 1;
  });
}

/** A kite-shaped petal for mid-distance LOD (two triangles). */
function addKite(b, f, d, open) {
  const Lp = f.size, hw = Lp * 0.33;
  const p1 = lerp(0.95, 0.2, open), p2 = p1 - 0.35;
  const lat = _l.crossVectors(f.axis, d).normalize();
  const m = Lp * 0.62;
  const v = [
    new THREE.Vector3().copy(f.pos),
    new THREE.Vector3().copy(f.pos).addScaledVector(d, Math.cos(p1) * m).addScaledVector(f.axis, Math.sin(p1) * m).addScaledVector(lat, -hw),
    new THREE.Vector3().copy(f.pos).addScaledVector(d, Math.cos(p2) * Lp).addScaledVector(f.axis, Math.sin(p2) * Lp),
    new THREE.Vector3().copy(f.pos).addScaledVector(d, Math.cos(p1) * m).addScaledVector(f.axis, Math.sin(p1) * m).addScaledVector(lat, hw),
  ];
  const cols = [mix3(CLAW, LIMB, 0.3), LIMB, mix3(LIMB, EDGE, 0.5), LIMB];
  const ids = v.map((p, i) => {
    const ao = f.ao * (i === 0 ? 0.65 : 1);
    return b.vertex(p.x, p.y, p.z, cols[i][0] * ao, cols[i][1] * ao, cols[i][2] * ao, 0.5, i / 3, clamp(p.y / f.H, 0, 1), 0.9, f.ph, 1);
  });
  b.tri(ids[0], ids[1], ids[2]); b.tri(ids[0], ids[2], ids[3]);
}

/**
 * Four-petalled (cruciform) mustard flower.
 * f = { pos, axis, spin, size (petal length, m), open 0..1, hue 0..1, ao, H, ph }
 * mode: 'hero' | 'lod0' | 'lod1' | 'lod2'
 */
export function addFlower(b, f, mode) {
  basis(f.axis);
  const e1 = _e1.clone(), e2 = _e2.clone();
  if (mode === 'lod2') {
    // single cross-shaped quad facing along the axis
    const r = f.size * 1.05;
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const th = f.spin + (k * Math.PI) / 2;
      pts.push(new THREE.Vector3().copy(f.pos).addScaledVector(e1, Math.cos(th) * r).addScaledVector(e2, Math.sin(th) * r));
    }
    const ao = f.ao * 0.95;
    const c0 = b.vertex(f.pos.x, f.pos.y, f.pos.z, LIMB[0] * ao, LIMB[1] * ao, LIMB[2] * ao, 0.5, 0, clamp(f.pos.y / f.H, 0, 1), 0.8, f.ph, 1);
    const ids = pts.map((p) => b.vertex(p.x, p.y, p.z, LIMB[0] * ao * 0.9, LIMB[1] * ao * 0.9, LIMB[2] * ao * 0.8, 0.5, 1, clamp(p.y / f.H, 0, 1), 0.8, f.ph, 1));
    for (let k = 0; k < 4; k++) b.tri(c0, ids[k], ids[(k + 1) % 4]);
    return;
  }
  const nu = mode === 'hero' ? 7 : 4, nv = mode === 'hero' ? 4 : 2;
  for (let k = 0; k < 4; k++) {
    const th = f.spin + (k * Math.PI) / 2 + f.jit[k] * 0.12;
    _d.set(0, 0, 0).addScaledVector(e1, Math.cos(th)).addScaledVector(e2, Math.sin(th));
    const dir = _d.clone();
    if (mode === 'lod1') addKite(b, f, dir, f.open); else addPetal(b, f, dir, nu, nv);
  }
  if (mode === 'lod1') return;

  // sepals between the petals
  for (let k = 0; k < 4; k++) {
    const th = f.spin + (k * Math.PI) / 2 + Math.PI / 4;
    const d = new THREE.Vector3().addScaledVector(e1, Math.cos(th)).addScaledVector(e2, Math.sin(th));
    const lat = new THREE.Vector3().crossVectors(f.axis, d).normalize();
    const base = new THREE.Vector3().copy(f.pos).addScaledVector(f.axis, -0.0004);
    const tip = new THREE.Vector3().copy(base).addScaledVector(d, f.size * 0.42).addScaledVector(f.axis, f.size * 0.18 * f.open + 0.002);
    const w = f.size * 0.07;
    const c = SEPAL;
    const i0 = b.vertex(base.x - lat.x * w, base.y - lat.y * w, base.z - lat.z * w, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 0, 0, clamp(base.y / f.H, 0, 1), 0.5, f.ph, 1);
    const i1 = b.vertex(base.x + lat.x * w, base.y + lat.y * w, base.z + lat.z * w, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, 1, 0, clamp(base.y / f.H, 0, 1), 0.5, f.ph, 1);
    const i2 = b.vertex(tip.x, tip.y, tip.z, c[0], c[1], c[2], 0.5, 1, clamp(tip.y / f.H, 0, 1), 0.7, f.ph, 1);
    b.tri(i0, i1, i2);
  }

  // pistil
  const pis = [new THREE.Vector3().copy(f.pos), new THREE.Vector3().copy(f.pos).addScaledVector(f.axis, f.size * 0.3)];
  addTube(b, pis, { sides: 3, radius: (t) => f.size * 0.055 * (1 - 0.5 * t), color: () => PISTIL, wind: { H: f.H, fl: 0.5, w: 1, ph: f.ph }, capEnd: true });

  if (mode === 'hero') {
    // six stamens: four long, two short, with anthers
    for (let k = 0; k < 6; k++) {
      const th = f.spin + (k < 4 ? (k * Math.PI) / 2 + Math.PI / 4 : (k - 4) * Math.PI + 0.2);
      const d = new THREE.Vector3().addScaledVector(e1, Math.cos(th)).addScaledVector(e2, Math.sin(th));
      const len = (k < 4 ? 0.52 : 0.38) * f.size;
      const p0 = new THREE.Vector3().copy(f.pos).addScaledVector(d, f.size * 0.04);
      const p1 = new THREE.Vector3().copy(p0).addScaledVector(d, len * 0.35).addScaledVector(f.axis, len * 0.95);
      addTube(b, [p0, p1], { sides: 3, radius: () => f.size * 0.014, color: () => FILAMENT, wind: { H: f.H, fl: 0.6, w: 1, ph: f.ph } });
      const p2 = new THREE.Vector3().copy(p1).addScaledVector(d, f.size * 0.04).addScaledVector(f.axis, f.size * 0.16);
      addTube(b, [p1, p2], { sides: 4, radius: () => f.size * 0.034, color: () => ANTHER, wind: { H: f.H, fl: 0.6, w: 1, ph: f.ph }, capEnd: true });
    }
  }
}

/** Unopened flower bud: green ovoid, yellowing at the tip as it ripens. */
export function addBud(b, o, cfg) {
  const n = cfg.rings + 1;
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(new THREE.Vector3().copy(o.pos).addScaledVector(o.axis, (i / (n - 1)) * o.len));
  addTube(b, pts, {
    sides: cfg.sides,
    radius: (t) => o.radius * Math.sin(Math.PI * Math.pow(Math.min(1, 0.12 + 0.88 * t), 0.78)) + 0.0002,
    color: (t) => {
      const c = mix3(BUD_G, BUD_Y, smoothstep(0.55, 1, t) * o.ripe);
      const ao = o.ao * (0.75 + 0.25 * t);
      return [c[0] * ao, c[1] * ao, c[2] * ao];
    },
    wind: { H: o.H, fl: 0.6, w: 1, ph: o.ph }, capEnd: true, capLen: 0.6,
  });
}
