// Every tuning number and colour for Starlight Salvage in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Nothing here is read from the network or the clock.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const TUG = {
  radius: 16,
  thrust: 460,
  maxSpeed: 330,
  damping: 1.7,
  invulnerable: 1.5,
  carryMax: 2,
  tetherRange: 260,
  tetherSpeed: 950,
  reelSpeed: 250,
};

export const DOCK = { x: 74, y: 360, radius: 64, deliverRadius: 78 };

export const FUEL = {
  max: 100,
  start: 100,
  drain: 1.1,
  thrustDrain: 0.7,
  lowAt: 25,
  contractBonus: 30,
  podBonus: 18,
  crateBonus: 26,
  crystalBonus: 34,
};

export const HULL_START = 3;
export const HULL_MAX = 5;

export const CARGO = {
  pod: { radius: 13, points: 10, tow: 1.0, drift: 26 },
  crate: { radius: 19, points: 25, tow: 0.62, drift: 18 },
  crystal: { radius: 14, points: 50, tow: 0.85, drift: 34 },
};

export const QUOTA = { first: 6, perContract: 2 };

/** Deliveries this close together build the combo bonus. */
export const COMBO = { window: 8, step: 5, cap: 25 };

export const ASTEROID = {
  base: 5,
  perContract: 2,
  max: 14,
  minRadius: 14,
  maxRadius: 34,
  speed: 42,
  speedPerContract: 11,
  speedJitter: 34,
};

export const MINE = {
  firstContract: 2,
  perContract: 1,
  max: 4,
  radius: 15,
  drift: 22,
  chase: 46,
  chaseRadius: 190,
  respawn: 6,
};

export const FLARE = {
  firstContract: 3,
  interval: 7,
  warn: 1.2,
  burst: 0.9,
  radius: 92,
};

export const COMET = {
  firstContract: 2,
  interval: 11,
  speed: 390,
  radius: 12,
};

export const UPGRADES = [
  { id: 'hull', name: 'Reinforced Hull', desc: '+1 max hull, and repair 1 hull now.' },
  { id: 'tether', name: 'Long Tether', desc: '+70 tether range for every throw.' },
  { id: 'thrusters', name: 'Efficient Thrusters', desc: 'Fuel drains 20% slower.' },
  { id: 'reel', name: 'Swift Reel', desc: 'Reel cargo in 40% faster.' },
  { id: 'magnet', name: 'Salvage Magnet', desc: 'Wider tether grab, and near cargo drifts to you.' },
];

export const PALETTE = {
  backdrop: '#0b1026',
  nebulaA: '#1b2a6b',
  nebulaB: '#0f4c5c',
  nebulaC: '#3b1d5e',
  star: '#dfe8ff',
  tug: '#eaf6ff',
  tugTrim: '#37d6e0',
  flame: '#ffb347',
  dock: '#f2a65a',
  dockLight: '#ffe9b0',
  pod: '#f2c94c',
  crate: '#37d6a0',
  crystal: '#e879f9',
  asteroid: '#8b93a3',
  asteroidDark: '#5a6274',
  mine: '#e5534b',
  flareWarn: '#f2c94c',
  flare: '#ff6b35',
  comet: '#9be7ff',
  panel: '#141b36',
  panelEdge: '#2a3560',
  text: '#eef1f5',
  muted: '#9aa5c0',
  good: '#7be495',
  bad: '#ff7a72',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';
export const MUTE_KEY = 'starlight-salvage.muted';
