// floattext.js — floating combat / pickup text (drawn in world-space).

export class FloatTexts {
  constructor() { this.list = []; }

  add(x, y, text, opts = {}) {
    const { color = '#ffffff', size = 16, life = 0.9, vy = -42, crit = false } = opts;
    this.list.push({ x, y, text, color, size: crit ? size * 1.5 : size, life, maxLife: life, vy, crit });
  }

  damage(x, y, amount, crit = false) {
    this.add(x, y - 16, String(Math.round(amount)), {
      color: crit ? '#ffd97a' : '#ffffff', size: crit ? 20 : 15, crit, life: crit ? 1.1 : 0.85,
    });
  }

  heal(x, y, amount) { this.add(x, y - 16, '+' + Math.round(amount), { color: '#9bffb0', size: 15 }); }
  info(x, y, text, color = '#7fd4ff') { this.add(x, y, text, { color, size: 14, life: 1.4, vy: -22 }); }

  update(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const f = l[i];
      f.life -= dt;
      if (f.life <= 0) { l.splice(i, 1); continue; }
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.92, dt * 60);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.list) {
      const a = Math.min(1, f.life / f.maxLife * 1.6);
      ctx.globalAlpha = a;
      ctx.font = `700 ${f.size}px "Trebuchet MS", system-ui, sans-serif`;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  clear() { this.list.length = 0; }
}
