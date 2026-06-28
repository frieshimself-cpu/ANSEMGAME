// enemies.js — enemy & boss stat tables (data only). Consumed by game/enemy.js.
// All creatures are original designs ("the Hollow" — shadow-stuff that forgot it had a heart).

export const ENEMIES = {
  // --- Common foes ---
  shade: {
    id: 'shade', name: 'Shade', form: 'shade',
    hp: 14, ai: 'chaser',
    speed: 78, radius: 15,
    contactDamage: 6, attackDamage: 8, attackRange: 26, attackCd: 1.1,
    aggro: 320, xp: 5, lumen: 4,
    color: '#1b1f3a', accent: '#7fd4ff', knockbackResist: 0.1,
  },
  flit: {
    id: 'flit', name: 'Flit', form: 'flit',
    hp: 8, ai: 'swarm',
    speed: 124, radius: 11,
    contactDamage: 5, attackDamage: 5, attackRange: 22, attackCd: 0.8,
    aggro: 380, xp: 4, lumen: 3,
    color: '#241640', accent: '#c39bff', knockbackResist: 0.0,
  },
  wisp: {
    id: 'wisp', name: 'Wisp', form: 'wisp',
    hp: 12, ai: 'shooter',
    speed: 54, radius: 14,
    contactDamage: 4, attackDamage: 0, attackRange: 300, attackCd: 1.8,
    aggro: 420, xp: 7, lumen: 6,
    color: '#102a2a', accent: '#7dffce', knockbackResist: 0.2,
    projectile: { speed: 190, damage: 9, color: '#7dffce', kind: 'orb', radius: 7, life: 3 },
  },
  brute: {
    id: 'brute', name: 'Brute', form: 'brute',
    hp: 40, ai: 'charger',
    speed: 60, radius: 22,
    contactDamage: 10, attackDamage: 16, attackRange: 40, attackCd: 2.2,
    aggro: 340, xp: 14, lumen: 12,
    color: '#2a1230', accent: '#ff9bd0', knockbackResist: 0.6,
  },
  sentinel: {
    id: 'sentinel', name: 'Sentinel', form: 'sentinel',
    hp: 26, ai: 'shooter',
    speed: 40, radius: 18,
    contactDamage: 7, attackDamage: 0, attackRange: 340, attackCd: 1.4,
    aggro: 460, xp: 12, lumen: 10,
    color: '#26210f', accent: '#ffd97a', knockbackResist: 0.45,
    projectile: { speed: 230, damage: 11, color: '#ffd97a', kind: 'bolt', radius: 6, life: 2.6 },
  },

  // --- Bosses ---
  tideMaw: {
    id: 'tideMaw', name: 'Tide-Maw', form: 'tideMaw', boss: true, bossId: 'tideMaw',
    hp: 220, ai: 'boss',
    speed: 70, radius: 46,
    contactDamage: 12, attackDamage: 16, attackRange: 90, attackCd: 2.0,
    aggro: 9999, xp: 80, lumen: 120,
    color: '#0b2a4a', accent: '#7fd4ff', knockbackResist: 1,
    projectile: { speed: 210, damage: 12, color: '#7fd4ff', kind: 'orb', radius: 9, life: 3.4 },
    title: 'Tide-Maw, the Drowned Hunger',
    reward: { spell: 'frost' },
  },
  thornHeart: {
    id: 'thornHeart', name: 'Thorn-Heart', form: 'thornHeart', boss: true, bossId: 'thornHeart',
    hp: 300, ai: 'boss',
    speed: 58, radius: 44,
    contactDamage: 13, attackDamage: 18, attackRange: 80, attackCd: 1.8,
    aggro: 9999, xp: 120, lumen: 180,
    color: '#173d1c', accent: '#9bff8a', knockbackResist: 1,
    projectile: { speed: 200, damage: 13, color: '#9bff8a', kind: 'seed', radius: 8, life: 3.4 },
    title: 'Thorn-Heart, the Strangling Bloom',
    reward: { spell: 'surge' },
  },
  gearwarden: {
    id: 'gearwarden', name: 'Gearwarden', form: 'gearwarden', boss: true, bossId: 'gearwarden',
    hp: 380, ai: 'boss',
    speed: 66, radius: 46,
    contactDamage: 15, attackDamage: 20, attackRange: 90, attackCd: 1.7,
    aggro: 9999, xp: 170, lumen: 240,
    color: '#3a2a10', accent: '#ffd97a', knockbackResist: 1,
    projectile: { speed: 260, damage: 14, color: '#ffd97a', kind: 'bolt', radius: 7, life: 2.8 },
    title: 'Gearwarden, the Wound Spring',
    reward: { spell: 'mend' },
  },
  hollowKing: {
    id: 'hollowKing', name: 'The Hollow King', form: 'hollowKing', boss: true, bossId: 'hollowKing',
    hp: 620, ai: 'boss',
    speed: 78, radius: 50,
    contactDamage: 18, attackDamage: 24, attackRange: 110, attackCd: 1.5,
    aggro: 9999, xp: 400, lumen: 600,
    color: '#15101f', accent: '#c39bff', knockbackResist: 1,
    projectile: { speed: 240, damage: 16, color: '#c39bff', kind: 'orb', radius: 9, life: 3.6 },
    title: 'The Hollow King',
    reward: {},
  },
};

export function makeEnemyStats(type) {
  const base = ENEMIES[type];
  if (!base) throw new Error(`Unknown enemy type: ${type}`);
  // shallow clone + deep clone projectile so instances don't share state
  return { ...base, projectile: base.projectile ? { ...base.projectile } : null };
}
