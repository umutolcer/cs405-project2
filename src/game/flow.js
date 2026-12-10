import * as THREE from 'three/webgpu';
import { IntroPath } from '../camera/intro.js';

// States: start -> intro -> playing <-> paused, playing -> over | win. R restarts from any state.
// The game clock only runs in 'playing': every other state gives the game dt = 0 (or only
// moves visual effects), but the renderer keeps drawing the scene.
export class Flow {
  constructor({ game, rig, camera, input, hud, screens, startZ = 0 }) {
    Object.assign(this, { game, rig, camera, input, hud, screens, startZ });
    this.state = 'start';
    this.intro = null;
    this.look = new THREE.Vector3();
    this.runTime = 0;
    this.enter('start');
  }

  enter(state) {
    this.state = state;
    const { screens, hud, game } = this;
    hud.show(state !== 'start');
    if (state === 'start') screens.show('start');
    else if (state === 'intro') screens.show('intro');
    else if (state === 'paused') screens.show('paused');
    else if (state === 'over') screens.show('over', { score: game.score });
    else if (state === 'win') screens.show('win', { score: game.score, lives: game.lives, time: this.runTime });
    else screens.show('none');
  }

  // new run: reset everything and fly the intro
  restart() {
    this.game.reset(this.startZ);
    this.runTime = 0;
    this.intro = new IntroPath(this.game.flight.position);
    this.rig.snap(this.game.flight.position, this.game.flight.velocity); // keeps the rig valid
    this.enter('intro');
  }

  update(dt) {
    const { input, game, rig, camera } = this;
    if (input.pressed('KeyR') && this.state !== 'start') this.restart();

    switch (this.state) {
      case 'start':
        game.idle(dt);
        if (input.pressed('Enter', 'Space')) this.restart();
        rig.update(dt, game.flight.position, game.flight.velocity);
        break;

      case 'intro': {
        game.idle(dt);
        if (input.pressed('Enter')) this.intro.skip();
        const { position, look } = this.intro.update(dt);
        camera.position.fromArray(position);
        this.look.fromArray(look);
        camera.lookAt(this.look);
        if (this.intro.done) {
          // hand the camera over to the chase view, keeping its position
          rig.position.reset(position, this.intro.position.derivative(1).map((v) => v / 6.5));
          rig.target.reset(look, [0, 0, 0]);
          this.enter('playing');
        }
        break;
      }

      case 'playing':
        if (input.pressed('KeyP')) { this.enter('paused'); break; }
        this.runTime += dt;
        game.update(dt, input);
        rig.update(dt, game.flight.position, game.flight.velocity);
        if (game.events.some((e) => e.type === 'hit')) this.hud.hit();
        if (game.isOver) this.enter('over');
        else if (game.arrived) this.enter('win');
        break;

      case 'paused':
        if (input.pressed('KeyP')) this.enter('playing');
        break;

      case 'over':
      case 'win':
        game.idle(dt);
        rig.update(dt, game.flight.position, game.flight.velocity);
        if (input.pressed('Enter')) this.restart();
        break;

      default:
        break;
    }

    this.hud.update({
      lives: game.lives,
      score: game.score,
      distance: game.distanceToTarget,
      startDistance: game.startDistance,
      speed: game.flight.speed,
      viewName: this.state === 'paused' ? 'paused' : 'chase view',
    });
  }
}
