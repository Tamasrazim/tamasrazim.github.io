import * as THREE from 'three';
import { addGrid, addTube, clamp, lerp, smoothstep } from '../utils/geometryUtils.js';

/**
 * Half width (m) of the blade at blade-parameter bt in [0,1].
 * Obovate envelope x lyrate-pinnatifid lobing x serrate teeth.
 */
function halfWidth(bt, p, phase, side) {
  const env = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(bt, p.skew))), p.sharp);
  const fade = (1 - smoothstep(0.62, 0.93, bt)) * smoothstep(0.05, 0.22, bt);
  const lobe = 1 - p.lobeDepth * fade * Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * (bt * p.lobeCount + phase)), 1.5);
  const tooth = p.teeth > 0 ? 1 - p.teeth * (((bt * p.teethN + phase * 1.7 + side * 0.31) % 1 + 1) % 1) : 1;
  return p.width * 0.5 * env * lobe * tooth;
}

const _f = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3();

/**
 * Adds one curved, lobed, veined leaf blade (plus petiole/midrib tube on high LOD) to builder b.
 * p: { origin, yaw, pitch0, curl, roll, length, width, skew, sharp, lobeCount, lobeDepth, teeth, teethN,
 *      petiole, fold, wave, quilt, veinN, color, colorEdge, senescence, ao, H, phase, nu, nv, tube, flutter }
 */
export function addLeaf(b, p) {
  const { nu, nv } = p;
  const L = p.length;
  const hx = Math.cos(p.yaw), hz = Math.sin(p.yaw);
  const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw);
  const step = L / nu;
  const C = [], F = [], S = [], N = [];
  let cx = p.origin.x, cy = p.origin.y, cz = p.origin.z;
  for (let i = 0; i <= nu; i++) {
    const t = i / nu;
    const pitch = p.pitch0 - p.curl * Math.pow(t, 1.35);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    _f.set(hx * cp, sp, hz * cp);
    _s.set(sx, 0, sz);
    _n.crossVectors(_f, _s).normalize();
    const roll = p.roll * t;
    const cr = Math.cos(roll), sr = Math.sin(roll);
    C.push(new THREE.Vector3(cx, cy, cz));
    F.push(_f.clone());
    S.push(new THREE.Vector3().copy(_s).multiplyScalar(cr).addScaledVector(_n, sr));
    N.push(new THREE.Vector3().copy(_n).multiplyScalar(cr).addScaledVector(_s, -sr));
    cx += _f.x * step; cy += _f.y * step; cz += _f.z * step;
  }

  const phaseL = p.lobePhaseL, phaseR = p.lobePhaseR;
  const cf = Math.cos(p.fold), sf = Math.sin(p.fold);
  const petW = 0.0035 + L * 0.004;
  const flutter = (p.flutter ?? 1) * (0.5 + 0.5 * clamp(0.22 / L, 0.2, 1.6));

  addGrid(b, nu, nv, (iu, iv, o) => {
    const t = iu / nu;
    const s = -1 + (2 * iv) / nv;
    const bt = clamp((t - p.petiole) / (1 - p.petiole), 0, 1);
    const hwL = Math.max(petW, halfWidth(bt, p, phaseL, 0) * p.asymL);
    const hwR = Math.max(petW, halfWidth(bt, p, phaseR, 1) * p.asymR);
    const w = s < 0 ? hwL : hwR;
    const a = Math.abs(s);
    const lat = s * w * cf;
    const env = smoothstep(0.1, 0.3, t) * (1 - Math.pow(t, 4));
    const diag = bt * p.veinN - a * 0.85;
    let lift = a * w * sf * 1.0;
    lift += p.quilt * Math.cos(2 * Math.PI * diag) * env * smoothstep(0.0, 0.25, a);
    lift += p.wave * Math.sin(bt * L * 38 + p.phase * 3 + (s < 0 ? 0 : 1.3)) * Math.pow(a, 2.2) * smoothstep(0.1, 0.4, t);
    lift -= a * a * w * 0.10 * smoothstep(0.2, 0.9, t);
    const c = C[iu];
    const px = c.x + S[iu].x * lat + N[iu].x * lift;
    const py = c.y + S[iu].y * lat + N[iu].y * lift;
    const pz = c.z + S[iu].z * lat + N[iu].z * lift;

    // colour: base green, paler margins, yellowing from the leaf base on senescent leaves, baked AO from height
    const ao = lerp(p.ao, 1, clamp((py / p.H) * 1.5, 0, 1));
    const edge = smoothstep(0.6, 1.0, a) * 0.16;
    const sen = p.senescence * (0.30 + 0.70 * (1 - bt)) * (0.55 + 0.45 * a);
    let r = lerp(p.color[0], p.colorEdge[0], edge), g = lerp(p.color[1], p.colorEdge[1], edge), bl = lerp(p.color[2], p.colorEdge[2], edge);
    r = lerp(r, 0.34, sen); g = lerp(g, 0.28, sen); bl = lerp(bl, 0.04, sen);
    const shade = ao * (0.9 + 0.1 * Math.cos(2 * Math.PI * diag) * env);
    o[0] = px; o[1] = py; o[2] = pz;
    o[3] = r * shade; o[4] = g * shade; o[5] = bl * shade;
    o[6] = 0.5 + 0.5 * s; o[7] = t;
    o[8] = clamp(py / p.H, 0, 1);
    o[9] = flutter * (0.25 + 0.75 * t) * (0.3 + 0.7 * a);
    o[10] = p.phase + t * 0.7;
    o[11] = 0.45;
  });

  if (p.tube) {
    // real midrib + petiole geometry underneath the blade
    const n = Math.max(4, Math.round(nu * 0.6));
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * nu, i0 = Math.floor(t), i1 = Math.min(nu, i0 + 1), k = t - i0;
      const q = new THREE.Vector3().lerpVectors(C[i0], C[i1], k);
      const nn = new THREE.Vector3().lerpVectors(N[i0], N[i1], k);
      pts.push(q.addScaledVector(nn, -0.0016 - L * 0.004));
    }
    const rr = 0.0018 + L * 0.0075;
    const col = [p.color[0] * 1.25 * p.ao + 0.03, p.color[1] * 1.3 * p.ao + 0.04, p.color[2] * 1.15 * p.ao];
    addTube(b, pts, {
      sides: 3, radius: (t) => rr * (1 - 0.8 * Math.pow(t, 0.9)), color: () => col,
      wind: { H: p.H, fl: (t) => flutter * 0.2 * t, w: 0.45, ph: p.phase }, capEnd: true,
    });
  }
}
