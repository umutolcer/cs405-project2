// Generates every texture of the game into public/textures.
// Run with:  npm run textures
// The pictures are made from noise functions, so no outside image is needed
// and there is nothing to license.
import fs from 'node:fs';
import path from 'node:path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';

const OUT = path.join(process.cwd(), 'public', 'textures');
fs.mkdirSync(OUT, { recursive: true });

// ---------- small helpers ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function hash3(x, y, z, seed = 0) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// 3D value noise with smooth interpolation; sampling it on the unit sphere
// gives textures without a seam.
function noise3(x, y, z, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz, seed);
  const x00 = mix(h(0, 0, 0), h(1, 0, 0), u), x10 = mix(h(0, 1, 0), h(1, 1, 0), u);
  const x01 = mix(h(0, 0, 1), h(1, 0, 1), u), x11 = mix(h(0, 1, 1), h(1, 1, 1), u);
  return mix(mix(x00, x10, v), mix(x01, x11, v), w);
}

function fbm3(x, y, z, octaves = 5, seed = 0) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3(x * freq, y * freq, z * freq, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

// 2D value noise that repeats every `period` cells (for tiling textures)
function noise2p(x, y, period, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const wrap = (i) => ((i % period) + period) % period;
  const h = (dx, dy) => hash3(wrap(ix + dx), wrap(iy + dy), 0, seed);
  return mix(mix(h(0, 0), h(1, 0), u), mix(h(0, 1), h(1, 1), u), v);
}

function fbm2p(x, y, period, octaves = 5, seed = 0) {
  let sum = 0, amp = 0.5, norm = 0, p = period, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2p(x * f, y * f, p, seed + o * 31);
    norm += amp;
    amp *= 0.5;
    f *= 2;
    p *= 2;
  }
  return sum / norm;
}

function makeImage(w, h) {
  return { w, h, data: new Uint8Array(w * h * 4) };
}

function setPixel(img, x, y, r, g, b, a = 255) {
  const i = (y * img.w + x) * 4;
  img.data[i] = clamp(r, 0, 255);
  img.data[i + 1] = clamp(g, 0, 255);
  img.data[i + 2] = clamp(b, 0, 255);
  img.data[i + 3] = clamp(a, 0, 255);
}

function savePNG(name, img) {
  const png = new PNG({ width: img.w, height: img.h });
  png.data = Buffer.from(img.data);
  fs.writeFileSync(path.join(OUT, name), PNG.sync.write(png));
  console.log('wrote', name, `${img.w}x${img.h}`);
}

function saveJPG(name, img, quality = 90) {
  const raw = jpeg.encode({ data: Buffer.from(img.data), width: img.w, height: img.h }, quality);
  fs.writeFileSync(path.join(OUT, name), raw.data);
  console.log('wrote', name, `${img.w}x${img.h}`);
}

// direction on the unit sphere for an equirectangular pixel
// (x is the longitude, y the latitude; the same convention as the planet shader)
function sphereDir(i, j, w, h) {
  const lon = ((i + 0.5) / w - 0.5) * Math.PI * 2;
  const lat = (0.5 - (j + 0.5) / h) * Math.PI;
  const c = Math.cos(lat);
  return { x: c * Math.cos(lon), y: Math.sin(lat), z: c * Math.sin(lon), lat, lon };
}

// ---------- planet colour and night lights ----------
function makePlanet() {
  const W = 2048, H = 1024;
  const color = makeImage(W, H);
  const lights = makeImage(W, H);
  const SEA = 0.5;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const p = sphereDir(i, j, W, H);
      // domain warp so the coast lines do not look like plain noise
      const wx = fbm3(p.x * 2 + 5, p.y * 2, p.z * 2, 3, 91) - 0.5;
      const wy = fbm3(p.x * 2, p.y * 2 + 7, p.z * 2, 3, 92) - 0.5;
      const wz = fbm3(p.x * 2, p.y * 2, p.z * 2 + 9, 3, 93) - 0.5;
      const e = fbm3(p.x * 1.7 + wx, p.y * 1.7 + wy, p.z * 1.7 + wz, 6, 5);
      const lat = Math.abs(p.lat) / (Math.PI / 2); // 0 at the equator, 1 at the poles
      const moisture = fbm3(p.x * 3 + 11, p.y * 3, p.z * 3, 4, 33);
      let r, g, b;
      if (e < SEA) {
        const depth = smooth(SEA - 0.28, SEA, e); // 0 deep ... 1 shore
        r = mix(6, 28, depth); g = mix(28, 100, depth); b = mix(80, 150, depth);
      } else {
        const h = smooth(SEA, SEA + 0.22, e);
        const dry = smooth(0.35, 0.7, 1 - moisture) * (1 - lat * 0.6);
        const green = [52, 110, 48], sand = [190, 160, 95], rock = [110, 100, 92];
        r = mix(mix(green[0], sand[0], dry), rock[0], h);
        g = mix(mix(green[1], sand[1], dry), rock[1], h);
        b = mix(mix(green[2], sand[2], dry), rock[2], h);
      }
      // ice caps
      const ice = smooth(0.8, 0.93, lat + (e - 0.5) * 0.25);
      r = mix(r, 235, ice); g = mix(g, 242, ice); b = mix(b, 250, ice);
      // thin cloud layer baked into the colour map
      const cl = smooth(0.58, 0.78, fbm3(p.x * 3.2 + 40, p.y * 3.2, p.z * 3.2, 5, 77));
      r = mix(r, 250, cl * 0.6); g = mix(g, 250, cl * 0.6); b = mix(b, 255, cl * 0.6);
      setPixel(color, i, j, r, g, b);

      // city lights on land, in clusters, none on ice
      let lamp = 0;
      if (e >= SEA + 0.015 && lat < 0.72) {
        const cluster = smooth(0.55, 0.75, fbm3(p.x * 6 + 3, p.y * 6, p.z * 6, 3, 12));
        const dots = noise3(p.x * 140, p.y * 140, p.z * 140, 3);
        lamp = cluster * smooth(0.6, 0.85, dots);
      }
      setPixel(lights, i, j, 255 * lamp, 200 * lamp, 110 * lamp);
    }
  }
  saveJPG('planet.jpg', color, 90);
  saveJPG('planet_night.jpg', lights, 88);
}

// ---------- sky: stars and a nebula band ----------
function makeSky() {
  const W = 4096, H = 2048;
  const K = W / 2048; // star sizes are given for a 2048 px wide map
  const img = makeImage(W, H);
  const buf = new Float32Array(W * H * 3);
  const rand = rng(2026);
  const band = { x: 0.35, y: 0.8, z: 0.45 };
  const bl = Math.hypot(band.x, band.y, band.z);
  band.x /= bl; band.y /= bl; band.z /= bl;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const p = sphereDir(i, j, W, H);
      const across = p.x * band.x + p.y * band.y + p.z * band.z; // distance from the galactic plane
      const inBand = Math.exp(-(across * across) / 0.06);
      const n1 = fbm3(p.x * 2.4 + 20, p.y * 2.4, p.z * 2.4, 6, 4);
      const n2 = fbm3(p.x * 4.5 + 70, p.y * 4.5, p.z * 4.5, 5, 8);
      const gas = clamp((n1 - 0.38) * 2.2) * (0.25 + 0.75 * inBand);
      const dust = smooth(0.55, 0.8, n2) * inBand * 0.7;
      const k = (j * W + i) * 3;
      // purple, blue and a little teal, dark lanes of dust cut through it
      let r = 8 + gas * 120 * (0.6 + n2), g = 10 + gas * 55, b = 22 + gas * 150;
      const teal = smooth(0.5, 0.75, fbm3(p.x * 3 + 90, p.y * 3, p.z * 3, 4, 50)) * gas;
      r += teal * 10; g += teal * 90; b += teal * 70;
      const lane = 1 - dust;
      buf[k] = r * lane; buf[k + 1] = g * lane; buf[k + 2] = b * lane;
    }
  }
  // stars are splatted as small gaussian dots
  const star = (lon, lat, power, tint) => {
    const x = (lon / (Math.PI * 2) + 0.5) * W;
    const y = (0.5 - lat / Math.PI) * H;
    const stretch = 1 / Math.max(0.25, Math.cos(lat)); // equirect pictures are wider near the poles
    const size = (0.8 + power * 1.4) * K;
    const rx = Math.ceil(size * stretch * 2.5), ry = Math.ceil(size * 2.5);
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const px = Math.floor(x) + dx, py = Math.floor(y) + dy;
        if (py < 0 || py >= H) continue;
        const wx = ((px % W) + W) % W;
        const d2 = (dx / stretch) ** 2 + dy ** 2;
        const v = Math.exp(-d2 / (size * size)) * (60 + 400 * power);
        const k = (py * W + wx) * 3;
        buf[k] += v * tint[0]; buf[k + 1] += v * tint[1]; buf[k + 2] += v * tint[2];
      }
    }
  };
  for (let s = 0; s < 11000; s++) {
    const lon = (rand() - 0.5) * Math.PI * 2;
    const lat = Math.asin(rand() * 2 - 1);
    const power = Math.pow(rand(), 5);
    const t = rand();
    const tint = t < 0.2 ? [0.7, 0.8, 1] : t < 0.3 ? [1, 0.8, 0.6] : [1, 1, 1];
    star(lon, lat, power, tint);
  }
  for (let s = 0; s < 40; s++) {
    star((rand() - 0.5) * Math.PI * 2, Math.asin(rand() * 2 - 1), 0.9 + rand() * 0.1, [1, 0.95, 0.9]);
  }
  for (let k = 0; k < W * H; k++) {
    // simple tone curve so the stars do not clip hard
    const f = (v) => 255 * (1 - Math.exp(-v / 160));
    img.data[k * 4] = f(buf[k * 3]);
    img.data[k * 4 + 1] = f(buf[k * 3 + 1]);
    img.data[k * 4 + 2] = f(buf[k * 3 + 2]);
    img.data[k * 4 + 3] = 255;
  }
  saveJPG('sky.jpg', img, 90);
}

// ---------- asteroid rock: colour map and crater normal map (both tile) ----------
function makeAsteroid() {
  const S = 512;
  const height = new Float32Array(S * S);
  const rand = rng(405);
  const color = makeImage(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const base = fbm2p(u * 6, v * 6, 6, 6, 3);
      const ridge = 1 - Math.abs(fbm2p(u * 10 + 3, v * 10, 10, 4, 21) * 2 - 1);
      height[y * S + x] = base * 0.6 + Math.pow(ridge, 3) * 0.25;
    }
  }
  // craters: a bowl with a raised rim, wrapped around the edges so the map tiles
  const craters = 70;
  for (let c = 0; c < craters; c++) {
    const cx = rand() * S, cy = rand() * S;
    const r = 10 + Math.pow(rand(), 2.2) * 70;
    const depth = 0.1 + rand() * 0.22;
    const reach = Math.ceil(r * 1.5);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const d = Math.hypot(dx, dy) / r;
        if (d > 1.5) continue;
        const bowl = d < 1 ? -depth * (1 - d * d) : 0;
        const rim = depth * 0.45 * Math.exp(-((d - 1.05) ** 2) / 0.02);
        const x = (((Math.round(cx) + dx) % S) + S) % S;
        const y = (((Math.round(cy) + dy) % S) + S) % S;
        height[y * S + x] += bowl + rim;
      }
    }
  }
  // normal map from the height field (OpenGL style: +y is up in uv space)
  const normal = makeImage(S, S);
  const at = (x, y) => height[(((y % S) + S) % S) * S + (((x % S) + S) % S)];
  const strength = 7;
  let hmin = Infinity, hmax = -Infinity;
  for (const v of height) { hmin = Math.min(hmin, v); hmax = Math.max(hmax, v); }
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // image y grows downwards while v grows upwards, so the y slope changes sign
      let nx = -dx, ny = dy, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      setPixel(normal, x, y, (nx * 0.5 + 0.5) * 255, (ny * 0.5 + 0.5) * 255, (nz * 0.5 + 0.5) * 255);
      // grey-brown rock, darker in the craters
      const h = (height[y * S + x] - hmin) / (hmax - hmin);
      const tone = 0.22 + 0.55 * h;
      const warm = fbm2p(x / S * 4 + 9, y / S * 4, 4, 3, 99);
      color.data.set([
        255 * tone * (0.92 + 0.2 * warm), 255 * tone * (0.84 + 0.12 * warm), 255 * tone * (0.76 + 0.05 * warm), 255,
      ], (y * S + x) * 4);
    }
  }
  saveJPG('asteroid_color.jpg', color, 90);
  savePNG('asteroid_normal.png', normal);
}

// ---------- ship hull: colour, normal, roughness/metalness and emissive ----------
function makeHull() {
  const S = 512, cells = 4, cell = S / cells;
  const rand = rng(77);
  const height = new Float32Array(S * S);
  const color = makeImage(S, S);
  const orm = makeImage(S, S);
  const emissive = makeImage(S, S);
  const paints = [
    [176, 184, 196], [150, 160, 175], [196, 200, 206], [64, 92, 140], [200, 96, 40], [128, 134, 146],
  ];
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const paint = paints[Math.floor(rand() * paints.length)];
      const shade = 0.88 + rand() * 0.2;
      const hasWindows = (cx + cy) % 3 === 0;
      for (let y = 0; y < cell; y++) {
        for (let x = 0; x < cell; x++) {
          const px = cx * cell + x, py = cy * cell + y;
          const i = py * S + px;
          const groove = x < 3 || y < 3 || x >= cell - 3 || y >= cell - 3;
          const rivet = !groove && ((x % 32 === 12) && (y % 32 === 12) || (x % 32 === 12) && (y === cell - 12));
          const scratch = fbm2p(px / S * 30, py / S * 30, 30, 3, 5);
          let h = groove ? 0 : 0.5 + 0.05 * scratch;
          if (rivet) h = 0.9;
          height[i] = h;
          const wear = 0.9 + 0.12 * scratch;
          const k = groove ? 0.35 : shade * wear;
          setPixel(color, px, py, paint[0] * k, paint[1] * k, paint[2] * k);
          // R = occlusion, G = roughness, B = metalness (same layout as a glTF ORM map)
          setPixel(orm, px, py, groove ? 150 : 255, groove ? 230 : 255 * (0.35 + 0.25 * scratch), groove ? 90 : 255 * 0.55);
          let e = 0;
          if (hasWindows && y > cell * 0.4 && y < cell * 0.6 && x > 14 && x < cell - 14 && (x % 18) < 11) e = 1;
          if (cy === cells - 1 && cx === 1 && Math.hypot(x - cell / 2, y - cell / 2) < 20) e = 1; // one round light
          setPixel(emissive, px, py, e * 80, e * 230, e * 255);
        }
      }
    }
  }
  const normal = makeImage(S, S);
  const at = (x, y) => height[(((y % S) + S) % S) * S + (((x % S) + S) % S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 3;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 3;
      let nx = -dx, ny = dy, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      setPixel(normal, x, y, (nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (nz / l * 0.5 + 0.5) * 255);
    }
  }
  saveJPG('hull_color.jpg', color, 92);
  savePNG('hull_normal.png', normal);
  savePNG('hull_orm.png', orm);
  saveJPG('hull_emissive.jpg', emissive, 92);
}

// ---------- sprites with alpha: laser glow and explosion ----------
function makeSprites() {
  const S = 128;
  const glow = makeImage(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5) / (S / 2);
      const a = Math.pow(clamp(1 - d), 2);
      const core = Math.pow(clamp(1 - d * 2.2), 2);
      setPixel(glow, x, y, 255, 255, 255, Math.max(a, core) * 255);
    }
  }
  savePNG('glow.png', glow);

  const E = 256;
  const boom = makeImage(E, E);
  for (let y = 0; y < E; y++) {
    for (let x = 0; x < E; x++) {
      const dx = (x - E / 2 + 0.5) / (E / 2), dy = (y - E / 2 + 0.5) / (E / 2);
      const d = Math.hypot(dx, dy);
      const turb = fbm3(dx * 3 + 4, dy * 3 + 4, 1.5, 5, 11);
      const edge = clamp(1 - d - (turb - 0.5) * 0.9);
      const a = Math.pow(clamp(edge * 1.6), 1.4);
      const heat = clamp(edge * 1.4 + (turb - 0.5) * 0.4);
      setPixel(boom, x, y, 255, 70 + 185 * heat, 20 + 200 * heat * heat, a * 255);
    }
  }
  savePNG('explosion.png', boom);
}

console.time('textures');
makeAsteroid();
makeHull();
makeSprites();
makeSky();
makePlanet();
console.timeEnd('textures');
