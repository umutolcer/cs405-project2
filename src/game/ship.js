import * as THREE from 'three/webgpu';
import { hullMaterial, glassMaterial, flameMaterial } from '../render/materials.js';

// The ship is a scene graph. Depth of the tree:
//
//   root                         (position and small tilt, moved by the game)
//   └─ hull                      (banks left/right when steering)
//      ├─ cockpit                (glass)
//      ├─ fin
//      ├─ wingL / wingR          (flap a little, follow the steering)
//      │  └─ engine              (spins its ring)
//      │     └─ flame            (flickers)
//      │        └─ glow          (sprite at the nozzle)
//      └─ nose light
//
// The nose points to -z, the engines are at the back (+z).
export function createShip(textures) {
  const root = new THREE.Group();
  root.name = 'ship';

  const metal = hullMaterial(textures, { repeat: 2 });
  const darkMetal = hullMaterial(textures, { repeat: 3, tint: 0x8a93a3 });
  darkMetal.emissiveIntensity = 0.2; // the nose cone and the pods have no window lights

  const hull = new THREE.Group();
  hull.name = 'hull';
  root.add(hull);

  // body: a capsule lying along z
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 3.4, 12, 24), metal);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1, 1, 0.75); // flatter from top to bottom after the rotation
  hull.add(body);

  // sharper nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.7, 24, 1, true), darkMetal);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.55;
  hull.add(nose);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), glassMaterial());
  cockpit.name = 'cockpit';
  cockpit.scale.set(0.85, 0.7, 1.7);
  cockpit.position.set(0, 0.42, -0.9);
  hull.add(cockpit);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 1.3), darkMetal);
  fin.position.set(0, 0.85, 1.6);
  fin.rotation.x = 0.35;
  hull.add(fin);

  const wings = [];
  const engines = [];
  const flames = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 1.9), metal);
    wing.name = side < 0 ? 'wingL' : 'wingR';
    wing.position.set(side * 2.0, -0.12, 0.7);
    wing.rotation.y = side * 0.18; // swept back a little
    hull.add(wing);

    const engine = new THREE.Group();
    engine.name = 'engine';
    engine.position.set(side * 0.9, 0, 1.0);
    wing.add(engine);

    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 1.9, 20), darkMetal);
    pod.rotation.x = Math.PI / 2;
    engine.add(pod);

    // a ring around the pod that spins (the animated part of the engine)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 10, 28), metal);
    ring.position.z = 0.75;
    engine.add(ring);

    const flame = new THREE.Group();
    flame.name = 'flame';
    flame.position.z = 0.95;
    engine.add(flame);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.4, 20, 1, true), flameMaterial(2.4));
    cone.rotation.x = Math.PI / 2; // tip pointing backwards (+z), the wide end sits at the nozzle
    cone.position.z = 1.2;
    flame.add(cone);
    const glow = new THREE.Sprite(new THREE.SpriteNodeMaterial({
      map: textures.glow, color: 0xffb060, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.scale.setScalar(2.2);
    glow.name = 'glow';
    flame.add(glow);

    wings.push(wing);
    engines.push({ group: engine, ring });
    flames.push(flame);
  }

  const noseLight = new THREE.Sprite(new THREE.SpriteNodeMaterial({
    map: textures.glow, color: 0x66ddff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  noseLight.scale.setScalar(0.9);
  noseLight.position.set(0, -0.15, -4.3);
  hull.add(noseLight);

  const baseWing = wings.map((w) => w.rotation.z);

  return {
    root,
    hull,
    wings,
    engines,
    flames,
    cockpit,
    noseLight,
    nozzles: flames, // laser and exhaust particles start here
    radius: 2.0, // bounding sphere used for collisions
    // lean the ship into the turn: bank (roll) and a little yaw and pitch of the whole ship
    lean(dt, steerX, steerY) {
      const k = 1 - Math.exp(-6 * dt);
      hull.rotation.z += (-steerX * 0.55 - hull.rotation.z) * k;
      root.rotation.y += (-steerX * 0.12 - root.rotation.y) * k;
      root.rotation.x += (steerY * 0.1 - root.rotation.x) * k;
    },
    // steer is -1..1 (left..right), power is 0..1 (how much the engines burn)
    update(dt, time, steer = 0, power = 0.6) {
      wings.forEach((wing, i) => {
        const side = i === 0 ? -1 : 1;
        wing.rotation.z = baseWing[i] + side * (0.05 * Math.sin(time * 1.7 + i) + steer * 0.12);
      });
      engines.forEach((e, i) => { e.ring.rotation.z += dt * (4 + 6 * power) * (i === 0 ? 1 : -1); });
      flames.forEach((flame, i) => {
        const flicker = 1 + 0.22 * Math.sin(time * 38 + i * 2) + 0.12 * Math.sin(time * 71 + i);
        flame.scale.set(1, 1, (0.55 + power) * flicker);
        flame.children[1].scale.setScalar(2.0 * (0.6 + power * 0.7) * flicker);
      });
    },
  };
}
