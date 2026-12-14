// Ashen Banner — the rules: movement ranges over terrain, combat maths,
// the animation queue every action plays through, and the enemy AI that
// takes its phase one unit at a time.

import { TERRAIN, VIEW } from './config.js';
import { bankRoster, living, logLine, say, showBanner, terrainAt, unitAt } from './world.js';

const key = (x, y) => `${x},${y}`;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Dijkstra over the grid: every tile `unit` can end its move on, with the
// cheapest cost and the path back. Allies can be passed through, enemies
// block, nobody may stop on an occupied tile.
export function computeReachable(state, unit) {
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const frontier = [{ x: unit.x, y: unit.y, c: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= VIEW.cols || y >= VIEW.rows) continue;
      const step = TERRAIN[terrainAt(state, x, y)].move;
      if (!Number.isFinite(step)) continue;
      const blocker = unitAt(state, x, y);
      if (blocker && blocker.side !== unit.side) continue;
      const total = cur.c + step;
      if (total > unit.move) continue;
      if (total < (cost.get(key(x, y)) ?? Infinity)) {
        cost.set(key(x, y), total);
        prev.set(key(x, y), key(cur.x, cur.y));
        frontier.push({ x, y, c: total });
      }
    }
  }
  // Occupied tiles are pass-through only.
  for (const k of [...cost.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant !== unit) cost.delete(k);
  }
  return { cost, prev };
}

export function pathTo(prev, unit, x, y) {
  const path = [{ x, y }];
  let k = key(x, y);
  while (k !== key(unit.x, unit.y)) {
    k = prev.get(k);
    if (!k) return [{ x: unit.x, y: unit.y }];
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
  }
  return path;
}

// Tiles a unit standing at (x, y) could strike: its weapon's range band.
export function attackTilesFrom(unit, x, y) {
  const tiles = [];
  for (let dy = -unit.range[1]; dy <= unit.range[1]; dy++) {
    for (let dx = -unit.range[1]; dx <= unit.range[1]; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < unit.range[0] || d > unit.range[1]) continue;
      const tx = x + dx, ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= VIEW.cols || ty >= VIEW.rows) continue;
      tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

// Enemies `unit` could hit from where it stands (or from a given tile),
// plus allies a healer could mend.
export function targetsFrom(state, unit, x = unit.x, y = unit.y) {
  const found = [];
  for (const tile of attackTilesFrom(unit, x, y)) {
    const other = unitAt(state, tile.x, tile.y);
    if (!other) continue;
    if (other.side !== unit.side) found.push(other);
    else if (unit.healer && other !== unit && other.hp < other.maxHp) found.push(other);
  }
  // A healer may also mend an adjacent ally regardless of weapon range.
  if (unit.healer) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const other = unitAt(state, x + dx, y + dy);
      if (other && other.side === unit.side && other.hp < other.maxHp && !found.includes(other)) found.push(other);
    }
  }
  return found;
}

function strikeMaths(state, attacker, defender) {
  const ground = TERRAIN[terrainAt(state, defender.x, defender.y)];
  const guard = (attacker.magic ? defender.res : defender.def) + ground.def;
  const dmg = Math.max(0, attacker.atk - guard);
  const hit = Math.max(35, Math.min(100, 88 + (attacker.spd - defender.spd) * 2 - ground.avoid));
  const doubles = attacker.spd - defender.spd >= 4;
  return { dmg, hit, crit: attacker.crit, doubles };
}

// The forecast panel's numbers for attacker -> defender, counter included.
export function forecast(state, attacker, defender) {
  if (attacker.healer && defender.side === attacker.side) {
    return { heal: Math.min(defender.maxHp - defender.hp, attacker.atk + 6), attacker, defender };
  }
  const mine = strikeMaths(state, attacker, defender);
  const d = dist(attacker, defender);
  const canCounter = d >= defender.range[0] && d <= defender.range[1] && !defender.healer;
  const theirs = canCounter ? strikeMaths(state, defender, attacker) : null;
  return { attacker, defender, mine, theirs };
}

// ---------- animation queue ----------
// Steps run one at a time; input waits while the queue is busy, which is
// what makes the enemy phase read as a sequence of decisions.

export function busy(state) {
  return !!state.anim || state.queue.length > 0;
}

function enqueue(state, step) {
  state.queue.push(step);
}

export function updateTactics(state, dt) {
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  if (state.messageTimer > 0) state.messageTimer -= dt;
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash -= dt;
    if (unit.lunge > 0) unit.lunge -= dt;
  }
  for (const f of state.floaters) { f.y -= dt * 0.9; f.timer -= dt; }
  state.floaters = state.floaters.filter((f) => f.timer > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt; p.timer -= dt;
  }
  state.particles = state.particles.filter((p) => p.timer > 0);

  if (!state.anim && state.queue.length) {
    state.anim = state.queue.shift();
    state.anim.t = 0;
    if (state.anim.begin) state.anim.begin(state);
  }
  const anim = state.anim;
  if (!anim) return;
  anim.t += dt;
  if (anim.step) anim.step(state, dt);
  if (anim.t >= anim.duration) {
    state.anim = null;
    if (anim.done) anim.done(state);
  }
}

function floater(state, unit, text, color) {
  state.floaters.push({ x: unit.drawX + 0.5, y: unit.drawY - 0.15, text, color, timer: 1.15 });
}

function burst(state, unit, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const angle = state.rng() * Math.PI * 2;
    const speed = 0.8 + state.rng() * 2.2;
    state.particles.push({
      x: unit.drawX + 0.5, y: unit.drawY + 0.5,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.2,
      color, timer: 0.45 + state.rng() * 0.4, size: 2 + state.rng() * 3,
    });
  }
}

function queueMove(state, unit, path) {
  if (path.length < 2) return;
  enqueue(state, {
    duration: Math.max(0.22, (path.length - 1) * 0.13),
    begin() { this.seg = 0; },
    step(s, dt) {
      const speed = 7.5; // tiles per second
      let remaining = speed * dt;
      while (remaining > 0 && this.seg < path.length - 1) {
        const target = path[this.seg + 1];
        const dx = target.x - unit.drawX, dy = target.y - unit.drawY;
        const d = Math.hypot(dx, dy);
        if (d <= remaining) {
          unit.drawX = target.x; unit.drawY = target.y;
          this.seg++; remaining -= d;
        } else {
          unit.drawX += (dx / d) * remaining;
          unit.drawY += (dy / d) * remaining;
          remaining = 0;
        }
      }
    },
    done() {
      const end = path[path.length - 1];
      unit.x = end.x; unit.y = end.y;
      unit.drawX = end.x; unit.drawY = end.y;
    },
  });
}

// One blow: lunge, roll to hit, damage number, death, experience.
function queueStrike(state, attacker, defender) {
  enqueue(state, {
    duration: 0.62,
    begin(s) {
      attacker.lunge = 0.34;
      attacker.lungeDx = Math.sign(defender.x - attacker.x) * 0.32;
      attacker.lungeDy = Math.sign(defender.y - attacker.y) * 0.32;
      this.applied = false;
    },
    step(s) {
      if (this.applied || this.t < 0.18) return;
      this.applied = true;
      if (!attacker.alive || !defender.alive) return;
      const maths = strikeMaths(s, attacker, defender);
      if (s.rng() * 100 >= maths.hit) {
        floater(s, defender, 'MISS', '#cfd6e4');
        logLine(s, `${attacker.name} swings at ${defender.name} — missed!`);
        return;
      }
      const crit = s.rng() * 100 < maths.crit;
      const dmg = crit ? maths.dmg * 2 : maths.dmg;
      defender.hp -= dmg;
      defender.flash = 0.35;
      floater(s, defender, crit ? `${dmg} CRIT!` : `${dmg}`, crit ? '#ffd24d' : '#ffffff');
      burst(s, defender, attacker.magic ? '#c99aff' : '#ffb199', crit ? 26 : 15);
      logLine(s, `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' — critical!' : '.'}`);
      if (defender.hp <= 0) killUnit(s, defender, attacker);
      else gainXp(s, attacker, 30);
    },
  });
}

function queueHeal(state, healer, ally) {
  enqueue(state, {
    duration: 0.6,
    begin(s) {
      const amount = Math.min(ally.maxHp - ally.hp, healer.atk + 6);
      ally.hp += amount;
      floater(s, ally, `+${amount}`, '#8ef0a8');
      burst(s, ally, '#8ef0a8', 14);
      logLine(s, `${healer.name} mends ${ally.name} for ${amount}.`);
      if (healer.side === 'player') s.stats.heals++;
      gainXp(s, healer, 40);
    },
  });
}

function killUnit(state, unit, killer) {
  unit.hp = 0;
  unit.alive = false;
  burst(state, unit, unit.side === 'player' ? '#9fd0ff' : '#ff9a8a', 30);
  floater(state, unit, 'FALLEN', '#ff8a7a');
  logLine(state, `${unit.name} has fallen!`);
  if (unit.side === 'enemy') state.stats.kills++;
  else state.stats.lost++;
  if (killer && killer.side === 'player') gainXp(state, killer, 60);
  checkEnd(state);
}

function gainXp(state, unit, amount) {
  if (unit.side !== 'player' || !unit.alive) return;
  unit.xp += amount;
  if (unit.xp < 100) return;
  unit.xp -= 100;
  unit.level++;
  unit.maxHp += 2; unit.hp = Math.min(unit.maxHp, unit.hp + 4);
  unit.atk += 1;
  if (state.rng() < 0.6) unit.def += 1;
  if (state.rng() < 0.6) unit.res += 1;
  if (state.rng() < 0.5) unit.spd += 1;
  floater(state, unit, `LEVEL ${unit.level}!`, '#ffd24d');
  burst(state, unit, '#ffd24d', 22);
  logLine(state, `${unit.name} reaches level ${unit.level}!`);
}

// A full exchange: strike, counter if able, follow-up if much faster.
export function queueCombat(state, attacker, defender) {
  if (attacker.healer && defender.side === attacker.side) {
    queueHeal(state, attacker, defender);
    return;
  }
  queueStrike(state, attacker, defender);
  const d = dist(attacker, defender);
  const canCounter = d >= defender.range[0] && d <= defender.range[1] && !defender.healer;
  enqueue(state, {
    duration: 0.05,
    begin(s) {
      // Decided after the first blow lands, so a kill prevents the counter.
      if (canCounter && defender.alive && attacker.alive) {
        s.queue.unshift(...strikeSteps(s, defender, attacker));
      }
      if (attacker.alive && defender.alive && strikeMaths(s, attacker, defender).doubles) {
        s.queue.push(...strikeSteps(s, attacker, defender));
      }
    },
  });
}

// queueStrike as a step object, for splicing into the front of the queue.
function strikeSteps(state, attacker, defender) {
  const before = state.queue.length;
  queueStrike(state, attacker, defender);
  return state.queue.splice(before);
}

export function checkEnd(state) {
  if (state.screen !== 'battle') return;
  const lord = state.units.find((u) => u.id === 'rowan');
  const foes = living(state, 'enemy');
  const bossDown = state.mission.goal === 'boss' && !foes.some((u) => u.boss);
  if (!lord.alive || living(state, 'player').length === 0) {
    enqueue(state, {
      duration: 0.9,
      done(s) {
        s.screen = 'defeat';
        say(s, 'The banner falls. The vale goes dark.');
      },
    });
  } else if (foes.length === 0 || bossDown) {
    enqueue(state, {
      duration: 0.9,
      done(s) {
        bankRoster(s);
        s.unlocked = Math.max(s.unlocked, Math.min(3, s.missionIndex + 2));
        s.screen = 'victory';
        say(s, bossDown ? 'Kaiz is broken. The vale breathes again.' : 'The field is yours.');
      },
    });
  }
}

// ---------- player orders ----------

export function selectUnit(state, unit) {
  state.selected = unit;
  state.forecast = null;
  const { cost, prev } = computeReachable(state, unit);
  state.reachable = cost;
  state.paths = prev;
  state.origin = { x: unit.x, y: unit.y };
  state.moved = false;
}

export function deselect(state) {
  state.selected = null;
  state.forecast = null;
  state.reachable = new Map();
  state.paths = new Map();
}

// Move the selected unit along its path; it may still act afterwards.
export function moveSelected(state, x, y) {
  const unit = state.selected;
  const path = pathTo(state.paths, unit, x, y);
  queueMove(state, unit, path);
  state.moved = true;
  state.reachable = new Map([[key(x, y), 0]]);
  enqueue(state, {
    duration: 0.02,
    done(s) {
      // If nothing is in reach, the unit simply waits where it stands.
      if (targetsFrom(s, unit).length === 0) finishUnit(s, unit);
    },
  });
}

export function undoMove(state) {
  const unit = state.selected;
  if (!unit || !state.moved || busy(state)) return;
  unit.x = state.origin.x; unit.y = state.origin.y;
  unit.drawX = unit.x; unit.drawY = unit.y;
  selectUnit(state, unit);
}

export function actOnTarget(state, target) {
  const unit = state.selected;
  queueCombat(state, unit, target);
  finishUnit(state, unit);
}

export function finishUnit(state, unit) {
  unit.acted = true;
  if (state.selected === unit) deselect(state);
  enqueue(state, {
    duration: 0.02,
    done(s) {
      if (s.screen === 'battle' && s.phase === 'player' && living(s, 'player').every((u) => u.acted)) {
        endPlayerPhase(s);
      }
    },
  });
}

// ---------- phases and the enemy AI ----------

function terrainHeal(state, side) {
  for (const unit of living(state, side)) {
    const ground = TERRAIN[terrainAt(state, unit.x, unit.y)];
    if (ground.heal && unit.hp < unit.maxHp) {
      const amount = Math.min(ground.heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      floater(state, unit, `+${amount}`, '#8ef0a8');
    }
  }
}

export function endPlayerPhase(state) {
  if (state.screen !== 'battle' || state.phase !== 'player') return;
  deselect(state);
  state.phase = 'enemy';
  showBanner(state, 'Enemy Phase', `Turn ${state.turn}`);
  enqueue(state, { duration: 0.7, done(s) { runEnemyPhase(s); } });
}

function runEnemyPhase(state) {
  for (const foe of living(state, 'enemy')) {
    enqueue(state, {
      duration: 0.05,
      begin(s) { if (foe.alive && s.screen === 'battle') enemyAct(s, foe); },
    });
  }
  enqueue(state, {
    duration: 0.5,
    done(s) {
      if (s.screen !== 'battle') return;
      s.turn++;
      s.phase = 'player';
      for (const unit of living(s, 'player')) unit.acted = false;
      terrainHeal(s, 'player');
      showBanner(s, 'Player Phase', `Turn ${s.turn} — ${s.mission.objective}`);
    },
  });
}

// One enemy's decision: take the best shot reachable this turn, else
// advance on the nearest banner unit, favouring defensive ground.
function enemyAct(state, foe) {
  const { cost, prev } = computeReachable(state, foe);
  let best = null;
  for (const k of cost.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const target of targetsFrom(state, foe, x, y)) {
      if (target.side === foe.side) continue;
      const maths = strikeMaths(state, { ...foe, x, y }, target);
      let score = maths.dmg * (maths.hit / 100) + (maths.doubles ? maths.dmg * 0.7 : 0);
      if (maths.dmg >= target.hp) score += 40; // finish them
      if (target.id === 'rowan') score += 6; // hunt the banner
      score -= target.hp * 0.08; // prefer the wounded
      const counterD = Math.abs(x - target.x) + Math.abs(y - target.y);
      if (counterD >= target.range[0] && counterD <= target.range[1] && !target.healer) {
        score -= strikeMaths(state, target, { ...foe, x, y }).dmg * 0.55;
      }
      if (!best || score > best.score) best = { score, x, y, target };
    }
  }
  if (best) {
    queueMove(state, foe, pathTo(prev, foe, best.x, best.y));
    enqueue(state, {
      duration: 0.02,
      done(s) { if (foe.alive && best.target.alive) queueCombat(s, foe, best.target); },
    });
    return;
  }
  // No shot: close the distance.
  const prey = living(state, 'player');
  let bestTile = { x: foe.x, y: foe.y };
  let bestScore = Infinity;
  for (const k of cost.keys()) {
    const [x, y] = k.split(',').map(Number);
    const nearest = Math.min(...prey.map((p) => Math.abs(p.x - x) + Math.abs(p.y - y)));
    const ground = TERRAIN[terrainAt(state, x, y)];
    const score = nearest - ground.def * 0.4 - ground.avoid * 0.01;
    if (score < bestScore) { bestScore = score; bestTile = { x, y }; }
  }
  queueMove(state, foe, pathTo(prev, foe, bestTile.x, bestTile.y));
}
