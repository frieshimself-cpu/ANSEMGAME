// save.js — localStorage persistence with versioning and safe fallbacks.

const KEY = 'keysoul.save.v1';
const SETTINGS_KEY = 'keysoul.settings.v1';

export function defaultSave() {
  return {
    version: 1,
    createdAt: 0,            // stamped by caller (Date.now unavailable in some envs)
    area: 'hub',
    spawn: 'start',
    player: {
      level: 1,
      xp: 0,
      hp: 60,
      maxHp: 60,
      mp: 30,
      maxMp: 30,
      str: 6,
      mag: 5,
      lumen: 0,
      elixirs: 3,
      spell: 'ember',
      spellsUnlocked: ['ember'],
    },
    progress: {
      clearedBosses: [],     // ids of defeated bosses
      visited: [],           // visited area ids
      tutorialDone: false,
      intro: false,
    },
  };
}

function safeParse(str) {
  try { return JSON.parse(str); } catch { return null; }
}

export function hasSave() {
  try { return !!localStorage.getItem(KEY); } catch { return false; }
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = safeParse(raw);
    if (!data || data.version !== 1) return null;
    // Merge over defaults so missing fields are repaired.
    const base = defaultSave();
    return {
      ...base,
      ...data,
      player: { ...base.player, ...(data.player || {}) },
      progress: { ...base.progress, ...(data.progress || {}) },
    };
  } catch {
    return null;
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); return true; } catch { return false; }
}

// Settings (volume/mute) persist separately so they survive a new game.
export function loadSettings() {
  try {
    const data = safeParse(localStorage.getItem(SETTINGS_KEY));
    return { muted: false, ...(data || {}) };
  } catch {
    return { muted: false };
  }
}

export function writeSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
