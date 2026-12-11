import * as THREE from 'three/webgpu';
import { Flight } from './flight.js';
import { createShip } from './ship.js';
import { Asteroids } from './asteroids.js';
import { Laser } from './laser.js';
import { Particles } from './particles.js';
import { Dust } from './dust.js';
import { sphereSphere } from '../math/collision.js';
import {
  START_LIVES, INVULNERABLE_TIME, BLINK_PERIOD, PLANET_POSITION, WIN_RADIUS,
} from '../config.js';

// All the rules of the game: flight, asteroids, collisions, lives and score.
// Rendering of the scene happens in main.js.
export class Game {
  constructor(scene, textures) {
    this.scene = scene;
    this.flight = new Flight();
    this.ship = createShip(textures);
    this.asteroids = new Asteroids(textures);
    this.laser = new Laser(scene, textures);
    this.particles = new Particles(scene, textures, this.asteroids.geometry);
    this.dust = new Dust(scene);
    scene.add(this.ship.root, this.asteroids.mesh);
    this.muzzles = { left: new THREE.Vector3(), right: new THREE.Vector3() };
    this.exhaustTimer = 0;
    this.planetCenter = new THREE.Vector3(...PLANET_POSITION);
    this.startDistance = 0;
    this.time = 0;
    this.reset();
  }

  reset(startZ = 0) {
    this.flight.reset(startZ);
    this.asteroids.reset();
    this.laser.reset();
    this.dust.reset();
    this.lives = START_LIVES;
    this.score = 0;
    this.invulnerable = 0;
    this.time = 0;
    this.arrived = false;
    this.destroyed = false;
    this.particles.clear();
    this.ship.root.visible = true;
    this.ship.root.position.copy(this.flight.position);
    this.events = [];
    this.startDistance = this.distanceToTarget;
  }

  // distance to the edge of the winning sphere around the planet
  get distanceToTarget() { return this.flight.position.distanceTo(this.planetCenter) - WIN_RADIUS; }

  get isOver() { return this.lives <= 0; }

  // dt is the game time of this frame; the caller passes 0 while the game is paused
  update(dt, input) {
    this.events = [];
    this.time += dt;
    this.flight.update(dt, input);
    this.ship.root.position.copy(this.flight.position);
    this.ship.lean(dt, this.flight.steerX, this.flight.steerY);
    this.ship.update(dt, this.time, this.flight.steerX, 0.35 + 0.65 * this.flight.throttle);
    this.asteroids.update(dt);
    this.shoot(dt, input);
    this.collideShip(dt);
    this.updateBlink(dt);
    this.emitExhaust(dt);
    this.particles.update(dt);
    this.dust.update(this.flight.position, this.flight.speed);
    if (!this.arrived && !this.isOver && this.distanceToTarget <= 0) {
      this.arrived = true;
      this.events.push({ type: 'win' });
    }
    if (this.isOver && !this.destroyed) this.destroyShip();
  }

  // the last life is gone: the ship blows up
  destroyShip() {
    this.destroyed = true;
    this.ship.root.visible = false;
    this.particles.explode(this.flight.position, 5, this.flight.velocity.clone().multiplyScalar(0.3));
    this.events.push({ type: 'destroyed-ship' });
  }

  // the game is not running (start screen, intro, win, game over): only the visual effects move
  idle(dt) {
    this.time += dt;
    this.ship.update(dt, this.time, 0, 0.3);
    this.particles.update(dt);
    this.dust.update(this.flight.position, this.flight.speed);
  }

  // Space fires a bolt (limited fire rate); bolts that hit a rock destroy it and give one point
  shoot(dt, input) {
    this.ship.hull.updateWorldMatrix(true, false);
    this.ship.hull.localToWorld(this.muzzles.left.set(-1.2, -0.2, -1.8));
    this.ship.hull.localToWorld(this.muzzles.right.set(1.2, -0.2, -1.8));
    if (!this.isOver && input.down('Space') && this.laser.tryFire(this.muzzles, this.flight.velocity)) {
      this.events.push({ type: 'fire' });
    }
    this.laser.update(dt, this.asteroids, (index, point) => {
      const rock = this.asteroids.items[index];
      this.asteroids.destroy(index);
      this.score += 1;
      this.particles.explode(point, rock.radius, rock.drift);
      this.events.push({ type: 'destroyed', position: point });
    });
  }

  // engine exhaust: puffs from both nozzles, 50 per second each
  emitExhaust(dt) {
    this.exhaustTimer += dt;
    const step = 1 / 50;
    const p = new THREE.Vector3();
    while (this.exhaustTimer >= step) {
      this.exhaustTimer -= step;
      for (const flame of this.ship.nozzles) {
        flame.getWorldPosition(p);
        this.particles.emitExhaust(p.addScalar((Math.random() - 0.5) * 0.15), 0.55 + this.flight.throttle * 0.45);
      }
    }
  }

  // ship against asteroids: |c1 - c2| < r1 + r2
  collideShip(dt) {
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    if (this.invulnerable > 0 || this.isOver) return;
    const c = this.flight.position.toArray();
    this.asteroids.items.forEach((a, i) => {
      if (!a.alive || this.invulnerable > 0) return;
      if (sphereSphere(c, this.ship.radius, a.position.toArray(), a.radius)) {
        this.asteroids.destroy(i);
        this.lives -= 1;
        this.invulnerable = INVULNERABLE_TIME;
        this.particles.explode(a.position, a.radius, a.drift);
        this.events.push({ type: 'hit', position: a.position.clone(), radius: a.radius });
      }
    });
  }

  // the ship blinks while it cannot be hurt
  updateBlink() {
    this.ship.root.visible = this.invulnerable <= 0 || Math.floor(this.invulnerable / BLINK_PERIOD) % 2 === 0;
  }
}
