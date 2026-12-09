import * as THREE from 'three/webgpu';
import { BezierFollower } from '../math/bezier.js';
import {
  CHASE_OFFSET, CHASE_LOOK_AHEAD, CHASE_POSITION_TIME, CHASE_LOOK_TIME,
} from '../config.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// The game camera. In the chase view both the camera position and the point it looks at
// are followed along cubic Beziers (math/bezier.js), so they trail the ship smoothly.
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.position = new BezierFollower([0, 0, 0], [0, 0, 0], CHASE_POSITION_TIME);
    this.target = new BezierFollower([0, 0, 0], [0, 0, 0], CHASE_LOOK_TIME);
    this.look = new THREE.Vector3();
  }

  // place the camera right behind the ship (start of a run, restart)
  snap(shipPosition, velocity) {
    const p = shipPosition.toArray();
    this.position.reset(add(p, CHASE_OFFSET), velocity.toArray());
    this.target.reset(add(p, CHASE_LOOK_AHEAD), velocity.toArray());
    this.apply();
  }

  update(dt, shipPosition, velocity) {
    const p = shipPosition.toArray();
    const v = velocity.toArray();
    this.position.update(dt, add(p, CHASE_OFFSET), v);
    this.target.update(dt, add(p, CHASE_LOOK_AHEAD), v);
    this.apply();
  }

  apply() {
    this.camera.position.fromArray(this.position.position);
    this.look.fromArray(this.target.position);
    this.camera.lookAt(this.look);
  }
}
