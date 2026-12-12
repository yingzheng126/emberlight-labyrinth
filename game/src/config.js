// Emberlight Labyrinth — shared constants.
// A lantern-keeper explores a dusk stone labyrinth: find the glowing exit
// portal, gather star shards on the way, and watch the parchment map fill
// in as you walk. Five hand-tuned depths, then endless deeper mazes.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Layout: play field on the left, parchment sidebar (minimap + run card)
// on the right, slim title/HUD ribbon across the top.
export const FIELD = { x: 24, y: 84, w: 872, h: 612 };
export const SIDE = { x: 920, y: 84, w: 336, h: 612 };

export const LEVELS = [
  { name: 'Ember Gate',        cols: 15, rows: 11, shards: 6,  wisps: 0, gates: 0, par: 55 },
  { name: 'Mossbound Halls',   cols: 19, rows: 13, shards: 8,  wisps: 1, gates: 1, par: 85 },
  { name: 'The Sunken Court',  cols: 23, rows: 15, shards: 10, wisps: 2, gates: 1, par: 120 },
  { name: 'Whispering Vaults', cols: 27, rows: 19, shards: 12, wisps: 3, gates: 2, par: 165 },
  { name: 'Heart of the Maze', cols: 31, rows: 21, shards: 14, wisps: 4, gates: 2, par: 220 },
];

export function levelSpec(n) {
  if (n <= LEVELS.length) return LEVELS[n - 1];
  const extra = n - LEVELS.length;
  return {
    name: `Deeper Dark ${extra}`,
    cols: 31 + extra * 2, rows: 21 + extra * 2,
    shards: 14 + extra, wisps: Math.min(7, 4 + extra),
    gates: 2, par: 220 + extra * 45,
  };
}

export const PALETTE = {
  ink: '#101820',
  night: '#0d1b24',
  night2: '#132833',
  stone: '#2e4a52',
  stoneHi: '#4a727c',
  stoneLo: '#1d333c',
  moss: '#5f9e6e',
  floor: '#1a2e35',
  floorAlt: '#1f3640',
  parchment: '#f2e3c2',
  parchmentLo: '#ddc491',
  amber: '#ffb84d',
  ember: '#ff8a3d',
  gold: '#ffd76a',
  teal: '#57e6c9',
  portal: '#7ef0d4',
  rose: '#ff7a8a',
  violet: '#b49aff',
  cream: '#fff6e0',
  muted: '#9db8bd',
};

export const PLAYER_SPEED = 4.6;      // cells per second
export const SPRINT_SPEED = 7.0;
export const WISP_SPEED = 2.1;
export const LANTERN_RADIUS = 4.6;    // cells of bright light
export const EXPLORE_RADIUS = 3.4;    // cells revealed on the map
