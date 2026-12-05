import * as THREE from 'three';
import { lerp, smoothstep } from '../utils/geometryUtils.js';

/**
 * Cinematic camera: pure function of time (ping-pong along the tram line).
 * Starts low beside the hero plants, drifts forward and rises to reveal the whole field, then eases back.
 */
export class CinematicCamera {
  constructor(camera, duration = 150) {
    this.camera = camera; this.duration = duration;
    this.pos = new THREE.Vector3(); this.target = new THREE.Vector3();
  }
  sample(time) {
    const u = (time % this.duration) / this.duration;
    const s = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);        // 0 -> 1 -> 0
    const e = smoothstep(0, 1, s);
    const z = lerp(19.6, -9, e);
    const y = lerp(1.05, 2.9, Math.pow(e, 1.4)) + 0.035 * Math.sin(time * 0.37) + 0.02 * Math.sin(time * 0.91 + 1);
    const x = 0.15 + 0.55 * Math.sin(u * Math.PI * 2) * e + 0.04 * Math.sin(time * 0.23);
    const yaw = lerp(-0.2, 0.0, e) + 0.05 * Math.sin(time * 0.17) * e;
    const pitch = lerp(-0.075, -0.13, e) + 0.01 * Math.sin(time * 0.29);
    this.pos.set(x, y, z);
    this.target.set(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z - Math.cos(yaw) * Math.cos(pitch));
    return this;
  }
  update(time) {
    this.sample(time);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.target);
  }
}
