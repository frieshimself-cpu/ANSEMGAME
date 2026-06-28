// projectile.js — spells & enemy shots. Movement/expiry here; collisions resolved in world.js.
import { TAU, lenDir } from '../engine/utils.js';

let NEXT_ID = 1;

export class Projectiles {
  constructor() { this.list = []; }

  spawn(opts) {
    const {
      x, y, angle = 0, speed = 200, vx = null, vy = null,
      radius = 7, damage = 10, life = 3, owner = 'enemy',
      kind = 'orb', color = '#7fd4ff', pierce = false, glow = true,
      slow = 0, aoe = 0, knockback = 120,
    } = opts;
    const v = vx != null ? { x: vx, y: vy } : lenDir(speed, angle);
    const p = {
      id: NEXT_ID++, x, y, vx: v.x, vy: v.y, radius, damage, life, maxLife: life,
      owner, kind, color, pierce, glow, slow, aoe, knockback, dead: false,
      hits: new Set(), spin: 0, rot: angle,
    };
    this.list.push(p);
    return p;
  }

  update(dt, bounds) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot = Math.atan2(p.vy, p.vx);
      const out = bounds && (p.x < -40 || p.y < -40 || p.x > bounds.w + 40 || p.y > bounds.h + 40);
      if (p.life <= 0 || p.dead || out) l.splice(i, 1);
    }
  }

  draw(ctx, t) {
    for (const p of this.list) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalCompositeOperation = 'lighter';
      if (p.glow) { ctx.shadowColor = p.color; ctx.shadowBlur = 12; }
      ctx.fillStyle = p.color;
      const a = Math.min(1, p.life * 3);
      ctx.globalAlpha = a;
      switch (p.kind) {
        case 'bolt':
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.moveTo(-p.radius * 1.6, 0); ctx.lineTo(p.radius, -p.radius * 0.7);
          ctx.lineTo(p.radius * 1.6, 0); ctx.lineTo(p.radius, p.radius * 0.7);
          ctx.closePath(); ctx.fill();
          break;
        case 'ember':
          for (let i = 0; i < 3; i++) {
            ctx.globalAlpha = a * (1 - i * 0.25);
            ctx.beginPath(); ctx.arc(-p.vx * 0.01 * i, -p.vy * 0.01 * i, p.radius * (1 - i * 0.2), 0, TAU); ctx.fill();
          }
          break;
        case 'frost':
          ctx.rotate(t * 6);
          ctx.beginPath();
          for (let i = 0; i < 6; i++) { const ang = (i / 6) * TAU; const r = i % 2 ? p.radius : p.radius * 0.5; ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
          ctx.closePath(); ctx.fill();
          break;
        case 'surge':
          ctx.rotate(p.rot);
          ctx.fillRect(-p.radius * 2, -2, p.radius * 4, 4);
          ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, TAU); ctx.fill();
          break;
        case 'seed':
          ctx.beginPath(); ctx.ellipse(0, 0, p.radius, p.radius * 0.7, p.rot, 0, TAU); ctx.fill();
          break;
        default: // orb
          ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, TAU); ctx.fill();
          ctx.globalAlpha = a * 0.4;
          ctx.beginPath(); ctx.arc(0, 0, p.radius * 1.7, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  clear() { this.list.length = 0; }
}
