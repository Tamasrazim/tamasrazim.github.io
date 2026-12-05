import * as THREE from 'three';

export function createCamera(aspect) {
  const camera = new THREE.PerspectiveCamera(42, aspect, 0.06, 15000);
  camera.position.set(0.15, 1.15, 19.6);
  return camera;
}
