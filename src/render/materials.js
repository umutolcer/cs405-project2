import * as THREE from 'three/webgpu';
import { positionLocal, vec3, float, mix, pow, saturate } from 'three/tsl';

// A texture that shares the image of `tex` but has its own repeat, so one picture
// can be tiled differently on the hull, the wings and so on.
export function tiled(tex, rx, ry = rx) {
  const t = tex.clone();
  t.repeat.set(rx, ry);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

// Metal panels of the ship: colour, normal map, roughness (G) / metalness (B) map and
// an emissive map for the lights. Colour and emissive are sRGB, the rest is linear data.
export function hullMaterial(textures, { repeat = 2, tint = 0xffffff } = {}) {
  const m = new THREE.MeshStandardNodeMaterial();
  m.map = tiled(textures.hull_color, repeat);
  m.color = new THREE.Color(tint);
  m.normalMap = tiled(textures.hull_normal, repeat);
  m.normalScale = new THREE.Vector2(1.1, 1.1);
  m.roughnessMap = tiled(textures.hull_orm, repeat);
  m.metalnessMap = m.roughnessMap;
  m.roughness = 1;
  m.metalness = 1;
  m.emissiveMap = tiled(textures.hull_emissive, repeat);
  m.emissive = new THREE.Color(0xffffff);
  m.emissiveIntensity = 1.6;
  m.envMapIntensity = 0.8;
  return m;
}

// Glass of the cockpit: dark, very smooth, so it mirrors the sky from the environment map.
export function glassMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ color: 0x0b1a2e });
  m.roughness = 0.04;
  m.metalness = 1;
  m.envMapIntensity = 1.6;
  return m;
}

// Glowing parts (engine flame, lasers): not lit, added on top of the picture.
export function glowMaterial(color, map = null) {
  return new THREE.MeshBasicNodeMaterial({
    color,
    map,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Engine flame: a cone whose colour goes from white-yellow at the nozzle to orange at the
// tip, and which fades out toward the tip. `length` is the height of the cone geometry.
export function flameMaterial(length) {
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // positionLocal.y runs from -length/2 (base) to +length/2 (tip)
  const t = saturate(positionLocal.y.div(length).add(0.5));
  m.colorNode = mix(vec3(1.0, 0.95, 0.75), vec3(1.0, 0.35, 0.05), pow(t, 0.7));
  m.opacityNode = pow(float(1).sub(t), 1.4).mul(0.9);
  return m;
}
