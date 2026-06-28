// ui.js — HUD, menus, dialogue, title, and overlays (drawn in 960x540 design space).
import { clamp, commas, TAU, mixHex } from '../engine/utils.js';
import { SPELL_INFO } from './player.js';
import { xpToNext } from './player.js';

export const VW = 960, VH = 540;

const FONT = '"Trebuchet MS", system-ui, sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.78, accent = '#7fd4ff') {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(10,16,38,0.96)');
  g.addColorStop(1, 'rgba(6,9,24,0.96)');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.globalAlpha = alpha * 0.7;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 16, color = '#eaf2ff', align = 'left', weight = 600, glow = null, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 12; }
  ctx.lineWidth = Math.max(2, size / 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  frac = clamp(frac, 0, 1);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, mixHex(color, '#000', 0.25));
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  if (frac > 0) { roundRect(ctx, x, y, Math.max(h, w * frac), h, h / 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
  ctx.restore();
}

export class UI {
  constructor() {
    this.bannerText = '';
    this.bannerTime = 0;
    this.toasts = [];
  }

  banner(t) { this.bannerText = t; this.bannerTime = 3.0; }
  toast(text, color = '#7fd4ff') { this.toasts.push({ text, color, life: 2.6, max: 2.6 }); }

  update(dt) {
    if (this.bannerTime > 0) this.bannerTime -= dt;
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      if (this.toasts[i].life <= 0) this.toasts.splice(i, 1);
    }
  }

  drawVignette(ctx) {
    const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.4, VW / 2, VH / 2, VH * 0.85);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
  }

  drawHUD(ctx, g) {
    const p = g.player;
    // top-left stat cluster
    panel(ctx, 14, 12, 260, 86, 0.7);
    text(ctx, `Lv ${p.level}`, 28, 30, { size: 18, weight: 800, color: '#ffd97a', glow: '#ffd97a' });
    text(ctx, 'SOL', 92, 30, { size: 13, color: '#9fb3d8', weight: 700 });

    bar(ctx, 28, 44, 200, 12, p.hp / p.maxHp, '#ff5d73');
    text(ctx, `${Math.ceil(p.hp)}/${p.maxHp}`, 230, 50, { size: 11, color: '#ffd0d6', align: 'left' });
    bar(ctx, 28, 62, 200, 9, p.mp / p.maxMp, '#5db6ff');
    text(ctx, `${Math.ceil(p.mp)}`, 230, 67, { size: 10, color: '#bfe0ff', align: 'left' });
    // xp slim
    bar(ctx, 28, 78, 200, 5, p.xp / xpToNext(p.level), '#9bff8a');

    // bottom-left: spell + elixir + lumen
    const by = VH - 56;
    panel(ctx, 14, by - 8, 320, 50, 0.7);
    // spell chip
    const sp = SPELL_INFO[p.spell];
    ctx.save();
    ctx.fillStyle = sp ? sp.color : '#fff';
    ctx.shadowColor = sp ? sp.color : '#fff'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(38, by + 17, 11, 0, TAU); ctx.fill();
    ctx.restore();
    text(ctx, sp ? sp.name : '—', 56, by + 11, { size: 14, weight: 700 });
    text(ctx, p.spellsUnlocked.length > 1 ? '[Q] swap' : '', 56, by + 28, { size: 10, color: '#8aa0c8' });
    // elixir
    text(ctx, `✚ ${p.elixirs}`, 180, by + 12, { size: 15, color: '#9bffb0', weight: 700 });
    text(ctx, '[R] use', 180, by + 28, { size: 10, color: '#8aa0c8' });
    // lumen
    text(ctx, `◈ ${commas(p.lumen)}`, 250, by + 12, { size: 15, color: '#ffd97a', weight: 700 });

    // banner (area name)
    if (this.bannerTime > 0) {
      const a = Math.min(1, this.bannerTime) * Math.min(1, (3.0 - this.bannerTime) * 3);
      text(ctx, this.bannerText, VW / 2, 70, { size: 30, weight: 800, align: 'center', color: '#eaf2ff', glow: '#7fd4ff', alpha: a });
    }

    // toasts (top-right)
    let ty = 36;
    for (const t of this.toasts) {
      const a = clamp(t.life / t.max * 1.5, 0, 1);
      text(ctx, t.text, VW - 22, ty, { size: 15, align: 'right', color: t.color, alpha: a, weight: 700, glow: t.color });
      ty += 24;
    }

    // mute indicator
    if (g.audio.muted) text(ctx, '🔇 muted [M]', VW - 22, VH - 18, { size: 11, align: 'right', color: '#8aa0c8' });
  }

  drawBossBar(ctx, boss) {
    if (!boss || boss.dead) return;
    const w = 560, x = (VW - w) / 2, y = VH - 40;
    text(ctx, boss.title || boss.name, VW / 2, y - 14, { size: 16, align: 'center', weight: 800, color: '#fff', glow: boss.accent });
    bar(ctx, x, y, w, 14, boss.hp / boss.maxHp, boss.accent);
    if (boss.phase === 2) text(ctx, 'ENRAGED', x + w - 4, y - 14, { size: 11, align: 'right', color: '#ff9bd0', weight: 800 });
  }

  drawPrompt(ctx, str) {
    const w = ctx.measureText(str).width;
    panel(ctx, VW / 2 - 130, VH - 120, 260, 38, 0.7);
    text(ctx, str, VW / 2, VH - 101, { size: 15, align: 'center', color: '#eaf2ff', weight: 700 });
  }

  drawDialogue(ctx, line, shown) {
    const x = 80, y = VH - 150, w = VW - 160, h = 120;
    panel(ctx, x, y, w, h, 0.92);
    if (line.who) {
      panel(ctx, x + 18, y - 18, Math.max(90, line.who.length * 12 + 28), 34, 0.95, '#ffd97a');
      text(ctx, line.who, x + 32, y - 1, { size: 16, weight: 800, color: '#ffd97a', glow: '#ffd97a' });
    }
    // wrap text
    const str = line.text.slice(0, shown);
    this._wrap(ctx, str, x + 28, y + 30, w - 56, 24, { size: 17, color: '#eaf2ff' });
    // advance prompt
    const blink = (Math.floor(performance.now() / 400) % 2) === 0;
    if (blink) text(ctx, '▼ [Enter]', x + w - 30, y + h - 18, { size: 13, align: 'right', color: '#9fb3d8' });
  }

  _wrap(ctx, str, x, y, maxW, lh, opts) {
    ctx.save();
    ctx.font = `${opts.size}px ${FONT}`;
    const words = str.split(' ');
    let line = '', yy = y;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) {
        text(ctx, line, x, yy, opts); line = word; yy += lh;
      } else line = test;
    }
    if (line) text(ctx, line, x, yy, opts);
    ctx.restore();
  }

  // ---------- Title ----------
  drawTitleBg(ctx, t) {
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, VW, VH);
    const g = ctx.createRadialGradient(VW / 2, VH * 0.35, 60, VW / 2, VH * 0.35, VH);
    g.addColorStop(0, '#162152'); g.addColorStop(1, '#05060f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    // stars
    for (let i = 0; i < 90; i++) {
      const x = (i * 137.5 % VW);
      const y = (i * 97.3 % VH);
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.globalAlpha = 0.2 + tw * 0.6;
      ctx.fillStyle = i % 7 === 0 ? '#ffd97a' : '#bfe0ff';
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  drawTitle(ctx, t, items, sel, hasSave) {
    this.drawTitleBg(ctx, t);
    // floating key glyph
    ctx.save();
    ctx.translate(VW / 2, VH * 0.30 + Math.sin(t) * 6);
    ctx.rotate(Math.sin(t * 0.6) * 0.1);
    ctx.font = '64px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#7fd4ff'; ctx.shadowBlur = 24;
    ctx.fillText('🗝️', 0, 0);
    ctx.restore();

    text(ctx, 'KEYSOUL', VW / 2, VH * 0.46, { size: 64, weight: 800, align: 'center', color: '#eaf2ff', glow: '#7fd4ff' });
    text(ctx, 'E C H O E S   O F   T H E   H E A R T', VW / 2, VH * 0.55, { size: 14, align: 'center', color: '#ffd97a' });

    const startY = VH * 0.66;
    items.forEach((it, i) => {
      const disabled = it.disabled;
      const selected = i === sel;
      const y = startY + i * 38;
      if (selected) {
        panel(ctx, VW / 2 - 130, y - 16, 260, 32, 0.6);
        text(ctx, '◆', VW / 2 - 110, y, { size: 14, color: '#ffd97a', align: 'center' });
      }
      text(ctx, it.label, VW / 2, y, {
        size: 19, align: 'center', weight: selected ? 800 : 600,
        color: disabled ? '#5a6480' : selected ? '#ffd97a' : '#cdd9f0',
        glow: selected ? '#7fd4ff' : null,
      });
    });
    text(ctx, 'Move: WASD / Arrows   Confirm: Enter   ·  An original action-RPG', VW / 2, VH - 22, { size: 12, align: 'center', color: '#6f80a6' });
  }

  // ---------- generic centered menu ----------
  drawMenu(ctx, title, items, sel, extraLines = []) {
    ctx.fillStyle = 'rgba(3,5,14,0.72)';
    ctx.fillRect(0, 0, VW, VH);
    const h = 120 + items.length * 38 + extraLines.length * 20;
    const w = 360, x = (VW - w) / 2, y = (VH - h) / 2;
    panel(ctx, x, y, w, h, 0.95);
    text(ctx, title, VW / 2, y + 32, { size: 24, align: 'center', weight: 800, color: '#eaf2ff', glow: '#7fd4ff' });

    let ly = y + 64;
    for (const l of extraLines) { text(ctx, l, VW / 2, ly, { size: 13, align: 'center', color: '#9fb3d8' }); ly += 20; }

    const startY = ly + 16;
    items.forEach((it, i) => {
      const selected = i === sel;
      const yy = startY + i * 38;
      if (selected) panel(ctx, x + 30, yy - 16, w - 60, 30, 0.5);
      text(ctx, it.label, VW / 2, yy, {
        size: 18, align: 'center', weight: selected ? 800 : 600,
        color: it.disabled ? '#5a6480' : selected ? '#ffd97a' : '#cdd9f0',
      });
    });
  }

  drawControls(ctx) {
    ctx.fillStyle = 'rgba(3,5,14,0.85)';
    ctx.fillRect(0, 0, VW, VH);
    const w = 520, x = (VW - w) / 2, y = 60, h = 400;
    panel(ctx, x, y, w, h, 0.95);
    text(ctx, 'Controls', VW / 2, y + 30, { size: 24, align: 'center', weight: 800, color: '#eaf2ff', glow: '#7fd4ff' });
    const rows = [
      ['Move', 'WASD / Arrow keys'],
      ['Attack (combo)', 'J'],
      ['Cast magic', 'K'],
      ['Swap spell', 'Q'],
      ['Dodge roll', 'Shift / Space'],
      ['Lock-on', 'L'],
      ['Use Elixir', 'R'],
      ['Interact / Confirm', 'Enter / E'],
      ['Pause', 'Esc / P'],
      ['Mute', 'M'],
    ];
    let ry = y + 70;
    for (const [a, b] of rows) {
      text(ctx, a, x + 40, ry, { size: 15, color: '#cdd9f0' });
      text(ctx, b, x + w - 40, ry, { size: 15, align: 'right', color: '#ffd97a', weight: 700 });
      ry += 31;
    }
    text(ctx, 'Magic costs MP — landing melee hits restores it.', VW / 2, y + h - 40, { size: 12, align: 'center', color: '#9fb3d8' });
    text(ctx, '[Esc] back', VW / 2, y + h - 18, { size: 13, align: 'center', color: '#7fd4ff' });
  }

  drawFade(ctx, alpha, color = '#000') {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.fillStyle = color; ctx.fillRect(0, 0, VW, VH); ctx.restore();
  }
}
