// Crumbleworks tuning: every number and colour in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 800, groundY: 724, toolbarH: 64 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** World gravity, pixels per second squared (down is positive y). */
export const GRAVITY = 1500;

/** Solver iterations per step for collisions and joints. */
export const SOLVER_ITERATIONS = 10;

/** The yard's width in parts: how many bodies the solver happily handles. */
export const BODY_SOFT_CAP = 160;

/** Parts budget per level before the player earns upgrades. */
export const PART_BUDGET = { base: 24, perUpgrade: 8 };

/** Bomb limits and power, before upgrades. */
export const BOMB = { baseCount: 3, power: 900, radius: 190, maxCount: 6 };

/** Fan wind strength and reach. */
export const FAN = { power: 620, radius: 260 };

/** Magnet pull strength and reach. */
export const MAGNET = { power: 900, radius: 230 };

/** Beam and block material strengths: a joint breaks when its strain passes this. */
export const MATERIAL = {
  wood: { breakStrain: 0.3, hp: 60, density: 1.0, colour: '#b07a3e', dark: '#8a5c2a' },
  steel: { breakStrain: 0.45, hp: 160, density: 1.6, colour: '#7d8aa0', dark: '#5a6678' },
  rope: { breakStrain: 0.35, hp: 40, density: 0.4, colour: '#c9a86a', dark: '#a8874e' },
};

export const PALETTE = {
  backdrop: '#171a21',
  skyTop: '#232a3d',
  skyBottom: '#12141b',
  ground: '#3a2f26',
  groundTop: '#54432f',
  panel: '#222634',
  panelEdge: '#39405a',
  text: '#f2efe6',
  muted: '#9aa3b5',
  accent: '#ffb347',
  accent2: '#6fd3ff',
  danger: '#ff5d4d',
  good: '#7ddc7a',
  star: '#ffd94d',
  toolbar: '#1e2230',
  toolbarEdge: '#3a415e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where stars and unlocks are kept between visits (this browser only). */
export const SAVE_KEY = 'crumbleworks.save.v1';
