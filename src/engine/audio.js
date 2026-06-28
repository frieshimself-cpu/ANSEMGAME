// audio.js — Web Audio synthesizer for original music + SFX. No external assets.
// All melodies/timbres are generated procedurally; nothing copyrighted is used.

const semis = (root, n) => root * Math.pow(2, n / 12);

// Original looping tracks. Chords are semitone offsets from `root`; lead is a small motif.
// These progressions/motifs are original compositions written for this game.
const TRACKS = {
  title: {
    bpm: 76, root: 196.0, // G3-ish
    chords: [[0, 4, 7, 11], [-3, 0, 4, 9], [-5, -1, 2, 7], [2, 5, 9, 12]],
    lead: [
      [0, 7, 1.5], [6, 11, 1], [10, 12, 1], [14, 9, 2],
      [24, 7, 1], [28, 4, 1], [32, 9, 2], [40, 7, 4],
    ],
    arp: true, mood: 0.85,
  },
  hub: {
    bpm: 84, root: 220.0, // A3
    chords: [[0, 4, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]],
    lead: [[0, 12, 2], [8, 7, 1], [12, 9, 1], [16, 4, 2], [32, 9, 1], [36, 12, 3]],
    arp: true, mood: 0.8,
  },
  shore: {
    bpm: 92, root: 246.94, // B3 — bright, breezy
    chords: [[0, 4, 7, 9], [-3, 0, 4, 7], [2, 5, 9, 12], [-1, 2, 7, 11]],
    lead: [[0, 12, 1], [4, 14, 1], [8, 11, 1], [12, 7, 2], [24, 9, 1], [28, 12, 1], [32, 16, 2]],
    arp: true, mood: 0.95,
  },
  forest: {
    bpm: 80, root: 174.61, // F3 — warm, mysterious
    chords: [[0, 3, 7, 10], [-2, 3, 5, 8], [-4, 0, 3, 7], [-5, -2, 2, 5]],
    lead: [[0, 10, 2], [8, 7, 1], [10, 8, 1], [12, 3, 2], [28, 7, 1], [32, 10, 3]],
    arp: true, mood: 0.7,
  },
  spire: {
    bpm: 108, root: 207.65, // G#3 — clockwork, driving
    chords: [[0, 3, 7], [3, 7, 10], [-2, 2, 5], [0, 5, 8]],
    lead: [[0, 7, 0.5], [2, 10, 0.5], [4, 12, 1], [8, 7, 0.5], [10, 5, 0.5], [12, 3, 1], [16, 12, 2]],
    arp: true, mood: 0.6,
  },
  boss: {
    bpm: 132, root: 146.83, // D3 — dark, urgent
    chords: [[0, 3, 6, 10], [-1, 2, 5, 8], [0, 3, 7, 10], [-2, 1, 5, 8]],
    lead: [[0, 12, 0.5], [2, 11, 0.5], [4, 12, 0.5], [6, 15, 1], [16, 10, 0.5], [18, 8, 0.5], [20, 7, 2]],
    arp: true, mood: 0.4,
  },
  throne: {
    bpm: 120, root: 130.81, // C3 — grand, ominous
    chords: [[0, 3, 7, 10, 14], [-3, 0, 4, 7], [-5, -1, 2, 7], [0, 4, 7, 11]],
    lead: [[0, 7, 2], [8, 10, 1], [12, 12, 1], [16, 15, 2], [32, 10, 2], [40, 7, 4]],
    arp: true, mood: 0.45,
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.ready = false;
    this.current = null;     // current track name
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._track = null;
    this._delay = null;
  }

  // Must be called from a user gesture (browser autoplay policy).
  unlock() {
    if (this.ready) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.master);

      // shared lead delay (spacious feel)
      this._delay = this.ctx.createDelay(0.6);
      this._delay.delayTime.value = 0.26;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.28;
      this._delay.connect(fb);
      fb.connect(this._delay);
      this._delay.connect(this.musicGain);

      this.ready = true;
      if (this.current) this.playMusic(this.current, true);
    } catch (e) {
      this.ready = false;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  // ---- Music scheduler (lookahead) ----
  playMusic(name, force = false) {
    this.current = name;
    if (!this.ready) return;
    if (!force && this._track && this.current === name && this._timer) return;
    this.stopMusic();
    this._track = TRACKS[name];
    if (!this._track) return;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.08;
    this._timer = setInterval(() => this._scheduler(), 25);
  }

  stopMusic() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }

  _scheduler() {
    if (!this.ready || !this._track) return;
    const t = this._track;
    const sixteenth = 60 / t.bpm / 4;
    const lookahead = 0.12;
    while (this._nextTime < this.ctx.currentTime + lookahead) {
      this._scheduleStep(this._step, this._nextTime, t, sixteenth);
      this._step++;
      this._nextTime += sixteenth;
    }
  }

  _scheduleStep(step, time, t, sixteenth) {
    const barLen = 16;
    const bar = Math.floor(step / barLen) % t.chords.length;
    const chord = t.chords[bar];
    const inBar = step % barLen;

    // Pad chord at bar start
    if (inBar === 0) {
      chord.forEach((off) => this._pad(semis(t.root, off), time, sixteenth * barLen * 0.95));
    }
    // Bass on each beat (every 4 sixteenths)
    if (inBar % 4 === 0) {
      this._bass(semis(t.root / 2, chord[0]), time, sixteenth * 3);
    }
    // Arpeggio on off-beats
    if (t.arp && inBar % 2 === 0) {
      const note = chord[(inBar / 2) % chord.length];
      this._arp(semis(t.root, note + 12), time, sixteenth * 1.6, t.mood);
    }
    // Lead motif (loops over 64 steps)
    const loop = step % 64;
    for (const [s, off, durBeats] of t.lead) {
      if (s === loop) this._lead(semis(t.root, off + 12), time, durBeats * sixteenth * 4, t.mood);
    }
  }

  _env(node, time, attack, hold, release, peak) {
    const g = node.gain;
    g.cancelScheduledValues(time);
    g.setValueAtTime(0.0001, time);
    g.exponentialRampToValueAtTime(peak, time + attack);
    g.setValueAtTime(peak, time + attack + hold);
    g.exponentialRampToValueAtTime(0.0001, time + attack + hold + release);
  }

  _pad(freq, time, dur) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.detune.value = -4;
    const o2 = this.ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq;
    o2.detune.value = 6;
    o.connect(g); o2.connect(g);
    g.connect(this.musicGain);
    this._env(g, time, 0.25, dur * 0.4, dur * 0.5, 0.10);
    o.start(time); o2.start(time);
    o.stop(time + dur + 0.3); o2.stop(time + dur + 0.3);
  }

  _bass(freq, time, dur) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.connect(g); g.connect(this.musicGain);
    this._env(g, time, 0.01, dur * 0.5, dur * 0.5, 0.22);
    o.start(time); o.stop(time + dur + 0.1);
  }

  _arp(freq, time, dur, mood) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.connect(g); g.connect(this.musicGain);
    this._env(g, time, 0.005, dur * 0.2, dur * 0.7, 0.06 + mood * 0.04);
    o.start(time); o.stop(time + dur + 0.1);
  }

  _lead(freq, time, dur, mood) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1600 + mood * 1400;
    o.type = mood > 0.6 ? 'triangle' : 'sawtooth';
    o.frequency.value = freq;
    o.connect(lp); lp.connect(g);
    g.connect(this.musicGain);
    g.connect(this._delay);
    this._env(g, time, 0.02, dur * 0.4, dur * 0.6, 0.13);
    o.start(time); o.stop(time + dur + 0.2);
  }

  // ---- SFX ----
  _now() { return this.ctx ? this.ctx.currentTime : 0; }

  _tone({ type = 'sine', f0, f1, dur = 0.12, peak = 0.3, dest = null, detune = 0 }) {
    if (!this.ready) return;
    const t = this._now();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 != null) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise({ dur = 0.2, peak = 0.3, type = 'highpass', freq = 800, q = 0.7 }) {
    if (!this.ready) return;
    const t = this._now();
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + dur + 0.02);
  }

  swing() { this._noise({ dur: 0.16, peak: 0.18, type: 'bandpass', freq: 2200, q: 1.2 }); }
  hit()   { this._tone({ type: 'square', f0: 320, f1: 90, dur: 0.1, peak: 0.28 }); this._noise({ dur: 0.08, peak: 0.16, freq: 1400 }); }
  bigHit(){ this._tone({ type: 'square', f0: 180, f1: 50, dur: 0.18, peak: 0.34 }); this._noise({ dur: 0.16, peak: 0.22, freq: 600 }); }
  hurt()  { this._tone({ type: 'sawtooth', f0: 260, f1: 70, dur: 0.22, peak: 0.3 }); }
  dodge() { this._noise({ dur: 0.22, peak: 0.14, type: 'highpass', freq: 1200 }); }
  pickup(){ this._tone({ type: 'triangle', f0: 660, f1: 990, dur: 0.12, peak: 0.24 }); }
  lumen() { this._tone({ type: 'triangle', f0: 880, f1: 1320, dur: 0.09, peak: 0.18 }); }

  magic(kind) {
    if (kind === 'ember') { this._tone({ type: 'sawtooth', f0: 220, f1: 660, dur: 0.3, peak: 0.22 }); this._noise({ dur: 0.3, peak: 0.12, freq: 900 }); }
    else if (kind === 'frost') { this._tone({ type: 'triangle', f0: 1200, f1: 380, dur: 0.35, peak: 0.2 }); }
    else if (kind === 'surge') { this._tone({ type: 'square', f0: 1500, f1: 200, dur: 0.18, peak: 0.22 }); this._noise({ dur: 0.12, peak: 0.18, freq: 3000 }); }
    else { this._tone({ type: 'sine', f0: 520, f1: 1040, dur: 0.25, peak: 0.2 }); }
  }
  heal()  { [0, 4, 7, 12].forEach((n, i) => setTimeout(() => this._tone({ type: 'sine', f0: semis(523.25, n), dur: 0.4, peak: 0.16 }), i * 70)); }
  levelUp(){ [0, 4, 7, 12, 16].forEach((n, i) => setTimeout(() => this._tone({ type: 'triangle', f0: semis(523.25, n), dur: 0.35, peak: 0.2 }), i * 90)); }
  portal(){ this._tone({ type: 'sine', f0: 200, f1: 1400, dur: 0.6, peak: 0.2 }); }
  menuMove(){ this._tone({ type: 'square', f0: 440, dur: 0.05, peak: 0.12 }); }
  menuOk(){ this._tone({ type: 'square', f0: 660, f1: 880, dur: 0.12, peak: 0.16 }); }
  menuBack(){ this._tone({ type: 'square', f0: 440, f1: 280, dur: 0.1, peak: 0.14 }); }
  roar()  { this._tone({ type: 'sawtooth', f0: 90, f1: 40, dur: 0.7, peak: 0.3 }); this._noise({ dur: 0.6, peak: 0.2, type: 'lowpass', freq: 400 }); }
  gameOver(){ [0, -2, -4, -7].forEach((n, i) => setTimeout(() => this._tone({ type: 'triangle', f0: semis(392, n), dur: 0.5, peak: 0.2 }), i * 180)); }
  victory(){ [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => setTimeout(() => this._tone({ type: 'triangle', f0: semis(523.25, n), dur: 0.3, peak: 0.2 }), i * 130)); }
}
