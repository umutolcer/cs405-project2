// Cubic Bezier curves written by hand (no THREE.Curve classes).
// Points are plain arrays [x, y, z] so the code can be unit tested without Three.js.

const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, s) => a.map((v) => v * s);

// Bernstein basis of degree 3: B0..B3
export function bernstein(t) {
  const s = 1 - t;
  return [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
}

// B(t) = sum Bi(t) * Pi
export function cubic(p0, p1, p2, p3, t) {
  const b = bernstein(t);
  return p0.map((_, k) => b[0] * p0[k] + b[1] * p1[k] + b[2] * p2[k] + b[3] * p3[k]);
}

// B'(t) = 3 [ (1-t)^2 (P1-P0) + 2 (1-t) t (P2-P1) + t^2 (P3-P2) ]
export function cubicDerivative(p0, p1, p2, p3, t) {
  const s = 1 - t;
  return p0.map((_, k) => 3 * (
    s * s * (p1[k] - p0[k]) +
    2 * s * t * (p2[k] - p1[k]) +
    t * t * (p3[k] - p2[k])));
}

// de Casteljau: repeated linear interpolation. Works for any number of points.
// levels[0] are the control points, the last level holds the curve point.
export function deCasteljau(points, t) {
  const levels = [points.map((p) => [...p])];
  while (levels[levels.length - 1].length > 1) {
    const prev = levels[levels.length - 1];
    const next = [];
    for (let i = 0; i < prev.length - 1; i++) {
      next.push(prev[i].map((v, k) => (1 - t) * v + t * prev[i + 1][k]));
    }
    levels.push(next);
  }
  return { point: levels[levels.length - 1][0], levels };
}

// Piecewise cubic Bezier through knots. The handles come from the tangent at
// each knot, T_i = (K_{i+1} - K_{i-1}) / 2, so the tangent is the same on both
// sides of a joint:  P2 of segment i = K_{i+1} - T_{i+1}/3  and
// P1 of segment i+1 = K_{i+1} + T_{i+1}/3  ->  C1 continuity.
export class PiecewiseBezier {
  constructor(knots) {
    if (knots.length < 2) throw new Error('need at least two knots');
    this.knots = knots;
    const n = knots.length;
    this.tangents = knots.map((k, i) => {
      const prev = knots[Math.max(0, i - 1)];
      const next = knots[Math.min(n - 1, i + 1)];
      return scale(sub(next, prev), i === 0 || i === n - 1 ? 1 : 0.5);
    });
    this.segments = [];
    for (let i = 0; i < n - 1; i++) {
      this.segments.push([
        knots[i],
        add(knots[i], scale(this.tangents[i], 1 / 3)),
        sub(knots[i + 1], scale(this.tangents[i + 1], 1 / 3)),
        knots[i + 1],
      ]);
    }
  }

  get count() { return this.segments.length; }

  // u in [0, 1] over the whole path, each segment gets the same share
  locate(u) {
    const x = Math.min(1, Math.max(0, u)) * this.count;
    const i = Math.min(this.count - 1, Math.floor(x));
    return { i, t: x - i };
  }

  point(u) {
    const { i, t } = this.locate(u);
    return cubic(...this.segments[i], t);
  }

  // derivative with respect to u (the segment count is the chain-rule factor)
  derivative(u) {
    const { i, t } = this.locate(u);
    return scale(cubicDerivative(...this.segments[i], t), this.count);
  }
}

// A camera (or any point) that trails a moving target along cubic Beziers.
// Every segment lasts `duration` seconds and t advances by dt / duration.
// When one segment ends, the next one starts at the current position with
//   P1 = P0 + v * T / 3
// where v is the current velocity, so the motion stays C1 and does not jerk.
// The new segment ends at the predicted target position, with P2 = P3 - vt * T / 3.
export class BezierFollower {
  constructor(position, velocity = [0, 0, 0], duration = 0.5) {
    this.duration = duration;
    this.position = [...position];
    this.velocity = [...velocity];
    this.t = 0;
    this.segment = null;
  }

  // jump to a new place (used after a restart or when a view is attached to the ship)
  reset(position, velocity = [0, 0, 0]) {
    this.position = [...position];
    this.velocity = [...velocity];
    this.segment = null;
    this.t = 0;
  }

  build(targetPosition, targetVelocity) {
    const T = this.duration;
    const p0 = this.position;
    const p3 = add(targetPosition, scale(targetVelocity, T));
    this.segment = [
      p0,
      add(p0, scale(this.velocity, T / 3)),
      sub(p3, scale(targetVelocity, T / 3)),
      p3,
    ];
    this.t = 0;
  }

  update(dt, targetPosition, targetVelocity = [0, 0, 0]) {
    if (dt <= 0) return this.position;
    if (!this.segment) this.build(targetPosition, targetVelocity);
    let remaining = dt;
    // a long frame may cross several segment ends
    for (let guard = 0; guard < 8 && remaining > 0; guard++) {
      const left = (1 - this.t) * this.duration;
      const step = Math.min(left, remaining);
      this.t += step / this.duration;
      remaining -= step;
      if (this.t >= 1 - 1e-9) {
        this.position = cubic(...this.segment, 1);
        this.velocity = scale(cubicDerivative(...this.segment, 1), 1 / this.duration);
        this.build(targetPosition, targetVelocity);
      } else {
        this.position = cubic(...this.segment, this.t);
        this.velocity = scale(cubicDerivative(...this.segment, this.t), 1 / this.duration);
      }
    }
    return this.position;
  }
}

// One-shot transition curve between two points that carries a start velocity.
// Used for the view switch and for the flight back from God mode.
export class Transition {
  constructor(from, to, { duration = 1, startVelocity = [0, 0, 0], endVelocity = [0, 0, 0] } = {}) {
    this.duration = duration;
    this.t = 0;
    this.p = [
      from,
      add(from, scale(startVelocity, duration / 3)),
      sub(to, scale(endVelocity, duration / 3)),
      to,
    ];
  }

  get done() { return this.t >= 1; }

  update(dt) {
    this.t = Math.min(1, this.t + dt / this.duration);
    return cubic(...this.p, this.t);
  }

  // change the end point while the transition is running (the end moves with the ship)
  retarget(to, endVelocity = [0, 0, 0]) {
    this.p[3] = to;
    this.p[2] = sub(to, scale(endVelocity, this.duration / 3));
  }
}
