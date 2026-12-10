import * as THREE from 'three/webgpu';

// Particle effects: explosion fire balls, sparks, rock fragments and engine exhaust.
// Every effect object is created once and reused (a pool), nothing is allocated in the game loop.
const SPRITES = 160;
const EXHAUST = 120;
const FRAGMENTS = 120;

function makeSprite(map, blending = THREE.AdditiveBlending) {
  const material = new THREE.SpriteNodeMaterial({
    map, transparent: true, blending, depthWrite: false, fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.visible = false;
  return sprite;
}

export class Particles {
  constructor(scene, textures, rockGeometry) {
    this.group = new THREE.Group();
    scene.add(this.group);

    // fire balls and sparks share one pool of sprites
    this.sprites = [];
    for (let i = 0; i < SPRITES; i++) {
      const s = makeSprite(i % 3 === 0 ? textures.explosion : textures.glow);
      s.userData = { alive: false, kind: null };
      this.group.add(s);
      this.sprites.push(s);
    }
    this.textures = textures;

    this.exhaust = [];
    for (let i = 0; i < EXHAUST; i++) {
      const s = makeSprite(textures.glow);
      s.userData = { alive: false };
      this.group.add(s);
      this.exhaust.push(s);
    }

    // rock fragments: one instanced mesh, every piece has a position, a spin and a size
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0.05 });
    material.map = textures.asteroid_color;
    this.fragmentMesh = new THREE.InstancedMesh(rockGeometry, material, FRAGMENTS);
    this.fragmentMesh.frustumCulled = false;
    this.group.add(this.fragmentMesh);
    this.fragments = Array.from({ length: FRAGMENTS }, () => ({
      alive: false,
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      axis: new THREE.Vector3(1, 0, 0),
      spin: 0,
      size: 1,
      life: 0,
      maxLife: 1,
    }));
    this.matrix = new THREE.Matrix4();
    this.zero = new THREE.Vector3();
    this.one = new THREE.Vector3();
    this.writeFragments();
    this.nextSprite = 0;
    this.nextExhaust = 0;
    this.nextFragment = 0;
  }

  // remove every running effect (restart)
  clear() {
    for (const s of [...this.sprites, ...this.exhaust]) { s.userData.alive = false; s.visible = false; }
    for (const f of this.fragments) f.alive = false;
    this.writeFragments();
  }

  takeSprite() {
    for (let k = 0; k < SPRITES; k++) {
      const s = this.sprites[(this.nextSprite + k) % SPRITES];
      if (!s.userData.alive) { this.nextSprite = (this.nextSprite + k + 1) % SPRITES; return s; }
    }
    return null; // pool is full, the effect is skipped
  }

  spawn(s, kind, position, velocity, size, life, color, spin = 0) {
    s.userData = {
      alive: true, kind, velocity: velocity.clone(), size, life, maxLife: life, spin, drag: kind === 'spark' ? 1.2 : 2.0,
    };
    s.position.copy(position);
    s.material.color.set(color);
    s.material.rotation = Math.random() * 6.28;
    s.visible = true;
    s.scale.setScalar(size * 0.2);
  }

  // A rock is destroyed: fire ball, a flash, sparks and rock fragments.
  explode(position, radius, baseVelocity = new THREE.Vector3()) {
    const ball = this.takeSprite();
    if (ball) this.spawn(ball, 'fire', position, baseVelocity, radius * 3.6, 0.9, 0xffb060, (Math.random() - 0.5) * 2);
    const flash = this.takeSprite();
    if (flash) this.spawn(flash, 'flash', position, baseVelocity, radius * 5.5, 0.22, 0xffffff);
    const v = new THREE.Vector3();
    const sparks = 14;
    for (let i = 0; i < sparks; i++) {
      const s = this.takeSprite();
      if (!s) break;
      v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
        .multiplyScalar(18 + Math.random() * 40).add(baseVelocity);
      this.spawn(s, 'spark', position, v, 0.9 + Math.random() * 1.1, 0.7 + Math.random() * 0.8,
        Math.random() < 0.5 ? 0xffc070 : 0xff7a3a);
    }
    const pieces = 8 + Math.floor(radius * 0.6);
    for (let i = 0; i < pieces; i++) this.spawnFragment(position, radius, baseVelocity);
  }

  spawnFragment(position, radius, baseVelocity) {
    const f = this.fragments[this.nextFragment];
    this.nextFragment = (this.nextFragment + 1) % FRAGMENTS;
    f.alive = true;
    f.position.copy(position).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(radius * 0.6));
    f.velocity.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
      .multiplyScalar(10 + Math.random() * 32).add(baseVelocity);
    f.quaternion.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    f.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    f.spin = 1 + Math.random() * 5;
    f.size = radius * (0.12 + Math.random() * 0.22);
    f.maxLife = f.life = 1.2 + Math.random() * 1.2;
  }

  // one puff of exhaust at a nozzle (it stays where it was born, so the ship leaves a trail)
  emitExhaust(position, size = 1.4) {
    const s = this.exhaust[this.nextExhaust];
    this.nextExhaust = (this.nextExhaust + 1) % EXHAUST;
    s.userData = { alive: true, life: 0.55, maxLife: 0.55, size };
    s.position.copy(position);
    s.material.color.set(0xff8a3a);
    s.material.rotation = 0;
    s.visible = true;
    s.scale.setScalar(size);
  }

  update(dt) {
    for (const s of this.sprites) {
      const u = s.userData;
      if (!u.alive) continue;
      u.life -= dt;
      if (u.life <= 0) { u.alive = false; s.visible = false; continue; }
      const t = 1 - u.life / u.maxLife; // 0 at birth, 1 at death
      s.position.addScaledVector(u.velocity, dt);
      u.velocity.multiplyScalar(Math.exp(-u.drag * dt));
      if (u.kind === 'fire') {
        s.scale.setScalar(u.size * (0.25 + 0.75 * Math.sqrt(t)));
        s.material.opacity = 1 - t * t;
        s.material.rotation += u.spin * dt;
        s.material.color.setRGB(1, 0.75 - 0.45 * t, 0.4 - 0.35 * t);
      } else if (u.kind === 'flash') {
        s.scale.setScalar(u.size * (0.5 + t));
        s.material.opacity = 1 - t;
      } else {
        s.scale.setScalar(u.size * (1 - t * 0.8));
        s.material.opacity = 1 - t;
      }
    }
    for (const s of this.exhaust) {
      const u = s.userData;
      if (!u.alive) continue;
      u.life -= dt;
      if (u.life <= 0) { u.alive = false; s.visible = false; continue; }
      const t = 1 - u.life / u.maxLife;
      s.scale.setScalar(u.size * (1 - 0.7 * t));
      s.material.opacity = 0.55 * (1 - t);
      s.material.color.setRGB(1, 0.55 - 0.3 * t, 0.2 - 0.15 * t);
    }
    const q = new THREE.Quaternion();
    for (const f of this.fragments) {
      if (!f.alive) continue;
      f.life -= dt;
      if (f.life <= 0) { f.alive = false; continue; }
      f.position.addScaledVector(f.velocity, dt);
      f.velocity.multiplyScalar(Math.exp(-0.8 * dt));
      q.setFromAxisAngle(f.axis, f.spin * dt);
      f.quaternion.premultiply(q);
    }
    this.writeFragments();
  }

  writeFragments() {
    this.fragments.forEach((f, i) => {
      const fade = f.alive ? Math.min(1, f.life / (f.maxLife * 0.35)) : 0; // shrink at the end
      this.one.setScalar(f.size * fade);
      this.matrix.compose(f.alive ? f.position : this.zero, f.quaternion, f.alive ? this.one : this.zero);
      this.fragmentMesh.setMatrixAt(i, this.matrix);
    });
    this.fragmentMesh.instanceMatrix.needsUpdate = true;
  }
}
