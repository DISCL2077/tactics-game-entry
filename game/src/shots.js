// Ashen Banner — screenshot scenes behind ?shot=cover|enemy|title|victory.
// Each builds a real mid-game state with the game's own helpers, so the
// frame is exactly what playing looks like, seed for seed.

import { selectUnit } from './tactics.js';
import { startMission } from './world.js';

function place(unit, x, y, hp = null) {
  unit.x = x; unit.y = y;
  unit.drawX = x; unit.drawY = y;
  if (hp !== null) unit.hp = hp;
}

function byId(state, id) {
  return state.units.find((u) => u.id === id);
}

function foes(state) {
  return state.units.filter((u) => u.side === 'enemy');
}

export function setupShot(state, name) {
  if (name === 'title') {
    state.screen = 'title';
    state.unlocked = 3;
    state.hoverCard = 1;
    return;
  }

  if (name === 'cover') {
    // Mission II, turn 3: Rowan selected in the pines, move range washed
    // blue, attack reach fringing red, the warband closing in.
    startMission(state, 1);
    state.banner = null;
    state.turn = 3;
    place(byId(state, 'rowan'), 5, 4, 21);
    place(byId(state, 'bram'), 4, 5, 26);
    place(byId(state, 'sella'), 3, 3, 24);
    place(byId(state, 'wick'), 4, 6, 17);
    place(byId(state, 'mira'), 3, 5, 19);
    place(byId(state, 'tomas'), 2, 5, 20);
    byId(state, 'sella').acted = true;
    byId(state, 'rowan').level = 3;
    byId(state, 'rowan').xp = 65;
    const f = foes(state);
    place(f[0], 8, 3, 24); // cult blade
    place(f[1], 8, 5, 29); // brute, wounded
    place(f[2], 10, 2, 20); // crossbow
    place(f[3], 9, 4, 19); // cultist
    place(f[4], 7, 6, 15); // outrider, wounded
    place(f[5], 11, 7, 24);
    place(f[6], 12, 1, 19);
    f[7].alive = false; f[7].hp = 0; // one brute already felled
    state.stats.kills = 1;
    state.log = [
      'Sella hits Outrider for 9.',
      'Hollow Brute hits Bram for 4.',
      'Wick hits Hollow Brute for 7.',
      'Mira hits Cult Blade for 11 — critical!',
      'Tomas mends Rowan for 8.',
    ];
    selectUnit(state, byId(state, 'rowan'));
    state.hover = { x: 7, y: 4 };
    state.cursor = { x: 7, y: 4 };
    state.message = 'The pines close in. Rowan can reach the cultist — or hold the road.';
    state.messageTimer = 99;
    return;
  }

  if (name === 'enemy') {
    // Mission III, enemy phase: a throne guard's blow lands on Bram under
    // the castle walls, damage still hanging in the air.
    startMission(state, 2);
    state.turn = 4;
    state.phase = 'enemy';
    state.banner = null; // the top bar already shouts the phase
    place(byId(state, 'rowan'), 6, 4, 18);
    place(byId(state, 'bram'), 5, 3, 19);
    place(byId(state, 'sella'), 8, 4, 22);
    place(byId(state, 'wick'), 4, 5, 20);
    place(byId(state, 'mira'), 7, 5, 14);
    place(byId(state, 'tomas'), 6, 6, 20);
    for (const u of state.units) if (u.side === 'player') u.acted = true;
    const f = foes(state);
    place(f[0], 6, 1, 42); // Kaiz on the throne steps
    place(f[1], 5, 2, 31); // guard striking Bram
    place(f[2], 7, 2, 36);
    place(f[3], 4, 3, 12);
    place(f[4], 8, 3, 19);
    place(f[5], 2, 4, 20);
    place(f[6], 10, 4, 9);
    place(f[7], 3, 5, 22);
    f[8].alive = false; f[8].hp = 0;
    const bram = byId(state, 'bram');
    bram.flash = 0.3;
    f[1].lunge = 0.2; f[1].lungeDy = 0.32;
    state.floaters = [
      { x: bram.x + 0.5, y: bram.y - 0.35, text: '7', color: '#ffffff', timer: 1.1 },
      { x: byId(state, 'mira').x + 0.5, y: byId(state, 'mira').y - 0.5, text: 'MISS', color: '#cfd6e4', timer: 0.9 },
    ];
    for (let i = 0; i < 18; i++) {
      state.particles.push({
        x: bram.x + 0.5 + (state.rng() - 0.5) * 0.7,
        y: bram.y + 0.4 + (state.rng() - 0.5) * 0.7,
        vx: (state.rng() - 0.5) * 2, vy: -state.rng() * 1.6,
        color: '#ffb199', timer: 0.5, size: 3,
      });
    }
    state.log = [
      'Ash Cultist swings at Mira — missed!',
      'Throne Guard hits Bram for 7.',
      'Warlord Kaiz watches from the steps…',
    ];
    state.hover = { x: 5, y: 2 };
    state.message = 'The throne guard presses Bram. Hold the courtyard!';
    state.messageTimer = 99;
    return;
  }

  if (name === 'victory') {
    startMission(state, 0);
    state.banner = null;
    state.turn = 6;
    place(byId(state, 'rowan'), 9, 4, 22);
    place(byId(state, 'bram'), 8, 5, 27);
    place(byId(state, 'sella'), 10, 3, 24);
    place(byId(state, 'wick'), 7, 6, 20);
    place(byId(state, 'mira'), 8, 3, 16);
    place(byId(state, 'tomas'), 7, 4, 20);
    byId(state, 'rowan').level = 2;
    byId(state, 'mira').level = 2;
    for (const foe of foes(state)) { foe.alive = false; foe.hp = 0; }
    state.stats = { kills: 6, lost: 0, heals: 2 };
    state.screen = 'victory';
    state.message = 'The ford is ours. The vale breathes again.';
    state.messageTimer = 99;
  }
}
