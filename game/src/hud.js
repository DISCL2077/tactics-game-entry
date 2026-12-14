// Ashen Banner — the frame around the field: top bar with mission, turn
// and the turn-order strip; right panel with the unit card, combat
// forecast, battle log and order buttons; phase banners over the board.

import { CLASSES, COLORS, TERRAIN, VIEW } from './config.js';
import { drawUnitToken } from './render.js';
import { forecast } from './tactics.js';
import { living, terrainAt, unitAt } from './world.js';

export const BUTTONS = [
  { id: 'end', label: 'End Turn ⏎', x: VIEW.panelX, y: 640, w: 178, h: 46 },
  { id: 'wait', label: 'Wait', x: VIEW.panelX + 190, y: 640, w: 88, h: 46 },
  { id: 'undo', label: 'Undo', x: VIEW.panelX + 290, y: 640, w: 86, h: 46 },
];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      line = word;
      if (++lines >= maxLines) return;
    } else line = trial;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

// Turn order: every living unit as a token, banner side first, acted units
// dimmed with a tick — the whole round readable at a glance.
function drawTurnOrder(ctx, state) {
  const order = [...living(state, 'player'), ...living(state, 'enemy')];
  const startX = 470;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('TURN ORDER', startX, 24);
  order.forEach((unit, i) => {
    const cx = startX + 18 + i * 40;
    const cy = 52;
    const active = state.phase === unit.side && !(unit.side === 'player' && unit.acted);
    if (active) {
      ctx.strokeStyle = unit.side === 'player' ? COLORS.player : COLORS.enemy;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawUnitToken(ctx, unit, cx, cy, 15, { portrait: true });
    if (unit.side === 'player' && unit.acted) {
      ctx.fillStyle = '#8ef0a8';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', cx + 12, cy + 14);
      ctx.textAlign = 'left';
    }
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(cx - 14, cy + 17, 28, 4);
    ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#e8c44c' : '#e05545';
    ctx.fillRect(cx - 14, cy + 17, 28 * frac, 4);
  });
}

function drawTopBar(ctx, state) {
  panel(ctx, 12, 10, VIEW.width - 24, 74);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(state.mission.name, 30, 42);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '17px Georgia, serif';
  ctx.fillText(`${state.mission.place} · ${state.mission.objective}`, 30, 68);
  drawTurnOrder(ctx, state);
  ctx.textAlign = 'right';
  ctx.fillStyle = state.phase === 'player' ? COLORS.player : COLORS.enemy;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(state.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE', VIEW.width - 30, 42);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '19px Georgia, serif';
  ctx.fillText(`Turn ${state.turn} · Foes left: ${living(state, 'enemy').length}`, VIEW.width - 30, 68);
  ctx.textAlign = 'left';
}

function statLine(ctx, label, value, x, y) {
  ctx.fillStyle = COLORS.dim;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(value), x + 150, y);
  ctx.textAlign = 'left';
}

function drawUnitCard(ctx, state, unit, y) {
  const x = VIEW.panelX;
  panel(ctx, x, y, VIEW.panelW, 196);
  drawUnitToken(ctx, unit, x + 52, y + 58, 36, { portrait: true });
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(unit.name, x + 104, y + 48);
  ctx.fillStyle = unit.side === 'player' ? COLORS.player : COLORS.enemy;
  ctx.font = '18px Georgia, serif';
  ctx.fillText(`${CLASSES[unit.cls].label} · Lv ${unit.level}${unit.boss ? ' · BOSS' : ''}`, x + 104, y + 76);
  // Health bar with numbers.
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x + 104, y + 88, 240, 16);
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#e8c44c' : '#e05545';
  ctx.fillRect(x + 105, y + 89, 238 * frac, 14);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, x + 224, y + 101);
  ctx.textAlign = 'left';
  if (unit.side === 'player') {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '14px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`XP ${unit.xp} / 100`, x + 344, y + 124);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x + 104, y + 130, 240, 7);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(x + 105, y + 131, 238 * (unit.xp / 100), 5);
  }
  const ground = TERRAIN[terrainAt(state, unit.x, unit.y)];
  statLine(ctx, unit.magic ? 'Magic' : unit.healer ? 'Mending' : 'Attack', unit.atk, x + 24, y + 162);
  statLine(ctx, 'Defence', `${unit.def}${ground.def ? ` +${ground.def}` : ''}`, x + 24, y + 186);
  statLine(ctx, 'Resistance', unit.res, x + 204, y + 162);
  statLine(ctx, 'Speed', unit.spd, x + 204, y + 186);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(
    `Move ${unit.move} · Range ${unit.range[0]}${unit.range[1] > unit.range[0] ? `–${unit.range[1]}` : ''} · on ${ground.name}`,
    x + 24, y + 124,
  );
}

function forecastSide(ctx, title, unit, maths, x, y, color) {
  ctx.fillStyle = color;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(title, x, y);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '17px Georgia, serif';
  if (!maths) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('No counterattack', x, y + 28);
    return;
  }
  ctx.fillText(`Damage  ${maths.dmg}${maths.doubles ? ' ×2' : ''}`, x, y + 28);
  ctx.fillText(`Hit  ${maths.hit}%    Crit  ${maths.crit}%`, x, y + 54);
  const after = Math.max(0, unit.hp - maths.dmg * (maths.doubles ? 2 : 1));
  ctx.fillStyle = after === 0 ? '#e05545' : COLORS.dim;
  ctx.fillText(after === 0 ? 'Lethal if it lands!' : `Leaves ${unit.name} at ${after} HP`, x, y + 80);
}

function drawForecast(ctx, state, y) {
  const x = VIEW.panelX;
  const f = state.forecast;
  panel(ctx, x, y, VIEW.panelW, 196);
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, VIEW.panelW, 196, 10);
  ctx.stroke();
  ctx.textAlign = 'left';
  if (f.heal !== undefined) {
    ctx.fillStyle = '#8ef0a8';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('Mend', x + 24, y + 42);
    ctx.fillStyle = COLORS.ink;
    ctx.font = '19px Georgia, serif';
    ctx.fillText(`${f.attacker.name} restores ${f.heal} HP to ${f.defender.name}.`, x + 24, y + 80);
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('Click again to confirm · Esc to cancel', x + 24, y + 160);
    return;
  }
  drawUnitToken(ctx, f.attacker, x + 44, y + 46, 26, { portrait: true });
  drawUnitToken(ctx, f.defender, x + VIEW.panelW - 44, y + 46, 26, { portrait: true });
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚔', x + VIEW.panelW / 2, y + 56);
  ctx.textAlign = 'left';
  forecastSide(ctx, f.attacker.name, f.defender, f.mine, x + 24, y + 102, COLORS.player);
  forecastSide(ctx, f.defender.name, f.attacker, f.theirs, x + 204, y + 102, COLORS.enemy);
}

function drawLog(ctx, state, y) {
  const x = VIEW.panelX;
  panel(ctx, x, y, VIEW.panelW, 150);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('BATTLE LOG', x + 18, y + 26);
  ctx.font = '15.5px Georgia, serif';
  state.log.slice(-6).forEach((line, i, arr) => {
    ctx.fillStyle = i === arr.length - 1 ? COLORS.ink : COLORS.dim;
    wrapText(ctx, line, x + 18, y + 50 + i * 17, VIEW.panelW - 36, 17, 1);
  });
}

function drawButtons(ctx, state) {
  for (const button of BUTTONS) {
    const enabled = state.phase === 'player'
      && (button.id === 'end' || (state.selected && (button.id === 'wait' || state.moved)));
    ctx.fillStyle = enabled ? 'rgba(66,50,30,0.95)' : 'rgba(34,28,20,0.8)';
    ctx.strokeStyle = enabled ? COLORS.gold : '#4a4033';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(button.x, button.y, button.w, button.h, 9);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = enabled ? COLORS.ink : '#7a6f5c';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + 30);
  }
  ctx.textAlign = 'left';
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const t = state.banner.timer;
  const alpha = Math.min(1, t / 0.35, (1.6 - t) / 0.25 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const w = 560, x = (VIEW.boardX + VIEW.cols * VIEW.tile / 2) - w / 2, y = 300;
  ctx.fillStyle = 'rgba(18,13,8,0.88)';
  ctx.strokeStyle = state.phase === 'player' ? COLORS.player : COLORS.enemy;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 104, 14);
  ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(state.banner.text, x + w / 2, y + 52);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(state.banner.sub, x + w / 2, y + 84);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  // Message strip under the board.
  panel(ctx, 12, 682, 856, 30);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.textAlign = 'left';
  const hint = state.selected
    ? state.forecast
      ? 'Click the target again to strike · Esc cancels'
      : state.moved
        ? 'Choose a target in red, or Wait'
        : 'Blue: move · Red fringe: attack reach · click a foe to strike from here'
    : state.phase === 'player'
      ? 'Click a banner unit to order it · Tab cycles · E ends the turn'
      : 'The enemy is moving…';
  wrapText(ctx, state.messageTimer > 0 ? state.message : hint, 26, 703, 830, 18, 1);

  const focus = state.forecast ? null
    : state.selected
      || (state.hover && unitAt(state, state.hover.x, state.hover.y))
      || unitAt(state, state.cursor.x, state.cursor.y)
      || living(state, 'player')[0];
  if (state.forecast) drawForecast(ctx, state, 96);
  else if (focus) drawUnitCard(ctx, state, focus, 96);
  drawLog(ctx, state, 306);
  // Objective reminder card.
  panel(ctx, VIEW.panelX, 468, VIEW.panelW, 160);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('OBJECTIVE', VIEW.panelX + 18, 494);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(state.mission.objective, VIEW.panelX + 18, 524);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '16px Georgia, serif';
  wrapText(ctx, state.mission.intro, VIEW.panelX + 18, 552, VIEW.panelW - 36, 21, 4);
  drawButtons(ctx, state);
  drawBanner(ctx, state);
}
