// Collision tests with bounding spheres. Points are arrays [x, y, z].

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// two spheres collide when |c1 - c2| < r1 + r2 (compared squared, no sqrt)
export function sphereSphere(c1, r1, c2, r2) {
  const d = sub(c1, c2);
  const r = r1 + r2;
  return dot(d, d) < r * r;
}

// Ray / sphere test for the segment a -> b (the way a laser bolt moved in one frame).
// Returns the parameter s in [0, 1] of the first hit, or null.
// Solving |a + s (b - a) - c|^2 = r^2 gives a quadratic in s.
export function segmentSphere(a, b, c, r) {
  const d = sub(b, a);
  const f = sub(a, c);
  const A = dot(d, d);
  const B = 2 * dot(f, d);
  const C = dot(f, f) - r * r;
  if (C <= 0) return 0; // the start point is already inside the sphere
  if (A < 1e-12) return null; // the segment has no length
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const s = (-B - root) / (2 * A); // the nearer intersection
  return s >= 0 && s <= 1 ? s : null;
}
