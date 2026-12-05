import * as THREE from 'three';

export function createSky(sunDir, weatherUniforms) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: sunDir.clone() },
      uCloudCover: weatherUniforms.uCloudCover,
      uSunVisibility: weatherUniforms.uSunVisibility,
      uHumidity: weatherUniforms.uHumidity,
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
    fragmentShader: \`
      varying vec3 vDir;
      uniform vec3 uSun;
      uniform float uCloudCover;
      uniform float uSunVisibility;
      uniform float uHumidity;

      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 horizon = vec3(0.66, 0.79, 0.92);
        vec3 mid = vec3(0.17, 0.40, 0.78);
        vec3 zenith = vec3(0.045, 0.16, 0.48);
        vec3 col = mix(horizon, mid, pow(smoothstep(0.0, 0.42, y), 0.75));
        col = mix(col, zenith, smoothstep(0.3, 1.0, y));

        vec3 overcast = mix(vec3(0.58, 0.65, 0.69), vec3(0.28, 0.36, 0.43), smoothstep(0.0, 1.0, y));
        col = mix(col, overcast, uCloudCover * 0.43);
        float horizonHaze = (1.0 - smoothstep(0.0, 0.48, y)) * uHumidity;
        col = mix(col, vec3(0.70, 0.72, 0.69), horizonHaze * 0.24);

        float sd = max(dot(d, uSun), 0.0);
        float sunGate = uSunVisibility * (1.0 - uCloudCover * 0.32);
        col += vec3(1.0, 0.80, 0.55) *
          (0.22 * pow(sd, 6.0) + 0.72 * pow(sd, 60.0) + 6.5 * pow(sd, 1800.0)) * sunGate;

        if (d.y < 0.0) col = mix(horizon * 0.95, vec3(0.48, 0.50, 0.46), uHumidity * 0.18);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }\`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  mesh.scale.setScalar(9000);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.name = 'sky';
  return {
    mesh,
    follow: (camera) => mesh.position.copy(camera.position),
    dispose: () => { mesh.geometry.dispose(); mat.dispose(); },
  };
}
