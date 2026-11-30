// Emberlight Isle — every tuning number and colour in one place.
// The game renders a 1280x720 viewport onto a 2400x1600 island; the camera follows the
// survivor. Nothing below depends on the browser window size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 75 s of daylight, then 45 s of night. */
export const DAY_LENGTH = 75;
export const NIGHT_LENGTH = 45;
export const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

export const PLAYER = {
  radius: 16,
  speed: 235,
  swingRange: 78,
  swingArc: 1.9,
  swingCooldown: 0.42,
  invulnerable: 1.0,
  gatherRange: 92,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrain: 0.42,
  starveDrain: 2.0,
  berryFood: 26,
  meatFood: 34,
  wolfBite: 12,
};

/** What each node gives per hit, and how many hits it takes. */
export const NODE = {
  tree: { hits: 3, perHit: 1, fellBonus: 2, kind: 'wood' },
  rock: { hits: 4, perHit: 1, fellBonus: 1, kind: 'stone' },
  bush: { hits: 1, perHit: 3, fellBonus: 0, kind: 'berry' },
  grass: { hits: 1, perHit: 1, fellBonus: 0, kind: 'fiber' },
};

export const COUNTS = { trees: 30, rocks: 16, bushes: 15, grass: 26 };

export const BUILD = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1', light: 260, keepOut: 215 },
  wall: { wood: 4, stone: 0, label: 'Spike wall', key: '2', light: 0, keepOut: 0 },
  torch: { wood: 2, stone: 0, fiber: 1, label: 'Torch post', key: '3', light: 170, keepOut: 0 },
  pyre: { wood: 20, stone: 10, label: 'Signal pyre', key: '4', light: 320, keepOut: 0 },
};
export const BUILD_ORDER = ['campfire', 'wall', 'torch', 'pyre'];

export const WOLF = {
  radius: 15,
  speed: 152,
  hp: 3,
  biteCooldown: 1.1,
  score: 25,
  meat: 2,
};

export const SCORE = { day: 100, gather: 2, wolf: 25, rescue: 500 };

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassDusk: '#6b7a44',
  grassNight: '#1d2b33',
  dirt: '#8a6b48',
  dirtNight: '#2c2620',
  water: '#3f7fa8',
  waterNight: '#14283e',
  pine: '#2e5d3a',
  pineNight: '#12241c',
  oak: '#4d7a35',
  oakNight: '#16281a',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockNight: '#3a3d46',
  berry: '#d84a5a',
  player: '#2e8b8b',
  playerCloak: '#2e6b6b',
  playerHood: '#1f4d4d',
  wolf: '#4a4a55',
  wolfNight: '#23232c',
  fireCore: '#ffd23f',
  fireMid: '#ff7b24',
  fireOuter: '#ff3d00',
  hud: '#101820',
  hudPanel: 'rgba(12, 20, 26, 0.78)',
  text: '#f2ede0',
  muted: '#a8b0a0',
  health: '#e5534b',
  hunger: '#f2a33c',
  night: '#070d24',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight-isle.best';
