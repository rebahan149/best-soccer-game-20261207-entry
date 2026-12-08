// LOWTIDE LEAGUE — config.js
// Every constant the game runs on: the view, the pitch, the timing of a
// match, the colours, and the two teams with their kits and formations.
// Nothing else in the game hard-codes a number that lives here.

export const VIEW = { width: 1280, height: 800 };

// The scoreboard bar across the top of the screen.
export const BAR = { height: 64 };

// The playing field inside the arena boards, in pixels. Goals sit on the
// left (x0) and right (x1) edges, centred on the field's middle height.
export const FIELD = { x0: 120, y0: 168, x1: 1160, y1: 712 };
export const FIELD_W = FIELD.x1 - FIELD.x0;
export const FIELD_H = FIELD.y1 - FIELD.y0;
export const MID_X = (FIELD.x0 + FIELD.x1) / 2;
export const MID_Y = (FIELD.y0 + FIELD.y1) / 2;

// The goal mouth: how tall the opening is, how deep the net box runs
// outside the field, and the bar a ball must stay under to count.
export const GOAL = { mouth: 132, depth: 38, postR: 5, barHeight: 26 };

export const BALL_R = 9;
export const PLAYER_R = 14;

// A match: two halves of this many real seconds. The scoreboard clock
// counts match minutes, MATCH_MINUTES per half, so it runs fast.
export const HALF_SECONDS = 75;
export const MATCH_MINUTES = 45;
export const CLOCK_SCALE = (MATCH_MINUTES * 60) / HALF_SECONDS;

// Speeds, in pixels a second. A player jogs, sprints on stamina, and the
// ball is struck at speeds set by the charge in match.js.
export const SPEED = {
  jog: 178,
  sprint: 268,
  keeper: 240,
  ballFriction: 0.42, // fraction of speed kept after one second of rolling
  passSpeed: 430,
  shotMin: 380,
  shotMax: 940,
};

// The palette. Sunset over the harbour: a deep sky band, warm boards, and a
// pitch of two greens.
export const COLOURS = {
  skyTop: '#2b3a67',
  skyLow: '#e8875b',
  standDark: '#3a3350',
  standLight: '#57497a',
  board: '#f4ead8',
  boardEdge: '#c8452c',
  grassA: '#3f9e4d',
  grassB: '#359145',
  grassApron: '#2c7a3a',
  line: 'rgba(255,255,255,0.92)',
  flood: 'rgba(255,236,190,0.10)',
  ink: '#17233b',
  paper: '#fdf8ec',
};

// The boards carry invented sponsors, painted in the render.
export const SPONSORS = ['LOWTIDE COLA', 'PIER NINE PIES', 'CORAL AIR', 'THE DAILY CATCH', 'HARBOUR BICYCLES', 'SUNSET SAILS'];

// The crowd wears whatever it likes: a spread of muted brights.
export const CROWD_COLOURS = ['#e8e3d5', '#c8553d', '#588157', '#3d405b', '#e07a5f', '#81b29a', '#f2cc8f', '#6d8ea0', '#bc6c25', '#fefae0'];

// Formation spots as fractions of the field, for a side attacking +x:
// goalkeeper, two defenders, a midfielder, a forward.
const FORMATION = [
  { role: 'GK', spot: [0.055, 0.50], number: 1 },
  { role: 'DF', spot: [0.24, 0.26], number: 4 },
  { role: 'DF', spot: [0.24, 0.74], number: 5 },
  { role: 'MF', spot: [0.46, 0.50], number: 8 },
  { role: 'FW', spot: [0.68, 0.50], number: 9 },
];

const FORMATION_AWAY = [
  { role: 'GK', spot: [0.055, 0.50], number: 1 },
  { role: 'DF', spot: [0.24, 0.30], number: 2 },
  { role: 'DF', spot: [0.24, 0.70], number: 3 },
  { role: 'MF', spot: [0.46, 0.50], number: 7 },
  { role: 'FW', spot: [0.68, 0.50], number: 11 },
];

// The two teams. `dir` is the way the side attacks in the first half
// (+1 = toward the right goal); match.js flips it at half time.
export const TEAMS = [
  {
    name: 'Coral Bay Mariners',
    short: 'MAR',
    shirt: '#ef6461',
    shorts: '#f7f3ea',
    trim: '#0e7c86',
    skin: ['#f1c27d', '#e0ac69', '#8d5524', '#ffdbac', '#c68642'],
    dir: 1,
    formation: FORMATION,
  },
  {
    name: 'Dune Rovers',
    short: 'ROV',
    shirt: '#f2b234',
    shorts: '#22304a',
    trim: '#22304a',
    skin: ['#e0ac69', '#f1c27d', '#ffdbac', '#c68642', '#8d5524'],
    dir: -1,
    formation: FORMATION_AWAY,
  },
];

// The names the crowd chants are painted nowhere; the scorers are credited
// on the goal banner by shirt number alone.
