import * as THREE from 'three/webgpu';

const COUNT = 260;
const BOX_X = 75;
const BOX_Y = 48;
const AHEAD = 280; // dust is created this far in front of the ship
const BEHIND = 25;

// Space dust: small streaks that stand still in the world and rush past the ship.
// They give the feeling of speed (the sky is too far away to show it). One InstancedMesh.
export class Dust {
  constructor(scene) {
    const material = new THREE.MeshBasicNodeMaterial({
      color: 0xa8c8ff, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), material, COUNT);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.positions = Array.from({ length: COUNT }, () => new THREE.Vector3());
    this.matrix = new THREE.Matrix4();
    this.quat = new THREE.Quaternion();
    this.scale = new THREE.Vector3(1, 1, 1);
    this.seeded = false;
  }

  respawn(p, ship, z) {
    p.set(ship.x + (Math.random() * 2 - 1) * BOX_X, ship.y + (Math.random() * 2 - 1) * BOX_Y, z);
  }

  update(shipPosition, speed) {
    if (!this.seeded) {
      this.positions.forEach((p) => this.respawn(p, shipPosition, shipPosition.z - Math.random() * AHEAD + BEHIND));
      this.seeded = true;
    }
    const length = 1.2 + speed * 0.07; // faster ship, longer streaks
    this.scale.set(1, 1, length);
    this.positions.forEach((p, i) => {
      if (p.z > shipPosition.z + BEHIND) this.respawn(p, shipPosition, shipPosition.z - AHEAD - Math.random() * 40);
      this.matrix.compose(p, this.quat, this.scale);
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  reset() { this.seeded = false; }
}
