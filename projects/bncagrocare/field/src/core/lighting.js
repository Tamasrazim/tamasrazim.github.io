import * as THREE from 'three';

/** Sun direction from azimuth (deg, 0 = straight ahead / -Z, negative = to the left) and elevation (deg). */
export function sunDirection(azDeg, elDeg) {
  const az = THREE.MathUtils.degToRad(azDeg), el = THREE.MathUtils.degToRad(elDeg);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

function buildEnvironment(renderer, sunDir) {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uSun: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun;
      void main(){
        vec3 d = normalize(vD);
        vec3 zenith = vec3(0.10, 0.24, 0.62), horizon = vec3(0.62, 0.72, 0.84), ground = vec3(0.22, 0.20, 0.09);
        vec3 sky = mix(horizon, zenith, pow(clamp(d.y, 0.0, 1.0), 0.45));
        vec3 col = d.y >= 0.0 ? sky : mix(horizon * 0.5, ground, smoothstep(0.0, 0.5, -d.y));
        col += vec3(1.0, 0.82, 0.55) * 0.35 * pow(max(dot(d, uSun), 0.0), 6.0);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.03);
  pm.dispose(); mat.dispose(); scene.children[0].geometry.dispose();
  return rt;
}

/** Sun (soft shadows that follow the camera), sky/ground fill and image based ambient light. */
export function createLighting(scene, renderer, quality, windUniforms, sunDir) {
  const sunColor = new THREE.Color(1.0, 0.9, 0.74);
  const sun = new THREE.DirectionalLight(sunColor, 4.4);
  sun.name = 'sun';
  const size = quality.shadowSize;
  sun.castShadow = size > 0;
  const R = 36;
  if (size > 0) {
    sun.shadow.mapSize.set(size, size);
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 220 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.5;
  }
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.7, 1.0), new THREE.Color(0.42, 0.36, 0.17), 0.30);
  scene.add(hemi);

  const rt = buildEnvironment(renderer, sunDir);
  scene.environment = rt.texture;
  scene.environmentIntensity = 0.32;

  windUniforms.uSunColor.value.copy(sunColor).multiplyScalar(1.0);
  const fwd = new THREE.Vector3(), focus = new THREE.Vector3(), tmp = new THREE.Vector3();
  return {
    sun, hemi, sunColor,
    update(camera) {
      camera.getWorldDirection(fwd);
      focus.copy(camera.position).addScaledVector(fwd, 16);
      focus.x = Math.round(focus.x * 2) / 2; focus.z = Math.round(focus.z * 2) / 2; focus.y = 0.5;
      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(sunDir, 110);
      sun.target.updateMatrixWorld();
      // sun direction in view space for the translucency term
      tmp.copy(sunDir).transformDirection(camera.matrixWorldInverse);
      windUniforms.uSunDirView.value.copy(tmp);
    },
    dispose() { rt.dispose(); sun.shadow.map?.dispose(); },
  };
}
