// enemy.js — common enemy AI + multi-phase boss behaviors.
import { clamp, dist, angleTo, lenDir, rand, chance, TAU } from '../engine/utils.js';
import { drawEnemy } from '../engine/sprites.js';
import { makeEnemyStats } from '../data/enemies.js';

let NEXT_ID = 1;

export class Enemy {
  constructor(type, x, y) {
    const s = makeEnemyStats(type);
    this.id = NEXT_ID++;
    this.type = type;
    this.name = s.name;
    this.form = s.form;
    this.ai = s.ai;
    this.boss = !!s.boss;
    this.bossId = s.bossId || null;
    this.title = s.title || s.name;
    this.reward = s.reward || null;

    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.kvx = 0; this.kvy = 0;       // knockback velocity
    this.radius = s.radius;
    this.maxHp = s.hp;
    this.hp = s.hp;
    this.speed = s.speed;
    this.contactDamage = s.contactDamage;
    this.attackDamage = s.attackDamage;
    this.attackRange = s.attackRange;
    this.attackCd = s.attackCd;
    this.aggro = s.aggro;
    this.xp = s.xp;
    this.lumen = s.lumen;
    this.color = s.color;
    this.accent = s.accent;
    this.knockbackResist = s.knockbackResist;
    this.projectile = s.projectile;

    this.state = 'idle';
    this.t = rand(0, 10);
    this.hurtFlash = 0;
    this.attackTimer = rand(0.4, 1.2);
    this.touchCd = 0;
    this.dead = false;
    this.active = true;
    this.slowT = 0; this.slowFactor = 1;
    this.scale = 0;                   // spawn-in animation 0→1
    this.spawning = true;

    // boss internals
    this.phase = 1;
    this.action = null;
    this.aPhase = 'tele';
    this.aTime = 0;
    this.actTimer = 1.4;
    this.telegraph = 0;
    this.aimAng = 0;
    this.dashVx = 0; this.dashVy = 0;
    this.hitThisDash = false;
    this.enraged = false;
  }

  // ---------- damage ----------
  hurt(dmg, dir, kb, g, crit = false) {
    if (this.dead) return;
    this.hp -= dmg;
    this.hurtFlash = 0.12;
    if (this.spawning) { this.spawning = false; this.scale = 1; }
    const force = kb * (1 - this.knockbackResist);
    if (force > 0) { const v = lenDir(force, dir); this.kvx += v.x; this.kvy += v.y; }
    g.floats.damage(this.x, this.y, dmg, crit);
    g.particles.burst(this.x, this.y, this.boss ? 8 : 5, { color: this.accent, speed: 120, life: 0.3, size: 2.5 });
    if (this.boss) g.audio.bigHit(); else g.audio.hit();
    // frost slow flagged by projectile via applySlow
    if (this.hp <= 0) this.die(g);
  }

  applySlow(factor, dur) {
    this.slowFactor = Math.min(this.slowFactor, factor);
    this.slowT = Math.max(this.slowT, dur);
  }

  die(g) {
    if (this.dead) return;
    this.dead = true;
    g.particles.burst(this.x, this.y, this.boss ? 46 : 14, { color: this.accent, speed: this.boss ? 220 : 150, life: this.boss ? 0.9 : 0.5 });
    g.particles.ring(this.x, this.y, { color: this.accent, life: 0.6, size: this.boss ? 8 : 4, radius: this.radius });
    g.cam.addShake(this.boss ? 16 : 4);
    g.audio.hit();
    g.player.gainXp(this.xp, g);
    g.player.gainLumen(this.lumen);
    g.floats.info(this.x, this.y + 6, `+${this.lumen}◈`, '#ffd97a');
    if (!this.boss && chance(0.14)) g.world.spawnPickup(this.x, this.y, 'elixir');
    if (!this.boss && chance(0.5)) g.world.spawnPickup(this.x, this.y, 'lumen');
    if (this.boss) g.onBossDefeated(this);
  }

  // ---------- update ----------
  update(dt, g) {
    this.t += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.touchCd = Math.max(0, this.touchCd - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slowFactor = 1; }
    if (this.spawning) { this.scale = Math.min(1, this.scale + dt * 3); if (this.scale >= 1) this.spawning = false; }
    else this.scale = 1;

    // apply knockback decay
    const np = g.world.moveCircle(this.x, this.y, this.radius, this.kvx * dt, this.kvy * dt);
    this.x = np.x; this.y = np.y;
    this.kvx *= Math.pow(0.0015, dt); this.kvy *= Math.pow(0.0015, dt);

    if (this.dead) return;

    const p = g.player;
    const dToPlayer = dist(this.x, this.y, p.x, p.y);

    if (!this.spawning && !p.dead) {
      if (this.boss) this._updateBoss(dt, g, p, dToPlayer);
      else this._updateCommon(dt, g, p, dToPlayer);
    }

    // contact damage (all enemies)
    if (!p.dead && this.touchCd <= 0 && dToPlayer < this.radius + p.radius - 2) {
      if (p.takeDamage(this.contactDamage, this.x, this.y, g)) this.touchCd = 0.8;
    }
  }

  _moveToward(tx, ty, speed, dt, g, separate = true) {
    const ang = angleTo(this.x, this.y, tx, ty);
    let vx = Math.cos(ang) * speed * this.slowFactor;
    let vy = Math.sin(ang) * speed * this.slowFactor;
    if (separate) {
      // light separation from other enemies
      for (const o of g.enemies) {
        if (o === this || o.dead) continue;
        const d = dist(this.x, this.y, o.x, o.y);
        const min = this.radius + o.radius;
        if (d > 0 && d < min) {
          const push = (min - d) / min;
          vx += (this.x - o.x) / d * push * speed * 0.6;
          vy += (this.y - o.y) / d * push * speed * 0.6;
        }
      }
    }
    const np = g.world.moveCircle(this.x, this.y, this.radius, vx * dt, vy * dt);
    this.x = np.x; this.y = np.y;
  }

  // ---------- common AI ----------
  _updateCommon(dt, g, p, d) {
    const aim = angleTo(this.x, this.y, p.x, p.y);
    switch (this.ai) {
      case 'chaser': {
        if (d > this.aggro) { this.state = 'idle'; this._wander(dt, g); break; }
        if (this.state === 'telegraph') { this._telegraphStrike(dt, g, p, d, aim); break; }
        if (d <= this.attackRange && this.attackTimer <= 0) {
          this.state = 'telegraph'; this.aTime = 0; this.aimAng = aim;
        } else {
          this.state = 'chase';
          this._moveToward(p.x, p.y, this.speed, dt, g);
        }
        break;
      }
      case 'swarm': {
        if (d > this.aggro) { this._wander(dt, g); break; }
        const wobble = Math.sin(this.t * 8) * 0.6;
        const ang = aim + wobble;
        const sp = this.speed * this.slowFactor;
        const np = g.world.moveCircle(this.x, this.y, this.radius, Math.cos(ang) * sp * dt, Math.sin(ang) * sp * dt);
        this.x = np.x; this.y = np.y;
        this.state = 'chase';
        break;
      }
      case 'shooter': {
        if (d > this.aggro) { this._wander(dt, g); break; }
        const ideal = 220;
        if (d < ideal - 40) this._moveToward(p.x, p.y, -this.speed, dt, g); // back away
        else if (d > ideal + 60) this._moveToward(p.x, p.y, this.speed, dt, g);
        else {
          // strafe
          const sang = aim + Math.PI / 2 * (Math.sin(this.t * 0.7) > 0 ? 1 : -1);
          const sp = this.speed * 0.6 * this.slowFactor;
          const np = g.world.moveCircle(this.x, this.y, this.radius, Math.cos(sang) * sp * dt, Math.sin(sang) * sp * dt);
          this.x = np.x; this.y = np.y;
        }
        if (this.attackTimer <= 0 && d < this.attackRange) { this._shoot(g, aim); this.attackTimer = this.attackCd; }
        this.state = 'chase';
        break;
      }
      case 'charger': {
        if (d > this.aggro) { this._wander(dt, g); break; }
        if (this.state === 'charge') { this._doCharge(dt, g, p); break; }
        if (this.state === 'telegraph') {
          this.aTime += dt;
          if (this.aTime >= 0.55) {
            this.state = 'charge'; this.aTime = 0; this.hitThisDash = false;
            const v = lenDir(this.speed * 3.4, this.aimAng);
            this.dashVx = v.x; this.dashVy = v.y;
          }
          break;
        }
        if (d <= this.attackRange + 60 && this.attackTimer <= 0) {
          this.state = 'telegraph'; this.aTime = 0; this.aimAng = aim;
        } else {
          this.state = 'chase';
          this._moveToward(p.x, p.y, this.speed, dt, g);
        }
        break;
      }
      default:
        this._moveToward(p.x, p.y, this.speed, dt, g);
    }
  }

  _wander(dt, g) {
    this.state = 'idle';
    // gentle drift
    const ang = this.t * 0.5 + this.id;
    const sp = this.speed * 0.18;
    const np = g.world.moveCircle(this.x, this.y, this.radius, Math.cos(ang) * sp * dt, Math.sin(ang) * sp * dt);
    this.x = np.x; this.y = np.y;
  }

  _telegraphStrike(dt, g, p, d, aim) {
    this.aTime += dt;
    if (this.aTime >= 0.32) {
      // strike
      if (d <= this.attackRange + 14) p.takeDamage(this.attackDamage, this.x, this.y, g);
      const lunge = lenDir(140, this.aimAng);
      this.kvx += lunge.x; this.kvy += lunge.y;
      g.particles.burst(this.x + Math.cos(this.aimAng) * 18, this.y + Math.sin(this.aimAng) * 18, 6, { color: this.accent, speed: 100, life: 0.3 });
      this.attackTimer = this.attackCd;
      this.state = 'chase';
    }
  }

  _doCharge(dt, g, p) {
    this.aTime += dt;
    const np = g.world.moveCircle(this.x, this.y, this.radius, this.dashVx * dt, this.dashVy * dt);
    const blocked = (np.x === this.x && np.y === this.y);
    this.x = np.x; this.y = np.y;
    if (!this.hitThisDash && dist(this.x, this.y, p.x, p.y) < this.radius + p.radius + 4) {
      if (p.takeDamage(this.attackDamage, this.x, this.y, g)) { this.hitThisDash = true; g.cam.addShake(6); }
    }
    if (this.aTime >= 0.4 || blocked) {
      this.state = 'chase';
      this.attackTimer = this.attackCd;
      this.dashVx = 0; this.dashVy = 0;
    }
  }

  _shoot(g, aim, spreadCount = 1, spread = 0) {
    const pr = this.projectile;
    if (!pr) return;
    g.audio.magic(pr.kind === 'bolt' ? 'surge' : 'ember');
    for (let i = 0; i < spreadCount; i++) {
      const off = spreadCount > 1 ? (i - (spreadCount - 1) / 2) * spread : 0;
      g.projectiles.spawn({
        x: this.x, y: this.y, angle: aim + off, speed: pr.speed, radius: pr.radius,
        damage: pr.damage, life: pr.life, owner: 'enemy', kind: pr.kind, color: pr.color, knockback: 120,
      });
    }
    g.particles.burst(this.x, this.y, 5, { color: this.accent, speed: 80, life: 0.25, dir: aim, spread: 0.4 });
  }

  // ---------- boss AI ----------
  _updateBoss(dt, g, p, d) {
    if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2; this.enraged = true;
      g.onBossPhase(this);
      g.particles.burst(this.x, this.y, 40, { color: this.accent, speed: 240, life: 0.8 });
      g.cam.addShake(14); g.audio.roar();
    }

    if (this.action) { this._runBossAction(dt, g, p, d); return; }

    // idle drift: keep medium distance, face player
    this.aimAng = angleTo(this.x, this.y, p.x, p.y);
    const ideal = 180;
    if (d > ideal + 80) this._moveToward(p.x, p.y, this.speed, dt, g, false);
    else if (d < ideal - 60) this._moveToward(p.x, p.y, -this.speed * 0.7, dt, g, false);
    else {
      const sang = this.aimAng + Math.PI / 2 * (Math.sin(this.t * 0.5) > 0 ? 1 : -1);
      const sp = this.speed * 0.5;
      const np = g.world.moveCircle(this.x, this.y, this.radius, Math.cos(sang) * sp * dt, Math.sin(sang) * sp * dt);
      this.x = np.x; this.y = np.y;
    }

    this.actTimer -= dt;
    if (this.actTimer <= 0) this._chooseBossAction(g, p, d);
  }

  _chooseBossAction(g, p, d) {
    const pool = this._actionPool();
    this.action = pool[(Math.random() * pool.length) | 0];
    this.aPhase = 'tele';
    this.aTime = 0;
    this.aimAng = angleTo(this.x, this.y, p.x, p.y);
    this.telegraph = 1;
  }

  _actionPool() {
    const p2 = this.phase === 2;
    switch (this.form) {
      case 'tideMaw': return p2 ? ['spread', 'spread', 'charge', 'summon'] : ['spread', 'charge', 'summon'];
      case 'thornHeart': return p2 ? ['volley', 'slam', 'slam', 'summon'] : ['volley', 'slam', 'summon'];
      case 'gearwarden': return p2 ? ['volley', 'volley', 'charge', 'summon'] : ['volley', 'charge', 'summon'];
      case 'hollowKing': return p2 ? ['spread', 'teleport', 'spread', 'summon', 'slam'] : ['spread', 'teleport', 'summon'];
      default: return ['spread'];
    }
  }

  _runBossAction(dt, g, p, d) {
    switch (this.action) {
      case 'spread': this._actSpread(dt, g, p); break;
      case 'volley': this._actVolley(dt, g, p); break;
      case 'charge': this._actCharge(dt, g, p); break;
      case 'summon': this._actSummon(dt, g, p); break;
      case 'slam': this._actSlam(dt, g, p); break;
      case 'teleport': this._actTeleport(dt, g, p); break;
      default: this._endAction();
    }
  }

  _endAction() {
    this.action = null;
    this.telegraph = 0;
    this.actTimer = this.phase === 2 ? rand(0.5, 0.9) : rand(0.9, 1.4);
  }

  _actSpread(dt, g, p) {
    this.aTime += dt;
    const teleDur = this.phase === 2 ? 0.5 : 0.7;
    if (this.aPhase === 'tele') {
      this.telegraph = 1 - this.aTime / teleDur;
      if (this.aTime >= teleDur) {
        const n = this.phase === 2 ? 12 : 8;
        const base = angleTo(this.x, this.y, p.x, p.y);
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * (TAU / 18);
          this._shootOne(g, a);
        }
        g.audio.magic('ember'); g.cam.addShake(5);
        this.aPhase = 'recover'; this.aTime = 0;
      }
    } else if (this.aTime >= 0.5) this._endAction();
  }

  _actVolley(dt, g, p) {
    this.aTime += dt;
    if (this.aPhase === 'tele') {
      this.telegraph = 1 - this.aTime / 0.5;
      if (this.aTime >= 0.5) { this.aPhase = 'fire'; this.aTime = 0; this._volleyShots = this.phase === 2 ? 6 : 4; this._volleyT = 0; }
    } else if (this.aPhase === 'fire') {
      this._volleyT -= dt;
      if (this._volleyT <= 0 && this._volleyShots > 0) {
        const aim = angleTo(this.x, this.y, p.x, p.y);
        this._shootOne(g, aim + rand(-0.08, 0.08));
        g.audio.magic('surge');
        this._volleyShots--; this._volleyT = 0.14;
      }
      if (this._volleyShots <= 0) { this.aPhase = 'recover'; this.aTime = 0; }
    } else if (this.aTime >= 0.4) this._endAction();
  }

  _actCharge(dt, g, p) {
    this.aTime += dt;
    if (this.aPhase === 'tele') {
      this.telegraph = 1 - this.aTime / 0.6;
      this.aimAng = angleTo(this.x, this.y, p.x, p.y);
      if (this.aTime >= 0.6) {
        this.aPhase = 'dash'; this.aTime = 0; this.hitThisDash = false;
        const v = lenDir(this.speed * 4.2, this.aimAng);
        this.dashVx = v.x; this.dashVy = v.y;
        g.audio.roar();
      }
    } else if (this.aPhase === 'dash') {
      const np = g.world.moveCircle(this.x, this.y, this.radius, this.dashVx * dt, this.dashVy * dt);
      const blocked = (np.x === this.x && np.y === this.y);
      this.x = np.x; this.y = np.y;
      if (!this.hitThisDash && dist(this.x, this.y, p.x, p.y) < this.radius + p.radius + 6) {
        if (p.takeDamage(this.attackDamage, this.x, this.y, g)) { this.hitThisDash = true; g.cam.addShake(8); }
      }
      if (this.aTime >= 0.5 || blocked) { this.aPhase = 'recover'; this.aTime = 0; this.dashVx = this.dashVy = 0; }
    } else if (this.aTime >= 0.45) this._endAction();
  }

  _actSummon(dt, g, p) {
    this.aTime += dt;
    if (this.aPhase === 'tele') {
      this.telegraph = 1 - this.aTime / 0.6;
      if (this.aTime >= 0.6) {
        const kinds = { tideMaw: 'shade', thornHeart: 'flit', gearwarden: 'sentinel', hollowKing: 'shade' };
        const kind = kinds[this.form] || 'shade';
        const count = this.phase === 2 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const a = rand(0, TAU), r = this.radius + 50;
          g.spawnEnemy(kind, this.x + Math.cos(a) * r, this.y + Math.sin(a) * r);
        }
        if (this.form === 'hollowKing' && this.phase === 2) g.spawnEnemy('flit', this.x, this.y + 60);
        g.audio.portal();
        this.aPhase = 'recover'; this.aTime = 0;
      }
    } else if (this.aTime >= 0.4) this._endAction();
  }

  _actSlam(dt, g, p) {
    this.aTime += dt;
    const teleDur = 0.55;
    if (this.aPhase === 'tele') {
      this.telegraph = 1 - this.aTime / teleDur;
      if (this.aTime >= teleDur) {
        const radius = this.phase === 2 ? 170 : 130;
        if (dist(this.x, this.y, p.x, p.y) < radius + p.radius) {
          p.takeDamage(this.attackDamage, this.x, this.y, g);
        }
        g.particles.ring(this.x, this.y, { color: this.accent, life: 0.5, size: 10, radius: 20 });
        // ring of projectiles outward
        const n = this.phase === 2 ? 14 : 10;
        for (let i = 0; i < n; i++) this._shootOne(g, (i / n) * TAU);
        g.cam.addShake(12); g.audio.roar();
        this.aPhase = 'recover'; this.aTime = 0;
      }
    } else if (this.aTime >= 0.5) this._endAction();
  }

  _actTeleport(dt, g, p) {
    this.aTime += dt;
    if (this.aPhase === 'tele') {
      this.telegraph = 1 - this.aTime / 0.35;
      if (this.aTime >= 0.35) {
        g.particles.burst(this.x, this.y, 18, { color: this.accent, speed: 160, life: 0.5 });
        // teleport to a point near the player
        const a = rand(0, TAU), r = rand(120, 170);
        const tx = clamp(p.x + Math.cos(a) * r, g.world.activeBounds.x + this.radius, g.world.activeBounds.x + g.world.activeBounds.w - this.radius);
        const ty = clamp(p.y + Math.sin(a) * r, g.world.activeBounds.y + this.radius, g.world.activeBounds.y + g.world.activeBounds.h - this.radius);
        this.x = tx; this.y = ty;
        g.particles.burst(this.x, this.y, 18, { color: this.accent, speed: 160, life: 0.5 });
        g.audio.portal();
        this.aPhase = 'strike'; this.aTime = 0;
      }
    } else if (this.aPhase === 'strike') {
      if (this.aTime >= 0.1) {
        const aim = angleTo(this.x, this.y, p.x, p.y);
        const n = this.phase === 2 ? 5 : 3;
        for (let i = 0; i < n; i++) this._shootOne(g, aim + (i - (n - 1) / 2) * 0.22);
        this.aPhase = 'recover'; this.aTime = 0;
      }
    } else if (this.aTime >= 0.4) this._endAction();
  }

  _shootOne(g, angle) {
    const pr = this.projectile;
    if (!pr) return;
    g.projectiles.spawn({
      x: this.x + Math.cos(angle) * (this.radius + 4), y: this.y + Math.sin(angle) * (this.radius + 4),
      angle, speed: pr.speed, radius: pr.radius, damage: pr.damage, life: pr.life,
      owner: 'enemy', kind: pr.kind, color: pr.color, knockback: 140,
    });
  }

  // ---------- draw ----------
  draw(ctx, g) {
    // telegraph ring
    if (this.boss && this.telegraph > 0 && (this.aPhase === 'tele')) {
      ctx.save();
      ctx.globalAlpha = 0.5 * this.telegraph;
      ctx.strokeStyle = this.accent; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(this.x, this.y, this.radius + (1 - this.telegraph) * 40 + 10, 0, TAU); ctx.stroke();
      ctx.restore();
      if (this.action === 'charge') {
        // aim line
        ctx.save(); ctx.globalAlpha = 0.4 * this.telegraph; ctx.strokeStyle = this.accent; ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + Math.cos(this.aimAng) * 400, this.y + Math.sin(this.aimAng) * 400); ctx.stroke();
        ctx.restore();
      }
      if (this.action === 'slam') {
        const radius = this.phase === 2 ? 170 : 130;
        ctx.save(); ctx.globalAlpha = 0.18 * (1 - this.telegraph + 0.3); ctx.fillStyle = this.accent;
        ctx.beginPath(); ctx.arc(this.x, this.y, radius, 0, TAU); ctx.fill(); ctx.restore();
      }
    }

    drawEnemy(ctx, this.x, this.y, this.form, {
      t: this.t, r: this.radius, color: this.color, accent: this.accent,
      flash: 0, hurt: this.hurtFlash, scale: this.scale * (this.boss ? 1 : 1),
    });
  }
}
