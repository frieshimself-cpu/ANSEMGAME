// main.js — boot, render scaling, game loop, scene/state machine, and orchestration.
import { Input } from './engine/input.js';
import { AudioEngine } from './engine/audio.js';
import { loadSave, writeSave, hasSave, defaultSave, clearSave, loadSettings, writeSettings } from './engine/save.js';
import { pointInRect, dist, angleTo, clamp } from './engine/utils.js';

import { Player } from './game/player.js';
import { Enemy } from './game/enemy.js';
import { Projectiles } from './game/projectile.js';
import { Particles } from './game/particle.js';
import { FloatTexts } from './game/floattext.js';
import { Camera } from './game/camera.js';
import { World } from './game/world.js';
import { UI, VW, VH } from './game/ui.js';
import { drawNpc } from './engine/sprites.js';

import { ENEMIES } from './data/enemies.js';
import { getDialogue } from './data/story.js';

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = 1; this.offX = 0; this.offY = 0; this.cssW = VW; this.cssH = VH;

    this.input = new Input();
    this.audio = new AudioEngine();
    this.settings = loadSettings();
    this.audio.setMuted(this.settings.muted);

    this.cam = new Camera(VW, VH);
    this.ui = new UI();
    this.particles = new Particles();
    this.projectiles = new Projectiles();
    this.floats = new FloatTexts();

    this.player = null;
    this.world = null;
    this.enemies = [];
    this.save = null;

    this.state = 'title';     // title|play|dialogue|pause|controls|gameover
    this.sel = 0;
    this._controlsReturn = 'title';

    this.boss = null;
    this.bossData = null;
    this.bossActive = false;
    this.afterBoss = null;    // {t, fn}
    this.gameOverTimer = 0;

    this.dialogue = null;
    this.transitioning = false;
    this._fadeDir = 0;
    this._mid = null;
    this._afterTransition = null;
    this.fx = { a: 0 };

    this.prompt = '';
    this.hitstop = 0;
    this.t = 0;
    this.beatGame = false;

    this.audio.playMusic('title'); // queued until unlocked

    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._setupTouch();
    this._unlockAudioOnce();
  }

  // ----- audio unlock on first interaction -----
  _unlockAudioOnce() {
    const unlock = () => { this.audio.unlock(); };
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('touchstart', unlock, { once: true });
  }

  // ----- responsive canvas -----
  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.cssW = w; this.cssH = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.scale = Math.min(w / VW, h / VH);
    this.offX = (w - VW * this.scale) / 2;
    this.offY = (h - VH * this.scale) / 2;
  }

  // ----- touch controls -----
  _setupTouch() {
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    if (!isTouch) return;
    const tc = document.getElementById('touch-controls');
    if (tc) tc.classList.remove('hidden');

    const stick = document.getElementById('touch-stick');
    const knob = stick ? stick.querySelector('.touch-knob') : null;
    if (stick && knob) {
      let active = false, id = null, cx = 0, cy = 0;
      const start = (e) => {
        const tch = e.changedTouches ? e.changedTouches[0] : e;
        active = true; id = tch.identifier;
        const r = stick.getBoundingClientRect();
        cx = r.left + r.width / 2; cy = r.top + r.height / 2;
        e.preventDefault();
      };
      const move = (e) => {
        if (!active) return;
        const touches = e.changedTouches ? Array.from(e.changedTouches) : [e];
        const tch = touches.find((t) => t.identifier === id) || touches[0];
        const dx = tch.clientX - cx, dy = tch.clientY - cy;
        const max = 52;
        const mag = Math.min(1, Math.hypot(dx, dy) / max);
        const ang = Math.atan2(dy, dx);
        this.input.setVirtualAxis(Math.cos(ang) * mag, Math.sin(ang) * mag);
        knob.style.transform = `translate(${Math.cos(ang) * max * mag}px, ${Math.sin(ang) * max * mag}px)`;
        e.preventDefault();
      };
      const end = (e) => { active = false; this.input.setVirtualAxis(0, 0); knob.style.transform = 'translate(0,0)'; };
      stick.addEventListener('touchstart', start, { passive: false });
      stick.addEventListener('touchmove', move, { passive: false });
      stick.addEventListener('touchend', end);
      stick.addEventListener('touchcancel', end);
    }

    document.querySelectorAll('.tbtn').forEach((btn) => {
      const code = btn.getAttribute('data-key');
      const press = (e) => { this.input.pressVirtual(code); e.preventDefault(); };
      const release = (e) => { this.input.releaseVirtual(code); e.preventDefault(); };
      btn.addEventListener('touchstart', press, { passive: false });
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release);
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
    });
  }

  // ===================== flow control =====================
  addHitstop(s) { this.hitstop = Math.max(this.hitstop, s); }

  startTransition(midFn, afterFn = null) {
    if (this.transitioning) return;
    this.transitioning = true;
    this._fadeDir = 1;
    this._mid = midFn;
    this._afterTransition = afterFn;
    this.audio.portal();
  }

  spawnEnemy(type, x, y) {
    const e = new Enemy(type, x, y);
    this.enemies.push(e);
    return e;
  }

  startDialogue(id, onDone = null) {
    const lines = getDialogue(id);
    if (!lines || !lines.length) { if (onDone) onDone(); return; }
    this.dialogue = { lines, idx: 0, shown: 0, speed: 42, done: onDone };
    this.state = 'dialogue';
  }

  endDialogue() {
    const cb = this.dialogue ? this.dialogue.done : null;
    this.dialogue = null;
    this.state = 'play';
    if (cb) cb();
  }

  // ----- new game / continue -----
  newGame() {
    this.save = defaultSave();
    this.save.createdAt = Date.now();
    this.player = new Player(this.save.player);
    this.world = null; this.enemies = []; this.boss = null; this.bossData = null;
    this.beatGame = false;
    this.startDialogue('intro', () => {
      this.startTransition(() => this.loadArea('hub', 'start'));
    });
  }

  continueGame() {
    const s = loadSave();
    if (!s) { this.newGame(); return; }
    this.save = s;
    this.player = new Player(this.save.player);
    this.startTransition(() => this.loadArea(this.save.area || 'hub', this.save.spawn || 'start'));
  }

  loadArea(id, spawnName = 'start') {
    this.world = new World(id);
    this.cam.setBounds(this.world.bounds.w, this.world.bounds.h);
    const spawns = this.world.data.spawns;
    const sp = spawns[spawnName] || spawns.start;
    this.player.x = sp.x; this.player.y = sp.y;
    this.player.vx = 0; this.player.vy = 0;
    this.player.state = 'idle'; this.player.target = null;

    this.enemies = [];
    this.projectiles.clear(); this.particles.clear(); this.floats.clear();
    this.boss = null; this.bossData = null; this.bossActive = false; this.afterBoss = null;

    for (const e of (this.world.data.enemies || [])) this.spawnEnemy(e.type, e.x, e.y);

    const bd = this.world.data.boss;
    if (bd) {
      const bossId = ENEMIES[bd.type].bossId;
      if (!this.save.progress.clearedBosses.includes(bossId)) {
        this.bossData = bd; this.bossActive = false;
      }
    }

    this.cam.centerOn(this.player.x, this.player.y);
    this.ui.banner(this.world.name);
    this.audio.playMusic(this.world.data.music);

    // persist position + visited
    this.save.area = id; this.save.spawn = spawnName;
    this.save.player = this.player.exportStats();
    const firstVisit = !this.save.progress.visited.includes(id);
    if (firstVisit) this.save.progress.visited.push(id);
    writeSave(this.save);

    // queue enter dialogue after fade-in
    if (firstVisit && this.world.data.enterDialogue) {
      const did = this.world.data.enterDialogue;
      this._afterTransition = () => this.startDialogue(did);
    }
    this.state = 'play';
  }

  travel(gw) {
    if (!gw || !gw.to) return;
    this.startTransition(() => this.loadArea(gw.to, gw.toSpawn));
  }

  // ----- boss lifecycle -----
  triggerBoss() {
    this.bossActive = true;
    this.world.setArena(this.bossData.arena);
    const introId = this.bossData.introId;
    this.startDialogue(introId, () => this.activateBoss());
  }

  activateBoss() {
    const bd = this.bossData;
    this.boss = this.spawnEnemy(bd.type, bd.x, bd.y);
    this.boss.spawning = true; this.boss.scale = 0;
    this.audio.playMusic(this.world.data.bossMusic || 'boss');
    this.ui.banner(this.boss.title || this.boss.name);
    this.cam.addShake(10);
    this.audio.roar();
  }

  onBossPhase(boss) {
    if (boss.form === 'hollowKing') {
      this.startDialogue('throne_phase2');
    }
  }

  onBossDefeated(boss) {
    if (!this.save.progress.clearedBosses.includes(boss.bossId)) {
      this.save.progress.clearedBosses.push(boss.bossId);
    }
    if (boss.reward && boss.reward.spell) this.player.unlockSpell(boss.reward.spell, this);
    this.world.clearArena();
    this.world.litFlash = 2.2;
    this.boss = null;
    this.bossData = null;
    this.save.player = this.player.exportStats();
    writeSave(this.save);

    const finale = !!this.world.data.isFinale;
    const clearId = this.world.data.clearDialogue;
    if (finale) this.audio.victory();
    this.afterBoss = {
      t: 1.6,
      fn: () => {
        if (clearId) {
          this.startDialogue(clearId, finale ? () => this.finishGame() : () => { this.audio.playMusic(this.world.data.music); });
        } else if (!finale) {
          this.audio.playMusic(this.world.data.music);
        }
      },
    };
  }

  finishGame() {
    this.beatGame = true;
    this.save.progress.beatGame = true;
    writeSave(this.save);
    this.startTransition(() => {
      this.state = 'title'; this.sel = 0; this.world = null; this.enemies = [];
      this.audio.playMusic('title');
    });
  }

  onPlayerDeath() {
    this.gameOverTimer = 1.7;
    this.audio.stopMusic();
  }

  retry() {
    const s = loadSave() || this.save;
    this.save = s;
    this.player = new Player(this.save.player);
    this.player.hp = this.player.maxHp; // mercy heal on retry
    this.startTransition(() => this.loadArea(this.save.area || 'hub', this.save.spawn || 'start'));
  }

  // ===================== update =====================
  update(dt) {
    dt = Math.min(dt, 1 / 30);
    this.t += dt;
    this.input.pollGamepad();
    this.ui.update(dt);
    this.cam.update(dt);

    // global mute toggle
    if (this.input.justDown.has('KeyM')) {
      const m = this.audio.toggleMute();
      this.settings.muted = m; writeSettings(this.settings);
    }

    if (this.transitioning) { this._updateTransition(dt); this.input.endFrame(); return; }

    switch (this.state) {
      case 'title': this._updateTitle(dt); break;
      case 'play': this._updatePlay(dt); break;
      case 'dialogue': this._updateDialogue(dt); break;
      case 'pause': this._updatePause(dt); break;
      case 'controls': this._updateControls(dt); break;
      case 'gameover': this._updateGameOver(dt); break;
      default: break;
    }
    this.input.endFrame();
  }

  _updateTransition(dt) {
    if (this._fadeDir > 0) {
      this.fx.a += dt * 2.6;
      if (this.fx.a >= 1) {
        this.fx.a = 1;
        if (this._mid) { this._mid(); this._mid = null; }
        this._fadeDir = -1;
      }
    } else {
      this.fx.a -= dt * 2.6;
      if (this.fx.a <= 0) {
        this.fx.a = 0; this.transitioning = false; this._fadeDir = 0;
        if (this._afterTransition) { const f = this._afterTransition; this._afterTransition = null; f(); }
      }
    }
  }

  _menuNav(count, onSelect, onCancel = null) {
    if (this.input.pressed('up')) { this.sel = (this.sel - 1 + count) % count; this.audio.menuMove(); }
    if (this.input.pressed('down')) { this.sel = (this.sel + 1) % count; this.audio.menuMove(); }
    if (this.input.pressed('confirm')) { this.audio.menuOk(); onSelect(this.sel); }
    if (onCancel && this.input.pressed('cancel')) { this.audio.menuBack(); onCancel(); }
  }

  _titleItems() {
    return [
      { label: 'New Game', action: 'new' },
      { label: 'Continue', action: 'continue', disabled: !hasSave() },
      { label: 'Controls', action: 'controls' },
      { label: this.audio.muted ? 'Sound: Off' : 'Sound: On', action: 'mute' },
    ];
  }

  _updateTitle() {
    const items = this._titleItems();
    // skip disabled when navigating
    const step = (dir) => {
      let i = this.sel;
      do { i = (i + dir + items.length) % items.length; } while (items[i].disabled && i !== this.sel);
      this.sel = i; this.audio.menuMove();
    };
    if (this.input.pressed('up')) step(-1);
    if (this.input.pressed('down')) step(1);
    if (this.input.pressed('confirm')) {
      const it = items[this.sel];
      if (it.disabled) { this.audio.menuBack(); return; }
      this.audio.menuOk();
      if (it.action === 'new') this.newGame();
      else if (it.action === 'continue') this.continueGame();
      else if (it.action === 'controls') { this._controlsReturn = 'title'; this.state = 'controls'; }
      else if (it.action === 'mute') { const m = this.audio.toggleMute(); this.settings.muted = m; writeSettings(this.settings); }
    }
  }

  _updateDialogue(dt) {
    const d = this.dialogue;
    if (!d) { this.state = 'play'; return; }
    const line = d.lines[d.idx];
    const fast = this.input.down('confirm') || this.input.down('attack');
    if (d.shown < line.text.length) {
      d.shown += d.speed * dt * (fast ? 3.5 : 1);
      if (d.shown > line.text.length) d.shown = line.text.length;
    }
    if (this.input.pressed('confirm') || this.input.pressed('attack')) {
      if (d.shown < line.text.length) { d.shown = line.text.length; }
      else {
        d.idx++; d.shown = 0; this.audio.menuMove();
        if (d.idx >= d.lines.length) this.endDialogue();
      }
    }
  }

  _updatePause() {
    const items = [
      { label: 'Resume', action: 'resume' },
      { label: 'Save Game', action: 'save' },
      { label: 'Controls', action: 'controls' },
      { label: 'Quit to Title', action: 'quit' },
    ];
    if (this.input.pressed('pause')) { this.audio.menuBack(); this.state = 'play'; return; }
    this._menuNav(items.length, (sel) => {
      const a = items[sel].action;
      if (a === 'resume') this.state = 'play';
      else if (a === 'save') { this.save.player = this.player.exportStats(); writeSave(this.save); this.ui.toast('Game saved', '#9bffb0'); }
      else if (a === 'controls') { this._controlsReturn = 'pause'; this.state = 'controls'; this.sel = 0; }
      else if (a === 'quit') { this.save.player = this.player.exportStats(); writeSave(this.save); this.startTransition(() => { this.state = 'title'; this.sel = 0; this.world = null; this.enemies = []; this.audio.playMusic('title'); }); }
    }, () => { this.state = 'play'; });
  }

  _updateControls() {
    if (this.input.pressed('cancel') || this.input.pressed('confirm') || this.input.pressed('pause')) {
      this.audio.menuBack();
      this.state = this._controlsReturn;
      this.sel = 0;
    }
  }

  _updateGameOver() {
    const items = [{ label: 'Retry' }, { label: 'Quit to Title' }];
    this._menuNav(items.length, (sel) => {
      if (sel === 0) this.retry();
      else this.startTransition(() => { this.state = 'title'; this.sel = 0; this.world = null; this.enemies = []; this.audio.playMusic('title'); });
    });
  }

  _updatePlay(dt) {
    this.prompt = '';
    if (this.input.pressed('pause')) { this.audio.menuOk(); this.state = 'pause'; this.sel = 0; return; }

    // game over delay
    if (this.player.dead) {
      this.gameOverTimer -= dt;
      // keep world ticking lightly
      this._tickEntities(dt, true);
      if (this.gameOverTimer <= 0) { this.state = 'gameover'; this.sel = 0; }
      return;
    }

    // after-boss timer (delayed clear dialogue)
    if (this.afterBoss) {
      this.afterBoss.t -= dt;
      if (this.afterBoss.t <= 0) { const fn = this.afterBoss.fn; this.afterBoss = null; fn(); }
    }

    if (this.hitstop > 0) { this.hitstop -= dt; this.particles.update(dt); this.cam.follow(this.player.x, this.player.y, dt); return; }

    this._tickEntities(dt, false);

    // boss trigger
    if (this.bossData && !this.bossActive) {
      const pr = { x: this.player.x - this.player.radius, y: this.player.y - this.player.radius, w: this.player.radius * 2, h: this.player.radius * 2 };
      const tr = this.bossData.trigger;
      if (tr && rectsOverlapLocal(pr, tr)) this.triggerBoss();
    }

    // interactions (gateway / npc)
    this._updateInteractions();

    this.cam.follow(this.player.x, this.player.y, dt);
  }

  _tickEntities(dt, playerDead) {
    if (!playerDead) this.player.update(dt, this);
    for (const e of this.enemies) e.update(dt, this);
    this._handleProjectiles(dt);
    this.world.update(dt);
    this.world.updatePickups(dt, this);
    this.particles.update(dt);
    this.floats.update(dt);
    // remove dead enemies
    if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter((e) => !e.dead);
  }

  _handleProjectiles(dt) {
    this.projectiles.update(dt, this.world.bounds);
    for (const p of this.projectiles.list) {
      if (p.dead) continue;
      if (p.owner === 'player') {
        for (const e of this.enemies) {
          if (e.dead || p.hits.has(e.id)) continue;
          if (dist(p.x, p.y, e.x, e.y) <= p.radius + e.radius) {
            const ang = angleTo(p.x, p.y, e.x, e.y);
            e.hurt(p.damage, ang, p.knockback, this, false);
            if (p.slow > 0) e.applySlow(p.slow, 2.2);
            this.particles.burst(p.x, p.y, 6, { color: p.color, speed: 110, life: 0.3 });
            if (p.aoe > 0) this._explode(p);
            if (p.pierce) p.hits.add(e.id); else { p.dead = true; break; }
          }
        }
      } else { // enemy projectile
        const pl = this.player;
        if (!pl.dead && dist(p.x, p.y, pl.x, pl.y) <= p.radius + pl.radius) {
          const hit = pl.takeDamage(p.damage, p.x, p.y, this);
          if (hit && p.slow > 0) pl.applySlow(p.slow, 1.6);
          if (hit || !pl.invuln) this.particles.burst(p.x, p.y, 5, { color: p.color, speed: 90, life: 0.25 });
          if (!p.pierce) p.dead = true;
        }
      }
    }
    this.projectiles.list = this.projectiles.list.filter((p) => !p.dead);
  }

  _explode(p) {
    this.particles.burst(p.x, p.y, 16, { color: p.color, speed: 180, life: 0.5, size: 4 });
    this.particles.ring(p.x, p.y, { color: p.color, life: 0.4, size: 6, radius: 10 });
    this.cam.addShake(5);
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (dist(p.x, p.y, e.x, e.y) <= p.aoe + e.radius) {
        const ang = angleTo(p.x, p.y, e.x, e.y);
        e.hurt(p.damage * 0.6, ang, p.knockback * 0.6, this, false);
      }
    }
  }

  _updateInteractions() {
    const cleared = this.save.progress.clearedBosses;
    const gw = this.world.gatewayNear(this.player.x, this.player.y);
    if (gw) {
      if (this.world.isLocked(gw, cleared)) {
        this.prompt = `🔒 ${gw.label} — relight more worlds`;
      } else {
        this.prompt = `[E] Travel to ${gw.label}`;
        if (this.input.pressed('confirm')) { this.travel(gw); return; }
      }
      return;
    }
    const npc = this.world.npcNear(this.player.x, this.player.y);
    if (npc) {
      this.prompt = `[E] Talk to ${npc.name}`;
      if (this.input.pressed('confirm')) this.startDialogue(npc.dialogue);
    }
  }

  // ===================== render =====================
  render() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    // letterbox background
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    ctx.save();
    ctx.translate(this.offX, this.offY);
    ctx.scale(this.scale, this.scale);
    ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.clip();

    this._drawScene(ctx);

    ctx.restore();
  }

  _drawScene(ctx) {
    if (this.state === 'title') {
      this.ui.drawTitle(ctx, this.t, this._titleItems(), this.sel, hasSave());
      this.ui.drawFade(ctx, this.fx.a);
      return;
    }

    if (this.world) {
      ctx.save();
      this.cam.applyTransform(ctx);

      this.world.drawGround(ctx, this.cam);
      this.world.drawPortalsAndDeco(ctx, this.save.progress.clearedBosses);

      // y-sorted entity pass
      const drawables = this.world.getSortableProps();
      for (const e of this.enemies) {
        if (this.cam.visible(e.x, e.y, e.radius + 40)) drawables.push({ fy: e.y + e.radius, draw: (c) => e.draw(c, this) });
      }
      for (const n of this.world.npcs) {
        drawables.push({ fy: n.y, draw: (c) => this._drawNpcEntity(c, n) });
      }
      if (this.player) drawables.push({ fy: this.player.y + this.player.radius, draw: (c) => this.player.draw(c, this) });
      drawables.sort((a, b) => a.fy - b.fy);
      for (const d of drawables) d.draw(ctx);

      this.projectiles.draw(ctx, this.t);
      this.particles.draw(ctx);
      this.floats.draw(ctx);

      ctx.restore();

      // screen-space HUD
      this.ui.drawVignette(ctx);
      if (this.state === 'play' || this.state === 'dialogue' || this.state === 'pause') {
        this.ui.drawHUD(ctx, this);
        if (this.boss) this.ui.drawBossBar(ctx, this.boss);
        if (this.state === 'play' && this.prompt) this.ui.drawPrompt(ctx, this.prompt);
      }
    } else {
      // no world (intro cutscene) — starfield backdrop
      this.ui.drawTitleBg(ctx, this.t);
    }

    // overlays
    if (this.state === 'dialogue' && this.dialogue) {
      const line = this.dialogue.lines[this.dialogue.idx];
      this.ui.drawDialogue(ctx, line, Math.floor(this.dialogue.shown));
    } else if (this.state === 'pause') {
      this.ui.drawMenu(ctx, 'Paused', [
        { label: 'Resume' }, { label: 'Save Game' }, { label: 'Controls' }, { label: 'Quit to Title' },
      ], this.sel, [
        `Lv ${this.player.level}   ◈ ${this.player.lumen}`,
        `Bosses relit: ${this.save.progress.clearedBosses.length} / 4`,
      ]);
    } else if (this.state === 'controls') {
      this.ui.drawControls(ctx);
    } else if (this.state === 'gameover') {
      this.ui.drawMenu(ctx, 'You Fell to the Dark', [
        { label: 'Retry' }, { label: 'Quit to Title' },
      ], this.sel, ['The light flickers — but is not gone.']);
    }

    this.ui.drawFade(ctx, this.fx.a);
  }

  _drawNpcEntity(ctx, n) {
    drawNpc(ctx, n.x, n.y, this.t, n.color);
    // name + indicator
    ctx.save();
    ctx.textAlign = 'center'; ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillText(n.name, n.x + 1, n.y - 36);
    ctx.fillStyle = n.color || '#ffd97a';
    ctx.fillText(n.name, n.x, n.y - 37);
    const near = this.player && dist(n.x, n.y, this.player.x, this.player.y) < 60;
    if (near) {
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(n.x, n.y - 52 + Math.sin(this.t * 4) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// local helper (avoids importing rectsOverlap name clash)
function rectsOverlapLocal(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ===================== boot =====================
function boot() {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);

  // hide loading overlay
  const loading = document.getElementById('loading');
  const fill = document.getElementById('loadbar-fill');
  if (fill) fill.style.width = '100%';
  setTimeout(() => { if (loading) loading.classList.add('hidden'); }, 350);

  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000;
    last = now;
    game.update(dt > 0 ? dt : 0);
    game.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // expose for debugging
  window.__keysoul = game;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
