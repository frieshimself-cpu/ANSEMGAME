// world.js — current area: collision, background rendering, gateways, NPCs, pickups.
import { clamp, circleRect, dist, TAU, rand, mixHex, makeRng } from '../engine/utils.js';
import { drawProp, drawDeco, drawGateway } from '../engine/sprites.js';
import { getWorld } from '../data/worlds.js';

export class World {
  constructor(areaId) {
    const data = getWorld(areaId);
    this.id = areaId;
    this.data = data;
    this.name = data.name;
    this.kind = data.kind;
    this.theme = data.theme;
    this.bounds = { w: data.bounds.w, h: data.bounds.h };
    this.activeBounds = { x: 0, y: 0, w: data.bounds.w, h: data.bounds.h };
    this.obstacles = (data.obstacles || []).map((o) => ({ ...o }));
    this.deco = (data.deco || []).map((d) => ({ ...d }));
    this.waterEdges = (data.waterEdges || []).map((w) => ({ ...w }));
    this.gateways = (data.gateways || []).map((gw) => ({ ...gw }));
    this.npcs = (data.npcs || []).map((n) => ({ ...n }));
    this.pickups = [];
    this.t = 0;
    this.rng = makeRng(this._hashId(areaId));
    this.litFlash = 0; // brief brighten when world relit
  }

  _hashId(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------- collision ----------
  _hitsObstacle(x, y, r) {
    for (const o of this.obstacles) if (circleRect(x, y, r, o)) return true;
    return false;
  }

  moveCircle(x, y, r, dx, dy) {
    const b = this.activeBounds;
    let nx = x + dx;
    if (!this._hitsObstacle(nx, y, r)) x = nx;
    let ny = y + dy;
    if (!this._hitsObstacle(x, ny, r)) y = ny;
    x = clamp(x, b.x + r, b.x + b.w - r);
    y = clamp(y, b.y + r, b.y + b.h - r);
    return { x, y };
  }

  setArena(rect) { this.activeBounds = { ...rect }; }
  clearArena() { this.activeBounds = { x: 0, y: 0, w: this.bounds.w, h: this.bounds.h }; }

  // ---------- pickups ----------
  spawnPickup(x, y, kind) {
    this.pickups.push({ x, y, kind, t: 0, vy: -60, gy: y, by: 0 });
  }

  updatePickups(dt, g) {
    const p = g.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.t += dt;
      pk.by = Math.sin(pk.t * 4) * 3;
      if (!p.dead && dist(pk.x, pk.y, p.x, p.y) < p.radius + 16) {
        if (pk.kind === 'elixir') { p.addElixir(1); g.audio.pickup(); g.floats.info(pk.x, pk.y, '+Elixir', '#9bffb0'); }
        else { const amt = 8; p.gainLumen(amt); g.audio.lumen(); g.floats.info(pk.x, pk.y, `+${amt}◈`, '#ffd97a'); }
        this.pickups.splice(i, 1);
      }
    }
  }

  // ---------- gateway helpers ----------
  isLocked(gw, clearedBosses) { return !!(gw.lockBoss && !clearedBosses.includes(gw.lockBoss)); }

  gatewayNear(px, py, range = 70) {
    let best = null, bd = Infinity;
    for (const gw of this.gateways) {
      const d = dist(px, py, gw.x, gw.y);
      if (d < gw.r + range && d < bd) { bd = d; best = gw; }
    }
    return best;
  }

  npcNear(px, py, range = 46) {
    let best = null, bd = Infinity;
    for (const n of this.npcs) {
      const d = dist(px, py, n.x, n.y);
      if (d < range && d < bd) { bd = d; best = n; }
    }
    return best;
  }

  update(dt) { this.t += dt; if (this.litFlash > 0) this.litFlash = Math.max(0, this.litFlash - dt); }

  // ---------- rendering ----------
  drawGround(ctx, cam) {
    const th = this.theme;
    const vx = cam.x, vy = cam.y, vw = cam.viewW, vh = cam.viewH;

    // base gradient
    const lit = this.litFlash > 0 ? 0.4 : 0;
    const g0 = mixHex(th.ground, '#ffffff', lit * 0.3);
    const g1 = mixHex(th.ground2, '#ffffff', lit * 0.2);
    const grad = ctx.createLinearGradient(0, vy, 0, vy + vh);
    grad.addColorStop(0, g0); grad.addColorStop(1, g1);
    ctx.fillStyle = grad;
    ctx.fillRect(vx - 20, vy - 20, vw + 40, vh + 40);

    // textured tiles
    this._drawTexture(ctx, cam);

    // water
    if (this.waterEdges.length) this._drawWater(ctx, cam);

    // bounds border
    ctx.save();
    ctx.strokeStyle = mixHex(th.fog, th.accent, 0.25);
    ctx.lineWidth = 12; ctx.globalAlpha = 0.5;
    ctx.strokeRect(0, 0, this.bounds.w, this.bounds.h);
    ctx.restore();

    // arena barrier (during boss)
    if (this.activeBounds.w < this.bounds.w || this.activeBounds.h < this.bounds.h) {
      const a = this.activeBounds;
      ctx.save();
      ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.25 + Math.sin(this.t * 4) * 0.1;
      ctx.lineWidth = 6; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -this.t * 30;
      ctx.strokeRect(a.x + 3, a.y + 3, a.w - 6, a.h - 6);
      ctx.restore();
    }
  }

  _drawTexture(ctx, cam) {
    const tile = 72;
    const th = this.theme;
    const x0 = Math.floor((cam.x - tile) / tile) * tile;
    const y0 = Math.floor((cam.y - tile) / tile) * tile;
    const x1 = cam.x + cam.viewW + tile;
    const y1 = cam.y + cam.viewH + tile;
    ctx.save();
    for (let x = x0; x < x1; x += tile) {
      for (let y = y0; y < y1; y += tile) {
        // deterministic per-tile pseudo-random
        const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        const r1 = (h % 1000) / 1000;
        const r2 = ((h >> 10) % 1000) / 1000;
        const px = x + r1 * tile, py = y + r2 * tile;
        ctx.globalAlpha = 0.10;
        switch (th.style) {
          case 'station':
            ctx.fillStyle = th.accent;
            ctx.fillRect(px, py, 1.6, 1.6);
            break;
          case 'shore':
            ctx.fillStyle = '#d8cda0'; ctx.globalAlpha = 0.08;
            ctx.fillRect(px, py, 2.2, 2.2);
            break;
          case 'forest':
            ctx.strokeStyle = '#2c6a36'; ctx.globalAlpha = 0.12; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 2, py - 6); ctx.stroke();
            break;
          case 'spire':
            ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.05; ctx.lineWidth = 1;
            ctx.strokeRect(x, y, tile, tile);
            break;
          case 'throne':
            ctx.fillStyle = th.accent; ctx.globalAlpha = 0.05;
            ctx.beginPath(); ctx.arc(px, py, 1.4, 0, TAU); ctx.fill();
            break;
          default: break;
        }
      }
    }
    ctx.restore();
  }

  _drawWater(ctx, cam) {
    const th = this.theme;
    ctx.save();
    for (const w of this.waterEdges) {
      const grad = ctx.createLinearGradient(0, w.y, 0, w.y + w.h);
      grad.addColorStop(0, mixHex(th.water || '#0c2a48', '#000', 0.1));
      grad.addColorStop(1, th.water || '#0c2a48');
      ctx.fillStyle = grad;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      // ripples
      ctx.strokeStyle = th.accent; ctx.globalAlpha = 0.15; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const yy = w.y + (i + 0.5) * (w.h / 6) + Math.sin(this.t * 2 + i) * 3;
        ctx.beginPath();
        for (let xx = w.x; xx < w.x + w.w; xx += 40) {
          const ry = yy + Math.sin((xx + this.t * 60) * 0.03) * 3;
          if (xx === w.x) ctx.moveTo(xx, ry); else ctx.lineTo(xx, ry);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Gateways + flat decorations drawn under entities.
  drawPortalsAndDeco(ctx, clearedBosses) {
    // flat decorations
    for (const d of this.deco) {
      if (['lamp', 'throne'].includes(d.kind)) continue; // tall ones drawn with entities
      drawDeco(ctx, d.kind, d.x, d.y, this.t, this.theme);
    }
    // gateways
    for (const gw of this.gateways) {
      const locked = this.isLocked(gw, clearedBosses);
      drawGateway(ctx, gw.x, gw.y, gw.r, this.t, locked, this.theme.accent, gw.grand);
    }
    // pickups
    for (const pk of this.pickups) this._drawPickup(ctx, pk);
  }

  _drawPickup(ctx, pk) {
    ctx.save();
    ctx.translate(pk.x, pk.y + pk.by);
    ctx.globalCompositeOperation = 'lighter';
    if (pk.kind === 'elixir') {
      ctx.shadowColor = '#9bffb0'; ctx.shadowBlur = 10;
      ctx.fillStyle = '#9bffb0';
      ctx.beginPath(); ctx.ellipse(0, 0, 5, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#cfead0'; ctx.fillRect(-2, -10, 4, 4);
    } else {
      ctx.rotate(pk.t * 3);
      ctx.shadowColor = '#ffd97a'; ctx.shadowBlur = 10; ctx.fillStyle = '#ffd97a';
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 0); ctx.lineTo(0, 7); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Tall props + tall deco, returned as y-sortable drawables for the entity pass.
  getSortableProps() {
    const out = [];
    for (const o of this.obstacles) {
      out.push({ fy: o.y + o.h, draw: (ctx) => drawProp(ctx, o.kind, o.x, o.y, o.w, o.h, this.t, this.theme) });
    }
    for (const d of this.deco) {
      if (d.kind === 'lamp') out.push({ fy: d.y, draw: (ctx) => drawDeco(ctx, 'lamp', d.x, d.y, this.t, this.theme) });
      if (d.kind === 'throne') out.push({ fy: d.y - 40, draw: (ctx) => drawDeco(ctx, 'throne', d.x, d.y, this.t, this.theme) });
    }
    return out;
  }
}
