import { START_LIVES, SPEED_MIN, SPEED_MAX } from '../config.js';

// The HUD is plain HTML on top of the canvas: lives, score and the distance to the planet.
export class Hud {
  constructor(root) {
    root.innerHTML = `
      <div class="hud-box hud-left">
        <div class="hud-row"><span class="hud-label">LIVES</span><span id="hud-lives"></span></div>
        <div class="hud-row"><span class="hud-label">SCORE</span><span id="hud-score" class="hud-value">0</span></div>
      </div>
      <div class="hud-box hud-right">
        <div class="hud-row"><span class="hud-label">DISTANCE</span><span id="hud-distance" class="hud-value">0 m</span></div>
        <div class="hud-bar"><div id="hud-progress"></div></div>
        <div class="hud-row"><span class="hud-label">SPEED</span><span id="hud-speed" class="hud-value">0</span></div>
        <div class="hud-bar small"><div id="hud-throttle"></div></div>
      </div>
      <div id="hud-view" class="hud-corner"></div>
      <div id="hud-flash"></div>
      <div id="cockpit-frame"><i></i><i></i><i></i></div>`;
    this.lives = root.querySelector('#hud-lives');
    this.score = root.querySelector('#hud-score');
    this.distance = root.querySelector('#hud-distance');
    this.progress = root.querySelector('#hud-progress');
    this.speed = root.querySelector('#hud-speed');
    this.throttle = root.querySelector('#hud-throttle');
    this.view = root.querySelector('#hud-view');
    this.flash = root.querySelector('#hud-flash');
    this.frame = root.querySelector('#cockpit-frame');
    this.root = root;
    this.last = {};
  }

  show(visible) { this.root.style.display = visible ? 'block' : 'none'; }

  set(el, key, text) {
    if (this.last[key] === text) return;
    this.last[key] = text;
    el.textContent = text;
  }

  update({ lives, score, distance, startDistance, speed, throttle, viewName, cockpit = false }) {
    this.frame.style.display = cockpit ? 'block' : 'none';
    if (this.last.lives !== lives) {
      this.last.lives = lives;
      this.lives.innerHTML = Array.from({ length: START_LIVES }, (_, i) => `<span class="heart ${i < lives ? 'on' : 'off'}">&#9829;</span>`).join('');
    }
    this.set(this.score, 'score', String(score));
    this.set(this.distance, 'distance', `${Math.max(0, Math.round(distance)).toLocaleString('en-US')} m`);
    this.set(this.speed, 'speed', `${Math.round(speed)} m/s`);
    this.set(this.view, 'view', viewName);
    const done = startDistance > 0 ? 1 - Math.min(1, Math.max(0, distance / startDistance)) : 0;
    this.progress.style.width = `${(done * 100).toFixed(1)}%`;
    this.throttle.style.width = `${(((speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100).toFixed(0)}%`;
  }

  // red flash on the screen when the ship is hit (the post-processing flash comes in a later stage)
  hit() {
    this.flash.classList.remove('go');
    void this.flash.offsetWidth; // restart the CSS animation
    this.flash.classList.add('go');
  }
}
