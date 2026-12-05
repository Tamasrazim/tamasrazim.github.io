import { Random } from '../utils/seededRandom.js';
import { noise2 } from '../utils/noise.js';
import { clamp } from '../utils/geometryUtils.js';
import { ROW_SPACING, laneOffset, soilHeight } from '../environment/terrain.js';

/** Hand placed foreground plants next to the camera's starting tram line. */
export const HERO_PLANTS = [
  { x: -0.78, z: 17.55, seed: 4101, scale: 1.1, yaw: 0.6 },
  { x: 0.98, z: 16.1, seed: 4102, scale: 1.05, yaw: 2.4 },
  { x: -1.35, z: 14.9, seed: 4103, scale: 1.0, yaw: 4.1 },
];

/**
 * Crop rows with natural irregularity: wobbly rows, jittered spacing, germination gaps,
 * weak patches, per-plant height / yaw / wind phase. Tram lines (unsown strips) cross the field.
 */
export function generatePlacement({ plantCount, seed = 7, variants = 8 }) {
  const density = 1 / (ROW_SPACING * 0.53);
  const area = plantCount / density;
  const W = Math.sqrt(area * 0.75), D = area / W;
  const xmin = -W / 2, xmax = W / 2, zmax = 26, zmin = zmax - D;
  const rng = new Random(seed * 977 + 13);
  const out = { x: [], y: [], z: [], s: [], yaw: [], v: [], ph: [], k: [], tr: [], tg: [], tb: [], jit: [] };
  const kStart = Math.ceil(xmin / ROW_SPACING), kEnd = Math.floor(xmax / ROW_SPACING);
  for (let k = kStart; k <= kEnd; k++) {
    const x0 = k * ROW_SPACING;
    if (Math.abs(laneOffset(x0)) < 0.64) continue;
    for (let z = zmax - rng.range(0, 0.5); z > zmin; z -= rng.range(0.4, 0.62)) {
      const x = x0 + 0.05 * noise2(z * 0.04, k * 3.1) + rng.range(-0.06, 0.06);
      const zz = z + rng.range(-0.05, 0.05);
      if (Math.abs(laneOffset(x)) < 0.6) continue;
      const patch = noise2(x * 0.09 + 10, zz * 0.09);
      if (rng.chance(0.035) || (patch > 0.55 && rng.chance(0.4))) continue;
      let blocked = false;
      for (const h of HERO_PLANTS) if ((x - h.x) ** 2 + (zz - h.z) ** 2 < 0.45 * 0.45) { blocked = true; break; }
      if (blocked) continue;
      const vigor = 1 + 0.16 * rng.gauss() + 0.12 * noise2(x * 0.05, zz * 0.05) - (patch > 0.4 ? 0.1 : 0);
      out.x.push(x); out.z.push(zz); out.y.push(soilHeight(x, zz));
      out.s.push(clamp(vigor, 0.68, 1.35));
      out.yaw.push(rng.range(0, 6.283)); out.v.push(rng.int(0, variants - 1));
      out.ph.push(rng.range(0, 6.283)); out.k.push(rng.range(0.78, 1.25));
      const t = rng.range(0.92, 1.08);
      out.tr.push(t * rng.range(0.96, 1.04)); out.tg.push(t); out.tb.push(t * rng.range(0.94, 1.04));
      out.jit.push(rng.next());
    }
  }
  const n = out.x.length;
  const f = (a) => Float32Array.from(a);
  return { count: n, x: f(out.x), y: f(out.y), z: f(out.z), s: f(out.s), yaw: f(out.yaw), v: Uint8Array.from(out.v), ph: f(out.ph), k: f(out.k), tr: f(out.tr), tg: f(out.tg), tb: f(out.tb), jit: f(out.jit), bounds: { xmin, xmax, zmin, zmax } };
}
