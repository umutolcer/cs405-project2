// Keyboard state. `down` tells if a key is held, `pressed` is true once for each key press
// (until endFrame is called at the end of the frame).
const BLOCKED = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

export class Input {
  constructor(target = window) {
    this.held = new Set();
    this.hits = new Set();
    this.mouse = { dx: 0, dy: 0, dragging: false };
    target.addEventListener('keydown', (e) => {
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.hits.add(e.code);
      this.held.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    // keys must not stay "held" when the window loses focus
    window.addEventListener('blur', () => this.held.clear());
  }

  down(...codes) { return codes.some((c) => this.held.has(c)); }

  pressed(...codes) { return codes.some((c) => this.hits.has(c)); }

  endFrame() {
    this.hits.clear();
    this.mouse.dx = 0;
    this.mouse.dy = 0;
  }

  // mouse drag is used by the God mode camera
  attachMouse(element) {
    element.addEventListener('pointerdown', (e) => { this.mouse.dragging = true; element.setPointerCapture(e.pointerId); });
    element.addEventListener('pointerup', () => { this.mouse.dragging = false; });
    element.addEventListener('pointermove', (e) => {
      if (!this.mouse.dragging) return;
      this.mouse.dx += e.movementX;
      this.mouse.dy += e.movementY;
    });
  }
}
