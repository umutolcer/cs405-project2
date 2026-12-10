import * as THREE from 'three/webgpu';
import { Transition } from '../math/bezier.js';
import { GOD_SPEED, GOD_RETURN_TIME } from '../config.js';

// Free camera for looking around the scene while the game is paused.
// Mouse drag looks around, W A S D move, Q / E go down / up, Shift is faster.
// All of it is written here (no OrbitControls / FlyControls).
export class GodCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0;
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.back = null; // the flight back to the game camera
  }

  // start from the pose of the game camera
  enter() {
    this.euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.yaw = this.euler.y;
    this.pitch = this.euler.x;
    this.back = null;
  }

  update(dt, input) {
    this.yaw -= input.mouse.dx * 0.0035;
    this.pitch -= input.mouse.dy * 0.0035;
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch));
    this.euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this.euler);

    const speed = GOD_SPEED * (input.down('ShiftLeft', 'ShiftRight') ? 4 : 1) * dt;
    this.forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const c = this.camera.position;
    if (input.down('KeyW')) c.addScaledVector(this.forward, speed);
    if (input.down('KeyS')) c.addScaledVector(this.forward, -speed);
    if (input.down('KeyD')) c.addScaledVector(this.right, speed);
    if (input.down('KeyA')) c.addScaledVector(this.right, -speed);
    if (input.down('KeyE')) c.y += speed;
    if (input.down('KeyQ')) c.y -= speed;
  }

  // Fly back to the pose of the game camera along a cubic Bezier (position) while the
  // rotation is blended with the same parameter.
  beginReturn(pose) {
    const from = this.camera.position.toArray();
    const startForward = this.forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    // leave in the direction we are looking at, arrive from the direction of the game camera
    const endForward = new THREE.Vector3(0, 0, -1).applyQuaternion(pose.quaternion);
    const distance = this.camera.position.distanceTo(pose.position);
    this.back = {
      curve: new Transition(from, pose.position.toArray(), {
        duration: GOD_RETURN_TIME,
        startVelocity: startForward.clone().multiplyScalar(distance * 0.5 / GOD_RETURN_TIME).toArray(),
        endVelocity: endForward.multiplyScalar(distance * 0.2 / GOD_RETURN_TIME).toArray(),
      }),
      startQuaternion: this.camera.quaternion.clone(),
      endQuaternion: pose.quaternion.clone(),
    };
  }

  // returns true when the camera has arrived
  updateReturn(dt) {
    const b = this.back;
    const p = b.curve.update(dt);
    this.camera.position.fromArray(p);
    const t = b.curve.t * b.curve.t * (3 - 2 * b.curve.t);
    this.camera.quaternion.slerpQuaternions(b.startQuaternion, b.endQuaternion, t);
    return b.curve.done;
  }
}
