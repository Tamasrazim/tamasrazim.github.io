import * as THREE from 'three';
import { Polyline, lerp, smoothstep } from '../utils/geometryUtils.js';

/** Upright main stem: slight organic curvature, tapering, rooted slightly below the soil surface. */
export function growMainStem(rng, H) {
  const N = 20, pts = [];
  const lean = rng.range(0.02, 0.07), dir = rng.range(0, 6.283), f1 = rng.range(0.8, 1.7), ph = rng.range(0, 6.283);
  const wob = rng.range(0.004, 0.012);
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const off = lean * (Math.sin(t * Math.PI * f1 + ph) * 0.5 + t * t) * (t < 0.04 ? t / 0.04 : 1);
    const x = Math.cos(dir) * off + wob * Math.sin(t * 23 + ph), z = Math.sin(dir) * off + wob * Math.cos(t * 19 + ph);
    pts.push(new THREE.Vector3(x, -0.04 + (H + 0.04) * t, z));
  }
  return { kind: 'main', pts, poly: new Polyline(pts), r0: rng.range(0.0085, 0.0115), r1: 0.0028, ph: rng.range(0, 6.28), yaw: dir };
}

/** Branch leaving a node at `origin`, with gravitropic curvature (starts spreading, ends nearly upright). */
export function growBranch(rng, origin, yaw, len, a0, a1, r0, kind) {
  const N = 11, pts = [origin.clone()];
  const cur = origin.clone();
  let yw = yaw;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const ang = lerp(a0, a1, Math.pow(smoothstep(0, 1, t), 0.8));
    yw += rng.range(-0.05, 0.05);
    const s = Math.sin(ang);
    cur.x += Math.cos(yw) * s * (len / N);
    cur.y += Math.cos(ang) * (len / N);
    cur.z += Math.sin(yw) * s * (len / N);
    pts.push(cur.clone());
  }
  return { kind, pts, poly: new Polyline(pts), r0, r1: 0.0013, ph: rng.range(0, 6.28), yaw };
}
