// camera.js — smooth follow camera with bounds clamping and screen shake.
import { clamp, lerp } from '../engine/utils.js';

export class Camera {
  constructor(viewW, viewH) {
    this.viewW = viewW;
    this.viewH = viewH;
    this.x = 0; this.y = 0;          // top-left in world space
    this.bounds = { w: viewW, h: viewH };
    this.shakeAmt = 0;
    this.shakeX = 0; this.shakeY = 0;
    this._seed = 1;
  }

  setBounds(w, h) { this.bounds = { w, h }; }

  centerOn(wx, wy) {
    this.x = clamp(wx - this.viewW / 2, 0, Math.max(0, this.bounds.w - this.viewW));
    this.y = clamp(wy - this.viewH / 2, 0, Math.max(0, this.bounds.h - this.viewH));
  }

  follow(wx, wy, dt) {
    const tx = wx - this.viewW / 2;
    const ty = wy - this.viewH / 2;
    const k = 1 - Math.pow(0.0009, dt); // smoothing
    this.x = lerp(this.x, tx, k);
    this.y = lerp(this.y, ty, k);
    this.x = clamp(this.x, 0, Math.max(0, this.bounds.w - this.viewW));
    this.y = clamp(this.y, 0, Math.max(0, this.bounds.h - this.viewH));
  }

  addShake(amt) { this.shakeAmt = Math.min(this.shakeAmt + amt, 22); }

  update(dt) {
    if (this.shakeAmt > 0.1) {
      // pseudo-random shake offset
      this._seed = (this._seed * 9301 + 49297) % 233280;
      const r1 = this._seed / 233280;
      this._seed = (this._seed * 9301 + 49297) % 233280;
      const r2 = this._seed / 233280;
      this.shakeX = (r1 * 2 - 1) * this.shakeAmt;
      this.shakeY = (r2 * 2 - 1) * this.shakeAmt;
      this.shakeAmt *= Math.pow(0.001, dt);
      if (this.shakeAmt < 0.1) this.shakeAmt = 0;
    } else {
      this.shakeX = 0; this.shakeY = 0;
    }
  }

  applyTransform(ctx) {
    ctx.translate(-Math.round(this.x + this.shakeX), -Math.round(this.y + this.shakeY));
  }

  worldToScreen(wx, wy) {
    return { x: wx - this.x - this.shakeX, y: wy - this.y - this.shakeY };
  }

  // Is a world-space circle within the (padded) view? For culling.
  visible(wx, wy, r = 0) {
    return wx + r >= this.x - 40 && wx - r <= this.x + this.viewW + 40 &&
           wy + r >= this.y - 40 && wy - r <= this.y + this.viewH + 40;
  }
}
