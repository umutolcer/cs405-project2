import * as THREE from 'three/webgpu';
import {
  SPEED_MIN, SPEED_MAX, SPEED_START, SPEED_ACCEL, STEER_SPEED, STEER_SMOOTH, FLY_LIMIT_X, FLY_LIMIT_Y,
} from '../config.js';

// Movement of the ship. It always flies toward -z with a speed between SPEED_MIN and
// SPEED_MAX; the keys only change that speed and steer it sideways / up and down.
// Everything is multiplied by dt, so the game plays the same at 60 and 144 Hz.
export class Flight {
  constructor() {
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.side = new THREE.Vector2(); // sideways and vertical velocity
    this.speed = SPEED_START;
    this.reset();
  }

  reset(z = 0) {
    this.position.set(0, 0, -z);
    this.side.set(0, 0);
    this.speed = SPEED_START;
    this.velocity.set(0, 0, -this.speed);
  }

  update(dt, input) {
    if (input.down('KeyW')) this.speed += SPEED_ACCEL * dt;
    if (input.down('KeyS')) this.speed -= SPEED_ACCEL * dt;
    this.speed = Math.min(SPEED_MAX, Math.max(SPEED_MIN, this.speed));

    const ax = (input.down('ArrowRight', 'KeyD') ? 1 : 0) - (input.down('ArrowLeft', 'KeyA') ? 1 : 0);
    const ay = (input.down('ArrowUp') ? 1 : 0) - (input.down('ArrowDown') ? 1 : 0);
    // exponential smoothing that does not depend on the frame rate
    const k = 1 - Math.exp(-STEER_SMOOTH * dt);
    this.side.x += (ax * STEER_SPEED - this.side.x) * k;
    this.side.y += (ay * STEER_SPEED - this.side.y) * k;

    this.position.x += this.side.x * dt;
    this.position.y += this.side.y * dt;
    this.position.z -= this.speed * dt;
    // at the border of the box the sideways motion stops
    if (Math.abs(this.position.x) > FLY_LIMIT_X) {
      this.position.x = Math.sign(this.position.x) * FLY_LIMIT_X;
      this.side.x = 0;
    }
    if (Math.abs(this.position.y) > FLY_LIMIT_Y) {
      this.position.y = Math.sign(this.position.y) * FLY_LIMIT_Y;
      this.side.y = 0;
    }
    this.velocity.set(this.side.x, this.side.y, -this.speed);
  }

  // -1..1, used to bank the model
  get steerX() { return this.side.x / STEER_SPEED; }

  get steerY() { return this.side.y / STEER_SPEED; }

  // 0 at minimum speed, 1 at maximum speed
  get throttle() { return (this.speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN); }
}
