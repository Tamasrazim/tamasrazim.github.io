import * as THREE from 'three';

/** Aerial perspective: exponential fog plus a horizon haze band that dissolves the end of the world into the sky. */
export function createAtmosphere(scene, hazeColor, density = 0.00135) {
  const color = new THREE.Color(hazeColor);
  scene.fog = new THREE.FogExp2(color, density);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: { uColor: { value: color.clone() } },
    vertexShader: 'varying float vY; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vY = wp.y; gl_Position = projectionMatrix*viewMatrix*wp; }',
    fragmentShader: `uniform vec3 uColor; varying float vY;
      void main(){
        float a = pow(1.0 - smoothstep(-40.0, 900.0, vY), 1.8) * 0.92;
        gl_FragColor = vec4(uColor, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(7600, 7600, 1500, 64, 1, true), mat);
  mesh.renderOrder = 10; mesh.frustumCulled = false; mesh.name = 'horizon-haze';
  return {
    mesh, fogColor: color,
    follow: (camera) => { mesh.position.set(camera.position.x, 300, camera.position.z); },
    dispose: () => { mesh.geometry.dispose(); mat.dispose(); },
  };
}
