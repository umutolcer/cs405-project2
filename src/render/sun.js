import * as THREE from 'three/webgpu';
import { SUN_DIRECTION } from '../config.js';

// The star: a directional light plus a bright sprite far away in the same direction.
export function createSun(textures) {
  const dir = new THREE.Vector3(...SUN_DIRECTION).normalize();

  const light = new THREE.DirectionalLight(0xfff0dc, 3.4);
  light.position.copy(dir).multiplyScalar(1000);

  const ambient = new THREE.AmbientLight(0x4a5a8a, 0.35);

  const sprite = new THREE.Sprite(new THREE.SpriteNodeMaterial({
    map: textures.glow,
    color: 0xffe2a8,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  sprite.scale.setScalar(3200);
  sprite.renderOrder = -90;

  return {
    direction: dir,
    light,
    ambient,
    sprite,
    // the sun sprite is placed on a sphere around the camera, like the sky
    update(camera) {
      sprite.position.copy(camera.position).addScaledVector(dir, 15000);
    },
  };
}
