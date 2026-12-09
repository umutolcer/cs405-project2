import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sphereSphere, segmentSphere } from '../src/math/collision.js';

test('spheres collide when the distance is smaller than the sum of the radii', () => {
  assert.equal(sphereSphere([0, 0, 0], 1, [1.9, 0, 0], 1), true);
  assert.equal(sphereSphere([0, 0, 0], 1, [2.1, 0, 0], 1), false);
  assert.equal(sphereSphere([0, 0, 0], 1, [2, 0, 0], 1), false); // touching is not a hit
});

test('a bolt segment that crosses a sphere is a hit', () => {
  const s = segmentSphere([0, 0, 0], [0, 0, -10], [0, 0, -5], 1);
  assert.ok(s > 0.39 && s < 0.41);
});

test('a fast bolt does not tunnel through a small sphere', () => {
  // the bolt moves 100 units in one frame, the asteroid is only 2 units wide
  const s = segmentSphere([0, 0, 0], [0, 0, -100], [0.5, 0, -50], 1);
  assert.notEqual(s, null);
  // the end point alone would have missed it
  assert.equal(sphereSphere([0, 0, -100], 0.1, [0.5, 0, -50], 1), false);
});

test('misses: wrong side, too short, passing beside', () => {
  assert.equal(segmentSphere([0, 0, 0], [0, 0, -3], [0, 0, -10], 1), null);
  assert.equal(segmentSphere([0, 0, 0], [0, 0, 10], [0, 0, -5], 1), null);
  assert.equal(segmentSphere([0, 0, 0], [0, 0, -20], [3, 0, -10], 1), null);
});

test('a start point inside the sphere counts as an immediate hit', () => {
  assert.equal(segmentSphere([0, 0, -5], [0, 0, -9], [0, 0, -5.5], 1), 0);
});

test('a zero length segment outside the sphere is a miss', () => {
  assert.equal(segmentSphere([0, 0, 0], [0, 0, 0], [5, 0, 0], 1), null);
});
