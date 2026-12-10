import { PiecewiseBezier } from '../math/bezier.js';
import { INTRO_DURATION, INTRO_CAMERA_KNOTS, INTRO_LOOK_KNOTS } from '../config.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// The fly-in before a run: the camera follows a piecewise cubic Bezier (C1 at the joints, see
// PiecewiseBezier) and ends behind the ship; the point it looks at follows a second path.
export class IntroPath {
  constructor(shipPosition) {
    const origin = shipPosition.toArray();
    this.position = new PiecewiseBezier(INTRO_CAMERA_KNOTS.map((k) => add(k, origin)));
    this.look = new PiecewiseBezier(INTRO_LOOK_KNOTS.map((k) => add(k, origin)));
    this.t = 0; // 0..1, advances by dt / duration
  }

  get done() { return this.t >= 1; }

  skip() { this.t = 1; }

  // slow at the beginning and at the end, quicker in the middle
  get u() { return this.t * this.t * (3 - 2 * this.t); }

  update(dt) {
    this.t = Math.min(1, this.t + dt / INTRO_DURATION);
    return { position: this.position.point(this.u), look: this.look.point(this.u) };
  }
}
