// Ashen Banner — painting the field: terrain tiles with hand-drawn detail,
// move/attack range washes, unit tokens with health bars, floating damage,
// and the title / victory / defeat screens.

import { CLASSES, COLORS, MISSIONS, TERRAIN, VIEW } from './config.js';
import { attackTilesFrom, targetsFrom } from './tactics.js';
import { living, terrainAt, unitAt } from './world.js';

const T = VIEW.tile;
const px = (x) => VIEW.boardX + x * T;
const py = (y) => VIEW.boardY + y * T;

// Stable per-tile jitter so trees and stones do not swim between frames.
function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function tileBase(ctx, state, x, y) {
  const ground = TERRAIN[terrainAt(state, x, y)];
  ctx.fillStyle = (x + y) % 2 ? ground.color : ground.dark;
  ctx.fillRect(px(x), py(y), T, T);
  // Speckle so big fields of one terrain still read as ground.
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 3; i++) {
    const sx = px(x) + 6 + hash(x, y, i) * (T - 14);
    const sy = py(y) + 6 + hash(y, x, i + 9) * (T - 14);
    ctx.fillRect(sx, sy, 4, 3);
  }
}

function drawTree(ctx, cx, cy, s) {
  ctx.fillStyle = '#5d4028';
  ctx.fillRect(cx - 2 * s, cy + 6 * s, 4 * s, 8 * s);
  ctx.fillStyle = '#2f5c2a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 20 * s);
  ctx.lineTo(cx + 13 * s, cy + 8 * s);
  ctx.lineTo(cx - 13 * s, cy + 8 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a6e33';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 24 * s);
  ctx.lineTo(cx + 9 * s, cy - 2 * s);
  ctx.lineTo(cx - 9 * s, cy - 2 * s);
  ctx.closePath(); ctx.fill();
}

function drawMountain(ctx, cx, cy, s) {
  ctx.fillStyle = '#6f675a';
  ctx.beginPath();
  ctx.moveTo(cx - 24 * s, cy + 18 * s);
  ctx.lineTo(cx, cy - 22 * s);
  ctx.lineTo(cx + 24 * s, cy + 18 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8d8474';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22 * s);
  ctx.lineTo(cx + 24 * s, cy + 18 * s);
  ctx.lineTo(cx + 2 * s, cy + 18 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2f0e8';
  ctx.beginPath();
  ctx.moveTo(cx - 7 * s, cy - 11 * s);
  ctx.lineTo(cx, cy - 22 * s);
  ctx.lineTo(cx + 7 * s, cy - 11 * s);
  ctx.lineTo(cx + 2 * s, cy - 8 * s);
  ctx.lineTo(cx - 2 * s, cy - 12 * s);
  ctx.closePath(); ctx.fill();
}

function drawHouse(ctx, cx, cy, s, roof) {
  ctx.fillStyle = '#e6d7b8';
  ctx.fillRect(cx - 15 * s, cy - 4 * s, 30 * s, 20 * s);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(cx - 19 * s, cy - 4 * s);
  ctx.lineTo(cx, cy - 20 * s);
  ctx.lineTo(cx + 19 * s, cy - 4 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d4028';
  ctx.fillRect(cx - 4 * s, cy + 4 * s, 8 * s, 12 * s);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(cx + 7 * s, cy + 1 * s, 6 * s, 6 * s);
}

function drawCastle(ctx, cx, cy, s) {
  ctx.fillStyle = '#7e786e';
  ctx.fillRect(cx - 20 * s, cy - 8 * s, 40 * s, 26 * s);
  ctx.fillRect(cx - 24 * s, cy - 20 * s, 12 * s, 38 * s);
  ctx.fillRect(cx + 12 * s, cy - 20 * s, 12 * s, 38 * s);
  ctx.fillStyle = '#655f55';
  for (const bx of [-24, -16, 12, 20]) ctx.fillRect(cx + bx * s, cy - 26 * s, 6 * s, 7 * s);
  ctx.fillStyle = '#3d3830';
  ctx.beginPath();
  ctx.arc(cx, cy + 18 * s, 8 * s, Math.PI, 0);
  ctx.rect(cx - 8 * s, cy + 10 * s, 16 * s, 8 * s);
  ctx.fill();
  // A torn banner over the gate.
  ctx.fillStyle = '#a03d38';
  ctx.fillRect(cx - 2 * s, cy - 30 * s, 3 * s, 14 * s);
  ctx.beginPath();
  ctx.moveTo(cx + 1 * s, cy - 30 * s);
  ctx.lineTo(cx + 14 * s, cy - 26 * s);
  ctx.lineTo(cx + 1 * s, cy - 21 * s);
  ctx.closePath(); ctx.fill();
}

function terrainDetail(ctx, state, x, y) {
  const kind = terrainAt(state, x, y);
  const cx = px(x) + T / 2, cy = py(y) + T / 2;
  if (kind === 'F') {
    drawTree(ctx, cx - 13, cy + 4, 0.95);
    drawTree(ctx, cx + 14, cy - 2, 0.8);
    drawTree(ctx, cx + 2, cy + 14, 0.65);
  } else if (kind === 'M') {
    drawMountain(ctx, cx, cy + 2, 1.05);
  } else if (kind === '~') {
    ctx.strokeStyle = 'rgba(220,240,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py(y) + 18 + i * 26 + Math.sin(state.time * 1.6 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px(x) + 8, wy);
      ctx.quadraticCurveTo(px(x) + 22, wy - 5, px(x) + 34, wy);
      ctx.quadraticCurveTo(px(x) + 46, wy + 5, px(x) + 56, wy);
      ctx.stroke();
    }
  } else if (kind === 'B') {
    ctx.fillStyle = '#8a6238';
    for (let i = 0; i < 5; i++) ctx.fillRect(px(x) + 4, py(y) + 6 + i * 12, T - 8, 8);
    ctx.fillStyle = '#6e4c2a';
    ctx.fillRect(px(x) + 2, py(y) + 2, 5, T - 4);
    ctx.fillRect(px(x) + T - 7, py(y) + 2, 5, T - 4);
  } else if (kind === 'V') {
    drawHouse(ctx, cx, cy + 4, 1, '#9a4a38');
  } else if (kind === 'C') {
    drawCastle(ctx, cx, cy + 4, 1);
  } else if (kind === 'R') {
    ctx.fillStyle = 'rgba(90,70,40,0.35)';
    ctx.fillRect(px(x) + 10, py(y) + 28, 8, 4);
    ctx.fillRect(px(x) + 42, py(y) + 34, 8, 4);
  }
}

function wash(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(px(x) + 2, py(y) + 2, T - 4, T - 4);
  ctx.strokeStyle = color.replace(/[\d.]+\)$/, '0.9)');
  ctx.lineWidth = 2;
  ctx.strokeRect(px(x) + 2, py(y) + 2, T - 4, T - 4);
}

function drawRanges(ctx, state) {
  const unit = state.selected;
  if (!unit || state.phase !== 'player') return;
  if (!state.moved) {
    for (const k of state.reachable.keys()) {
      const [x, y] = k.split(',').map(Number);
      wash(ctx, x, y, COLORS.moveTile);
    }
    // Attack reach from every tile the unit could move to, shown fainter.
    const seen = new Set();
    for (const k of state.reachable.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (const tile of attackTilesFrom(unit, x, y)) {
        const tk = `${tile.x},${tile.y}`;
        if (seen.has(tk) || state.reachable.has(tk)) continue;
        seen.add(tk);
        ctx.fillStyle = 'rgba(255, 84, 64, 0.20)';
        ctx.fillRect(px(tile.x) + 2, py(tile.y) + 2, T - 4, T - 4);
      }
    }
  }
  // Targets in reach from where the unit stands glow solid.
  for (const target of targetsFrom(state, unit)) {
    const ally = target.side === unit.side;
    wash(ctx, target.x, target.y, ally ? COLORS.healTile : COLORS.attackTile);
  }
  // Path preview to the hovered destination.
  if (!state.moved && state.hover && state.reachable.has(`${state.hover.x},${state.hover.y}`)) {
    ctx.fillStyle = 'rgba(255, 233, 168, 0.95)';
    let k = `${state.hover.x},${state.hover.y}`;
    const start = `${unit.x},${unit.y}`;
    let guard = 0;
    while (k && guard++ < 40) {
      const [x, y] = k.split(',').map(Number);
      ctx.beginPath();
      ctx.arc(px(x) + T / 2, py(y) + T / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      if (k === start) break;
      k = state.paths.get(k);
    }
  }
}

export function drawUnitToken(ctx, unit, cx, cy, radius, opts = {}) {
  const cls = CLASSES[unit.cls];
  const acted = unit.acted && unit.side === 'player' && !opts.portrait;
  ctx.save();
  if (acted) ctx.globalAlpha = 0.55;
  // Ground shadow and side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.82, radius * 0.85, radius * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = cls.color;
  ctx.fill();
  ctx.lineWidth = Math.max(3, radius * 0.14);
  ctx.strokeStyle = unit.side === 'player' ? COLORS.player : COLORS.enemy;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,16,12,0.82)';
  ctx.fill();
  ctx.strokeStyle = cls.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = unit.flash > 0 ? '#ff6a55' : cls.color;
  ctx.font = `${Math.round(radius * 1.05)}px "Segoe UI Symbol", "Noto Sans Symbols 2", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cls.glyph, cx, cy + radius * 0.06);
  if (unit.boss) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = `bold ${Math.round(radius * 0.62)}px Georgia, serif`;
    ctx.fillText('♛', cx + radius * 0.72, cy - radius * 0.78);
  }
  ctx.restore();
}

function drawUnits(ctx, state) {
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    let cx = px(unit.drawX) + T / 2;
    let cy = py(unit.drawY) + T / 2 - 2;
    if (unit.lunge > 0) {
      const k = Math.sin((0.34 - unit.lunge) / 0.34 * Math.PI);
      cx += unit.lungeDx * T * k;
      cy += unit.lungeDy * T * k;
    }
    if (state.selected === unit) {
      const pulse = 3 + Math.sin(state.time * 6) * 2;
      ctx.strokeStyle = COLORS.cursor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 27 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawUnitToken(ctx, unit, cx, cy, 24);
    // Health bar.
    const w = 46, frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(cx - w / 2 - 1, cy + 25, w + 2, 8);
    ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#e8c44c' : '#e05545';
    ctx.fillRect(cx - w / 2, cy + 26, w * frac, 6);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${unit.hp}`, cx, cy + 31);
    if (unit.side === 'player' && unit.level > 1) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 11px Georgia, serif';
      ctx.fillText(`Lv${unit.level}`, cx + 24, cy - 20);
    }
  }
}

function drawFloaters(ctx, state) {
  ctx.textAlign = 'center';
  for (const p of state.particles) {
    ctx.globalAlpha = Math.min(1, p.timer * 2.4);
    ctx.fillStyle = p.color;
    ctx.fillRect(px(p.x) - p.size / 2, py(p.y) - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.timer * 1.8);
    ctx.font = 'bold 24px Georgia, serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,14,8,0.85)';
    const fx = px(f.x), fy = py(f.y);
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
}

export function drawBattle(ctx, state) {
  // Backdrop beyond the board.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#2a2118');
  sky.addColorStop(1, '#171208');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (let y = 0; y < VIEW.rows; y++) {
    for (let x = 0; x < VIEW.cols; x++) tileBase(ctx, state, x, y);
  }
  drawRanges(ctx, state);
  for (let y = 0; y < VIEW.rows; y++) {
    for (let x = 0; x < VIEW.cols; x++) terrainDetail(ctx, state, x, y);
  }
  // Grid lines over everything ground-level.
  ctx.strokeStyle = 'rgba(30,24,14,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.cols; x++) {
    ctx.moveTo(px(x), py(0));
    ctx.lineTo(px(x), py(VIEW.rows));
  }
  for (let y = 0; y <= VIEW.rows; y++) {
    ctx.moveTo(px(0), py(y));
    ctx.lineTo(px(VIEW.cols), py(y));
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(px(0) - 2, py(0) - 2, VIEW.cols * T + 4, VIEW.rows * T + 4);

  drawUnits(ctx, state);
  drawFloaters(ctx, state);

  // Cursor tile (mouse hover, or the keyboard cursor).
  const cur = state.hover || state.cursor;
  if (cur && state.screen === 'battle') {
    ctx.strokeStyle = COLORS.cursor;
    ctx.lineWidth = 3;
    const inset = 3 + Math.sin(state.time * 5) * 1.5;
    ctx.strokeRect(px(cur.x) + inset, py(cur.y) + inset, T - inset * 2, T - inset * 2);
  }
}

// ---------- title / campaign screen ----------

function backdrop(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1d2440');
  sky.addColorStop(0.55, '#5a3a4a');
  sky.addColorStop(0.78, '#c46a3d');
  sky.addColorStop(1, '#2a1c12');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Low sun and drifting ash.
  ctx.fillStyle = '#f4c46a';
  ctx.beginPath();
  ctx.arc(1010, 430, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,196,106,0.25)';
  ctx.beginPath();
  ctx.arc(1010, 430, 92, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 70; i++) {
    const ax = (hash(i, 3) * VIEW.width + state.time * (6 + hash(i, 4) * 14)) % VIEW.width;
    const ay = (hash(i, 5) * VIEW.height + Math.sin(state.time + i) * 8 + VIEW.height) % VIEW.height;
    ctx.fillStyle = `rgba(255,220,180,${0.12 + hash(i, 6) * 0.3})`;
    ctx.fillRect(ax, ay, 2.5, 2.5);
  }
  // Mountain silhouettes and the vale floor.
  ctx.fillStyle = '#33263a';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  for (let x = 0; x <= VIEW.width; x += 80) ctx.lineTo(x, 430 + hash(x, 7) * 110);
  ctx.lineTo(VIEW.width, 720);
  ctx.lineTo(0, 720);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#211812';
  ctx.beginPath();
  ctx.moveTo(0, 610);
  for (let x = 0; x <= VIEW.width; x += 90) ctx.lineTo(x, 570 + hash(x, 8) * 60);
  ctx.lineTo(VIEW.width, 720);
  ctx.lineTo(0, 720);
  ctx.closePath(); ctx.fill();
  // The banner itself, planted centre-left.
  const bx = 300, by = 640;
  ctx.strokeStyle = '#0f0b08';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx, by - 330);
  ctx.stroke();
  const wave = Math.sin(state.time * 2.2) * 10;
  ctx.fillStyle = '#a03d38';
  ctx.beginPath();
  ctx.moveTo(bx, by - 330);
  ctx.quadraticCurveTo(bx + 90, by - 318 + wave, bx + 185, by - 296 + wave * 1.6);
  ctx.quadraticCurveTo(bx + 95, by - 262 + wave, bx, by - 238);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.font = '64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('♞', bx + 62, by - 262 + wave * 0.7);
}

export const MISSION_CARDS = MISSIONS.map((_, i) => ({
  x: 560, y: 300 + i * 118, w: 620, h: 102, index: i,
}));

export function drawTitle(ctx, state) {
  backdrop(ctx, state);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('ASHEN BANNER', 548, 150);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'italic 25px Georgia, serif';
  ctx.fillText('A turn-based tactics campaign in three battles', 552, 192);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Lead Rowan\'s six against the raiders who burned the vale.', 552, 226);
  ctx.fillText('Terrain, ranges and one brave cleric decide every turn.', 552, 252);

  MISSIONS.forEach((mission, i) => {
    const card = MISSION_CARDS[i];
    const locked = i >= state.unlocked;
    const hovered = state.hoverCard === i && !locked;
    ctx.fillStyle = hovered ? 'rgba(66,50,30,0.95)' : 'rgba(26,20,14,0.88)';
    ctx.strokeStyle = locked ? '#4a4033' : COLORS.gold;
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 12);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = locked ? '#7a6f5c' : COLORS.ink;
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText(locked ? '🔒 ' + mission.name : mission.name, card.x + 26, card.y + 40);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = locked ? '#6a6050' : COLORS.dim;
    ctx.fillText(`${mission.place} — ${mission.objective} · ${mission.foes.length} foes`, card.x + 26, card.y + 72);
    if (!locked) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText('▶ To battle', card.x + card.w - 24, card.y + 58);
      ctx.textAlign = 'left';
    }
  });
  ctx.fillStyle = 'rgba(244,236,217,0.75)';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Mouse or keyboard · M mutes · your squad keeps its levels between missions', 552, 692);
}

export function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(12,9,6,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const won = state.screen === 'victory';
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.gold : '#e05545';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText(won ? 'VICTORY' : 'DEFEAT', cx, 250);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText(state.message, cx, 302);

  const stars = won ? (state.stats.lost === 0 && state.turn <= 8 ? 3 : state.stats.lost <= 1 ? 2 : 1) : 0;
  if (won) {
    ctx.font = '54px Georgia, serif';
    ctx.fillStyle = COLORS.gold;
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), cx, 372);
  }
  ctx.font = '22px Georgia, serif';
  ctx.fillStyle = COLORS.dim;
  const lines = [
    `${state.mission.name} — ${state.mission.place}`,
    `Turns taken: ${state.turn}    Foes felled: ${state.stats.kills}    Allies lost: ${state.stats.lost}    Heals: ${state.stats.heals}`,
    `Squad standing: ${living(state, 'player').map((u) => `${u.name} Lv${u.level}`).join(' · ') || 'none'}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 430 + i * 36));

  const label = won
    ? (state.missionIndex < MISSIONS.length - 1 ? '▶ Next mission' : '▶ Campaign complete — back to the banner')
    : '↻ Try the battle again';
  ctx.fillStyle = 'rgba(66,50,30,0.95)';
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 250, 556, 500, 64, 12);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText(label, cx, 597);
  state.endButton = { x: cx - 250, y: 556, w: 500, h: 64 };
}
