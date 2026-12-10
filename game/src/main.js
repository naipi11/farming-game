// Golden Acre — entry point: the game loop, the wiring between
// input, state, sound and rendering, and the deterministic ?shot=
// staging. Exposes window.__farm for the automated playtest.

import { CANVAS_H, CANVAS_W, CROP_ORDER, TOOLS } from './config.js';
import { attachInput, hitRegion } from './input.js';
import { render } from './render.js';
import { applyShot, parseShotQuery } from './shots.js';
import { decorationFor } from './rng.js';
import {
  applyTool,
  buySeed,
  newGameState,
  nextDay,
  sellCrop,
  startGame,
  update,
} from './state.js';
import { setMuted, sfx, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const state = newGameState();
const params = new URLSearchParams(window.location.search);
state.seed = Number(params.get('seed') || 1);
const decor = decorationFor(state.seed);
let paused = false;
let lastFrame = performance.now();

// The shot query stages a frozen moment before the first frame.
const shot = parseShotQuery();
if (shot) {
  applyShot(state, shot);
}

function useToolAt(col, row) {
  const tool = state.tool;
  const ok = applyTool(state, col, row);
  if (ok) {
    if (tool === 'hoe') sfx.dig();
    else if (tool === 'seed') sfx.plant();
    else if (tool === 'water') sfx.water();
    else if (tool === 'harvest') sfx.harvest();
  } else {
    sfx.error();
  }
  return ok;
}

function moveFarmer(dcol, drow) {
  if (state.screen !== 'play') return;
  state.farmer.col = Math.max(0, Math.min(5, state.farmer.col + dcol));
  state.farmer.row = Math.max(0, Math.min(3, state.farmer.row + drow));
  if (dcol !== 0) state.farmer.facing = dcol > 0 ? 1 : -1;
}

function cycleSeed(dir) {
  const i = CROP_ORDER.indexOf(state.selectedCrop);
  const next = CROP_ORDER[(i + dir + CROP_ORDER.length) % CROP_ORDER.length];
  state.selectedCrop = next;
  state.tool = 'seed';
}

function onPointerDown(x, y) {
  unlockAudio();
  if (state.screen === 'title' || state.screen === 'win' || state.screen === 'gameover') {
    startGame(state);
    return;
  }
  const region = hitRegion(x, y);
  if (!region) return;
  if (region.kind === 'tool') {
    state.tool = TOOLS[region.index].id;
    return;
  }
  if (region.kind === 'endday') {
    if (nextDay(state)) {
      if (state.screen === 'win') sfx.win();
      else sfx.day();
    }
    return;
  }
  if (region.kind === 'shop') {
    const cropId = CROP_ORDER[region.index];
    if (buySeed(state, cropId)) {
      state.selectedCrop = cropId;
      sfx.coin();
    } else {
      sfx.error();
    }
    return;
  }
  if (region.kind === 'sell') {
    const cropId = CROP_ORDER[region.index];
    if (sellCrop(state, cropId, 1) > 0) sfx.coin();
    else sfx.error();
    return;
  }
  if (region.kind === 'plot') {
    useToolAt(region.col, region.row);
  }
}

function onKeyDown(key) {
  unlockAudio();
  if (key === 'Enter' || key === ' ') {
    if (state.screen !== 'play') {
      startGame(state);
      return;
    }
    if (key === ' ') {
      useToolAt(state.farmer.col, state.farmer.row);
      return;
    }
  }
  if (state.screen !== 'play') {
    if (key === 'r') startGame(state);
    return;
  }
  if (key === 'p') {
    paused = !paused;
    return;
  }
  if (key === 'm') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (key === 'r') {
    startGame(state);
    return;
  }
  if (key === 'n') {
    if (nextDay(state)) {
      if (state.screen === 'win') sfx.win();
      else sfx.day();
    }
    return;
  }
  if (key === 'q') {
    cycleSeed(1);
    return;
  }
  if (key >= '1' && key <= '4') {
    state.tool = TOOLS[Number(key) - 1].id;
    return;
  }
  if (key === 'ArrowUp' || key === 'w') moveFarmer(0, -1);
  else if (key === 'ArrowDown' || key === 's') moveFarmer(0, 1);
  else if (key === 'ArrowLeft' || key === 'a') moveFarmer(-1, 0);
  else if (key === 'ArrowRight' || key === 'd') moveFarmer(1, 0);
}

attachInput(canvas, { onPointerDown, onKeyDown });

function frame(now) {
  const dtMs = Math.min(50, now - lastFrame);
  lastFrame = now;
  if (!paused && !state.frozen) {
    update(state, dtMs);
  }
  render(ctx, state, decor);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Test hook: the playtest drives and inspects the game through this.
window.__farm = {
  state,
  startGame: () => startGame(state),
  applyTool: (col, row) => useToolAt(col, row),
  nextDay: () => nextDay(state),
  buySeed: (cropId) => buySeed(state, cropId),
  sellCrop: (cropId, n) => sellCrop(state, cropId, n),
};
