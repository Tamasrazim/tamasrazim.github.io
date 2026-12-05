import * as THREE from 'three';
import { baseHeight } from './terrain.js';
import { fbm2, noise2 } from '../utils/noise.js';

const SIGN_TEXT = 'BNC AGRO CARE';

/** A distant, locally-built hillside landmark; no external font or image requests. */
export function createBncHillsideLandmark() {
  const group = new THREE.Group();
  group.name = 'bnc-hillside-landmark';

  const cx = 0, cz = -720, rx = 390, rz = 255, peak = 112;
  const nx = 72, nz = 56;
  const positions = new Float32Array((nx + 1) * (nz + 1) * 3);
  const colors = new Float32Array((nx + 1) * (nz + 1) * 3);
  const indices = [];
  const color = new THREE.Color();

  for (let j = 0; j <= nz; j++) {
    const v = j / nz, z = cz + (v * 2 - 1) * rz;
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, x = cx + (u * 2 - 1) * rx;
      const dx = (x - cx) / rx, dz = (z - cz) / rz;
      const r = Math.sqrt(dx * dx + dz * dz);
      const profile = Math.pow(Math.max(0, 1 - r), 1.38);
      const ridge = 0.78 + 0.22 * Math.sin(dx * 5.1 + 0.4) * Math.cos(dz * 3.6);
      const relief = 5.5 * fbm2(x * 0.018 + 19, z * 0.018 - 7, 4)
        + 1.8 * noise2(x * 0.065, z * 0.065);
      const y = baseHeight(x, z) + peak * profile * ridge + relief * profile;
      const k = (j * (nx + 1) + i) * 3;
      positions[k] = x; positions[k + 1] = y; positions[k + 2] = z;
      const slopeShade = 0.82 + 0.18 * Math.max(0, 1 - r);
      const patch = 0.92 + 0.14 * fbm2(x * 0.026, z * 0.026, 2);
      color.set('#435b36').multiplyScalar(slopeShade * patch);
      colors[k] = color.r; colors[k + 1] = color.g; colors[k + 2] = color.b;
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const hill = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide,
  }));
  hill.name = 'bnc-landmark-hill';
  hill.receiveShadow = true;
  group.add(hill);

  // Individually spaced letter faces make the name read as a hillside sign,
  // rather than a floating UI label or a billboard panel.
  const chars = [...SIGN_TEXT];
  const glyphWidth = 15.2, glyphHeight = 21.5, gap = 2.5;
  const widths = chars.map((c) => c === ' ' ? 8.5 : glyphWidth);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let cursor = -total * 0.5;
  const signZ = cz + 142;
  const signY = baseHeight(0, signZ) + 54;
  const signMat = new THREE.MeshBasicMaterial({
    color: '#fffdf4', transparent: true, alphaTest: 0.08,
    side: THREE.DoubleSide, depthWrite: true, toneMapped: false,
  });
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], w = widths[i];
    if (ch !== ' ') {
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 320;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 270px Arial, Helvetica, sans-serif';
      ctx.lineJoin = 'bevel';
      ctx.strokeStyle = 'rgba(45,42,34,0.72)'; ctx.lineWidth = 13;
      ctx.strokeText(ch, 128, 164);
      ctx.fillStyle = '#fffdf4';
      ctx.fillText(ch, 128, 164);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      const mat = signMat.clone();
      mat.map = tex; mat.needsUpdate = true;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, glyphHeight), mat);
      face.position.set(cursor + w * 0.5, signY + glyphHeight * 0.5, signZ);
      face.name = 'bnc-landmark-letter-' + i;
      group.add(face);
    }
    cursor += w + gap;
  }

  // Subtle terrain-colored shoulder ridges help the sign sit into the mountain.
  const ridgeMat = new THREE.MeshStandardMaterial({ color: '#354b2c', roughness: 1 });
  for (let side = -1; side <= 1; side += 2) {
    const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 82, 3, 8), ridgeMat);
    ridge.position.set(side * 210, baseHeight(side * 210, cz + 110) + 22, cz + 110);
    ridge.rotation.z = side * 0.16;
    ridge.scale.set(1.15, 1, 1.3);
    group.add(ridge);
  }

  return {
    group,
    dispose() {
      group.traverse((o) => {
        o.geometry?.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => { m.map?.dispose(); m.dispose(); });
        else if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
      });
    },
  };
}
