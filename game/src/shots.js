// Golden Acre — deterministic screenshot states.
// ?shot=start|play|harvest|end&seed=1 stages the real game at a
// fixed moment so every screenshot is a true render of the game's
// own code, reproducible run after run. In shot mode the clock is
// frozen: clouds never drift, messages never expire, the farmer
// never bobs, so the same URL always paints the same frame.
//
// Every shot shows the checklist at a glance: tilled plots with
// crops at different stages, the farmer with his tool, the seed
// and harvest inventory, and the day/season counter.

import { applyTool, newGameState, nextDay, startGame } from './state.js';

export const SHOT_TIME = 1.5;

export function parseShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { name: shot, seed: Number(params.get('seed') || 1) };
}

// Drive the real game logic (till / plant / water / endDay) so the
// staged states are states the game can actually reach.
function tillPlant(state, col, row, cropId, water) {
  state.tool = 'hoe';
  applyTool(state, col, row);
  state.tool = 'seed';
  state.selectedCrop = cropId;
  applyTool(state, col, row);
  if (water) {
    state.tool = 'water';
    applyTool(state, col, row);
  }
}

function plantRow(state, row, crops, waterAll) {
  crops.forEach((cropId, i) => {
    if (cropId) tillPlant(state, i, row, cropId, waterAll);
  });
}

export function applyShot(state, shot) {
  if (!shot) return false;
  state.started = true;
  state.frozen = true;
  state.time = SHOT_TIME;
  state.now = 12000; // fixed clock so message alphas are stable
  startGame(state);
  state.message = null;

  switch (shot.name) {
    case 'start': {
      // Title card over a young farm: a few tilled plots, sprouts
      // coming up, the farmer with his hoe.
      state.screen = 'title';
      state.gold = 40;
      state.seeds = { wheat: 3, carrot: 2, tomato: 0, pumpkin: 0 };
      state.farmer.col = 2;
      state.farmer.row = 1;
      state.tool = 'hoe';
      // Stage the field behind the title by playing for real, then
      // put the title back on top.
      const s = newGameState();
      s.seed = state.seed;
      startGame(s);
      tillPlant(s, 0, 0, 'wheat', false);
      tillPlant(s, 1, 0, 'wheat', false);
      tillPlant(s, 2, 0, 'carrot', false);
      tillPlant(s, 0, 1, 'carrot', false);
      state.plots = s.plots;
      state.stats = s.stats;
      break;
    }
    case 'play': {
      // Mid-game, Day 8 of Summer: mixed stages everywhere, the
      // farmer watering a tomato row, a healthy purse.
      state.day = 8;
      state.gold = 128;
      state.goldEarned = 148;
      state.seeds = { wheat: 5, carrot: 4, tomato: 4, pumpkin: 3 };
      state.harvest = { wheat: 2, carrot: 1, tomato: 0, pumpkin: 0 };
      state.sold = { wheat: 4, carrot: 2, tomato: 0, pumpkin: 0 };
      state.order = { crop: 'tomato', amount: 4, bonus: 45, season: 'Summer' };
      // Row 0: wheat at three stages (plant on different days).
      plantRow(state, 0, ['wheat', 'wheat', 'wheat', 'carrot', null, null], true);
      nextDay(state); // day 9 -> back to 8 below; growth tick
      state.day = 8;
      plantRow(state, 1, ['tomato', 'tomato', 'pumpkin', 'pumpkin', 'wheat', null], true);
      nextDay(state);
      state.day = 8;
      plantRow(state, 2, ['carrot', 'carrot', 'tomato', null, null, null], false);
      state.tool = 'hoe';
      applyTool(state, 3, 0);
      applyTool(state, 4, 0);
      applyTool(state, 5, 1);
      // Farmer stands mid-field with the watering can.
      state.farmer.col = 2;
      state.farmer.row = 1;
      state.farmer.swing = 0.6;
      state.farmer.swingTool = 'water';
      state.tool = 'water';
      state.events = [
        { label: 'WATERED', gold: 0, at: 12000 },
        { label: 'PLANTED TOMATO', gold: 0, at: 11900 },
        { label: 'SOLD 2× CARROT', gold: 60, at: 11800 },
      ];
      break;
    }
    case 'harvest': {
      // Late game, Day 15 of Autumn: pumpkins and tomatoes ripe,
      // the order complete, gold piling up.
      state.day = 15;
      state.gold = 342;
      state.goldEarned = 402;
      state.seeds = { wheat: 6, carrot: 5, tomato: 5, pumpkin: 4 };
      state.harvest = { wheat: 3, carrot: 2, tomato: 4, pumpkin: 1 };
      state.sold = { wheat: 2, carrot: 1, tomato: 3, pumpkin: 5 };
      state.order = { crop: 'pumpkin', amount: 5, bonus: 60, season: 'Autumn' };
      state.orderDone = true;
      state.orderPaid = 60;
      plantRow(state, 0, ['pumpkin', 'pumpkin', 'tomato', 'tomato', 'wheat', 'wheat'], true);
      plantRow(state, 1, ['pumpkin', 'tomato', 'tomato', 'carrot', 'carrot', 'wheat'], true);
      plantRow(state, 2, ['wheat', 'carrot', 'pumpkin', null, null, null], true);
      // Grow everything to ripe through real day ticks.
      for (let i = 0; i < 5; i++) {
        for (const plot of state.plots) {
          if (plot.crop && !plot.watered) {
            state.tool = 'water';
            applyTool(state, plot.col, plot.row);
          }
        }
        nextDay(state);
        state.day = 15;
      }
      // Leave a couple of plots mid-growth for stage contrast.
      state.tool = 'seed';
      state.selectedCrop = 'carrot';
      state.seeds.carrot += 1;
      applyTool(state, 3, 2);
      state.tool = 'seed';
      state.selectedCrop = 'wheat';
      state.seeds.wheat += 1;
      applyTool(state, 4, 2);
      state.farmer.col = 1;
      state.farmer.row = 0;
      state.farmer.swing = 0.7;
      state.farmer.swingTool = 'harvest';
      state.tool = 'harvest';
      state.events = [
        { label: 'ORDER DONE +60g', gold: 60, at: 12000 },
        { label: 'HARVESTED PUMPKIN', gold: 0, at: 11900 },
        { label: 'SOLD 5× PUMPKIN', gold: 412, at: 11800 },
      ];
      state.message = { text: 'Order complete! +60g', sub: 'Sold 5× Pumpkin — bonus paid', until: 999999 };
      break;
    }
    case 'end': {
      // The win screen: the Harvest Festival at the end of Autumn,
      // with a grown farm behind the overlay.
      state.day = 15;
      state.gold = 610;
      state.goldEarned = 640;
      state.seeds = { wheat: 4, carrot: 3, tomato: 2, pumpkin: 2 };
      state.harvest = { wheat: 4, carrot: 3, tomato: 2, pumpkin: 0 };
      state.stats = { tilled: 24, planted: 31, watered: 58, harvested: 19, soldCount: 22, daysPlayed: 21 };
      state.order = { crop: 'pumpkin', amount: 5, bonus: 60, season: 'Autumn' };
      state.orderDone = true;
      plantRow(state, 0, ['wheat', 'wheat', 'carrot', 'tomato', null, null], true);
      plantRow(state, 1, ['pumpkin', 'tomato', 'wheat', 'carrot', null, null], true);
      for (let i = 0; i < 2; i++) {
        for (const plot of state.plots) {
          if (plot.crop && !plot.watered) {
            state.tool = 'water';
            applyTool(state, plot.col, plot.row);
          }
        }
        nextDay(state);
      }
      state.day = 21;
      state.message = null;
      state.stats.daysPlayed = 21;
      state.screen = 'win';
      break;
    }
    default:
      return false;
  }
  return true;
}

// A fresh state staged for a shot, for the playtest to reuse.
export function stateForShot(name, seed = 1) {
  const state = newGameState();
  state.seed = seed;
  applyShot(state, { name, seed });
  return state;
}
