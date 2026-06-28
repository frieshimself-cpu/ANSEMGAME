// sprites.js — procedural rendering of characters, enemies, bosses, and props.
// Everything is drawn with Canvas paths; no image assets are loaded.
import { TAU } from './utils.js';

export function shadowEllipse(ctx, x, y, rx, ry, alpha = 0.35) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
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

// The signature weapon: a "Radiant Key" drawn from the hilt (origin) along +x.
export function drawKey(ctx, length, color = '#cfe8ff', glow = '#7fd4ff', alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 12;
  // grip
  ctx.strokeStyle = '#caa86a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(2, 0); ctx.stroke();
  // guard
  ctx.fillStyle = '#ffd97a';
  roundRect(ctx, 0, -7, 6, 14, 2); ctx.fill();
  // shaft
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(length - 8, 0); ctx.stroke();
  // teeth (key bit)
  ctx.fillStyle = color;
  roundRect(ctx, length - 12, -2, 12, 4, 1); ctx.fill();
  roundRect(ctx, length - 12, 2, 4, 8, 1); ctx.fill();
  roundRect(ctx, length - 4, 2, 4, 5, 1); ctx.fill();
  // keychain token at hilt
  ctx.shadowBlur = 8;
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(-9, 5, 3.5, 0, TAU); ctx.fill();
  ctx.restore();
}

// Hero / NPC humanoid.
export function drawHero(ctx, x, y, o = {}) {
  const {
    faceLeft = false, state = 'idle', t = 0, walk = 0, swing = 0, scale = 1,
    tunic = '#3f73c4', tunic2 = '#2b4f8c', skin = '#f0c9a3', hair = '#3a2a1f',
    flash = 0, invuln = false,
  } = o;

  ctx.save();
  ctx.translate(x, y);
  shadowEllipse(ctx, 0, 4, 17 * scale, 7 * scale, invuln ? 0.18 : 0.34);
  if (invuln && (Math.floor(t * 20) % 2 === 0)) ctx.globalAlpha = 0.45;
  ctx.scale(scale, scale);

  const dir = faceLeft ? -1 : 1;
  const bob = state === 'walk' ? Math.sin(walk * TAU) * 2 : Math.sin(t * 2.2) * 1.1;
  const stride = state === 'walk' ? Math.sin(walk * TAU) * 4 : 0;

  // legs
  ctx.fillStyle = '#26314a';
  roundRect(ctx, -8 + stride * 0.4, 0, 7, 12 - Math.abs(stride) * 0.3, 3); ctx.fill();
  roundRect(ctx, 2 - stride * 0.4, 0, 7, 12 - Math.abs(stride) * 0.3, 3); ctx.fill();

  // body / tunic
  const by = -16 + bob;
  const grad = ctx.createLinearGradient(0, by, 0, by + 20);
  grad.addColorStop(0, tunic); grad.addColorStop(1, tunic2);
  ctx.fillStyle = grad;
  roundRect(ctx, -10, by, 20, 22, 7); ctx.fill();
  // collar accent
  ctx.fillStyle = tunic2;
  roundRect(ctx, -10, by, 20, 5, 4); ctx.fill();

  // far arm
  ctx.fillStyle = skin;
  roundRect(ctx, -12 * dir, by + 3, 5, 12, 2.5); ctx.fill();

  // head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, by - 8, 9, 0, TAU); ctx.fill();
  // hair
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, by - 9, 9.5, Math.PI * 1.05, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath(); ctx.moveTo(dir * 8, by - 12); ctx.lineTo(dir * 13, by - 7); ctx.lineTo(dir * 6, by - 5); ctx.fill();
  // eye
  ctx.fillStyle = '#1a2233';
  ctx.beginPath(); ctx.arc(dir * 3.5, by - 8, 1.6, 0, TAU); ctx.fill();

  // near arm + weapon
  ctx.save();
  ctx.translate(dir * 8, by + 6);
  let armAng;
  if (state === 'attack') {
    // swing arc from up-back to down-front
    armAng = (-1.6 + swing * 2.6) * dir;
  } else if (state === 'cast') {
    armAng = (-1.2 + Math.sin(t * 8) * 0.1) * dir;
  } else {
    armAng = (0.5 + bob * 0.04) * dir;
  }
  ctx.rotate(armAng);
  ctx.fillStyle = skin;
  roundRect(ctx, -2.5, -2.5, 11, 5, 2.5); ctx.fill();
  // weapon in hand
  ctx.translate(9, 0);
  ctx.rotate(dir > 0 ? -0.2 : 0.2);
  if (dir < 0) ctx.scale(1, 1);
  drawKey(ctx, 30, '#dff0ff', '#7fd4ff', state === 'attack' ? 1 : 0.96);
  ctx.restore();

  if (flash > 0) {
    ctx.globalAlpha = flash;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -11, by - 18, 22, 40, 9); ctx.fill();
  }
  ctx.restore();
}

export function drawNpc(ctx, x, y, t, color = '#ffd97a') {
  drawHero(ctx, x, y, {
    state: 'idle', t, scale: 0.95, tunic: color, tunic2: '#222a3c',
    hair: '#2a2218', faceLeft: Math.sin(t * 0.4) > 0,
  });
}

// ───────── Enemies & bosses ─────────
function wobbleBlob(ctx, r, t, squish = 0.12) {
  ctx.beginPath();
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (1 + Math.sin(a * 3 + t * 4) * squish + Math.cos(a * 2 - t * 3) * squish * 0.6);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr * 0.92;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function glowEyes(ctx, accent, spread, ey, size = 2.6) {
  ctx.save();
  ctx.shadowColor = accent; ctx.shadowBlur = 10;
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(-spread, ey, size, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(spread, ey, size, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawEnemy(ctx, x, y, form, o = {}) {
  const { t = 0, r = 16, color = '#1b1f3a', accent = '#7fd4ff', flash = 0, hurt = 0, scale = 1 } = o;
  ctx.save();
  ctx.translate(x, y);
  shadowEllipse(ctx, 0, r * 0.7, r * 0.9, r * 0.4, 0.3);
  ctx.scale(scale, scale);

  const body = hurt > 0 ? '#ffffff' : color;

  switch (form) {
    case 'shade': {
      // antennae
      ctx.strokeStyle = body; ctx.lineWidth = 3;
      const sway = Math.sin(t * 5) * 4;
      ctx.beginPath(); ctx.moveTo(-5, -r * 0.7); ctx.quadraticCurveTo(-9 + sway, -r * 1.4, -3, -r * 1.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, -r * 0.7); ctx.quadraticCurveTo(9 + sway, -r * 1.4, 3, -r * 1.7); ctx.stroke();
      ctx.fillStyle = body; wobbleBlob(ctx, r, t); ctx.fill();
      // claw feet
      ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.6); ctx.lineTo(-r * 0.4, r * 0.95); ctx.lineTo(-r * 0.1, r * 0.6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.1, r * 0.6); ctx.lineTo(r * 0.4, r * 0.95); ctx.lineTo(r * 0.7, r * 0.6); ctx.fill();
      glowEyes(ctx, accent, r * 0.34, -r * 0.15, 2.6);
      break;
    }
    case 'flit': {
      // wings
      ctx.fillStyle = accent; ctx.globalAlpha = 0.5;
      const wf = Math.sin(t * 22) * 0.5 + 0.5;
      ctx.save(); ctx.rotate(-0.5 - wf); ctx.beginPath(); ctx.ellipse(-r, -r * 0.4, r * 0.9, r * 0.4, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(0.5 + wf); ctx.beginPath(); ctx.ellipse(r, -r * 0.4, r * 0.9, r * 0.4, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.globalAlpha = 1;
      ctx.fillStyle = body; wobbleBlob(ctx, r, t, 0.08); ctx.fill();
      glowEyes(ctx, accent, r * 0.3, -r * 0.1, 2.2);
      break;
    }
    case 'wisp': {
      const floaty = Math.sin(t * 2) * 3;
      ctx.translate(0, floaty);
      // tail
      ctx.fillStyle = color; ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.2); ctx.quadraticCurveTo(0, r * 2.2, r * 0.5, r * 0.2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 16; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, TAU); ctx.fill(); ctx.restore();
      break;
    }
    case 'brute': {
      ctx.fillStyle = body; wobbleBlob(ctx, r, t * 0.6, 0.06); ctx.fill();
      // heavy arms
      ctx.beginPath(); ctx.arc(-r * 0.95, r * 0.1, r * 0.45, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.95, r * 0.1, r * 0.45, 0, TAU); ctx.fill();
      // horns
      ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.7); ctx.lineTo(-r * 0.8, -r * 1.3); ctx.lineTo(-r * 0.2, -r * 0.85); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.7); ctx.lineTo(r * 0.8, -r * 1.3); ctx.lineTo(r * 0.2, -r * 0.85); ctx.fill();
      glowEyes(ctx, accent, r * 0.36, -r * 0.1, 3.2);
      break;
    }
    case 'sentinel': {
      ctx.rotate(Math.sin(t * 1.5) * 0.2);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0); ctx.closePath(); ctx.fill();
      // inner ring
      ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 12; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, TAU); ctx.fill(); ctx.restore();
      break;
    }

    // ── Bosses ──
    case 'tideMaw': {
      // tendrils
      ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const ph = t * 3 + i;
        ctx.beginPath();
        ctx.moveTo(i * r * 0.5, r * 0.3);
        ctx.quadraticCurveTo(i * r * 0.6 + Math.sin(ph) * 14, r * 1.3, i * r * 0.5 + Math.sin(ph) * 22, r * 1.9);
        ctx.stroke();
      }
      ctx.fillStyle = body; wobbleBlob(ctx, r, t * 0.8, 0.05); ctx.fill();
      // maw
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 18;
      ctx.fillStyle = '#04121f'; ctx.beginPath();
      ctx.ellipse(0, r * 0.2, r * 0.55, r * 0.35 * (0.7 + Math.sin(t * 4) * 0.3), 0, 0, TAU); ctx.fill();
      // teeth
      ctx.fillStyle = '#dff0ff';
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 7, r * 0.0); ctx.lineTo(i * 7 + 3, r * 0.32); ctx.lineTo(i * 7 + 6, r * 0.0); ctx.fill(); }
      ctx.restore();
      glowEyes(ctx, accent, r * 0.4, -r * 0.45, 5);
      break;
    }
    case 'thornHeart': {
      ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + Math.sin(t) * 0.1;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2, Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7);
        ctx.stroke();
      }
      ctx.fillStyle = body; wobbleBlob(ctx, r, t * 0.7, 0.07); ctx.fill();
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 20; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.4 * (0.8 + Math.sin(t * 3) * 0.2), 0, TAU); ctx.fill(); ctx.restore();
      glowEyes(ctx, '#04140a', r * 0.3, -r * 0.1, 3);
      break;
    }
    case 'gearwarden': {
      // rotating gear ring
      ctx.save(); ctx.rotate(t * 0.8); ctx.fillStyle = color;
      for (let i = 0; i < 10; i++) { ctx.save(); ctx.rotate((i / 10) * TAU); roundRect(ctx, r * 0.85, -5, 12, 10, 2); ctx.fill(); ctx.restore(); }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, TAU); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#15110a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, TAU); ctx.fill();
      // pendulum eye
      ctx.save(); ctx.rotate(Math.sin(t * 2) * 0.5);
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.5); ctx.stroke();
      ctx.shadowColor = accent; ctx.shadowBlur = 14; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, r * 0.5, 5, 0, TAU); ctx.fill(); ctx.restore();
      glowEyes(ctx, accent, r * 0.3, -r * 0.15, 3);
      break;
    }
    case 'hollowKing': {
      // cape
      ctx.fillStyle = '#0c0814';
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.4);
      ctx.quadraticCurveTo(-r * 1.6 + Math.sin(t * 2) * 8, r * 1.2, -r * 0.5, r * 1.5);
      ctx.lineTo(r * 0.5, r * 1.5);
      ctx.quadraticCurveTo(r * 1.6 + Math.sin(t * 2) * 8, r * 1.2, r * 0.8, -r * 0.4);
      ctx.closePath(); ctx.fill();
      // body
      ctx.fillStyle = body; wobbleBlob(ctx, r, t * 0.5, 0.03); ctx.fill();
      // crown
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 14; ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.7);
      ctx.lineTo(-r * 0.6, -r * 1.0); ctx.lineTo(-r * 0.3, -r * 0.75); ctx.lineTo(0, -r * 1.15);
      ctx.lineTo(r * 0.3, -r * 0.75); ctx.lineTo(r * 0.6, -r * 1.0); ctx.lineTo(r * 0.6, -r * 0.7);
      ctx.closePath(); ctx.fill(); ctx.restore();
      glowEyes(ctx, accent, r * 0.34, -r * 0.2, 4.5);
      break;
    }
    default: {
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      glowEyes(ctx, accent, r * 0.3, -r * 0.1);
    }
  }

  if (flash > 0) {
    ctx.globalAlpha = flash; ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, r * 1.1, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ───────── World props ─────────
export function drawProp(ctx, kind, x, y, w, h, t, theme = {}) {
  const accent = theme.accent || '#7fd4ff';
  ctx.save();
  ctx.translate(x + w / 2, y + h);
  shadowEllipse(ctx, 0, 0, w * 0.5, h * 0.18, 0.3);
  switch (kind) {
    case 'rock':
      ctx.fillStyle = '#3a4055'; ctx.beginPath();
      ctx.moveTo(-w / 2, 0); ctx.lineTo(-w * 0.35, -h); ctx.lineTo(w * 0.2, -h * 0.9); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2f40'; ctx.fillRect(-w / 2, -2, w, 2);
      break;
    case 'palm':
    case 'tree':
      ctx.fillStyle = '#5b3b22'; roundRect(ctx, -6, -h, 12, h, 4); ctx.fill();
      ctx.fillStyle = kind === 'palm' ? '#2f8a5b' : '#1f6e2f';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + t * 0.2;
        ctx.save(); ctx.translate(0, -h); ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(w * 0.5, 0, w * 0.55, 8, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      break;
    case 'crystal':
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 16; ctx.fillStyle = accent; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(0, -h * 1.3); ctx.lineTo(w * 0.45, -h * 0.4); ctx.lineTo(0, 0); ctx.lineTo(-w * 0.45, -h * 0.4); ctx.closePath(); ctx.fill(); ctx.restore();
      break;
    case 'pillar':
      ctx.fillStyle = '#3a3550'; roundRect(ctx, -w / 2, -h, w, h, 4); ctx.fill();
      ctx.fillStyle = '#4a4566'; roundRect(ctx, -w / 2 - 4, -h - 8, w + 8, 12, 4); ctx.fill();
      ctx.fillStyle = '#4a4566'; roundRect(ctx, -w / 2 - 4, -8, w + 8, 12, 4); ctx.fill();
      break;
    case 'gear':
      ctx.save(); ctx.translate(0, -h / 2); ctx.rotate(t * 0.6); ctx.fillStyle = '#6b5326';
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate((i / 8) * TAU); roundRect(ctx, w * 0.4, -5, 10, 10, 2); ctx.fill(); ctx.restore(); }
      ctx.beginPath(); ctx.arc(0, 0, w * 0.42, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a2d14'; ctx.beginPath(); ctx.arc(0, 0, w * 0.16, 0, TAU); ctx.fill(); ctx.restore();
      break;
    default:
      ctx.fillStyle = '#333'; roundRect(ctx, -w / 2, -h, w, h, 4); ctx.fill();
  }
  ctx.restore();
}

// Non-colliding decorations.
export function drawDeco(ctx, kind, x, y, t, theme = {}) {
  const accent = theme.accent || '#7fd4ff';
  ctx.save(); ctx.translate(x, y);
  switch (kind) {
    case 'lamp':
      ctx.strokeStyle = '#2a2f44'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 18; ctx.fillStyle = accent; ctx.globalAlpha = 0.85 + Math.sin(t * 2) * 0.1;
      ctx.beginPath(); ctx.arc(0, -38, 6, 0, TAU); ctx.fill(); ctx.restore();
      break;
    case 'glyph':
      ctx.save(); ctx.rotate(t * 0.3); ctx.strokeStyle = accent; ctx.globalAlpha = 0.4; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 50, Math.sin(a) * 50); ctx.lineTo(Math.cos(a) * 70, Math.sin(a) * 70); ctx.stroke(); }
      ctx.restore();
      break;
    case 'shell':
      ctx.fillStyle = '#caa0a8'; ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#a07a82'; ctx.lineWidth = 1.5;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(i * 3, -8); ctx.stroke(); }
      break;
    case 'bush':
      ctx.fillStyle = '#1f5a2a'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * 9, 0, 9, 0, TAU); ctx.fill(); }
      break;
    case 'mushroom':
      ctx.fillStyle = '#caa86a'; roundRect(ctx, -3, -8, 6, 8, 2); ctx.fill();
      ctx.fillStyle = '#b06a8a'; ctx.beginPath(); ctx.arc(0, -8, 9, Math.PI, 0); ctx.fill();
      break;
    case 'cog':
      ctx.save(); ctx.rotate(t * 0.5); ctx.strokeStyle = '#5a4a26'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16); ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.stroke(); } ctx.restore();
      break;
    case 'pipe':
      ctx.strokeStyle = '#4a3a1c'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.stroke();
      break;
    case 'throne':
      ctx.fillStyle = '#1a1228'; roundRect(ctx, -36, -70, 72, 70, 8); ctx.fill();
      ctx.fillStyle = '#241a36'; roundRect(ctx, -30, -64, 60, 50, 6); ctx.fill();
      ctx.save(); ctx.shadowColor = accent; ctx.shadowBlur = 16; ctx.strokeStyle = accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-30, -70); ctx.lineTo(-30, -96); ctx.lineTo(0, -80); ctx.lineTo(30, -96); ctx.lineTo(30, -70); ctx.stroke(); ctx.restore();
      break;
    default: break;
  }
  ctx.restore();
}

// Gateway portal.
export function drawGateway(ctx, x, y, r, t, locked, accent = '#7fd4ff', grand = false) {
  ctx.save();
  ctx.translate(x, y);
  const col = locked ? '#5a5a6a' : accent;
  shadowEllipse(ctx, 0, r * 0.5, r * 0.9, r * 0.3, 0.3);
  // base ring
  ctx.strokeStyle = col; ctx.lineWidth = grand ? 6 : 4;
  ctx.globalAlpha = locked ? 0.5 : 0.9;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.15, 0, 0, TAU); ctx.stroke();
  if (!locked) {
    // swirling portal fill
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, r - 4, r * 1.15 - 4, 0, 0, TAU); ctx.clip();
    for (let i = 0; i < 5; i++) {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = i % 2 ? accent : '#0a1430';
      ctx.beginPath(); ctx.arc(Math.sin(t + i) * 8, Math.cos(t * 0.7 + i) * 8, r * (1 - i * 0.16), 0, TAU); ctx.fill();
    }
    ctx.restore();
    // rising sparks
    ctx.globalAlpha = 0.8; ctx.fillStyle = accent;
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.4 + i / 4) % 1;
      ctx.globalAlpha = 0.8 * (1 - p);
      ctx.beginPath(); ctx.arc(Math.sin(i * 2 + t) * r * 0.4, r * 0.6 - p * r * 1.6, 2.2, 0, TAU); ctx.fill();
    }
  } else {
    // lock icon
    ctx.globalAlpha = 0.8; ctx.fillStyle = '#9a9ab0';
    roundRect(ctx, -9, -4, 18, 16, 3); ctx.fill();
    ctx.strokeStyle = '#9a9ab0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -4, 7, Math.PI, 0); ctx.stroke();
  }
  ctx.restore();
}
