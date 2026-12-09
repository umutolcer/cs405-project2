import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Flight } from '../src/game/flight.js';
import { SPEED_MIN, SPEED_MAX } from '../src/config.js';

const fakeInput = (...keys) => ({ down: (...codes) => codes.some((c) => keys.includes(c)) });

test('the ship keeps moving forward and the speed stays between min and max', () => {
  const f = new Flight();
  for (let i = 0; i < 600; i++) f.update(1 / 60, fakeInput('KeyS'));
  assert.equal(f.speed, SPEED_MIN);
  assert.ok(SPEED_MIN > 0);
  for (let i = 0; i < 600; i++) f.update(1 / 60, fakeInput('KeyW'));
  assert.equal(f.speed, SPEED_MAX);
  assert.ok(f.position.z < -100);
});

test('the distance flown does not depend on the frame rate', () => {
  const run = (hz) => {
    const f = new Flight();
    for (let i = 0; i < hz * 3; i++) f.update(1 / hz, fakeInput('ArrowRight'));
    return f.position.toArray();
  };
  const a = run(60), b = run(144);
  assert.ok(Math.abs(a[2] - b[2]) < 1e-6);
  assert.ok(Math.abs(a[0] - b[0]) < 1.0);
});

test('steering moves the ship sideways and stops at the border of the box', () => {
  const f = new Flight();
  for (let i = 0; i < 60 * 10; i++) f.update(1 / 60, fakeInput('ArrowLeft'));
  assert.ok(f.position.x < 0);
  assert.ok(Math.abs(f.position.x) <= 85 + 1e-9);
});
