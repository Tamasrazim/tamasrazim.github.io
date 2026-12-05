import * as THREE from 'three';
import { createPlantSpec, emitPlant } from '../plants/mustardPlant.js';
import { generatePlacement, HERO_PLANTS } from './plantPlacement.js';
import { createCanopyMaterial, createContactShadowTexture } from './fieldMaterials.js';
import { baseHeight, soilHeight } from '../environment/terrain.js';
import { fbm2 } from '../utils/noise.js';

const NV = 8; // plant variants per LOD

/**
 * Builds the whole crop: reusable plant variants at three LODs, instanced over a few tens of thousands of
 * plants placed in irregular rows, plus contact shadows and a far canopy surface that reaches the horizon.
 */
export function createField({ windUniforms, materials, quality, seed, sunDir, plantCount }) {
  const group = new THREE.Group(); group.name = 'mustard-field';
  const placement = generatePlacement({ plantCount, seed, variants: NV });
  const n = placement.count;

  // ---- plant variants x LOD ----
  const specs = Array.from({ length: NV }, (_, v) => createPlantSpec(1000 + v * 131));
  const caps = quality.caps;
  const buckets = [0, 1, 2].map(() => []);
  let geoTris = 0;
  for (let lod = 0; lod < 3; lod++) {
    for (let v = 0; v < NV; v++) {
      const g = emitPlant(specs[v], lod);
      geoTris += g.tris;
      const cap = caps[lod];
      const mat = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage);
      const col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
      const inst = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
      const meshes = [['leaf', g.leaf], ['stem', g.stem], ['flower', g.flower]].map(([name, geo]) => {
        geo.setAttribute('aInst', inst);
        const mesh = new THREE.InstancedMesh(geo, materials[name], cap);
        mesh.instanceMatrix = mat; mesh.instanceColor = col; mesh.count = 0;
        mesh.frustumCulled = false; mesh.receiveShadow = true;
        mesh.castShadow = lod < 2 && quality.shadowSize > 0;
        if (mesh.castShadow) mesh.customDepthMaterial = materials.depth;
        mesh.name = `plant-lod${lod}-v${v}-${name}`;
        group.add(mesh);
        return mesh;
      });
      buckets[lod].push({ cap, count: 0, mat, col, inst, meshes });
    }
  }

  // ---- hero plants: hand placed, hero detail ----
  const heroMeshes = [];
  for (const h of HERO_PLANTS) {
    const spec = createPlantSpec(h.seed);
    const g = emitPlant(spec, 'hero');
    const mat = new THREE.InstancedBufferAttribute(new Float32Array(16), 16);
    const col = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3);
    const inst = new THREE.InstancedBufferAttribute(new Float32Array([spec.ph, 1.0, 0, 0]), 4);
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), sc = h.scale, y = soilHeight(h.x, h.z);
    mat.array.set([c * sc, 0, -s * sc, 0, 0, sc, 0, 0, s * sc, 0, c * sc, 0, h.x, y, h.z, 1]);
    for (const [name, geo] of [['leaf', g.leaf], ['stem', g.stem], ['flower', g.flower]]) {
      geo.setAttribute('aInst', inst);
      const mesh = new THREE.InstancedMesh(geo, materials[name], 1);
      mesh.instanceMatrix = mat; mesh.instanceColor = col; mesh.frustumCulled = false;
      mesh.castShadow = quality.shadowSize > 0; mesh.receiveShadow = true;
      if (mesh.castShadow) mesh.customDepthMaterial = materials.depth;
      mesh.name = `hero-${name}`;
      group.add(mesh); heroMeshes.push(mesh);
    }
    geoTris += g.tris;
  }

  // ---- contact shadows (one soft ellipse per plant, offset away from the sun) ----
  const discTex = createContactShadowTexture();
  const discMat = new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: 0.62 });
  const discGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const discs = new THREE.InstancedMesh(discGeo, discMat, n);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const sh = new THREE.Vector2(-sunDir.x, -sunDir.z).normalize();
    const ang = Math.atan2(sh.x, sh.y);
    for (let i = 0; i < n; i++) {
      const sc = placement.s[i];
      p.set(placement.x[i] + sh.x * 0.2 * sc, placement.y[i] + 0.05, placement.z[i] + sh.y * 0.2 * sc);
      e.set(0, ang, 0); q.setFromEuler(e); s.set(1.05 * sc, 1, 1.5 * sc);
      discs.setMatrixAt(i, m.compose(p, q, s));
    }
    discs.instanceMatrix.needsUpdate = true; discs.frustumCulled = false; discs.renderOrder = 1; discs.name = 'contact-shadows';
    group.add(discs);
  }

  // ---- far canopy surface (continuous, lit, wind-rippled; out to the horizon) ----
  const canopy = createCanopyMaterial(windUniforms);
  {
    const rings = quality.canopyRings, ang = quality.canopyAng, r0 = 14, r1 = 1500;
    const pos = new Float32Array((rings + 1) * ang * 3), idx = [];
    for (let i = 0; i <= rings; i++) {
      const r = r0 * Math.pow(r1 / r0, i / rings);
      for (let j = 0; j < ang; j++) {
        const a = (j / ang) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r - 10;
        const k = (i * ang + j) * 3;
        pos[k] = x; pos[k + 1] = baseHeight(x, z) + 0.9 + 0.1 * fbm2(x * 0.3, z * 0.3, 2); pos[k + 2] = z;
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < ang; j++) {
      const a = i * ang + j, b = i * ang + ((j + 1) % ang), c = (i + 1) * ang + j, d = (i + 1) * ang + ((j + 1) % ang);
      idx.push(a, d, c, a, b, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, canopy.material);
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'far-canopy';
    group.add(mesh);
  }

  // ---- LOD bucketing ----
  const cullCam = new THREE.PerspectiveCamera();
  const proj = new THREE.Matrix4(), frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
  const lastPos = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3(), dir = new THREE.Vector3();
  const [r0, r1, r2] = quality.lod;
  const stats = { plants: n, drawn: [0, 0, 0], geoTris };

  function rebucket(camera) {
    camera.updateMatrixWorld();
    cullCam.copy(camera, false);
    cullCam.fov = Math.min(110, camera.fov * 1.32); cullCam.updateProjectionMatrix();
    cullCam.matrixWorldInverse.copy(camera.matrixWorldInverse);
    proj.multiplyMatrices(cullCam.projectionMatrix, cullCam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(proj);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (const lod of buckets) for (const b of lod) b.count = 0;
    const R2 = r2 * r2 * 1.25;
    for (let i = 0; i < n; i++) {
      const dx = placement.x[i] - cx, dz = placement.z[i] - cz, dy = placement.y[i] + 0.6 - cy;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R2) continue;
      const sc = placement.s[i];
      if (d2 > 2.6) {
        sphere.center.set(placement.x[i], placement.y[i] + 0.6 * sc, placement.z[i]); sphere.radius = 0.95 * sc;
        if (!frustum.intersectsSphere(sphere)) continue;
      }
      const d = Math.sqrt(d2) * (0.9 + 0.2 * placement.jit[i]);
      const lod = d < r0 ? 0 : d < r1 ? 1 : d < r2 ? 2 : -1;
      if (lod < 0) continue;
      const b = buckets[lod][placement.v[i]];
      if (b.count >= b.cap) continue;
      const c = Math.cos(placement.yaw[i]), s = Math.sin(placement.yaw[i]), o = b.count * 16;
      const a = b.mat.array;
      a[o] = c * sc; a[o + 1] = 0; a[o + 2] = -s * sc; a[o + 3] = 0;
      a[o + 4] = 0; a[o + 5] = sc; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = s * sc; a[o + 9] = 0; a[o + 10] = c * sc; a[o + 11] = 0;
      a[o + 12] = placement.x[i]; a[o + 13] = placement.y[i]; a[o + 14] = placement.z[i]; a[o + 15] = 1;
      const k = b.count * 3;
      b.col.array[k] = placement.tr[i]; b.col.array[k + 1] = placement.tg[i]; b.col.array[k + 2] = placement.tb[i];
      const q = b.count * 4;
      b.inst.array[q] = placement.ph[i]; b.inst.array[q + 1] = placement.k[i];
      b.count++;
    }
    for (let l = 0; l < 3; l++) {
      stats.drawn[l] = 0;
      for (const b of buckets[l]) {
        b.mat.needsUpdate = true; b.col.needsUpdate = true; b.inst.needsUpdate = true;
        for (const m of b.meshes) { m.count = b.count; m.visible = b.count > 0; }
        stats.drawn[l] += b.count;
      }
    }
  }

  return {
    group, placement, stats, canopy,
    update(camera) {
      camera.getWorldDirection(dir);
      if (lastPos.distanceToSquared(camera.position) > 0.09 || dir.dot(lastDir) < 0.9994) {
        rebucket(camera);
        lastPos.copy(camera.position); lastDir.copy(dir);
      }
      canopy.uniforms.uFocus.value.set(camera.position.x, camera.position.z);
    },
    forceRebucket() { lastPos.set(1e9, 0, 0); },
    dispose() {
      group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      discTex.dispose(); discMat.dispose(); canopy.material.dispose();
    },
  };
}
