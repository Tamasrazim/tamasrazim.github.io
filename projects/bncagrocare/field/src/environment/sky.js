import * as THREE from 'three';

/**
 * Custom sky dome: deep blue zenith fading to a luminous horizon, Rayleigh-like gradient and a warm
 * sun halo. Follows the camera so it never intersects scene geometry.
 */
export function createSky(sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform vec3 uSun;
      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 horizon = vec3(0.66, 0.79, 0.94);
        vec3 mid = vec3(0.17, 0.40, 0.84);
        vec3 zenith = vec3(0.045, 0.17, 0.55);
        vec3 col = mix(horizon, mid, pow(smoothstep(0.0, 0.42, y), 0.75));
        col = mix(col, zenith, smoothstep(0.3, 1.0, y));
        float sd = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.80, 0.55) * (0.30 * pow(sd, 6.0) + 0.9 * pow(sd, 60.0) + 8.0 * pow(sd, 1800.0));
        if (d.y < 0.0) col = horizon * 0.95;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  mesh.scale.setScalar(9000); mesh.renderOrder = -10; mesh.frustumCulled = false; mesh.name = 'sky';
  return { mesh, follow: (camera) => mesh.position.copy(camera.position), dispose: () => { mesh.geometry.dispose(); mat.dispose(); } };
}
