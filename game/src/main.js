// Ashen Banner — entry point: canvas scaling, mouse and keyboard orders,
// screen flow (title -> battle -> victory/defeat -> next mission), and the
// frame loop that drives tactics.js animations.

import { VIEW } from './config.js';
import { drawHud, BUTTONS } from './hud.js';
import { drawBattle, drawEndScreen, drawTitle, MISSION_CARDS } from './render.js';
import { setupShot } from './shots.js';
import {
  actOnTarget, busy, deselect, endPlayerPhase, finishUnit, forecast,
  moveSelected, selectUnit, targetsFrom, undoMove, updateTactics,
} from './tactics.js';
import { createState, living, startMission, unitAt } from './world.js';
import { sfx, toggleMute, wakeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const state = createState(seed);
state.hoverCard = -1;
const shot = params.get('shot');
if (shot) setupShot(state, shot);

function resize() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}
addEventListener('resize', resize);
resize();

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

function tileAt(point) {
  const x = Math.floor((point.x - VIEW.boardX) / VIEW.tile);
  const y = Math.floor((point.y - VIEW.boardY) / VIEW.tile);
  if (x < 0 || y < 0 || x >= VIEW.cols || y >= VIEW.rows) return null;
  return { x, y };
}

function announce(text) {
  status.textContent = text;
}

function beginMission(index) {
  startMission(state, index);
  sfx.phase();
  announce(`${state.mission.name}. ${state.mission.objective}.`);
}

// One click on a board tile, interpreted by what is currently selected.
function orderAt(tile) {
  if (state.screen !== 'battle' || state.phase !== 'player' || busy(state)) return;
  state.cursor = { ...tile };
  const clicked = unitAt(state, tile.x, tile.y);
  const unit = state.selected;

  if (!unit) {
    if (clicked && clicked.side === 'player' && !clicked.acted) {
      selectUnit(state, clicked);
      sfx.select();
      announce(`${clicked.name} selected. Move ${clicked.move}, range ${clicked.range[0]} to ${clicked.range[1]}.`);
    }
    return;
  }

  // Confirming a forecast by clicking the same target again.
  if (state.forecast && clicked === state.forecast.defender) {
    const healing = state.forecast.heal !== undefined;
    actOnTarget(state, clicked);
    if (healing) sfx.heal(); else sfx.hit();
    return;
  }
  state.forecast = null;

  // A target in reach from where the unit stands: show the forecast.
  if (clicked && targetsFrom(state, unit).includes(clicked)) {
    state.forecast = forecast(state, unit, clicked);
    sfx.select();
    announce(`Forecast: ${unit.name} against ${clicked.name}. Click again to strike.`);
    return;
  }
  // Another ready ally: switch selection.
  if (clicked && clicked.side === 'player' && !clicked.acted && clicked !== unit) {
    if (state.moved) undoMove(state);
    selectUnit(state, clicked);
    sfx.select();
    return;
  }
  // Clicking the unit itself waits.
  if (clicked === unit) {
    finishUnit(state, unit);
    return;
  }
  // A reachable tile: move there (the unit may still act).
  if (!state.moved && state.reachable.has(`${tile.x},${tile.y}`)) {
    moveSelected(state, tile.x, tile.y);
    sfx.move();
    return;
  }
  // Anywhere else: put the unit back and deselect.
  if (state.moved) undoMove(state);
  deselect(state);
}

function pressButton(id) {
  if (state.screen !== 'battle' || state.phase !== 'player' || busy(state)) return;
  if (id === 'end') {
    endPlayerPhase(state);
    sfx.enemyPhase();
    announce('Enemy phase.');
  } else if (id === 'wait' && state.selected) {
    finishUnit(state, state.selected);
  } else if (id === 'undo' && state.selected && state.moved) {
    undoMove(state);
    sfx.select();
  }
}

canvas.addEventListener('pointermove', (event) => {
  const point = toGame(event);
  if (state.screen === 'title') {
    const card = MISSION_CARDS.find((c) =>
      point.x >= c.x && point.x <= c.x + c.w && point.y >= c.y && point.y <= c.y + c.h);
    state.hoverCard = card ? card.index : -1;
    canvas.style.cursor = card && card.index < state.unlocked ? 'pointer' : 'default';
    return;
  }
  state.hover = tileAt(point);
  canvas.style.cursor = 'pointer';
});

canvas.addEventListener('pointerdown', (event) => {
  wakeAudio();
  const point = toGame(event);
  if (state.screen === 'title') {
    const card = MISSION_CARDS.find((c) =>
      point.x >= c.x && point.x <= c.x + c.w && point.y >= c.y && point.y <= c.y + c.h);
    if (card && card.index < state.unlocked) beginMission(card.index);
    return;
  }
  if (state.screen === 'victory' || state.screen === 'defeat') {
    const b = state.endButton;
    if (b && point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      if (state.screen === 'victory' && state.missionIndex < 2) beginMission(state.missionIndex + 1);
      else if (state.screen === 'defeat') beginMission(state.missionIndex);
      else state.screen = 'title';
    }
    return;
  }
  const button = BUTTONS.find((b) =>
    point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
  if (button) { pressButton(button.id); return; }
  const tile = tileAt(point);
  if (tile) orderAt(tile);
});

addEventListener('keydown', (event) => {
  wakeAudio();
  const k = event.key.toLowerCase();
  if (k === 'm') { announce(toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (state.screen === 'title') {
    const index = ['1', '2', '3'].indexOf(k);
    if (index >= 0 && index < state.unlocked) beginMission(index);
    return;
  }
  if (state.screen === 'victory' || state.screen === 'defeat') {
    if (k === 'enter' || k === ' ') {
      if (state.screen === 'victory' && state.missionIndex < 2) beginMission(state.missionIndex + 1);
      else if (state.screen === 'defeat') beginMission(state.missionIndex);
      else state.screen = 'title';
    }
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    state.cursor.x = Math.max(0, Math.min(VIEW.cols - 1, state.cursor.x + moves[k][0]));
    state.cursor.y = Math.max(0, Math.min(VIEW.rows - 1, state.cursor.y + moves[k][1]));
    state.hover = null;
    event.preventDefault();
  } else if (k === 'enter' || k === ' ') {
    orderAt({ ...state.cursor });
    event.preventDefault();
  } else if (k === 'escape') {
    if (state.forecast) state.forecast = null;
    else if (state.selected && state.moved) undoMove(state);
    else deselect(state);
  } else if (k === 'e') {
    pressButton('end');
  } else if (k === 'tab') {
    event.preventDefault();
    const ready = living(state, 'player').filter((u) => !u.acted);
    if (ready.length && !busy(state)) {
      const next = ready[(ready.indexOf(state.selected) + 1) % ready.length];
      if (state.selected && state.moved) undoMove(state);
      selectUnit(state, next);
      state.cursor = { x: next.x, y: next.y };
      sfx.select();
    }
  }
});

let last = performance.now();
let lastPhase = state.phase;
let lastScreen = state.screen;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  updateTactics(state, dt);
  if (state.phase !== lastPhase) {
    if (state.phase === 'player' && state.screen === 'battle') sfx.phase();
    lastPhase = state.phase;
  }
  if (state.screen !== lastScreen) {
    if (state.screen === 'victory') sfx.victory();
    if (state.screen === 'defeat') sfx.defeat();
    lastScreen = state.screen;
  }
  const scale = canvas.width / VIEW.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (state.screen === 'title') {
    drawTitle(ctx, state);
  } else if (state.screen === 'victory' || state.screen === 'defeat') {
    drawBattle(ctx, state);
    drawHud(ctx, state);
    drawEndScreen(ctx, state);
  } else {
    drawBattle(ctx, state);
    drawHud(ctx, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
