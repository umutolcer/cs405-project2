import * as THREE from 'three/webgpu';
import { texture, uv, vec2, instancedBufferAttribute, normalMap, float } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ASTEROID_COUNT, ASTEROID_FIRST_Z, ASTEROID_LAST_Z, ASTEROID_MIN_RADIUS, ASTEROID_MAX_RADIUS,
  FLY_LIMIT_X, FLY_LIMIT_Y,
} from '../config.js';

// small seeded random generator, so every run has the same asteroid field
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// cheap smooth noise from a hash of the position, used to dent the sphere
function hash(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(fx), v = s(fy), w = s(fz);
  const l = (a, b, t) => a + (b - a) * t;
  const h = (dx, dy, dz) => hash(ix + dx, iy + dy, iz + dz);
  return l(
    l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v),
    l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v),
    w);
}

// A lumpy rock: an icosphere whose vertices are pushed in and out by noise.
function createRockGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const big = noise3(v.x * 1.6 + 7, v.y * 1.6, v.z * 1.6);
    const small = noise3(v.x * 5 + 3, v.y * 5, v.z * 5);
    const r = 0.78 + 0.34 * big + 0.1 * small;
    pos.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  // the normals must be computed again after the vertices moved
  geo.deleteAttribute('normal');
  const merged = mergeVertices(geo);
  merged.computeVertexNormals();
  return merged;
}

export class Asteroids {
  constructor(textures, seed = 405) {
    this.seed = seed;
    this.geometry = createRockGeometry();

    // one extra number per instance (tint colour and a texture offset). The shader reads
    // it as an instanced attribute, so no two asteroids look the same.
    this.variation = new THREE.InstancedBufferAttribute(new Float32Array(ASTEROID_COUNT * 4), 4);
    const variation = instancedBufferAttribute(this.variation);
    const uvNode = uv().mul(vec2(2.0, 1.0)).add(vec2(variation.w, variation.w.mul(0.61)));

    const material = new THREE.MeshStandardNodeMaterial();
    material.colorNode = texture(textures.asteroid_color, uvNode).rgb.mul(variation.xyz);
    // crater normal map, sampled with the same uv (tangent space)
    material.normalNode = normalMap(texture(textures.asteroid_normal, uvNode), float(1.6));
    material.roughness = 0.92;
    material.metalness = 0.04;

    this.mesh = new THREE.InstancedMesh(this.geometry, material, ASTEROID_COUNT);
    this.mesh.frustumCulled = false; // instances are spread over kilometers
    this.items = [];
    this.scratch = new THREE.Matrix4();
    this.reset();
  }

  reset() {
    const rand = rng(this.seed);
    this.items = [];
    for (let i = 0; i < ASTEROID_COUNT; i++) {
      // spread along the route, a bit random so they do not stand in a line
      const z = -(ASTEROID_FIRST_Z + ((i + rand() * 0.9) / ASTEROID_COUNT) * (ASTEROID_LAST_Z - ASTEROID_FIRST_Z));
      // most of them near the middle of the corridor, where the ship flies by default
      const spread = rand() < 0.65 ? 0.45 : 1.0;
      const x = (rand() * 2 - 1) * FLY_LIMIT_X * spread * 1.1;
      const y = (rand() * 2 - 1) * FLY_LIMIT_Y * spread * 1.1;
      const size = ASTEROID_MIN_RADIUS + Math.pow(rand(), 1.8) * (ASTEROID_MAX_RADIUS - ASTEROID_MIN_RADIUS);
      const stretch = new THREE.Vector3(0.75 + rand() * 0.5, 0.75 + rand() * 0.5, 0.75 + rand() * 0.5);
      const drifting = rand() < 0.45;
      this.items.push({
        position: new THREE.Vector3(x, y, z),
        // drifting ones move sideways / toward the ship by a few meters per second
        drift: drifting
          ? new THREE.Vector3((rand() * 2 - 1) * 9, (rand() * 2 - 1) * 6, (rand() * 2 - 1) * 8)
          : new THREE.Vector3(),
        quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)),
        spinAxis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
        spinSpeed: 0.15 + rand() * 0.9,
        scale: stretch.multiplyScalar(size),
        radius: size * 0.95, // sphere used for collisions
        alive: true,
      });
      const warm = 0.8 + rand() * 0.35;
      this.variation.setXYZW(i, warm, 0.85 + rand() * 0.25, 0.8 + rand() * 0.3, rand() * 10);
    }
    this.variation.needsUpdate = true;
    this.writeMatrices();
  }

  get aliveCount() { return this.items.reduce((n, a) => n + (a.alive ? 1 : 0), 0); }

  update(dt) {
    const q = new THREE.Quaternion();
    for (const a of this.items) {
      if (!a.alive) continue;
      a.position.addScaledVector(a.drift, dt);
      q.setFromAxisAngle(a.spinAxis, a.spinSpeed * dt);
      a.quaternion.premultiply(q);
    }
    this.writeMatrices();
  }

  writeMatrices() {
    const zero = new THREE.Vector3(0, 0, 0);
    this.items.forEach((a, i) => {
      this.scratch.compose(a.position, a.quaternion, a.alive ? a.scale : zero);
      this.mesh.setMatrixAt(i, this.scratch);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  destroy(i) {
    this.items[i].alive = false;
  }
}
