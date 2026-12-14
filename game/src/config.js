// Ashen Banner — static game data: view geometry, terrain, unit classes,
// and the three campaign missions. Everything the rules in tactics.js and
// the painter in render.js agree on lives here.

export const VIEW = {
  width: 1280,
  height: 720,
  tile: 64,
  cols: 13,
  rows: 9,
  boardX: 24,
  boardY: 96,
  panelX: 880,
  panelW: 376,
};

// Terrain keyed by the character used in mission maps.
// move: movement points to enter (Infinity = impassable)
// def: flat damage reduction for a unit standing there
// avoid: hit-chance penalty for attackers shooting into it
export const TERRAIN = {
  '.': { name: 'Plain', move: 1, def: 0, avoid: 0, color: '#7fa653', dark: '#74984a' },
  'R': { name: 'Road', move: 1, def: 0, avoid: 0, color: '#c2a878', dark: '#b39a68' },
  'F': { name: 'Forest', move: 2, def: 1, avoid: 15, color: '#4e7d3a', dark: '#456f33' },
  'M': { name: 'Mountain', move: 3, def: 2, avoid: 10, color: '#8d8578', dark: '#7c7466' },
  '~': { name: 'River', move: Infinity, def: 0, avoid: 0, color: '#3f7fae', dark: '#356e97' },
  'B': { name: 'Bridge', move: 1, def: 0, avoid: 0, color: '#a97e52', dark: '#966e45' },
  'V': { name: 'Village', move: 1, def: 1, avoid: 5, color: '#b5a06a', dark: '#a38d58', heal: 6 },
  'C': { name: 'Castle', move: 1, def: 2, avoid: 10, color: '#9a958c', dark: '#87827a', heal: 8 },
};

// Unit classes. range is [min, max] Manhattan distance for the weapon.
// magic attacks test resistance instead of defence. healers mend allies.
export const CLASSES = {
  lord:     { label: 'Bannerlord', glyph: '♞', hp: 26, atk: 10, def: 6, res: 4, spd: 7, move: 5, range: [1, 1], crit: 10, color: '#e8b64c', trim: '#8a5a1d' },
  knight:   { label: 'Knight',     glyph: '♜', hp: 30, atk: 11, def: 9, res: 2, spd: 4, move: 4, range: [1, 1], crit: 5,  color: '#b9c4d6', trim: '#5d6b82' },
  cavalier: { label: 'Cavalier',   glyph: '♘', hp: 24, atk: 10, def: 5, res: 3, spd: 9, move: 7, range: [1, 1], crit: 10, color: '#d97b4f', trim: '#7c3f22' },
  archer:   { label: 'Archer',     glyph: '➶', hp: 20, atk: 10, def: 4, res: 3, spd: 8, move: 5, range: [2, 3], crit: 15, color: '#7fc46a', trim: '#3c642e' },
  mage:     { label: 'Ember Mage', glyph: '✦', hp: 19, atk: 12, def: 3, res: 7, spd: 6, move: 5, range: [1, 2], crit: 10, color: '#b07fe0', trim: '#5d3a86', magic: true },
  cleric:   { label: 'Cleric',     glyph: '✚', hp: 20, atk: 9,  def: 4, res: 8, spd: 6, move: 5, range: [1, 1], crit: 0,  color: '#f2ead8', trim: '#a08c5a', healer: true },
  brigand:  { label: 'Brigand',    glyph: '⚔', hp: 24, atk: 10, def: 4, res: 1, spd: 5, move: 5, range: [1, 1], crit: 5,  color: '#c4554d', trim: '#6e2a26' },
  raider:   { label: 'Raider',     glyph: '♞', hp: 22, atk: 10, def: 4, res: 2, spd: 8, move: 7, range: [1, 1], crit: 10, color: '#d1603d', trim: '#74331c' },
  crossbow: { label: 'Crossbowman',glyph: '➶', hp: 20, atk: 10, def: 4, res: 2, spd: 6, move: 5, range: [2, 3], crit: 10, color: '#b0524a', trim: '#5f2b27' },
  cultist:  { label: 'Ash Cultist',glyph: '✦', hp: 19, atk: 11, def: 2, res: 6, spd: 6, move: 5, range: [1, 2], crit: 10, color: '#8e5aa8', trim: '#472a5c', magic: true },
  brute:    { label: 'Brute',      glyph: '♜', hp: 36, atk: 13, def: 7, res: 1, spd: 3, move: 4, range: [1, 1], crit: 5,  color: '#a03d38', trim: '#571f1c' },
  warlord:  { label: 'Warlord',    glyph: '♚', hp: 42, atk: 14, def: 8, res: 5, spd: 6, move: 5, range: [1, 1], crit: 15, color: '#7e2f35', trim: '#3d1518', boss: true },
};

// The player's named squad. Stats come from the class; level-ups add to them.
export const SQUAD = [
  { id: 'rowan', name: 'Rowan', cls: 'lord' },
  { id: 'bram', name: 'Bram', cls: 'knight' },
  { id: 'sella', name: 'Sella', cls: 'cavalier' },
  { id: 'wick', name: 'Wick', cls: 'archer' },
  { id: 'mira', name: 'Mira', cls: 'mage' },
  { id: 'tomas', name: 'Tomas', cls: 'cleric' },
];

// Three missions, west to east across the vale. `map` rows are terrain
// characters; `deploy` and `foes` are [x, y] grid positions.
export const MISSIONS = [
  {
    name: 'Mission I — The Burned Ford',
    place: 'Ashford Crossing',
    objective: 'Rout the raiders',
    goal: 'rout',
    intro: 'Raiders torched the ford tollhouse at dawn. Rowan\'s banner is the only one left standing between them and the vale.',
    map: [
      '..F....~~..F.',
      '.F...F.~~.F..',
      '....R..~~....',
      '..F.R..BB..F.',
      '.V.R...~~....',
      '...RRR.~~.M..',
      '..F..R.~~.MM.',
      '.F...R.~~....',
      '....F.RR..F..',
    ],
    deploy: [[1, 4], [2, 3], [1, 6], [0, 3], [0, 5], [1, 5]],
    foes: [
      { cls: 'brigand', name: 'Raider', at: [9, 3] },
      { cls: 'brigand', name: 'Raider', at: [10, 5] },
      { cls: 'crossbow', name: 'Crossbowman', at: [11, 2] },
      { cls: 'raider', name: 'Outrider', at: [9, 6] },
      { cls: 'brigand', name: 'Raider', at: [11, 6] },
      { cls: 'cultist', name: 'Ash Cultist', at: [12, 4] },
    ],
  },
  {
    name: 'Mission II — Pines of the Hollow',
    place: 'Hollowpine Wood',
    objective: 'Rout the cult warband',
    goal: 'rout',
    intro: 'The cult that burned Ashford nests in Hollowpine, where the trees drink the light. Their brutes hold the old road.',
    map: [
      'FF..F...F..FF',
      'F..FF.M.F.F..',
      '..F....R..F.F',
      '.F.FF.RR...F.',
      '..V..RR..F...',
      '.F..R..FF..M.',
      'F..R.F....MM.',
      '..R...F.F....',
      '.R..F...F..F.',
    ],
    deploy: [[0, 7], [1, 8], [0, 5], [1, 6], [2, 8], [0, 8]],
    foes: [
      { cls: 'brigand', name: 'Cult Blade', at: [8, 3] },
      { cls: 'brute', name: 'Hollow Brute', at: [9, 5] },
      { cls: 'crossbow', name: 'Crossbowman', at: [10, 2] },
      { cls: 'cultist', name: 'Ash Cultist', at: [11, 4] },
      { cls: 'raider', name: 'Outrider', at: [7, 6] },
      { cls: 'brigand', name: 'Cult Blade', at: [11, 7] },
      { cls: 'cultist', name: 'Ash Cultist', at: [12, 1] },
      { cls: 'brute', name: 'Hollow Brute', at: [12, 6] },
    ],
  },
  {
    name: 'Mission III — The Ashen Throne',
    place: 'Castle Veyr',
    objective: 'Defeat Warlord Kaiz',
    goal: 'boss',
    intro: 'Kaiz took Castle Veyr and crowned himself in its ashes. Take the courtyard, break his guard, and end the burning.',
    map: [
      'MM..C...C..MM',
      'M...RRRRR...M',
      '..F.R...R.F..',
      '.F..R.C.R..F.',
      '....RRRRR....',
      '..F...R...F..',
      '.F.F..R..F.F.',
      '....F.R.F....',
      '..V...R...V..',
    ],
    deploy: [[5, 8], [4, 7], [7, 8], [3, 8], [8, 7], [6, 8]],
    foes: [
      { cls: 'warlord', name: 'Warlord Kaiz', at: [6, 1] },
      { cls: 'brute', name: 'Throne Guard', at: [5, 2] },
      { cls: 'brute', name: 'Throne Guard', at: [7, 2] },
      { cls: 'cultist', name: 'Ash Cultist', at: [4, 3] },
      { cls: 'cultist', name: 'Ash Cultist', at: [8, 3] },
      { cls: 'crossbow', name: 'Crossbowman', at: [2, 4] },
      { cls: 'crossbow', name: 'Crossbowman', at: [10, 4] },
      { cls: 'raider', name: 'Outrider', at: [3, 5] },
      { cls: 'raider', name: 'Outrider', at: [9, 5] },
    ],
  },
];

export const COLORS = {
  ink: '#f4ecd9',
  dim: '#b8ab8d',
  panel: 'rgba(24, 20, 16, 0.92)',
  panelEdge: '#6d5a38',
  gold: '#e8b64c',
  player: '#4f9be0',
  enemy: '#e05545',
  moveTile: 'rgba(80, 160, 255, 0.45)',
  attackTile: 'rgba(255, 84, 64, 0.5)',
  healTile: 'rgba(110, 230, 150, 0.5)',
  cursor: '#ffe9a8',
};
