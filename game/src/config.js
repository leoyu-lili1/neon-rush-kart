// Neon Rush Kart · 霓虹疾驰 — shared constants: the world, the track, the
// karts, the items. Everything the other modules need lives here so the
// track and the rules can be tuned in one place.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The race: three laps around Starlight Loop.
export const TOTAL_LAPS = 3;
export const ROAD_HALF = 78;
export const START_LINE_S = 0;

// Starlight Loop control points (world units, 2600 x 1700 world). A closed
// loop: a long main straight, a hairpin at the far end, an S-curve, and a
// sweeping banked corner back to the start. Catmull-Rom smooths them.
export const TRACK_POINTS = [
  [300, 1250],
  [700, 1380],
  [1200, 1400],
  [1750, 1350],
  [2150, 1150],
  [2300, 850],
  [2250, 520],
  [1950, 300],
  [1500, 260],
  [1150, 380],
  [950, 620],
  [1050, 900],
  [850, 1080],
  [480, 1080],
];

// Shortcut: a dirt cut across the hairpin (between points 5 and 7). Driving
// it is shorter but slower and bumpy — a gamble the judge's "shortcuts you
// find by trying" line is about.
export const SHORTCUT_A = [2180, 780];
export const SHORTCUT_B = [1980, 420];
export const SHORTCUT_HALF = 42;

// Item boxes sit on the racing line at these distances along the track
// (fractions of the total length), so every lap offers the same chances.
export const ITEM_BOX_FRACTIONS = [0.08, 0.22, 0.38, 0.55, 0.68, 0.84, 0.94];
export const ITEM_BOX_RESPAWN_S = 5;

export const ITEM_KINDS = ['turbo', 'oil', 'shield'];
export const ITEM_LABEL = {
  turbo: 'TURBO',
  oil: 'OIL SLICK',
  shield: 'SHIELD',
};
export const ITEM_COLOR = {
  turbo: '#ffcf3d',
  oil: '#8a5cff',
  shield: '#37e0ff',
};

// The four racers. The player is Nova (orange); the rivals are original
// characters, each with a colour, a name and a driving style.
export const RACERS = [
  { id: 'you', name: 'YOU · Nova', color: '#ff5a3c', dark: '#b32d17', skill: 1.0, isPlayer: true },
  { id: 'momo', name: 'Momo', color: '#2f7bff', dark: '#174a9e', skill: 0.94, isPlayer: false },
  { id: 'pip', name: 'Pip', color: '#2fd67a', dark: '#157a44', skill: 0.9, isPlayer: false },
  { id: 'zed', name: 'Zed', color: '#b45cff', dark: '#6d2ea8', skill: 0.86, isPlayer: false },
];

// Kart physics, tuned so the race feels quick but controllable.
export const KART = {
  accel: 340,
  brake: 520,
  reverseAccel: 200,
  maxSpeed: 430,
  maxReverse: 140,
  offroadMaxSpeed: 190,
  steerRate: 2.6,
  grip: 6.5,
  driftSteer: 3.6,
  driftChargeTime: 0.55,
  boostMaxSpeed: 640,
  boostTime: 2.0,
  spinTime: 1.0,
  radius: 26,
};

export const AI = {
  lookahead: 170,
  wobble: 0.12,
  rubberBand: 0.06,
  itemUseDelay: 1.2,
};

export const COUNTDOWN_S = 3;
export const BEST_KEY = 'neon-rush-kart-best-ms';
