import * as THREE from 'three';
import { addTube, lerp, smoothstep } from '../utils/geometryUtils.js';

const GREEN = [0.115, 0.30, 0.045];
const RIPE = [0.30, 0.34, 0.085];
const BEAK = [0.22, 0.40, 0.10];
const _d = new THREE.Vector3();

/** Narrow, slightly curved, beaked siliqua with seed bulges. Grows from a pedicel tip. */
export function addPod(b, o, cfg) {
  const segs = cfg.segs;
  const pts = [o.p0.clone()];
  _d.copy(o.dir).normalize();
  const step = o.length / segs;
  const up = new THREE.Vector3(0, 1, 0);
  const cur = o.p0.clone();
  for (let i = 0; i < segs; i++) {
    _d.addScaledVector(up, o.bend / segs).normalize();
    cur.addScaledVector(_d, step);
    pts.push(cur.clone());
  }
  const R = o.radius;
  const seeds = 5 + Math.round(o.length * 80);
  addTube(b, pts, {
    sides: cfg.sides,
    radius: (t) => R * (0.72 + 0.28 * smoothstep(0, 0.12, t)) * (1 - 0.9 * smoothstep(0.84, 1.0, t)) * (1 + 0.1 * Math.sin(t * Math.PI * seeds)),
    color: (t, a) => {
      const base = [lerp(GREEN[0], RIPE[0], o.age), lerp(GREEN[1], RIPE[1], o.age), lerp(GREEN[2], RIPE[2], o.age)];
      const suture = Math.abs(Math.cos(a * Math.PI * 2 * 0.5 * cfg.sides / cfg.sides)) > 0.97 ? 1.18 : 1;
      const k = smoothstep(0.82, 1, t);
      const ao = 0.8 + 0.2 * Math.min(1, o.p0.y / o.H * 1.4);
      return [lerp(base[0], BEAK[0], k) * suture * ao, lerp(base[1], BEAK[1], k) * suture * ao, lerp(base[2], BEAK[2], k) * suture * ao];
    },
    wind: { H: o.H, fl: 0.35, w: 1, ph: o.ph },
    capEnd: true, capLen: 2.5, vScale: 6,
  });
}
