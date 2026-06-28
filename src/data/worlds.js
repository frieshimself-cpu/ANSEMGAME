// worlds.js — area / level definitions (data only). Consumed by game/world.js.
// Coordinates are in world-space pixels. The viewport (960x540) scrolls within `bounds`.

export const WORLDS = {
  // ───────────────────────── HUB ─────────────────────────
  hub: {
    id: 'hub', name: 'The Waystation', kind: 'hub',
    music: 'hub',
    theme: { style: 'station', ground: '#0c1130', ground2: '#161d48', accent: '#7fd4ff', fog: '#070a1c' },
    bounds: { w: 1400, h: 940 },
    spawns: {
      start: { x: 700, y: 770 },
      fromShore: { x: 380, y: 470 },
      fromForest: { x: 700, y: 320 },
      fromSpire: { x: 1020, y: 470 },
      fromThrone: { x: 700, y: 650 },
    },
    obstacles: [
      { x: 360, y: 300, w: 44, h: 44, kind: 'crystal' },
      { x: 1000, y: 300, w: 44, h: 44, kind: 'crystal' },
      { x: 360, y: 620, w: 44, h: 44, kind: 'crystal' },
      { x: 1000, y: 620, w: 44, h: 44, kind: 'crystal' },
    ],
    deco: [
      { x: 700, y: 470, kind: 'glyph' },
      { x: 230, y: 250, kind: 'lamp' }, { x: 1170, y: 250, kind: 'lamp' },
      { x: 230, y: 690, kind: 'lamp' }, { x: 1170, y: 690, kind: 'lamp' },
    ],
    gateways: [
      { x: 200, y: 470, r: 58, to: 'shore', toSpawn: 'start', label: 'Shimmer Shore' },
      { x: 700, y: 160, r: 58, to: 'forest', toSpawn: 'start', label: 'Verdant Hollow', lockBoss: 'tideMaw' },
      { x: 1200, y: 470, r: 58, to: 'spire', toSpawn: 'start', label: 'Cogspire', lockBoss: 'thornHeart' },
      { x: 700, y: 470, r: 64, to: 'throne', toSpawn: 'start', label: 'The Hollow Throne', lockBoss: 'gearwarden', grand: true },
    ],
    npcs: [
      { x: 560, y: 700, name: 'Pip', dialogue: 'hub_first', color: '#ffd97a', once: 'hub_first' },
      { x: 860, y: 650, name: 'Mara', dialogue: 'mara', color: '#7dffce' },
    ],
    enemies: [],
    boss: null,
    enterDialogue: null,
  },

  // ───────────────────────── SHIMMER SHORE ─────────────────────────
  shore: {
    id: 'shore', name: 'Shimmer Shore', kind: 'world',
    music: 'shore', bossMusic: 'boss',
    theme: { style: 'shore', ground: '#4f4a32', ground2: '#3b3826', accent: '#7fd4ff', water: '#0c2a48', fog: '#0a1830' },
    bounds: { w: 1980, h: 1120 },
    spawns: {
      start: { x: 1680, y: 560 },
    },
    obstacles: [
      { x: 1500, y: 280, w: 80, h: 64, kind: 'rock' },
      { x: 1290, y: 720, w: 96, h: 72, kind: 'rock' },
      { x: 1060, y: 430, w: 64, h: 60, kind: 'rock' },
      { x: 900, y: 840, w: 84, h: 70, kind: 'rock' },
      { x: 760, y: 300, w: 72, h: 60, kind: 'rock' },
      { x: 1180, y: 540, w: 60, h: 56, kind: 'palm' },
      { x: 1540, y: 760, w: 60, h: 56, kind: 'palm' },
    ],
    deco: [
      { x: 1700, y: 250, kind: 'shell' }, { x: 980, y: 980, kind: 'shell' },
      { x: 1380, y: 980, kind: 'shell' }, { x: 600, y: 240, kind: 'palm' },
    ],
    waterEdges: [
      { x: 0, y: 980, w: 1980, h: 140 },   // bottom surf
      { x: 0, y: 0, w: 1980, h: 90 },      // top surf
    ],
    gateways: [
      { x: 1900, y: 560, r: 52, to: 'hub', toSpawn: 'fromShore', label: 'Waystation' },
    ],
    enemies: [
      { type: 'shade', x: 1560, y: 560 },
      { type: 'flit', x: 1400, y: 380 },
      { type: 'flit', x: 1380, y: 760 },
      { type: 'shade', x: 1180, y: 640 },
      { type: 'wisp', x: 1020, y: 300 },
      { type: 'shade', x: 980, y: 760 },
      { type: 'flit', x: 820, y: 480 },
      { type: 'wisp', x: 820, y: 720 },
    ],
    boss: {
      type: 'tideMaw', x: 360, y: 560,
      arena: { x: 80, y: 300, w: 560, h: 520 },
      trigger: { x: 660, y: 300, w: 60, h: 520 },
      introId: 'shore_boss',
    },
    enterDialogue: 'shore_enter',
    clearDialogue: 'shore_clear',
  },

  // ───────────────────────── VERDANT HOLLOW ─────────────────────────
  forest: {
    id: 'forest', name: 'Verdant Hollow', kind: 'world',
    music: 'forest', bossMusic: 'boss',
    theme: { style: 'forest', ground: '#1a3a20', ground2: '#112915', accent: '#9bff8a', fog: '#08160c' },
    bounds: { w: 2040, h: 1200 },
    spawns: {
      start: { x: 1740, y: 600 },
    },
    obstacles: [
      { x: 1640, y: 360, w: 70, h: 70, kind: 'tree' },
      { x: 1500, y: 760, w: 70, h: 70, kind: 'tree' },
      { x: 1320, y: 520, w: 70, h: 70, kind: 'tree' },
      { x: 1180, y: 900, w: 70, h: 70, kind: 'tree' },
      { x: 1120, y: 280, w: 70, h: 70, kind: 'tree' },
      { x: 940, y: 640, w: 70, h: 70, kind: 'tree' },
      { x: 820, y: 380, w: 70, h: 70, kind: 'tree' },
      { x: 800, y: 900, w: 70, h: 70, kind: 'tree' },
      { x: 1420, y: 1000, w: 90, h: 64, kind: 'rock' },
    ],
    deco: [
      { x: 1700, y: 900, kind: 'bush' }, { x: 1000, y: 1040, kind: 'bush' },
      { x: 1240, y: 700, kind: 'bush' }, { x: 600, y: 300, kind: 'bush' },
      { x: 1560, y: 560, kind: 'mushroom' }, { x: 980, y: 880, kind: 'mushroom' },
    ],
    gateways: [
      { x: 1960, y: 600, r: 52, to: 'hub', toSpawn: 'fromForest', label: 'Waystation' },
    ],
    enemies: [
      { type: 'flit', x: 1640, y: 600 },
      { type: 'shade', x: 1500, y: 420 },
      { type: 'brute', x: 1360, y: 800 },
      { type: 'wisp', x: 1240, y: 360 },
      { type: 'flit', x: 1180, y: 700 },
      { type: 'shade', x: 1020, y: 520 },
      { type: 'brute', x: 920, y: 880 },
      { type: 'wisp', x: 880, y: 520 },
      { type: 'flit', x: 760, y: 700 },
    ],
    boss: {
      type: 'thornHeart', x: 380, y: 600,
      arena: { x: 80, y: 320, w: 600, h: 560 },
      trigger: { x: 700, y: 320, w: 60, h: 560 },
      introId: 'forest_boss',
    },
    enterDialogue: 'forest_enter',
    clearDialogue: 'forest_clear',
  },

  // ───────────────────────── COGSPIRE ─────────────────────────
  spire: {
    id: 'spire', name: 'Cogspire', kind: 'world',
    music: 'spire', bossMusic: 'boss',
    theme: { style: 'spire', ground: '#2a2112', ground2: '#19140b', accent: '#ffd97a', fog: '#0c0a05' },
    bounds: { w: 2100, h: 1200 },
    spawns: {
      start: { x: 1800, y: 600 },
    },
    obstacles: [
      { x: 1700, y: 380, w: 74, h: 74, kind: 'gear' },
      { x: 1520, y: 760, w: 74, h: 74, kind: 'gear' },
      { x: 1360, y: 500, w: 60, h: 120, kind: 'pillar' },
      { x: 1180, y: 860, w: 74, h: 74, kind: 'gear' },
      { x: 1120, y: 300, w: 60, h: 120, kind: 'pillar' },
      { x: 960, y: 620, w: 74, h: 74, kind: 'gear' },
      { x: 820, y: 420, w: 60, h: 120, kind: 'pillar' },
      { x: 840, y: 880, w: 74, h: 74, kind: 'gear' },
    ],
    deco: [
      { x: 1600, y: 980, kind: 'cog' }, { x: 1000, y: 1020, kind: 'cog' },
      { x: 1300, y: 720, kind: 'pipe' }, { x: 700, y: 360, kind: 'pipe' },
    ],
    gateways: [
      { x: 2020, y: 600, r: 52, to: 'hub', toSpawn: 'fromSpire', label: 'Waystation' },
    ],
    enemies: [
      { type: 'sentinel', x: 1700, y: 600 },
      { type: 'flit', x: 1560, y: 420 },
      { type: 'brute', x: 1420, y: 820 },
      { type: 'sentinel', x: 1260, y: 420 },
      { type: 'flit', x: 1200, y: 720 },
      { type: 'brute', x: 1040, y: 560 },
      { type: 'sentinel', x: 940, y: 880 },
      { type: 'flit', x: 880, y: 560 },
      { type: 'brute', x: 760, y: 720 },
    ],
    boss: {
      type: 'gearwarden', x: 380, y: 600,
      arena: { x: 80, y: 320, w: 600, h: 560 },
      trigger: { x: 700, y: 320, w: 60, h: 560 },
      introId: 'spire_boss',
    },
    enterDialogue: 'spire_enter',
    clearDialogue: 'spire_clear',
  },

  // ───────────────────────── THE HOLLOW THRONE ─────────────────────────
  throne: {
    id: 'throne', name: 'The Hollow Throne', kind: 'boss',
    music: 'throne', bossMusic: 'throne',
    theme: { style: 'throne', ground: '#160f22', ground2: '#0c0814', accent: '#c39bff', fog: '#060410' },
    bounds: { w: 1500, h: 1100 },
    spawns: {
      start: { x: 750, y: 880 },
    },
    obstacles: [
      { x: 220, y: 240, w: 60, h: 200, kind: 'pillar' },
      { x: 1220, y: 240, w: 60, h: 200, kind: 'pillar' },
      { x: 220, y: 640, w: 60, h: 200, kind: 'pillar' },
      { x: 1220, y: 640, w: 60, h: 200, kind: 'pillar' },
    ],
    deco: [
      { x: 750, y: 200, kind: 'throne' },
      { x: 420, y: 200, kind: 'lamp' }, { x: 1080, y: 200, kind: 'lamp' },
    ],
    gateways: [
      { x: 750, y: 1040, r: 50, to: 'hub', toSpawn: 'fromThrone', label: 'Waystation' },
    ],
    enemies: [],
    boss: {
      type: 'hollowKing', x: 750, y: 360,
      arena: { x: 120, y: 120, w: 1260, h: 860 },
      trigger: { x: 120, y: 560, w: 1260, h: 60 },
      introId: 'throne_enter',
    },
    enterDialogue: null,
    clearDialogue: 'ending',
    isFinale: true,
  },
};

export function getWorld(id) {
  const w = WORLDS[id];
  if (!w) throw new Error(`Unknown world: ${id}`);
  return w;
}
