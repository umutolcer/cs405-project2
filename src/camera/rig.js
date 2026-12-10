import * as THREE from 'three/webgpu';
import { BezierFollower, Transition } from '../math/bezier.js';
import {
  CHASE_OFFSET, CHASE_LOOK_AHEAD, CHASE_POSITION_TIME, CHASE_LOOK_TIME,
  COCKPIT_POSITION, COCKPIT_LOOK, VIEW_SWITCH_TIME,
} from '../config.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// The game camera. Two views:
//   chase    position and look-at point trail the ship along cubic Beziers (BezierFollower)
//   cockpit  the camera is fixed to the ship
// Switching between them (key C) is animated along a cubic Bezier that is defined in the
// ship's local frame, so the end point of the curve moves with the ship while the camera flies.
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.position = new BezierFollower([0, 0, 0], [0, 0, 0], CHASE_POSITION_TIME);
    this.target = new BezierFollower([0, 0, 0], [0, 0, 0], CHASE_LOOK_TIME);
    this.look = new THREE.Vector3();
    this.view = 'chase'; // 'chase' | 'cockpit'
    this.transition = null; // { to, position, look } while the view is switching
    this.tmp = new THREE.Vector3();
    this.tmpQ = new THREE.Quaternion();
  }

  get viewName() {
    if (this.transition) return 'switching view';
    return this.view === 'chase' ? 'chase view' : 'cockpit view';
  }

  // place the camera right behind the ship (start of a run, restart)
  snap(shipPosition, velocity) {
    const p = shipPosition.toArray();
    this.view = 'chase';
    this.transition = null;
    this.position.reset(add(p, CHASE_OFFSET), velocity.toArray());
    this.target.reset(add(p, CHASE_LOOK_AHEAD), velocity.toArray());
    this.apply();
  }

  // Start the animated switch to the other view. Both curves are built in ship space.
  switchView(ship, flight) {
    if (this.transition) return;
    const root = ship.root;
    root.updateWorldMatrix(true, false);
    const to = this.view === 'chase' ? 'cockpit' : 'chase';
    const toLocal = (arr) => root.worldToLocal(this.tmp.fromArray(arr)).toArray();

    // where the camera and its look-at point are now, in the ship frame
    const fromPos = toLocal(this.camera.position.toArray());
    const fromLook = toLocal(this.look.toArray());
    // camera velocity relative to the ship, turned into the ship frame (so the curve starts C1)
    const rel = new THREE.Vector3(...this.position.velocity).sub(flight.velocity);
    rel.applyQuaternion(this.tmpQ.copy(root.quaternion).invert());

    const goalPos = to === 'cockpit' ? COCKPIT_POSITION : CHASE_OFFSET;
    const goalLook = to === 'cockpit' ? COCKPIT_LOOK : CHASE_LOOK_AHEAD;
    this.transition = {
      to,
      position: new Transition(fromPos, goalPos, { duration: VIEW_SWITCH_TIME, startVelocity: rel.toArray() }),
      look: new Transition(fromLook, goalLook, { duration: VIEW_SWITCH_TIME }),
    };
  }

  update(dt, ship, flight) {
    const root = ship.root;
    const p = flight.position.toArray();
    const v = flight.velocity.toArray();

    if (this.transition) {
      root.updateWorldMatrix(true, false);
      const tr = this.transition;
      const local = tr.position.update(dt);
      const lookLocal = tr.look.update(dt);
      this.camera.position.copy(root.localToWorld(this.tmp.fromArray(local)));
      this.look.copy(root.localToWorld(this.tmp.fromArray(lookLocal)));
      this.camera.lookAt(this.look);
      // keep the followers in step with the ship, so the chase view starts without a jump
      this.position.reset(this.camera.position.toArray(), v);
      this.target.reset(this.look.toArray(), v);
      if (tr.position.done) { this.view = tr.to; this.transition = null; }
      return;
    }

    if (this.view === 'cockpit') {
      root.updateWorldMatrix(true, false);
      this.camera.position.copy(root.localToWorld(this.tmp.fromArray(COCKPIT_POSITION)));
      this.look.copy(root.localToWorld(this.tmp.fromArray(COCKPIT_LOOK)));
      this.camera.lookAt(this.look);
      this.position.reset(this.camera.position.toArray(), v);
      this.target.reset(this.look.toArray(), v);
      return;
    }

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
