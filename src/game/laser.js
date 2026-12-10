import * as THREE from 'three/webgpu';
import { positionLocal, vec3, float, mix, pow, saturate } from 'three/tsl';
import { segmentSphere } from '../math/collision.js';
import { LASER_SPEED, LASER_COOLDOWN, LASER_RANGE, LASER_POOL } from '../config.js';

const BOLT_LENGTH = 16;

// The beam of a bolt: bright and white at the head, green and transparent toward the tail.
function beamMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  // after the rotation the head of the cylinder is at local y = -L/2
  const t = saturate(positionLocal.y.div(BOLT_LENGTH).add(0.5));
  m.colorNode = mix(vec3(0.9, 1.0, 0.95), vec3(0.15, 1.0, 0.55), pow(t, 0.6)).mul(1.6);
  m.opacityNode = pow(float(1).sub(t), 1.1);
  return m;
}

export class Laser {
  constructor(scene, textures) {
    this.cooldown = 0;
    this.side = 1; // the guns on the two wings fire in turn
    this.bolts = [];
    const geometry = new THREE.CylinderGeometry(0.13, 0.13, BOLT_LENGTH, 8, 1, true);
    const material = beamMaterial();
    for (let i = 0; i < LASER_POOL; i++) {
      const group = new THREE.Group();
      const beam = new THREE.Mesh(geometry, material);
      beam.rotation.x = Math.PI / 2;
      beam.position.z = BOLT_LENGTH / 2; // the head is at the group origin
      const head = new THREE.Sprite(new THREE.SpriteNodeMaterial({
        map: textures.glow, color: 0x7dffc0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      head.scale.setScalar(2.6);
      group.add(beam, head);
      group.visible = false;
      scene.add(group);
      this.bolts.push({
        group, alive: false, previous: new THREE.Vector3(), velocity: new THREE.Vector3(), travelled: 0,
      });
    }
  }

  reset() {
    this.cooldown = 0;
    for (const b of this.bolts) { b.alive = false; b.group.visible = false; }
  }

  // returns true when a bolt was fired
  tryFire(muzzles, shipVelocity) {
    if (this.cooldown > 0) return false;
    const bolt = this.bolts.find((b) => !b.alive);
    if (!bolt) return false;
    this.cooldown = LASER_COOLDOWN;
    this.side = -this.side;
    bolt.alive = true;
    bolt.travelled = 0;
    bolt.group.position.copy(this.side < 0 ? muzzles.left : muzzles.right);
    bolt.previous.copy(bolt.group.position);
    bolt.velocity.set(shipVelocity.x, shipVelocity.y, shipVelocity.z - LASER_SPEED);
    bolt.group.visible = true;
    return true;
  }

  // Moves the bolts and tests them against the asteroids.
  // A bolt moves a long way in one frame, so the whole segment it travelled is tested
  // (ray / sphere), not only its end point.
  update(dt, asteroids, onHit) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
    for (const bolt of this.bolts) {
      if (!bolt.alive) continue;
      bolt.previous.copy(bolt.group.position);
      bolt.group.position.addScaledVector(bolt.velocity, dt);
      bolt.travelled += bolt.velocity.length() * dt;
      bolt.previous.toArray(a);
      bolt.group.position.toArray(b);

      let bestS = Infinity, bestIndex = -1;
      asteroids.items.forEach((rock, i) => {
        if (!rock.alive) return;
        rock.position.toArray(c);
        const s = segmentSphere(a, b, c, rock.radius + 0.3);
        if (s !== null && s < bestS) { bestS = s; bestIndex = i; }
      });
      if (bestIndex >= 0) {
        const point = bolt.previous.clone().lerp(bolt.group.position, bestS);
        bolt.alive = false;
        bolt.group.visible = false;
        onHit(bestIndex, point);
      } else if (bolt.travelled > LASER_RANGE) {
        bolt.alive = false;
        bolt.group.visible = false;
      }
    }
  }
}
