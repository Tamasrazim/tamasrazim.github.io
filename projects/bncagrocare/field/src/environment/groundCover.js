import * as THREE from 'three';
import { Random } from '../utils/seededRandom.js';
import { noise2 } from '../utils/noise.js';
import { MeshBuilder, addTube, addGrid, clamp, lerp, srgb } from '../utils/geometryUtils.js';
import { addLeaf } from '../plants/leaf.js';
import { patchWindMaterial } from '../animation/wind.js';
import { groundY, NEAR, laneOffset } from './terrain.js';

const V3 = THREE.Vector3;

function lumpGeometry(detail, rough, squash, seed) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + rough * noise2(x * 2.1 + seed, y * 2.3 + z * 1.7) + rough * 0.5 * noise2(x * 5.3 + z * 4.1, y * 4.7 - seed);
    p.setXYZ(i, x * n, y * n * squash, z * n);
    const sh = 0.6 + 0.4 * clamp(y * 0.5 + 0.5, 0, 1);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = sh;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function scatter(geometry, material, count, rng, place, tint, castShadow = false) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const o = place(rng);
    p.set(o.x, o.y, o.z); e.set(o.rx ?? 0, rng.range(0, 6.283), o.rz ?? 0);
    q.setFromEuler(e); s.set(o.sx, o.sy ?? o.sx, o.sz ?? o.sx);
    mesh.setMatrixAt(i, m.compose(p, q, s));
    const t = tint(rng); c.setRGB(t[0], t[1], t[2]); mesh.setColorAt(i, c);
  }
  mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true; mesh.castShadow = castShadow; mesh.frustumCulled = false;
  return mesh;
}

/** Position sampler biased toward the tram line used by the camera. */
function sampler(laneBias) {
  return (rng) => {
    let x;
    if (rng.chance(laneBias)) x = rng.gauss() * 0.7; else x = rng.range(NEAR.x0 + 1.2, NEAR.x1 - 1.2);
    const z = rng.range(NEAR.z0 + 1.5, NEAR.z1 - 1.5);
    return { x, z, y: groundY(x, z) };
  };
}

/** Clods, stones, twigs, leaf litter, weeds and grass tufts on the soil around the camera path. */
export function createGroundCover(windUniforms, q, seed = 7) {
  const group = new THREE.Group(); group.name = 'ground-cover';
  const rng = new Random(seed * 101 + 3);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const disposables = [solid];

  // --- soil clods (squashed, noisy lumps) ---
  const clodGeo = lumpGeometry(1, 0.26, 0.7, 1.3);
  const lane = sampler(0.6);
  group.add(scatter(clodGeo, solid, q.clods, rng, (r) => {
    const o = lane(r), s = Math.pow(r.next(), 2.2) * 0.055 + 0.012;
    return { x: o.x, y: o.y - s * 0.25, z: o.z, sx: s, sy: s * 0.85, sz: s * r.range(0.8, 1.2), rx: r.range(-0.4, 0.4), rz: r.range(-0.4, 0.4) };
  }, (r) => { const t = r.range(0.13, 0.30); return [t * 1.0, t * 0.7, t * 0.5]; }, true));

  // --- stones / pebbles ---
  const stoneGeo = lumpGeometry(2, 0.14, 0.62, 5.1);
  group.add(scatter(stoneGeo, solid, q.stones, rng, (r) => {
    const o = lane(r), s = Math.pow(r.next(), 2.6) * 0.04 + 0.007;
    return { x: o.x, y: o.y - s * 0.2, z: o.z, sx: s, sy: s, sz: s * r.range(0.7, 1.3), rx: r.range(-0.3, 0.3), rz: r.range(-0.3, 0.3) };
  }, (r) => { const t = r.range(0.28, 0.6), w = r.range(0.0, 0.14); return [t * (1 + w), t * 0.93, t * (0.8 - w * 0.5)]; }, true));

  // --- twigs & dry roots ---
  const twigVariants = [];
  for (let v = 0; v < 4; v++) {
    const b = new MeshBuilder(), tr = new Random(900 + v);
    const L = tr.range(0.12, 0.34), pts = [], bend = tr.range(-0.25, 0.25);
    for (let i = 0; i < 8; i++) { const t = i / 7; pts.push(new V3(t * L, 0.003 + Math.sin(t * 3.2) * 0.008, bend * Math.sin(t * Math.PI) * L * 0.5 + tr.range(-0.002, 0.002))); }
    const c1 = srgb('#5a4630'), c2 = srgb('#7a6444');
    addTube(b, pts, { sides: 4, radius: (t) => 0.0042 * (1 - 0.7 * t) + 0.0006, color: (t, a) => (a < 0.5 ? c1 : c2), wind: { H: 1, fl: 0, w: 0, ph: 0 }, capEnd: true, vScale: 6 });
    twigVariants.push(b.toGeometry());
  }
  for (const g of twigVariants) {
    group.add(scatter(g, solid, q.twigs, rng, (r) => { const o = lane(r); return { x: o.x, y: o.y + 0.002, z: o.z, sx: r.range(0.8, 1.4) }; }, (r) => { const t = r.range(0.7, 1.15); return [t, t, t]; }, false));
  }

  // --- dry leaf litter ---
  const litterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  disposables.push(litterMat);
  for (let v = 0; v < 3; v++) {
    const b = new MeshBuilder(), lr = new Random(40 + v), L = lr.range(0.05, 0.1);
    addLeaf(b, {
      origin: new V3(0, 0.004, 0), yaw: 0, pitch0: 0.05, curl: lr.range(-0.2, 0.3), roll: lr.range(-1, 1), length: L, width: L * 0.5, skew: 1.3, sharp: 0.8,
      lobeCount: 2.5, lobeDepth: 0.3, teeth: 0.1, teethN: 12, petiole: 0.15, fold: 0.5, wave: 0.003, quilt: 0.0006, veinN: 6, asymL: 1, asymR: 1,
      lobePhaseL: lr.next(), lobePhaseR: lr.next(), color: srgb('#6b5428'), colorEdge: srgb('#8a7038'), senescence: 0.5, ao: 1, H: 1, phase: 0, nu: 9, nv: 4, tube: false, flutter: 0,
    });
    group.add(scatter(b.toGeometry(), litterMat, q.litter, rng, (r) => { const o = lane(r); return { x: o.x, y: o.y + 0.006, z: o.z, sx: r.range(0.8, 1.5) }; }, (r) => { const t = r.range(0.7, 1.2); return [t, t * r.range(0.85, 1), t * 0.8]; }, false));
  }

  // --- small broad-leaved weeds (rosettes) ---
  const weedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  patchWindMaterial(weedMat, windUniforms, { amp: 0.1, translucency: 0.5 });
  disposables.push(weedMat);
  for (let v = 0; v < 4; v++) {
    const b = new MeshBuilder(), wr = new Random(300 + v), n = wr.int(5, 8);
    for (let i = 0; i < n; i++) {
      const L = wr.range(0.035, 0.075);
      addLeaf(b, {
        origin: new V3(0, 0.006, 0), yaw: (i / n) * 6.283 + wr.range(-0.3, 0.3), pitch0: wr.range(0.15, 0.6), curl: wr.range(0.3, 0.8), roll: 0, length: L, width: L * 0.5, skew: 1.2, sharp: 0.8,
        lobeCount: 2.2, lobeDepth: 0.25, teeth: 0.1, teethN: 8, petiole: 0.25, fold: 0.3, wave: 0.001, quilt: 0.0003, veinN: 5, asymL: 1, asymR: 1,
        lobePhaseL: wr.next(), lobePhaseR: wr.next(), color: srgb(wr.chance(0.5) ? '#4f8a2a' : '#5e9b34'), colorEdge: srgb('#86b347'), senescence: 0, ao: 0.8, H: 0.15, phase: wr.range(0, 6.28), nu: 6, nv: 4, tube: false, flutter: 1,
      });
    }
    const geo = b.toGeometry();
    const inst = new Float32Array(q.weeds * 4);
    const mesh = scatter(geo, weedMat, q.weeds, rng, (r) => { const o = lane(r); return { x: o.x, y: o.y, z: o.z, sx: r.range(0.8, 1.7) }; }, (r) => { const t = r.range(0.85, 1.12); return [t, t, t]; }, false);
    for (let i = 0; i < q.weeds; i++) { inst[i * 4] = rng.range(0, 6.28); inst[i * 4 + 1] = rng.range(0.8, 1.2); }
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    group.add(mesh);
  }

  // --- grass tufts ---
  const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  patchWindMaterial(grassMat, windUniforms, { amp: 0.16, translucency: 0.7 });
  disposables.push(grassMat);
  {
    const b = new MeshBuilder(), gr = new Random(77), blades = 11;
    const dark = srgb('#2f5a16'), light = srgb('#9bb84a'), dry = srgb('#a99a52');
    for (let i = 0; i < blades; i++) {
      const a = gr.range(0, 6.283), r0 = gr.range(0, 0.02), h = gr.range(0.07, 0.26), w = gr.range(0.0025, 0.005), lean = gr.range(0.05, 0.35), curl = gr.range(0.3, 0.9);
      const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx, tip = gr.chance(0.25) ? dry : light;
      addGrid(b, 4, 1, (iu, iv, o) => {
        const t = iu / 4, k = t * t * curl * h * 0.8 + lean * h * t;
        const ww = w * (1 - Math.pow(t, 1.7)) * (iv === 0 ? -1 : 1);
        o[0] = dx * (r0 + k) + sx * ww; o[1] = h * t * (1 - 0.12 * curl * t) + 0.004; o[2] = dz * (r0 + k) + sz * ww;
        const c = [lerp(dark[0], tip[0], t), lerp(dark[1], tip[1], t), lerp(dark[2], tip[2], t)];
        o[3] = c[0]; o[4] = c[1]; o[5] = c[2]; o[6] = iv; o[7] = t;
        o[8] = clamp(o[1] / 0.3, 0, 1); o[9] = 0.5 * t; o[10] = gr.range(0, 6.28) * 0 + i; o[11] = 0.6;
      });
    }
    const geo = b.toGeometry();
    const inst = new Float32Array(q.grass * 4);
    const mesh = scatter(geo, grassMat, q.grass, rng, (r) => { const o = lane(r); return { x: o.x, y: o.y - 0.004, z: o.z, sx: r.range(0.7, 1.6), sy: r.range(0.7, 1.4) }; }, (r) => { const t = r.range(0.8, 1.15); return [t, t, t * 0.95]; }, false);
    for (let i = 0; i < q.grass; i++) { inst[i * 4] = rng.range(0, 6.28); inst[i * 4 + 1] = rng.range(0.8, 1.25); }
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    group.add(mesh);
  }

  const dispose = () => {
    group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    disposables.forEach((m) => m.dispose());
  };
  return { group, dispose };
}
