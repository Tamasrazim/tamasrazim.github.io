import * as THREE from 'three';
import { addTube, lerp, smoothstep } from '../utils/geometryUtils.js';

const GREEN = [0.115, 0.30, 0.045];
const RIPE = [0.30, 0.34, 0.085];
const BEAK = [0.22, 0.40, 0.10];
const _d = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Indian-mustard siliqua: a narrow, slightly torulose two-valved fruit with a
 * seedless conical beak. The body is 26–42 mm; the beak adds another 6–10 mm.
 */
export function addPod(b, o, cfg) {
  const sides = cfg.sides;
  const bodyLength = o.bodyLength;
  const beakLength = o.beakLength;
  const seeds = o.seeds ?? Math.max(10, Math.round(bodyLength * 420));
  const direction = _d.copy(o.dir).normalize().clone();
  const segmentCount = Math.max(6, cfg.segs + 2);
  const step = bodyLength / segmentCount;
  const points = [o.p0.clone()];
  const current = o.p0.clone();
  let tangent = direction.clone();

  for (let i = 0; i < segmentCount; i++) {
    tangent.addScaledVector(_up, o.bend / segmentCount).normalize();
    current.addScaledVector(tangent, step);
    points.push(current.clone());
  }

  const R = o.radius;
  const base = [
    lerp(GREEN[0], RIPE[0], o.age),
    lerp(GREEN[1], RIPE[1], o.age),
    lerp(GREEN[2], RIPE[2], o.age),
  ];

  // Seed chambers produce very restrained swellings, separated by shallow constrictions.
  // A few longitudinal ridges and sutures catch grazing light without turning the fruit ribbed.
  addTube(b, points, {
    sides,
    radius: (t) => {
      const chamber = 0.90 + 0.10 * (0.5 - 0.5 * Math.cos(Math.PI * 2 * seeds * t));
      const endTaper = 1 - 0.18 * smoothstep(0.88, 1.0, t);
      return R * chamber * endTaper * (0.94 + 0.06 * smoothstep(0.0, 0.18, t));
    },
    color: (t, a) => {
      const angle = a * Math.PI * 2;
      const ridge = 1 + 0.035 * Math.cos(angle * 4.0 + 0.35) + 0.018 * Math.cos(angle * 6.0);
      const suture = Math.pow(0.5 + 0.5 * Math.cos(angle * 2.0), 12.0);
      const chamberShade = 0.98 + 0.035 * Math.sin(Math.PI * seeds * t) ** 2;
      const light = ridge * chamberShade * (1 - 0.075 * suture);
      const ageTint = smoothstep(0.72, 1.0, t) * 0.08;
      return [
        lerp(base[0], BEAK[0], ageTint) * light,
        lerp(base[1], BEAK[1], ageTint) * light,
        lerp(base[2], BEAK[2], ageTint) * light,
      ];
    },
    wind: { H: o.H, fl: 0.18, w: 0.35, ph: o.ph },
    capEnd: false,
    capStart: false,
    vScale: 8,
  });

  // The short, seedless style/beak continues beyond the swollen fruit body.
  const bodyEnd = points[points.length - 1];
  const bodyTangent = points[points.length - 1].clone().sub(points[points.length - 2]).normalize();
  const beakPoints = [];
  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    beakPoints.push(bodyEnd.clone().addScaledVector(bodyTangent, beakLength * t));
  }

  addTube(b, beakPoints, {
    sides: Math.max(3, sides - 1),
    radius: (t) => R * (0.34 * Math.pow(1 - t, 1.12) + 0.012),
    color: (t) => {
      const k = 0.12 + 0.18 * t;
      return [
        lerp(base[0], BEAK[0], k),
        lerp(base[1], BEAK[1], k),
        lerp(base[2], BEAK[2], k),
      ];
    },
    wind: { H: o.H, fl: 0.20, w: 0.3, ph: o.ph },
    capEnd: true,
    capLen: 1.8,
    vScale: 7,
  });
}
