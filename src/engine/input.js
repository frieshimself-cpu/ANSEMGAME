// input.js — unified keyboard / gamepad / touch input. No dependencies.
import { clamp } from './utils.js';

// Logical actions mapped to one or more physical key codes.
const BINDINGS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ'],
  magic: ['KeyK'],
  dodge: ['ShiftLeft', 'ShiftRight', 'Space'],
  lock: ['KeyL'],
  item: ['KeyR'],
  confirm: ['Enter', 'KeyE'],
  cancel: ['Escape', 'Backspace'],
  pause: ['Escape', 'KeyP'],
  prevSpell: ['KeyQ'],
  nextSpell: ['KeyE'],
  mute: ['KeyM'],
};

// Codes the game owns — we prevent their default browser behavior (scrolling, etc.).
const OWNED = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'KeyR', 'KeyQ', 'KeyE', 'KeyP', 'KeyM',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'ShiftLeft', 'ShiftRight',
]);

export class Input {
  constructor() {
    this.held = new Set();        // codes currently down
    this.justDown = new Set();    // codes that went down this frame
    this.justUp = new Set();      // codes that went up this frame
    this.virtAxis = { x: 0, y: 0 }; // touch stick contribution
    this.pad = null;              // active gamepad index
    this._padPrev = new Set();    // gamepad buttons down last poll
    this._anyInputAt = 0;         // timestamp of last input (for idle detection)

    this._onKeyDown = (e) => {
      if (OWNED.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (!this.held.has(e.code)) this.justDown.add(e.code);
      this.held.add(e.code);
      this._anyInputAt = performance.now();
    };
    this._onKeyUp = (e) => {
      if (OWNED.has(e.code)) e.preventDefault();
      this.held.delete(e.code);
      this.justUp.add(e.code);
    };
    this._onBlur = () => { this.held.clear(); }; // avoid stuck keys on focus loss

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('gamepadconnected', (e) => { this.pad = e.gamepad.index; });
    window.addEventListener('gamepaddisconnected', () => { this.pad = null; });
  }

  // Inject a press from a virtual (touch) button.
  pressVirtual(code) {
    if (!this.held.has(code)) this.justDown.add(code);
    this.held.add(code);
    this._anyInputAt = performance.now();
  }
  releaseVirtual(code) {
    this.held.delete(code);
    this.justUp.add(code);
  }
  setVirtualAxis(x, y) {
    this.virtAxis.x = clamp(x, -1, 1);
    this.virtAxis.y = clamp(y, -1, 1);
    if (x || y) this._anyInputAt = performance.now();
  }

  // Poll gamepad and translate to virtual key states (call once per frame, before reads).
  pollGamepad() {
    if (this.pad == null || !navigator.getGamepads) return;
    const gp = navigator.getGamepads()[this.pad];
    if (!gp) return;
    const now = new Set();
    const map = {
      0: 'KeyJ',     // A → attack
      1: 'ShiftLeft',// B → dodge
      2: 'KeyK',     // X → magic
      3: 'KeyR',     // Y → item
      5: 'KeyL',     // RB → lock
      9: 'Escape',   // Start → pause
      12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight',
    };
    gp.buttons.forEach((b, i) => {
      if (b.pressed && map[i]) {
        now.add(map[i]);
        if (!this._padPrev.has(map[i])) this.pressVirtual(map[i]);
      }
    });
    // releases
    this._padPrev.forEach((code) => { if (!now.has(code)) this.releaseVirtual(code); });
    this._padPrev = now;
    // left stick → virtual axis (deadzone)
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const dz = 0.22;
    const sx = Math.abs(ax) > dz ? ax : 0;
    const sy = Math.abs(ay) > dz ? ay : 0;
    if (sx || sy) this.setVirtualAxis(sx, sy);
  }

  // Query helpers, action-aware.
  down(action) {
    const codes = BINDINGS[action];
    if (!codes) return this.held.has(action);
    return codes.some((c) => this.held.has(c));
  }
  pressed(action) {
    const codes = BINDINGS[action];
    if (!codes) return this.justDown.has(action);
    return codes.some((c) => this.justDown.has(c));
  }
  released(action) {
    const codes = BINDINGS[action];
    if (!codes) return this.justUp.has(action);
    return codes.some((c) => this.justUp.has(c));
  }

  anyPressed() { return this.justDown.size > 0; }

  // Combined movement vector from keys + stick, magnitude clamped to 1.
  moveAxis() {
    let x = 0, y = 0;
    if (this.down('left')) x -= 1;
    if (this.down('right')) x += 1;
    if (this.down('up')) y -= 1;
    if (this.down('down')) y += 1;
    x += this.virtAxis.x;
    y += this.virtAxis.y;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y, mag: Math.min(m, 1) };
  }

  // Clear per-frame edges. Call at the very end of the frame.
  endFrame() {
    this.justDown.clear();
    this.justUp.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
