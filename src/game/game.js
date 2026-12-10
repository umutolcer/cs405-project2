import * as THREE from 'three/webgpu';
import { Flight } from './flight.js';
import { createShip } from './ship.js';
import { Asteroids } from './asteroids.js';
import { sphereSphere } from '../math/collision.js';
import { START_LIVES, INVULNERABLE_TIME, BLINK_PERIOD } from '../config.js';

// All the rules of the game: flight, asteroids, collisions, lives and score.
// Rendering of the scene happens in main.js.
export class Game {
  constructor(scene, textures) {
    this.scene = scene;
    this.flight = new Flight();
    this.ship = createShip(textures);
    this.asteroids = new Asteroids(textures);
    scene.add(this.ship.root, this.asteroids.mesh);
    this.time = 0;
    this.reset();
  }

  reset(startZ = 0) {
    this.flight.reset(startZ);
    this.asteroids.reset();
    this.lives = START_LIVES;
    this.score = 0;
    this.invulnerable = 0;
    this.time = 0;
    this.ship.root.visible = true;
    this.ship.root.position.copy(this.flight.position);
    this.events = [];
  }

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
    this.collideShip(dt);
    this.updateBlink(dt);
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
        this.events.push({ type: 'hit', position: a.position.clone(), radius: a.radius });
      }
    });
  }

  // the ship blinks while it cannot be hurt
  updateBlink() {
    this.ship.root.visible = this.invulnerable <= 0 || Math.floor(this.invulnerable / BLINK_PERIOD) % 2 === 0;
  }
}
