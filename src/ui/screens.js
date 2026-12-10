// Full screen messages: start screen, pause, game over, win.
const CONTROLS = `
  <table class="controls">
    <tr><td>A D / &larr; &rarr;</td><td>steer left / right</td></tr>
    <tr><td>&uarr; &darr;</td><td>steer up / down</td></tr>
    <tr><td>W / S</td><td>faster / slower (the ship can never stop)</td></tr>
    <tr><td>Space</td><td>fire the laser</td></tr>
    <tr><td>C</td><td>switch chase / cockpit view</td></tr>
    <tr><td>P</td><td>pause</td></tr>
    <tr><td>G</td><td>God mode: free camera (W A S D, Q E, mouse drag, Shift)</td></tr>
    <tr><td>R</td><td>restart</td></tr>
  </table>`;

export class Screens {
  constructor(root) {
    this.root = root;
    this.name = null;
  }

  show(name, data = {}) {
    if (this.name === name && !data.force) return;
    this.name = name;
    const html = {
      start: `<div class="card"><h1>SPACE RACER</h1>
        <p>Fly to the planet. Shoot the asteroids. You have three lives.</p>${CONTROLS}
        <p class="press">Press <b>Enter</b> to start</p></div>`,
      paused: `<div class="card small"><h2>PAUSED</h2><p>Press <b>P</b> to continue, <b>R</b> to restart</p></div>`,
      over: `<div class="card"><h1 class="bad">GAME OVER</h1>
        <p class="big">Score: ${data.score ?? 0}</p>
        <p>All three lives are gone.</p><p class="press">Press <b>R</b> to try again</p></div>`,
      win: `<div class="card"><h1 class="good">PLANET REACHED</h1>
        <p class="big">Score: ${data.score ?? 0}</p>
        <p>Lives left: ${data.lives ?? 0} &middot; Time: ${(data.time ?? 0).toFixed(1)} s</p>
        <p class="press">Press <b>R</b> to fly again</p></div>`,
      intro: `<div class="skip">Press Enter to skip the intro</div>`,
      god: `<div class="banner">GOD MODE &middot; mouse drag: look &middot; W A S D: move &middot; Q / E: down / up &middot; Shift: faster &middot; G: back to the game</div>`,
      none: '',
    }[name] ?? '';
    this.root.innerHTML = html;
    this.root.classList.toggle('dim', ['start', 'paused', 'over', 'win'].includes(name));
  }
}
