// particle.js — lightweight particle FX system (drawn in world-space).
import { TAU, rand, lenDir } from '../engine/utils.js';

export class Particles {
  constructor(max = 600) {
    this.list = [];
    this.max = max;
  }

  _push(p) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push(p);
  }

  spawn(x, y, opts = {}) {
    const {
      vx = 0, vy = 0, life = 0.6, size = 3, color = '#ffffff',
      gravity = 0, drag = 0.9, fade = true, glow = false, shape = 'dot', spin = 0,
    } = opts;
    this._push({ x, y, vx, vy, life, maxLife: life, size, color, gravity, drag, fade, glow, shape, spin, rot: rand(0, TAU) });
  }

  // Radial burst of sparks.
  burst(x, y, count, opts = {}) {
    const { speed = 90, spread = 1, color = '#ffd97a', life = 0.5, size = 3, glow = true, gravity = 0, dir = null } = opts;
    for (let i = 0; i < count; i++) {
      const a = dir != null ? dir + rand(-spread, spread) : rand(0, TAU);
      const sp = speed * rand(0.4, 1);
      const v = lenDir(sp, a);
      this.spawn(x, y, { vx: v.x, vy: v.y, life: life * rand(0.6, 1.2), size: size * rand(0.6, 1.2), color, glow, gravity, drag: 0.9 });
    }
  }

  ring(x, y, opts = {}) {
    const { color = '#7fd4ff', life = 0.4, size = 6, radius = 8 } = opts;
    this._push({ x, y, vx: 0, vy: 0, life, maxLife: life, size, color, gravity: 0, drag: 1, fade: true, glow: true, shape: 'ring', radius, spin: 0, rot: 0 });
  }

  trail(x, y, color = '#7fd4ff') {
    this.spawn(x, y, { vx: rand(-10, 10), vy: rand(-10, 10), life: 0.35, size: rand(2, 4), color, glow: true, drag: 0.85 });
  }

  update(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.life -= dt;
      if (p.life <= 0) { l.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const d = Math.pow(p.drag, dt * 60);
      p.vx *= d; p.vy *= d;
      p.rot += p.spin * dt;
      if (p.shape === 'ring') p.radius += p.size * dt * 6;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = p.fade ? Math.max(0, p.life / p.maxLife) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      if (p.glow) { ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = p.color; ctx.shadowBlur = 8; }
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.shape === 'ring') {
        ctx.lineWidth = Math.max(1, p.size * a);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, TAU); ctx.stroke();
      } else if (p.shape === 'spark') {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size, -p.size * 0.3, p.size * 2, p.size * 0.6);
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  clear() { this.list.length = 0; }
}
