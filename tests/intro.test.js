import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IntroPath } from '../src/camera/intro.js';
import { cubicDerivative } from '../src/math/bezier.js';
import { CHASE_OFFSET, CHASE_LOOK_AHEAD, INTRO_DURATION } from '../src/config.js';

const ship = { toArray: () => [10, -4, -200] };
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('the intro ends right behind the ship, looking where the chase camera looks', () => {
  const intro = new IntroPath(ship);
  intro.update(INTRO_DURATION + 1);
  assert.equal(intro.done, true);
  const { position, look } = intro.update(0);
  position.forEach((v, i) => close(v, [10, -4, -200][i] + CHASE_OFFSET[i]));
  look.forEach((v, i) => close(v, [10, -4, -200][i] + CHASE_LOOK_AHEAD[i]));
});

test('the camera path is C1: the tangent is the same on both sides of every joint', () => {
  const path = new IntroPath(ship).position;
  for (let i = 0; i < path.count - 1; i++) {
    const left = cubicDerivative(...path.segments[i], 1);
    const right = cubicDerivative(...path.segments[i + 1], 0);
    left.forEach((v, k) => close(v, right[k]));
  }
});

test('the intro parameter advances with dt / duration and can be skipped', () => {
  const intro = new IntroPath(ship);
  intro.update(INTRO_DURATION / 2);
  close(intro.t, 0.5);
  close(intro.u, 0.5); // the ease curve is symmetric
  intro.skip();
  assert.equal(intro.done, true);
});
