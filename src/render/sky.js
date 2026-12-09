import * as THREE from 'three/webgpu';
import { texture } from 'three/tsl';
import { SKY_RADIUS } from '../config.js';

// The sky is a big sphere seen from the inside. It is moved to the camera position
// every frame (see update) so the stars never get closer, and it does not write depth.
export function createSky(textures) {
  const material = new THREE.MeshBasicNodeMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
  material.colorNode = texture(textures.sky);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 64, 32), material);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(camera) { mesh.position.copy(camera.position); },
  };
}
