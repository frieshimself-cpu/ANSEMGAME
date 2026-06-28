// player.js — the hero: movement, combo melee, magic, dodge-roll, stats & leveling.
import { clamp, lerp, dist, angleTo, lenDir, TAU, angleDiff } from '../engine/utils.js';
import { drawHero, drawKey } from '../engine/sprites.js';

const SPELLS = {
  ember: { name: 'Ember', cost: 8, cd: 0.45, color: '#ff8a3c', kind: 'ember', radius: 9, speed: 360, life: 1.1, aoe: 46, knockback: 150, baseDmg: 14, magScale: 1.6 },
  frost: { name: 'Frost', cost: 10, cd: 0.5, color: '#9fe8ff', kind: 'frost', radius: 8, speed: 300, life: 1.3, pierce: true, slow: 0.5, knockback: 60, baseDmg: 10, magScale: 1.2 },
  surge: { name: 'Surge', cost: 12, cd: 0.55, color: '#fff07a', kind: 'surge', radius: 7, speed: 620, life: 0.7, pierce: true, knockback: 90, baseDmg: 18, magScale: 2.0 },
  mend: { name: 'Mend', cost: 16, cd: 0.8, color: '#9bffb0', kind: 'heal', baseHeal: 24, magScale: 2.0 },
};
export const SPELL_INFO = SPELLS;

const ATTACK_DUR = [0.30, 0.28, 0.40];     // per combo step
const ATTACK_ACTIVE = [[0.07, 0.20], [0.06, 0.18], [0.08, 0.26]];
const COMBO_WINDOW = 0.34;
const DODGE_DUR = 0.34;
const DODGE_IFRAMES = 0.26;
const DODGE_CD = 0.5;
const DODGE_SPEED = 360;

export function xpToNext(level) { return Math.floor(18 * Math.pow(level, 1.55)) + 12; }

export class Player {
  constructor(stats) {
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.radius = 13;
    this.facing = 0;          // radians
    this.faceLeft = false;
    this.speed = 188;

    // stats
    this.level = stats.level;
    this.xp = stats.xp;
    this.maxHp = stats.maxHp;
    this.hp = clamp(stats.hp, 1, stats.maxHp);
    this.maxMp = stats.maxMp;
    this.mp = clamp(stats.mp, 0, stats.maxMp);
    this.str = stats.str;
    this.mag = stats.mag;
    this.lumen = stats.lumen;
    this.elixirs = stats.elixirs;
    this.spell = stats.spell || 'ember';
    this.spellsUnlocked = stats.spellsUnlocked ? [...stats.spellsUnlocked] : ['ember'];
    if (!this.spellsUnlocked.includes(this.spell)) this.spell = this.spellsUnlocked[0];

    // state
    this.state = 'idle';      // idle|walk|attack|dodge|cast|hurt|dead
    this.t = 0;
    this.walkPhase = 0;
    this.invuln = 0;
    this.hurtTimer = 0;
    this.flash = 0;

    // attack
    this.attackStep = 0;
    this.attackElapsed = 0;
    this.comboTimer = 0;
    this.attackBuffered = false;
    this._swingHits = new Set();

    // dodge / cast
    this.dodgeTimer = 0;
    this.dodgeCd = 0;
    this.castTimer = 0;
    this.spellCd = {};

    // misc
    this.target = null;       // lock-on target
    this.lockOn = false;
    this.mpRegen = 2.2;       // passive mp/sec
    this.dead = false;
    this.slowT = 0; this.slowFactor = 1;
  }

  exportStats() {
    return {
      level: this.level, xp: this.xp, hp: Math.ceil(this.hp), maxHp: this.maxHp,
      mp: Math.ceil(this.mp), maxMp: this.maxMp, str: this.str, mag: this.mag,
      lumen: this.lumen, elixirs: this.elixirs, spell: this.spell,
      spellsUnlocked: [...this.spellsUnlocked],
    };
  }

  get attackDur() { return ATTACK_DUR[this.attackStep] || ATTACK_DUR[0]; }

  update(dt, g) {
    this.t += dt;
    if (this.dead) return;
    const input = g.input;

    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.flash = Math.max(0, this.flash - dt * 4);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    for (const k in this.spellCd) this.spellCd[k] = Math.max(0, this.spellCd[k] - dt);
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slowFactor = 1; }

    // passive MP regen
    this.mp = clamp(this.mp + this.mpRegen * dt, 0, this.maxMp);

    // lock-on management
    if (input.pressed('lock')) this._toggleLock(g);
    if (this.target && (this.target.dead || dist(this.x, this.y, this.target.x, this.target.y) > 560)) {
      this.target = null;
    }

    // spell cycling (Q cycles through unlocked spells; E is reserved for interact/confirm)
    if (input.justDown.has('KeyQ')) this._cycleSpell(1, g);

    // item
    if (input.pressed('item')) this.useElixir(g);

    // state updates
    switch (this.state) {
      case 'attack': this._updateAttack(dt, g); break;
      case 'dodge': this._updateDodge(dt, g); break;
      case 'cast': this._updateCast(dt, g); break;
      case 'hurt': this._updateHurt(dt, g); break;
      default: this._updateFree(dt, g); break;
    }

    // queued attack buffering during attack recovery
    if (input.pressed('attack') && (this.state === 'attack')) this.attackBuffered = true;
  }

  _updateFree(dt, g) {
    const input = g.input;
    const ax = input.moveAxis();
    const moving = ax.mag > 0.08;

    // start actions
    if (input.pressed('dodge') && this.dodgeCd <= 0) { this._startDodge(ax, g); return; }
    if (input.pressed('attack')) { this._startAttack(g); return; }
    if (input.pressed('magic')) { this._startCast(g); return; }

    // movement
    const targetVx = ax.x * this.speed * this.slowFactor;
    const targetVy = ax.y * this.speed * this.slowFactor;
    const accel = moving ? 14 : 18;
    this.vx = lerp(this.vx, targetVx, 1 - Math.pow(0.001, dt * (accel / 10)));
    this.vy = lerp(this.vy, targetVy, 1 - Math.pow(0.001, dt * (accel / 10)));

    this._move(dt, g);

    if (moving) {
      this.facing = Math.atan2(ax.y, ax.x);
      this.walkPhase += dt * (1.2 + ax.mag);
      this.state = 'walk';
    } else {
      this.state = 'idle';
    }
    // face lock target if locked
    if (this.target) this.facing = angleTo(this.x, this.y, this.target.x, this.target.y);
    this.faceLeft = Math.cos(this.facing) < -0.05 ? true : Math.cos(this.facing) > 0.05 ? false : this.faceLeft;
  }

  _move(dt, g) {
    const np = g.world.moveCircle(this.x, this.y, this.radius, this.vx * dt, this.vy * dt);
    this.x = np.x; this.y = np.y;
  }

  // ---- Attack ----
  _startAttack(g) {
    const next = (this.comboTimer > 0 && this.attackStep < 2) ? this.attackStep + 1 : 0;
    this.attackStep = next;
    this.state = 'attack';
    this.attackElapsed = 0;
    this.attackBuffered = false;
    this._swingHits.clear();
    this.vx *= 0.3; this.vy *= 0.3;
    // small lunge toward target/facing
    if (this.target) this.facing = angleTo(this.x, this.y, this.target.x, this.target.y);
    const lunge = lenDir(70, this.facing);
    this.vx += lunge.x; this.vy += lunge.y;
    this.faceLeft = Math.cos(this.facing) < 0;
    g.audio.swing();
  }

  _updateAttack(dt, g) {
    this.attackElapsed += dt;
    // decelerate the lunge
    this.vx *= Math.pow(0.001, dt);
    this.vy *= Math.pow(0.001, dt);
    this._move(dt, g);

    const [a0, a1] = ATTACK_ACTIVE[this.attackStep] || ATTACK_ACTIVE[0];
    if (this.attackElapsed >= a0 && this.attackElapsed <= a1) {
      this._doMeleeHit(g);
    }

    if (this.attackElapsed >= this.attackDur) {
      this.comboTimer = COMBO_WINDOW;
      if (this.attackBuffered && this.attackStep < 2) {
        this._startAttack(g);
      } else {
        this.attackStep = 0;
        this.state = 'idle';
      }
    }
  }

  _doMeleeHit(g) {
    const reach = 30;
    const hx = this.x + Math.cos(this.facing) * reach;
    const hy = this.y + Math.sin(this.facing) * reach;
    const hitR = 30;
    const dmgMul = [1, 1.1, 1.5][this.attackStep] || 1;
    const isFinisher = this.attackStep === 2;

    for (const e of g.enemies) {
      if (e.dead || this._swingHits.has(e.id)) continue;
      const d = dist(hx, hy, e.x, e.y);
      if (d <= hitR + e.radius) {
        // require enemy roughly in front
        const ang = angleTo(this.x, this.y, e.x, e.y);
        if (Math.abs(angleDiff(this.facing, ang)) > 1.35) continue;
        this._swingHits.add(e.id);
        const base = this.str * 1.6 + 4;
        const crit = Math.random() < 0.12;
        let dmg = base * dmgMul * (crit ? 1.8 : 1);
        const kb = isFinisher ? 320 : 150;
        e.hurt(dmg, this.facing, kb, g, crit);
        this.mp = clamp(this.mp + 4, 0, this.maxMp);
        g.addHitstop(isFinisher ? 0.07 : 0.04);
        g.cam.addShake(isFinisher ? 7 : 3);
        g.particles.burst(e.x, e.y, isFinisher ? 12 : 7, { color: '#dff0ff', speed: 150, life: 0.4, size: 3 });
        g.particles.ring(hx, hy, { color: '#7fd4ff', life: 0.25, size: 4, radius: 10 });
        if (!this.target && this.lockOn) this.target = e;
      }
    }
  }

  // ---- Dodge ----
  _startDodge(ax, g) {
    this.state = 'dodge';
    this.dodgeTimer = DODGE_DUR;
    this.invuln = Math.max(this.invuln, DODGE_IFRAMES);
    this.dodgeCd = DODGE_CD;
    const dir = ax.mag > 0.1 ? Math.atan2(ax.y, ax.x) : this.facing + Math.PI;
    this.facing = ax.mag > 0.1 ? dir : this.facing;
    const v = lenDir(DODGE_SPEED, dir);
    this.vx = v.x; this.vy = v.y;
    this.faceLeft = Math.cos(this.facing) < 0;
    g.audio.dodge();
    g.particles.burst(this.x, this.y, 6, { color: '#7fd4ff', speed: 80, life: 0.3, size: 2 });
  }

  _updateDodge(dt, g) {
    this.dodgeTimer -= dt;
    this.vx *= Math.pow(0.02, dt);
    this.vy *= Math.pow(0.02, dt);
    this._move(dt, g);
    if (this.t % 0.04 < dt) g.particles.trail(this.x, this.y, '#7fd4ff');
    if (this.dodgeTimer <= 0) this.state = 'idle';
  }

  // ---- Cast ----
  _startCast(g) {
    const sp = SPELLS[this.spell];
    if (!sp) { this.state = 'idle'; return; }
    if (this.mp < sp.cost || (this.spellCd[this.spell] || 0) > 0) {
      g.audio.menuBack();
      g.floats.info(this.x, this.y - 28, this.mp < sp.cost ? 'No MP' : '...', '#ff9bd0');
      this.state = 'idle';
      return;
    }
    this.state = 'cast';
    this.castTimer = 0.22;
    this.mp -= sp.cost;
    this.spellCd[this.spell] = sp.cd;
    if (this.target) this.facing = angleTo(this.x, this.y, this.target.x, this.target.y);
    this.faceLeft = Math.cos(this.facing) < 0;
    this.vx *= 0.2; this.vy *= 0.2;
    this._castEffect(g, sp);
  }

  _castEffect(g, sp) {
    g.audio.magic(sp.kind === 'heal' ? 'mend' : sp.kind);
    if (sp.kind === 'heal') {
      const amount = sp.baseHeal + this.mag * sp.magScale;
      this.hp = clamp(this.hp + amount, 0, this.maxHp);
      g.floats.heal(this.x, this.y, amount);
      for (let i = 0; i < 14; i++) g.particles.spawn(this.x + (Math.random() * 2 - 1) * 16, this.y + 8, { vx: 0, vy: -60 - Math.random() * 40, life: 0.7, size: 3, color: '#9bffb0', glow: true });
      g.particles.ring(this.x, this.y, { color: '#9bffb0', life: 0.5, size: 5, radius: 12 });
      return;
    }
    const dmg = sp.baseDmg + this.mag * sp.magScale;
    const aim = this.target ? angleTo(this.x, this.y, this.target.x, this.target.y) : this.facing;
    const ox = this.x + Math.cos(aim) * 20, oy = this.y + Math.sin(aim) * 20;
    if (sp.kind === 'surge') {
      // fast triple? single fast piercing bolt
      g.projectiles.spawn({ x: ox, y: oy, angle: aim, speed: sp.speed, radius: sp.radius, damage: dmg, life: sp.life, owner: 'player', kind: 'surge', color: sp.color, pierce: true, knockback: sp.knockback });
    } else if (sp.kind === 'frost') {
      for (const off of [-0.18, 0, 0.18]) {
        g.projectiles.spawn({ x: ox, y: oy, angle: aim + off, speed: sp.speed, radius: sp.radius, damage: dmg, life: sp.life, owner: 'player', kind: 'frost', color: sp.color, pierce: true, slow: sp.slow, knockback: sp.knockback });
      }
    } else { // ember
      g.projectiles.spawn({ x: ox, y: oy, angle: aim, speed: sp.speed, radius: sp.radius, damage: dmg, life: sp.life, owner: 'player', kind: 'ember', color: sp.color, aoe: sp.aoe, knockback: sp.knockback });
    }
    g.particles.burst(ox, oy, 8, { color: sp.color, speed: 120, life: 0.3, size: 3, dir: aim, spread: 0.5 });
  }

  _updateCast(dt, g) {
    this.castTimer -= dt;
    this.vx *= Math.pow(0.01, dt); this.vy *= Math.pow(0.01, dt);
    this._move(dt, g);
    if (this.castTimer <= 0) this.state = 'idle';
  }

  // ---- Hurt ----
  _updateHurt(dt, g) {
    this.hurtTimer -= dt;
    this.vx *= Math.pow(0.02, dt); this.vy *= Math.pow(0.02, dt);
    this._move(dt, g);
    if (this.hurtTimer <= 0) this.state = 'idle';
  }

  takeDamage(amount, fromX, fromY, g) {
    if (this.dead || this.invuln > 0 || this.state === 'dodge') return false;
    this.hp -= amount;
    this.flash = 1;
    this.invuln = 0.7;
    this.hurtTimer = 0.28;
    this.state = 'hurt';
    const ang = angleTo(fromX, fromY, this.x, this.y);
    const kb = lenDir(260, ang);
    this.vx = kb.x; this.vy = kb.y;
    g.audio.hurt();
    g.cam.addShake(8);
    g.floats.damage(this.x, this.y, amount);
    g.particles.burst(this.x, this.y, 8, { color: '#ff6a8a', speed: 130, life: 0.4 });
    g.addHitstop(0.05);
    if (this.hp <= 0) { this.hp = 0; this.die(g); }
    return true;
  }

  applySlow(factor, dur) {
    this.slowFactor = Math.min(this.slowFactor, factor);
    this.slowT = Math.max(this.slowT, dur);
  }

  die(g) {
    this.dead = true;
    this.state = 'dead';
    g.audio.gameOver();
    g.particles.burst(this.x, this.y, 24, { color: '#7fd4ff', speed: 160, life: 0.8 });
    g.onPlayerDeath();
  }

  useElixir(g) {
    if (this.elixirs <= 0 || this.hp >= this.maxHp) {
      if (this.elixirs <= 0) g.floats.info(this.x, this.y - 28, 'No Elixirs', '#ff9bd0');
      return;
    }
    this.elixirs--;
    const amount = Math.round(this.maxHp * 0.5);
    this.hp = clamp(this.hp + amount, 0, this.maxHp);
    g.audio.heal();
    g.floats.heal(this.x, this.y, amount);
    g.particles.ring(this.x, this.y, { color: '#9bffb0', life: 0.5, size: 5, radius: 12 });
  }

  gainXp(amount, g) {
    this.xp += amount;
    let leveled = false;
    while (this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      this.maxHp += 8; this.maxMp += 4; this.str += 1;
      if (this.level % 2 === 0) this.mag += 1;
      this.hp = this.maxHp; this.mp = this.maxMp;
      leveled = true;
    }
    if (leveled) {
      g.audio.levelUp();
      g.floats.info(this.x, this.y - 34, 'LEVEL UP!', '#ffd97a');
      g.particles.burst(this.x, this.y, 26, { color: '#ffd97a', speed: 150, life: 0.8 });
      g.particles.ring(this.x, this.y, { color: '#ffd97a', life: 0.6, size: 6, radius: 16 });
    }
  }

  gainLumen(amount) { this.lumen += amount; }
  addElixir(n = 1) { this.elixirs += n; }

  unlockSpell(id, g) {
    if (!this.spellsUnlocked.includes(id)) {
      this.spellsUnlocked.push(id);
      this.spell = id;
      g.floats.info(this.x, this.y - 40, `Learned ${SPELLS[id].name}!`, SPELLS[id].color);
    }
  }

  _cycleSpell(dir, g) {
    if (this.spellsUnlocked.length <= 1) return;
    let i = this.spellsUnlocked.indexOf(this.spell);
    i = (i + dir + this.spellsUnlocked.length) % this.spellsUnlocked.length;
    this.spell = this.spellsUnlocked[i];
    g.audio.menuMove();
  }

  _toggleLock(g) {
    if (this.target) { this.target = null; this.lockOn = false; g.audio.menuBack(); return; }
    // find nearest visible enemy
    let best = null, bd = Infinity;
    for (const e of g.enemies) {
      if (e.dead) continue;
      const d = dist(this.x, this.y, e.x, e.y);
      if (d < 480 && d < bd) { bd = d; best = e; }
    }
    if (best) { this.target = best; this.lockOn = true; g.audio.menuOk(); }
    else g.audio.menuBack();
  }

  draw(ctx, g) {
    if (this.dead) {
      // fading collapse
      ctx.save(); ctx.globalAlpha = clamp(1 - this.t * 0.0, 0, 1); ctx.restore();
    }
    // lock-on reticle on target
    if (this.target && !this.target.dead) {
      const e = this.target;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(this.t * 2);
      ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.9;
      const rr = e.radius + 10;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        ctx.beginPath();
        ctx.arc(0, 0, rr, a + 0.2, a + 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }

    const swing = this.state === 'attack' ? clamp(this.attackElapsed / this.attackDur, 0, 1) : 0;
    drawHero(ctx, this.x, this.y, {
      faceLeft: this.faceLeft, state: this.state, t: this.t,
      walk: this.walkPhase, swing, flash: this.flash, invuln: this.invuln > 0,
      tunic: '#3f73c4', tunic2: '#2b4f8c',
    });

    // attack arc effect
    if (this.state === 'attack') {
      const [a0, a1] = ATTACK_ACTIVE[this.attackStep] || ATTACK_ACTIVE[0];
      if (this.attackElapsed >= a0 - 0.02 && this.attackElapsed <= a1 + 0.05) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.facing);
        ctx.globalCompositeOperation = 'lighter';
        const p = clamp((this.attackElapsed - a0) / (a1 - a0), 0, 1);
        ctx.globalAlpha = (1 - p) * 0.8;
        ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 5;
        ctx.beginPath();
        const spread = this.attackStep === 2 ? 1.6 : 1.1;
        ctx.arc(8, 0, 34, -spread + p * spread * 2, spread + p * 0.4);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}
