// Golden Acre — game state and rules. Pure logic, no drawing:
// tilling, planting, watering, overnight growth, harvesting,
// selling, the shop, the season order and the win check. The
// playtest drives the game through these functions.

import {
  CANVAS_W,
  CROPS,
  CROP_ORDER,
  DAYS_PER_SEASON,
  FIELD,
  GOAL_GOLD,
  GOAL_LAST_DAY,
  SEASONS,
  START_GOLD,
  START_SEEDS,
  orderForSeason,
} from './config.js';

export function newGameState() {
  const plots = [];
  for (let r = 0; r < FIELD.rows; r++) {
    for (let c = 0; c < FIELD.cols; c++) {
      plots.push({
        col: c, row: r,
        tilled: false, watered: false,
        crop: null, // crop id
        growth: 0, // 0..1, 1 = ripe
      });
    }
  }
  return {
    screen: 'title', // title | play | win | gameover
    day: 1,
    gold: START_GOLD,
    goldEarned: 0,
    seeds: { ...START_SEEDS },
    harvest: { wheat: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    sold: { wheat: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    plots,
    farmer: { col: 2, row: 1, facing: 1, bob: 0, swing: 0, swingTool: null },
    tool: 'hoe',
    selectedCrop: 'wheat',
    order: orderForSeason(0),
    orderDone: false,
    orderPaid: 0,
    stats: { tilled: 0, planted: 0, watered: 0, harvested: 0, soldCount: 0, daysPlayed: 0 },
    events: [], // { label, gold, at } recent feed, newest first
    message: null, // { text, sub, until }
    time: 0, // seconds since start, drives animation
    now: 0, // ms clock for message expiry
    frozen: false,
    muted: false,
    highGold: 0,
    seed: 1,
  };
}

export function seasonIndex(state) {
  return Math.floor((state.day - 1) / DAYS_PER_SEASON) % 4;
}

export function seasonName(state) {
  return SEASONS[seasonIndex(state)];
}

export function dayInSeason(state) {
  return ((state.day - 1) % DAYS_PER_SEASON) + 1;
}

export function plotAt(state, col, row) {
  if (col < 0 || col >= FIELD.cols || row < 0 || row >= FIELD.rows) return null;
  return state.plots[row * FIELD.cols + col];
}

export function plotRect(col, row) {
  return {
    x: FIELD.x + col * (FIELD.plotW + FIELD.gapX),
    y: FIELD.y + row * (FIELD.plotH + FIELD.gapY),
    w: FIELD.plotW,
    h: FIELD.plotH,
  };
}

export function plotFromPoint(x, y) {
  for (let r = 0; r < FIELD.rows; r++) {
    for (let c = 0; c < FIELD.cols; c++) {
      const p = plotRect(c, r);
      if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) {
        return { col: c, row: r };
      }
    }
  }
  return null;
}

export function cropStage(plot) {
  if (!plot.crop) return -1;
  if (plot.growth >= 1) return 3;
  if (plot.growth >= 0.66) return 2;
  if (plot.growth >= 0.33) return 1;
  return 0;
}

export function isRipe(plot) {
  return plot.crop !== null && plot.growth >= 1;
}

function pushEvent(state, label, gold) {
  state.events.unshift({ label, gold, at: state.now });
  if (state.events.length > 4) state.events.length = 4;
}

function flash(state, text, sub) {
  state.message = { text, sub: sub || '', until: state.now + 2200 };
}

export function startGame(state) {
  if (state.screen === 'title' || state.screen === 'win' || state.screen === 'gameover') {
    const fresh = newGameState();
    fresh.seed = state.seed;
    Object.assign(state, fresh);
    state.screen = 'play';
    flash(state, 'Day 1 — Spring', 'Till, plant, water, harvest!');
  }
}

// --- Tools -------------------------------------------------------

export function applyTool(state, col, row) {
  const plot = plotAt(state, col, row);
  if (!plot || state.screen !== 'play') return false;
  state.farmer.col = col;
  state.farmer.row = row;
  state.farmer.swing = 1;
  state.farmer.swingTool = state.tool;

  if (state.tool === 'hoe') {
    if (plot.tilled || plot.crop) return false;
    plot.tilled = true;
    state.stats.tilled += 1;
    pushEvent(state, 'TILLED', 0);
    return true;
  }
  if (state.tool === 'seed') {
    const crop = CROPS[state.selectedCrop];
    if (!plot.tilled || plot.crop) return false;
    if (state.seeds[crop.id] <= 0) {
      flash(state, 'No ' + crop.name + ' seeds!', 'Buy seeds in the shop →');
      return false;
    }
    state.seeds[crop.id] -= 1;
    plot.crop = crop.id;
    plot.growth = 0;
    plot.watered = false;
    state.stats.planted += 1;
    pushEvent(state, 'PLANTED ' + crop.name.toUpperCase(), 0);
    return true;
  }
  if (state.tool === 'water') {
    if (!plot.crop || isRipe(plot) || plot.watered) return false;
    plot.watered = true;
    state.stats.watered += 1;
    pushEvent(state, 'WATERED', 0);
    return true;
  }
  if (state.tool === 'harvest') {
    if (!isRipe(plot)) return false;
    const crop = CROPS[plot.crop];
    state.harvest[crop.id] += 1;
    state.stats.harvested += 1;
    plot.crop = null;
    plot.growth = 0;
    plot.watered = false;
    plot.tilled = true;
    pushEvent(state, 'HARVESTED ' + crop.name.toUpperCase(), 0);
    return true;
  }
  return false;
}

// --- Shop and selling --------------------------------------------

export function buySeed(state, cropId) {
  const crop = CROPS[cropId];
  if (!crop || state.screen !== 'play') return false;
  if (state.gold < crop.seedCost) {
    flash(state, 'Not enough gold!', crop.name + ' seeds cost ' + crop.seedCost + 'g');
    return false;
  }
  state.gold -= crop.seedCost;
  state.seeds[cropId] += 1;
  pushEvent(state, 'BOUGHT ' + crop.name.toUpperCase() + ' SEED', -crop.seedCost);
  return true;
}

export function sellCrop(state, cropId, count) {
  const crop = CROPS[cropId];
  if (!crop || state.screen !== 'play') return 0;
  const have = state.harvest[cropId];
  const n = Math.min(count, have);
  if (n <= 0) return 0;
  let price = crop.sell;
  // Season favourite sells for +50%.
  if (cropId === seasonCropId(state)) price = Math.round(price * 1.5);
  const total = price * n;
  state.harvest[cropId] -= n;
  state.sold[cropId] += n;
  state.gold += total;
  state.goldEarned += total;
  state.stats.soldCount += n;
  pushEvent(state, 'SOLD ' + n + '× ' + crop.name.toUpperCase(), total);
  checkOrder(state);
  if (state.gold > state.highGold) state.highGold = state.gold;
  return total;
}

export function seasonCropId(state) {
  const season = seasonName(state);
  return { Spring: 'carrot', Summer: 'tomato', Autumn: 'pumpkin', Winter: 'wheat' }[season];
}

export function sellAll(state) {
  let total = 0;
  for (const id of CROP_ORDER) total += sellCrop(state, id, state.harvest[id]);
  return total;
}

function checkOrder(state) {
  if (state.orderDone) return;
  const o = state.order;
  if (state.sold[o.crop] >= o.amount) {
    state.orderDone = true;
    state.gold += o.bonus;
    state.goldEarned += o.bonus;
    state.orderPaid = o.bonus;
    pushEvent(state, 'ORDER DONE +' + o.bonus + 'g', o.bonus);
    flash(state, 'Order complete! +' + o.bonus + 'g',
      'Sold ' + o.amount + '× ' + CROPS[o.crop].name + ' — bonus paid');
  }
}

// --- Day loop ------------------------------------------------------

export function nextDay(state) {
  if (state.screen !== 'play') return false;
  // Overnight growth: watered crops grow a full step, dry ones half.
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    const crop = CROPS[plot.crop];
    const rate = plot.watered ? 1 / crop.growDays : 0.5 / crop.growDays;
    plot.growth = Math.min(1, plot.growth + rate);
    plot.watered = false;
  }
  state.day += 1;
  state.stats.daysPlayed += 1;
  const newSeason = seasonIndex(state);
  const prevSeason = Math.floor((state.day - 2) / DAYS_PER_SEASON) % 4;
  if (newSeason !== prevSeason) {
    state.order = orderForSeason(newSeason);
    state.orderDone = false;
    state.orderPaid = 0;
    state.sold = { wheat: 0, carrot: 0, tomato: 0, pumpkin: 0 };
    flash(state, seasonName(state) + ' arrives!', 'New order: ' + state.order.amount + '× '
      + CROPS[state.order.crop].name + ' for +' + state.order.bonus + 'g');
  }
  if (state.day > GOAL_LAST_DAY) {
    if (state.goldEarned >= GOAL_GOLD) {
      state.screen = 'win';
      flash(state, 'Harvest Festival!', 'You earned ' + state.goldEarned + 'g');
    } else {
      state.screen = 'gameover';
    }
  }
  return true;
}

// Per-frame update: only animation timers; growth happens overnight.
export function update(state, dtMs) {
  state.time += dtMs / 1000;
  state.now += dtMs;
  if (state.farmer.swing > 0) {
    state.farmer.swing = Math.max(0, state.farmer.swing - dtMs / 260);
  }
  state.farmer.bob = Math.sin(state.time * 2.2) * 1.5;
}

export function goalProgress(state) {
  return Math.min(1, state.goldEarned / GOAL_GOLD);
}

export function ripeCount(state) {
  return state.plots.filter(isRipe).length;
}

export { CANVAS_W };
