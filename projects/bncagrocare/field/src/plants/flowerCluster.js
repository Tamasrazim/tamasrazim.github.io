import * as THREE from 'three';
import { addTube, clamp, lerp, Polyline, srgb } from '../utils/geometryUtils.js';
import { addFlower, addBud } from './flower.js';
import { addPod } from './seedPod.js';

const PEDICEL = srgb('#6f8f30');
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Lay out the organs of one raceme. Zones from the tip downward:
 * tight cluster of buds -> open flowers -> young then mature seed pods.
 * Every random decision is made here, so every LOD shows the same plant.
 */
export function buildRaceme(rng, poly, startFrac, spacing, stage) {
  const n = Math.max(7, Math.round((poly.length * (1 - startFrac)) / spacing));
  const budEnd = 0.12, flowerEnd = budEnd + lerp(0.64, 0.42, stage);
  const phi0 = rng.range(0, 6.28);
  const organs = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1); // 0 = tip, 1 = base
    const f = 1 - Math.pow(u, 1.2) * (1 - startFrac);
    const o = {
      i, u, f,
      phi: phi0 + i * 2.39996 + rng.range(-0.25, 0.25),
      spin: rng.range(0, 6.28),
      jit: [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)],
      hue: rng.next(), sizeJ: rng.range(0.85, 1.18),
      ph: rng.range(0, 6.28),
    };
    if (u < budEnd) {
      o.kind = 'bud'; o.ripe = clamp(u / budEnd, 0, 1) * rng.range(0.5, 1); o.ped = rng.range(0.002, 0.005);
    } else if (u < flowerEnd) {
      o.kind = 'flower';
      o.open = clamp(0.3 + (u - budEnd) / 0.1, 0.3, 1) * rng.range(0.85, 1);
      o.ped = rng.range(0.008, 0.015);
    } else {
      const t = (u - flowerEnd) / (1 - flowerEnd);
      o.kind = 'pod'; o.t = t;
      o.bodyLength = lerp(0.028, 0.040, Math.pow(t, 0.8)) * rng.range(0.95, 1.05);
      o.beakLength = rng.range(0.006, 0.010);
      o.seeds = rng.int(12, 18);
      o.radius = lerp(0.00105, 0.00135, t) * rng.range(0.92, 1.08);
      o.age = clamp(t * rng.range(0.7, 1.1), 0, 1);
      o.ped = rng.range(0.008, 0.016);
    }
    organs.push(o);
  }
  return { poly, startFrac, organs };
}

const _P = new THREE.Vector3(), _T = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();
const _r = new THREE.Vector3(), _dir = new THREE.Vector3(), _tip = new THREE.Vector3(), _ax = new THREE.Vector3();

/** Emit all organs of a raceme into the stem builder (pedicels, pods) and the flower builder. */
export function emitRaceme(builders, raceme, cfg, H, ao) {
  const { poly, organs } = raceme;
  for (const o of organs) {
    if (cfg.organStride > 1 && (o.i % cfg.organStride) !== 0 && o.kind !== 'bud') continue;
    if (o.kind === 'bud' && !cfg.bud) { if (o.i % 3) continue; }
    if (o.kind === 'pod' && !cfg.pod) continue;
    if (o.kind === 'pod' && cfg.podStride > 1 && o.i % cfg.podStride) continue;

    poly.at(o.f, _P, _T);
    _e1.set(Math.abs(_T.y) < 0.9 ? 0 : 1, Math.abs(_T.y) < 0.9 ? 1 : 0, 0).cross(_T).normalize();
    _e2.crossVectors(_T, _e1);
    _r.set(0, 0, 0).addScaledVector(_e1, Math.cos(o.phi)).addScaledVector(_e2, Math.sin(o.phi));

    if (o.kind === 'bud') _dir.copy(_r).multiplyScalar(0.4).addScaledVector(_T, 1.0).normalize();
    else if (o.kind === 'flower') _dir.copy(_r).multiplyScalar(0.9).addScaledVector(_T, 0.55).normalize();
    else _dir.copy(_r).multiplyScalar(0.45).addScaledVector(_T, 0.90).normalize();

    const pedMul = cfg.podStride > 1 && o.kind === 'pod' ? 1.0 : 1.0;
    _tip.copy(_P).addScaledVector(_dir, o.ped * pedMul);
    if (cfg.pedicel) {
      addTube(builders.stem, [_P.clone(), _tip.clone()], {
        sides: 3, radius: () => 0.0009, color: () => [PEDICEL[0] * ao, PEDICEL[1] * ao, PEDICEL[2] * ao],
        wind: { H, fl: 0.4, w: 1, ph: o.ph }, vScale: 3,
      });
    }
    const aoo = ao * (0.85 + 0.15 * (1 - o.u));

    if (o.kind === 'flower') {
      _ax.copy(_dir).multiplyScalar(0.8).addScaledVector(UP, 0.55).addScaledVector(_T, 0.2).normalize();
      addFlower(builders.flower, {
        pos: _tip.clone(), axis: _ax.clone(), spin: o.spin, jit: o.jit, size: 0.0095 * o.sizeJ * cfg.sizeMul,
        open: o.open, hue: o.hue, ao: aoo, H, ph: o.ph,
      }, cfg.flower);
    } else if (o.kind === 'bud') {
      if (!cfg.bud) { // far LODs: a closed bud is rendered as a tiny flower quad
        continue;
      }
      _ax.copy(_dir).multiplyScalar(0.6).addScaledVector(_T, 0.7).addScaledVector(UP, 0.3).normalize();
      addBud(builders.flower, { pos: _tip.clone(), axis: _ax.clone(), len: 0.0065 * o.sizeJ, radius: 0.0025 * o.sizeJ, ripe: o.ripe, ao: aoo, H, ph: o.ph }, cfg.bud);
    } else {
      const d = _dir.clone().multiplyScalar(0.92).addScaledVector(_T, 0.38).normalize();
      addPod(builders.stem, { p0: _tip.clone(), dir: d, bodyLength: o.bodyLength, beakLength: o.beakLength, seeds: o.seeds, radius: o.radius * (cfg.podStride > 1 ? 1.35 : 1), age: o.age, bend: 0.32, H, ph: o.ph }, cfg.pod);
    }
  }
}
