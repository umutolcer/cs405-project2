import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bernstein, cubic, cubicDerivative, deCasteljau, PiecewiseBezier, BezierFollower, Transition,
} from '../src/math/bezier.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const closeArr = (a, b, eps = 1e-9) => a.forEach((v, i) => close(v, b[i], eps));

const P = [[0, 0, 0], [1, 3, 0], [4, 3, 1], [5, 0, 2]];

test('Bernstein basis sums to one and is zero/one at the ends', () => {
  for (const t of [0, 0.2, 0.5, 0.9, 1]) close(bernstein(t).reduce((s, x) => s + x, 0), 1);
  assert.deepEqual(bernstein(0), [1, 0, 0, 0]);
  assert.deepEqual(bernstein(1), [0, 0, 0, 1]);
});

test('curve starts at P0 and ends at P3', () => {
  closeArr(cubic(...P, 0), P[0]);
  closeArr(cubic(...P, 1), P[3]);
});

test('de Casteljau gives the same point as the Bernstein form', () => {
  for (const t of [0, 0.13, 0.5, 0.77, 1]) {
    closeArr(deCasteljau(P, t).point, cubic(...P, t));
  }
  assert.equal(deCasteljau(P, 0.3).levels.length, 4);
});

test('derivative is 3(P1-P0) at t=0 and 3(P3-P2) at t=1 and matches finite differences', () => {
  closeArr(cubicDerivative(...P, 0), [3, 9, 0]);
  closeArr(cubicDerivative(...P, 1), [3, -9, 3]);
  const h = 1e-6, t = 0.4;
  const a = cubic(...P, t - h), b = cubic(...P, t + h);
  closeArr(cubicDerivative(...P, t), a.map((v, i) => (b[i] - v) / (2 * h)), 1e-5);
});

test('piecewise path passes through its knots and is C1 at the joints', () => {
  const knots = [[0, 0, 0], [10, 5, 0], [20, 0, 5], [30, 8, 5]];
  const path = new PiecewiseBezier(knots);
  assert.equal(path.count, 3);
  closeArr(path.point(0), knots[0]);
  closeArr(path.point(1), knots[3]);
  closeArr(path.point(1 / 3), knots[1]);
  for (let i = 0; i < path.count - 1; i++) {
    const left = cubicDerivative(...path.segments[i], 1);
    const right = cubicDerivative(...path.segments[i + 1], 0);
    closeArr(left, right);
  }
});

test('follower keeps position and velocity continuous when a segment ends', () => {
  const f = new BezierFollower([0, 0, 0], [0, 0, 0], 0.4);
  let prev = f.position.slice(), prevVel = f.velocity.slice();
  const dt = 1 / 120;
  for (let step = 0; step < 600; step++) {
    const time = step * dt;
    // target moves in a curve so the follower has to turn
    const target = [20 * Math.sin(time), 5, -30 * time];
    const vel = [20 * Math.cos(time), 0, -30];
    f.update(dt, target, vel);
    const jump = Math.hypot(...f.position.map((v, i) => v - prev[i]));
    const speedJump = Math.hypot(...f.velocity.map((v, i) => v - prevVel[i]));
    assert.ok(jump < 0.6, `position jumped by ${jump} at step ${step}`);
    assert.ok(speedJump < 4, `velocity jumped by ${speedJump} at step ${step}`);
    prev = f.position.slice();
    prevVel = f.velocity.slice();
  }
});

test('follower converges onto a target that moves at constant speed', () => {
  const f = new BezierFollower([0, 0, 50], [0, 0, 0], 0.5);
  const dt = 1 / 60;
  let target = [0, 0, 0];
  for (let i = 0; i < 600; i++) {
    target = [0, 0, -40 * (i * dt)];
    f.update(dt, target, [0, 0, -40]);
  }
  closeArr(f.position, target, 0.5);
});

test('follower does not depend on the frame rate', () => {
  const run = (hz) => {
    const f = new BezierFollower([0, 0, 0], [0, 0, 0], 0.5);
    for (let i = 0; i < hz * 3; i++) {
      const time = i / hz;
      f.update(1 / hz, [10 * Math.sin(time), 0, -20 * time], [10 * Math.cos(time), 0, -20]);
    }
    return f.position;
  };
  closeArr(run(60), run(144), 0.5);
});

test('transition reaches its end point after the duration and can be retargeted', () => {
  const tr = new Transition([0, 0, 0], [10, 0, 0], { duration: 2 });
  tr.update(1);
  assert.equal(tr.done, false);
  tr.retarget([20, 0, 0]);
  const p = tr.update(1);
  assert.equal(tr.done, true);
  closeArr(p, [20, 0, 0]);
});

test('transition starts with the given velocity (P1 = P0 + v T / 3)', () => {
  const tr = new Transition([0, 0, 0], [0, 0, -30], { duration: 1.5, startVelocity: [0, 0, -12] });
  closeArr(tr.p[1], [0, 0, -6]);
  const h = 1e-6;
  const a = tr.update(h); // t grows by h / duration
  assert.ok(Math.abs(a[2] / h - -12) < 1e-3);
});
