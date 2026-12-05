import * as THREE from 'three';

export function createAtmosphere(scene, hazeColor, density = 0.00135, weatherUniforms = null) {
  const color = new THREE.Color(hazeColor);
  const fog = new THREE.FogExp2(color, density);
  scene.fog = fog;
  const uniforms = {
    uColor: { value: color.clone() },
    uHumidity: weatherUniforms ? weatherUniforms.uHumidity : { value: 0.5 },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
    uniforms,
    vertexShader: 'varying float vY; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vY = wp.y; gl_Position = projectionMatrix*viewMatrix*wp; }',
    fragmentShader: \`uniform vec3 uColor; uniform float uHumidity; varying float vY;
      void main(){
        float a = pow(1.0 - smoothstep(-40.0, 900.0, vY), 1.8) * (0.72 + 0.20 * uHumidity);
        gl_FragColor = vec4(uColor, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }\`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(7600, 7600, 1500, 64, 1, true), mat);
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  mesh.name = 'horizon-haze';

  return {
    mesh,
    fogColor: color,
    update() {
      const humidity = uniforms.uHumidity.value;
      const cloudCover = weatherUniforms ? weatherUniforms.uCloudCover.value : 0.4;
      fog.density = density * (0.92 + humidity * 0.30 + cloudCover * 0.08);
    },
    follow: (camera) => { mesh.position.set(camera.position.x, 300, camera.position.z); },
    dispose: () => { mesh.geometry.dispose(); mat.dispose(); },
  };
}
