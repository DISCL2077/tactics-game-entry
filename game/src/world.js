// Ashen Banner — game state: who is on the field, whose turn it is, and
// the little deterministic random stream every roll draws from.

import { CLASSES, MISSIONS, SQUAD } from './config.js';

// A tiny seeded generator so a screenshot seed replays the same battle.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

let nextUid = 1;

export function makeUnit(spec, side, x, y, levelBonus = 0) {
  const c = CLASSES[spec.cls];
  const unit = {
    uid: nextUid++,
    id: spec.id || `${spec.cls}-${nextUid}`,
    name: spec.name,
    cls: spec.cls,
    side, // 'player' | 'enemy'
    x, y,
    drawX: x, drawY: y, // animated position, in tile units
    level: 1 + levelBonus,
    xp: 0,
    maxHp: c.hp + levelBonus * 2,
    atk: c.atk + levelBonus,
    def: c.def + Math.floor(levelBonus / 2),
    res: c.res + Math.floor(levelBonus / 2),
    spd: c.spd,
    move: c.move,
    range: c.range,
    crit: c.crit,
    magic: !!c.magic,
    healer: !!c.healer,
    boss: !!c.boss,
    acted: false,
    alive: true,
    flash: 0, // red hit-flash timer
    lunge: 0, // attack lunge timer
    lungeDx: 0, lungeDy: 0,
  };
  unit.hp = unit.maxHp;
  return unit;
}

// Persistent squad growth between missions: id -> {level, xp, bonus stats}.
export function freshRoster() {
  const roster = {};
  for (const member of SQUAD) roster[member.id] = { level: 1, xp: 0, hp: 0, atk: 0, def: 0, res: 0, spd: 0 };
  return roster;
}

export function createState(seed = 1) {
  return {
    rng: makeRng(seed),
    screen: 'title', // title | battle | victory | defeat | campaign
    missionIndex: 0,
    unlocked: 1, // missions available on the campaign screen
    roster: freshRoster(),
    mission: null,
    units: [],
    turn: 1,
    phase: 'player', // player | enemy
    selected: null, // unit being ordered
    reachable: new Map(), // "x,y" -> movement cost, for the selected unit
    paths: new Map(), // "x,y" -> previous tile key, for path drawing
    hover: null, // {x, y} tile under the cursor
    cursor: { x: 0, y: 0 }, // keyboard cursor tile
    forecast: null, // {attacker, defender, ...} while choosing a target
    banner: null, // {text, sub, timer} phase banner
    log: [], // recent battle lines, newest last
    floaters: [], // damage numbers and words rising off units
    particles: [],
    anim: null, // current animation step, see tactics.js
    queue: [], // pending animation/AI steps
    message: '',
    messageTimer: 0,
    stats: { kills: 0, lost: 0, heals: 0 },
    time: 0,
  };
}

// Lay out a mission: fresh enemy force, squad carrying its campaign growth.
export function startMission(state, index) {
  const mission = MISSIONS[index];
  state.missionIndex = index;
  state.mission = mission;
  state.screen = 'battle';
  state.turn = 1;
  state.phase = 'player';
  state.selected = null;
  state.forecast = null;
  state.anim = null;
  state.queue = [];
  state.floaters = [];
  state.particles = [];
  state.log = [`${mission.name} — ${mission.objective}.`];
  state.stats = { kills: 0, lost: 0, heals: 0 };
  state.units = [];

  SQUAD.forEach((member, i) => {
    const [x, y] = mission.deploy[i];
    const unit = makeUnit(member, 'player', x, y);
    const grown = state.roster[member.id];
    unit.level = grown.level;
    unit.xp = grown.xp;
    unit.maxHp += grown.hp;
    unit.hp = unit.maxHp;
    unit.atk += grown.atk;
    unit.def += grown.def;
    unit.res += grown.res;
    unit.spd += grown.spd;
    state.units.push(unit);
  });

  // Later missions field hardier foes.
  for (const foe of mission.foes) {
    state.units.push(makeUnit(foe, 'enemy', foe.at[0], foe.at[1], index));
  }

  const lord = state.units[0];
  state.cursor = { x: lord.x, y: lord.y };
  showBanner(state, 'Player Phase', `Turn 1 — ${mission.objective}`);
  say(state, mission.intro);
}

export function showBanner(state, text, sub = '') {
  state.banner = { text, sub, timer: 1.6 };
}

export function say(state, text) {
  state.message = text;
  state.messageTimer = 6;
}

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 7) state.log.shift();
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function living(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

export function terrainAt(state, x, y) {
  if (!state.mission) return '.';
  const row = state.mission.map[y];
  if (!row || x < 0 || x >= row.length) return '~';
  return row[x];
}

// Fold a finished mission's growth back into the campaign roster.
export function bankRoster(state) {
  for (const unit of state.units) {
    if (unit.side !== 'player') continue;
    const base = CLASSES[unit.cls];
    const grown = state.roster[unit.id];
    if (!grown) continue;
    grown.level = unit.level;
    grown.xp = unit.xp;
    grown.hp = unit.maxHp - base.hp;
    grown.atk = unit.atk - base.atk;
    grown.def = unit.def - base.def;
    grown.res = unit.res - base.res;
    grown.spd = unit.spd - base.spd;
  }
}
