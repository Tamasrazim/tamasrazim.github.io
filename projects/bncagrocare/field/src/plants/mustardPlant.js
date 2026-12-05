import * as THREE from 'three';
import { Random } from '../utils/seededRandom.js';
import { MeshBuilder, addTube, clamp, lerp, mix3, smoothstep, srgb } from '../utils/geometryUtils.js';
import { growMainStem, growBranch } from './stem.js';
import { addLeaf } from './leaf.js';
import { buildRaceme, emitRaceme } from './flowerCluster.js';

const GOLDEN = 2.39996;
const LEAF_COL = srgb('#68a432');
const LEAF_EDGE = srgb('#8cb843');
const STEM_COL = srgb('#6f9a33');
const STEM_BASE = srgb('#6e5b3a');
const ROOT_COL = srgb('#8a6d48');

/** Level-of-detail presets: every LOD is built from the same plant specification. */
export const LOD_CONFIG = {
  hero: { leafNuPerM: 72, nv: [8, 6], tube: true, stemSides: 8, stemPts: 20, flower: 'hero', bud: { sides: 6, rings: 5 }, pod: { sides: 6, segs: 7 }, pedicel: true, roots: true, organStride: 1, podStride: 1, sizeMul: 1, minLeaf: 0 },
  0: { leafNuPerM: 46, nv: [6, 4], tube: true, stemSides: 6, stemPts: 14, flower: 'lod0', bud: { sides: 5, rings: 3 }, pod: { sides: 4, segs: 5 }, pedicel: true, roots: true, organStride: 1, podStride: 1, sizeMul: 1, minLeaf: 0 },
  1: { leafNuPerM: 17, nv: [4, 2], tube: false, stemSides: 4, stemPts: 8, flower: 'lod1', bud: { sides: 3, rings: 2 }, pod: { sides: 3, segs: 2 }, pedicel: false, roots: false, organStride: 1, podStride: 2, sizeMul: 1.1, minLeaf: 0.05 },
  2: { leafNuPerM: 6, nv: [2, 2], tube: false, stemSides: 3, stemPts: 5, flower: 'lod2', bud: null, pod: null, pedicel: false, roots: false, organStride: 3, podStride: 1, sizeMul: 2.1, minLeaf: 0.12 },
};

/** Build the botanical structure (all random choices) of one Brassica juncea plant. */
export function createPlantSpec(seed) {
  const rng = new Random(seed);
  const H = rng.range(0.82, 1.08);
  const stage = rng.range(0.1, 0.5);
  const main = growMainStem(rng, H);
  const stems = [main];
  const racemes = [];
  const leaves = [];
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
  const yaw0 = rng.range(0, 6.28);

  // --- branches: upper two thirds of the plant, shorter toward the top ---
  const nb = rng.int(7, 10);
  const branches = [];
  for (let k = 0; k < nb; k++) {
    const tb = clamp(lerp(0.40, 0.85, k / (nb - 1)) + rng.range(-0.03, 0.03), 0.3, 0.9);
    const tn = (tb - 0.4) / 0.45;
    main.poly.at(tb, tmpP, tmpT);
    const yaw = yaw0 + k * GOLDEN + rng.range(-0.3, 0.3);
    const origin = tmpP.clone().add(new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(0.006));
    const len = lerp(0.72, 0.4, clamp(tn, 0, 1)) * H * rng.range(0.82, 1.15);
    const br = growBranch(rng, origin, yaw, len, lerp(1.0, 0.6, clamp(tn, 0, 1)) + rng.range(-0.1, 0.1), rng.range(0.1, 0.28), lerp(0.0048, 0.0032, clamp(tn, 0, 1)), 'branch');
    stems.push(br); branches.push(br);
    racemes.push(buildRaceme(rng, br.poly, rng.range(0.28, 0.42), 0.0098, stage));
    // short secondary branch
    if (len > 0.38 && rng.chance(0.85)) {
      const f = rng.range(0.32, 0.5);
      br.poly.at(f, tmpP, tmpT);
      const sy = yaw + rng.sign() * rng.range(0.8, 1.4);
      const sb = growBranch(rng, tmpP.clone(), sy, len * rng.range(0.28, 0.42), 0.8, 0.2, 0.0022, 'twig');
      stems.push(sb);
      racemes.push(buildRaceme(rng, sb.poly, 0.2, 0.0098, stage));
    }
    // two small leaves near the branch base
    for (let q = 0; q < 2; q++) {
      br.poly.at(rng.range(0.1, 0.3), tmpP, tmpT);
      leaves.push(makeLeafSpec(rng, tmpP.clone(), yaw + (q ? 1.1 : -1.1) + rng.range(-0.3, 0.3), 'branch', 1 - tn * 0.3, H));
    }
  }
  racemes.push(buildRaceme(rng, main.poly, 0.7, 0.0092, stage));

  // --- basal rosette: large, broad, lyrate-lobed leaves, the lowest ones senescing ---
  const nbasal = rng.int(6, 9);
  for (let i = 0; i < nbasal; i++) {
    main.poly.at(rng.range(0.006, 0.07), tmpP, tmpT);
    leaves.push(makeLeafSpec(rng, tmpP.clone(), yaw0 + i * GOLDEN + rng.range(-0.3, 0.3), 'basal', 1, H));
  }
  // --- stem leaves: smaller and narrower going up, upper ones lanceolate and toothed ---
  const ns = rng.int(9, 12);
  for (let i = 0; i < ns; i++) {
    const u = i / (ns - 1);
    main.poly.at(0.13 + 0.62 * u, tmpP, tmpT);
    leaves.push(makeLeafSpec(rng, tmpP.clone(), yaw0 + 1.0 + (i + nbasal) * GOLDEN + rng.range(-0.25, 0.25), 'stem', u, H));
  }
  return { seed, H, stage, stems, racemes, leaves, ph: rng.range(0, 6.28) };
}

function makeLeafSpec(rng, origin, yaw, type, u, H) {
  const hue = rng.range(-1, 1);
  const base = {
    origin, yaw, phase: rng.range(0, 6.28), hue, asymL: rng.range(0.9, 1.1), asymR: rng.range(0.9, 1.1),
    lobePhaseL: rng.next(), lobePhaseR: rng.next(), roll: rng.range(-0.5, 0.5), wave: rng.range(0.002, 0.006),
    veinN: rng.int(7, 9),
  };
  if (type === 'basal') {
    const L = rng.range(0.24, 0.36);
    return { ...base, length: L, width: L * rng.range(0.4, 0.52), skew: rng.range(1.15, 1.45), sharp: rng.range(0.65, 0.9),
      pitch0: rng.range(0.1, 0.75), curl: rng.range(0.6, 1.3), lobeCount: rng.range(2.1, 2.8), lobeDepth: rng.range(0.38, 0.56),
      teeth: 0.08, teethN: 22, petiole: rng.range(0.24, 0.34), fold: rng.range(0.1, 0.32), quilt: L * rng.range(0.008, 0.016),
      senescence: rng.chance(0.4) ? rng.range(0.25, 0.75) : 0, ao: 0.74, flutter: 0.7, wave: base.wave * 1.3 };
  }
  if (type === 'stem') {
    const L = lerp(0.26, 0.055, Math.pow(u, 0.88)) * rng.range(0.85, 1.1);
    return { ...base, length: L, width: L * lerp(0.39, 0.19, u), skew: lerp(1.22, 1.0, u), sharp: lerp(0.82, 1.0, u),
      pitch0: lerp(0.8, 1.05, u) + rng.range(-0.1, 0.1), curl: lerp(0.88, 0.38, u), lobeCount: 2.25, lobeDepth: lerp(0.28, 0.0, u * 1.2),
      teeth: lerp(0.09, 0.045, u), teethN: 16, petiole: lerp(0.17, 0.015, u * 1.4), fold: rng.range(0.15, 0.4), quilt: L * rng.range(0.006, 0.012),
      senescence: 0, ao: lerp(0.7, 0.9, u), flutter: 0.9 };
  }
  const L = rng.range(0.055, 0.115) * u;
  return { ...base, length: Math.max(0.05, L), width: Math.max(0.05, L) * 0.3, skew: 1.0, sharp: 1.0, pitch0: rng.range(0.5, 0.9), curl: 0.5,
    lobeCount: 2, lobeDepth: 0, teeth: 0.12, teethN: 10, petiole: 0.0, fold: 0.3, quilt: L * 0.006, senescence: 0, ao: 0.85, flutter: 1.0 };
}

/** Turn a plant spec into three geometries (leaves / stems+pods / flowers+buds) at the requested LOD. */
export function emitPlant(spec, lodKey) {
  const cfg = LOD_CONFIG[lodKey];
  const H = spec.H;
  const leafB = new MeshBuilder(), stemB = new MeshBuilder(), flowerB = new MeshBuilder();

  // ---- stems ----
  for (const st of spec.stems) {
    const n = st.kind === 'main' ? cfg.stemPts : Math.max(3, Math.round(cfg.stemPts * 0.55));
    const pts = st.poly.slice(0, 1, n);
    const sides = st.kind === 'main' ? cfg.stemSides : Math.max(3, cfg.stemSides - 2);
    const main = st.kind === 'main';
    addTube(stemB, pts, {
      sides,
      radius: (t) => {
        const r = lerp(st.r0, st.r1, Math.pow(t, 0.9));
        return main ? r * (1 + 1.1 * Math.exp(-t * 45)) : r;
      },
      color: (t, a) => {
        const base = main ? mix3(STEM_BASE, STEM_COL, smoothstep(0.0, 0.08, t)) : STEM_COL;
        const k = 0.93 + 0.07 * Math.sin(a * 6.283 * 3);
        const ao = lerp(0.55, 1, clamp((pts[Math.min(n - 1, Math.round(t * (n - 1)))].y / H) * 1.6, 0, 1));
        return [base[0] * k * ao, base[1] * k * ao, base[2] * k * ao];
      },
      wind: { H, fl: main ? 0 : (t) => 0.25 * t, w: main ? 0.1 : 0.75, ph: spec.ph + st.ph * 0.4 },
      capEnd: true, vScale: 12,
    });
  }

  // ---- roots: visible surface roots anchoring the plant in the soil ----
  if (cfg.roots) {
    const rr = new Random(spec.seed * 31 + 7);
    const nr = rr.int(4, 6);
    for (let i = 0; i < nr; i++) {
      const a = (i / nr) * 6.283 + rr.range(-0.4, 0.4), len = rr.range(0.05, 0.12);
      const pts = [];
      for (let k = 0; k < 5; k++) {
        const t = k / 4;
        pts.push(new THREE.Vector3(Math.cos(a) * len * t, 0.012 - 0.03 * t - 0.012 * t * t - 0.004 * Math.sin(t * 7 + i), Math.sin(a) * len * t));
      }
      addTube(stemB, pts, {
        sides: 4, radius: (t) => 0.0038 * (1 - 0.8 * t) + 0.0004, color: () => ROOT_COL,
        wind: { H, fl: 0, w: 0, ph: 0 }, vScale: 14,
      });
    }
  }

  // ---- leaves ----
  for (const lf of spec.leaves) {
    if (lf.length < cfg.minLeaf) continue;
    const big = lf.length > 0.2;
    const nu = Math.max(3, Math.round(cfg.leafNuPerM * lf.length));
    const nv = big ? cfg.nv[0] : cfg.nv[1];
    const jc = 1 + lf.hue * 0.12;
    addLeaf(leafB, {
      ...lf, nu, nv, tube: cfg.tube && lf.length > 0.12, H,
      color: [LEAF_COL[0] * jc, LEAF_COL[1] * (1 + lf.hue * 0.06), LEAF_COL[2] * jc],
      colorEdge: LEAF_EDGE,
    });
  }

  // ---- racemes: buds, flowers, pods ----
  const builders = { stem: stemB, flower: flowerB };
  for (const r of spec.racemes) emitRaceme(builders, r, cfg, H, 1);

  return { leaf: leafB.toGeometry(), stem: stemB.toGeometry(), flower: flowerB.toGeometry(),
    tris: leafB.triangleCount + stemB.triangleCount + flowerB.triangleCount };
}
