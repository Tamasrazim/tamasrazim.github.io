import * as THREE from 'three';

const RAIN_COUNT = 240;

/** Lightweight camera-local rain streaks. Positions are time-derived, not accumulated. */
export function createRain(weatherUniforms, windUniforms) {
  const positions = new Float32Array(RAIN_COUNT * 6);
  const anchors = new Float32Array(RAIN_COUNT * 4);
  let seed = 19072026;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < RAIN_COUNT; i++) {
    anchors[i * 4] = (random() - 0.5) * 26;
    anchors[i * 4 + 1] = (random() - 0.5) * 30;
    anchors[i * 4 + 2] = random() * 18;
    anchors[i * 4 + 3] = random() * 18;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: 0xd7e0df,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  const streaks = new THREE.LineSegments(geometry, material);
  streaks.frustumCulled = false;
  streaks.renderOrder = 4;
  streaks.name = 'near-field-drizzle';
  streaks.visible = false;

  return {
    group: streaks,
    update(time, camera) {
      const intensity = weatherUniforms.uPrecipitation.value;
      streaks.visible = intensity > 0.008;
      material.opacity = THREE.MathUtils.clamp(intensity * 0.72, 0, 0.20);
      if (!streaks.visible) return;

      const dir = windUniforms.uWindDir.value;
      const speed = windUniforms.uWindSpeed.value;
      const fallSpeed = 13.5 + intensity * 4.0;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const k = i * 4;
        const phase = (time * fallSpeed + anchors[k + 3]) % 21;
        const drift = phase * (0.035 + speed * 0.025);
        const x = camera.position.x + anchors[k] + dir.x * drift;
        const z = camera.position.z + anchors[k + 1] + dir.y * drift;
        const y = camera.position.y + 10.5 + anchors[k + 2] - phase;
        const o = i * 6;
        positions[o] = x;
        positions[o + 1] = y;
        positions[o + 2] = z;
        positions[o + 3] = x - dir.x * 0.045;
        positions[o + 4] = y - (0.22 + intensity * 0.24);
        positions[o + 5] = z - dir.y * 0.045;
      }
      geometry.attributes.position.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
