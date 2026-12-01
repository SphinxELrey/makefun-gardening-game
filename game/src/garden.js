// Sunnypatch Garden — the garden itself: plots, crops, water, pests.
// One file, one job: every rule of the game lives here, with no DOM and no
// canvas in it, so the same code runs in the browser and in a test.
//
// A plot is { tilled, moisture, weed, pest, crop } where crop is null or
// { id, points }. A crop ripens after `growDays` watered day-ends; its
// visible stage is 0..3, from the points it has banked.

import {
  COLS, ROWS, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y, GARDEN_X, GARDEN_Y,
  CROPS, STAR_CROP, START_COINS, START_SEEDS, MOISTURE_MAX, CAN_CAPACITY,
  DAYS_PER_SEASON, TOTAL_DAYS, PEST_FIRST_DAY, PESTS_PER_DAY, WEEDS_PER_DAY,
  SPAWN,
} from './config.js';

export const cropById = (id) => CROPS.find((c) => c.id === id);

export function seasonOf(day) {
  return Math.min(2, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function starCropOf(day) {
  return STAR_CROP[seasonOf(day)];
}

export function seasonName(day) {
  return ['Spring', 'Summer', 'Autumn'][seasonOf(day)];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function plotCenter(col, row) {
  return {
    x: GARDEN_X + col * (PLOT_W + PLOT_GAP_X) + PLOT_W / 2,
    y: GARDEN_Y + row * (PLOT_H + PLOT_GAP_Y) + PLOT_H / 2,
  };
}

export function plotAtPoint(x, y) {
  const col = Math.floor((x - GARDEN_X) / (PLOT_W + PLOT_GAP_X));
  const row = Math.floor((y - GARDEN_Y) / (PLOT_H + PLOT_GAP_Y));
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  const c = plotCenter(col, row);
  if (Math.abs(x - c.x) > PLOT_W / 2 + 6 || Math.abs(y - c.y) > PLOT_H / 2 + 6) return null;
  return { col, row, index: row * COLS + col };
}

export function stageOf(plot) {
  if (!plot.crop) return -1;
  const crop = cropById(plot.crop.id);
  return Math.min(3, Math.floor((plot.crop.points * 3) / crop.growDays));
}

export function isMature(plot) {
  return plot.crop !== null && stageOf(plot) === 3;
}

export function isStarCrop(cropId, day) {
  return cropId === starCropOf(day);
}

export function sellPrice(cropId, day) {
  const base = cropById(cropId).sell;
  return isStarCrop(cropId, day) ? base * 2 : base;
}

export function scoreOf(state) {
  return state.coinsEarned + state.harvests * 5;
}

export function createGarden(seed) {
  const plots = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    plots.push({ tilled: false, moisture: 0, weed: false, pest: false, crop: null });
  }
  return {
    seed,
    day: 1,
    coins: START_COINS,
    coinsEarned: 0,
    harvests: 0,
    seeds: { ...START_SEEDS },
    basket: {},
    plots,
    bees: [],
    gardener: { x: SPAWN.x, y: SPAWN.y, tool: 'water', seedId: 'radish', can: CAN_CAPACITY },
    toast: null,
    over: false,
    paused: false,
    started: false,
    muted: false,
    stats: { planted: 0, watered: 0, weedsPulled: 0, pestsShooed: 0 },
  };
}

export function say(state, text) {
  state.toast = { text, at: Date.now() };
}

// ---- tools on a plot -------------------------------------------------------
// Each returns a short event name the sound layer and the UI listen for.

export function useToolOn(state, index) {
  const plot = state.plots[index];
  const g = state.gardener;
  if (!plot) return 'noop';

  // Weeds and pests answer to any tool: pulling and shooing stay forgiving.
  if (plot.weed) {
    plot.weed = false;
    state.stats.weedsPulled++;
    return 'weed';
  }
  if (plot.pest) {
    plot.pest = false;
    state.stats.pestsShooed++;
    return 'shoo';
  }

  if (g.tool === 'hoe') {
    if (!plot.tilled) {
      plot.tilled = true;
      plot.moisture = 0;
      return 'till';
    }
    return 'noop';
  }

  if (g.tool === 'seeds') {
    if (!plot.tilled) { say(state, 'Till the soil first!'); return 'noop'; }
    if (plot.crop) { say(state, 'Something already grows here'); return 'noop'; }
    const crop = cropById(g.seedId);
    if ((state.seeds[g.seedId] || 0) <= 0) {
      if (state.coins < crop.seedCost) { say(state, `Not enough coins for ${crop.name} seeds`); return 'noop'; }
      state.coins -= crop.seedCost;
      state.seeds[g.seedId] = 1;
      say(state, `Bought a ${crop.name} seed for ${crop.seedCost} coins`);
    }
    state.seeds[g.seedId]--;
    plot.crop = { id: g.seedId, points: 0 };
    state.stats.planted++;
    return 'plant';
  }

  if (g.tool === 'water') {
    if (!plot.tilled) { say(state, 'Till the soil first!'); return 'noop'; }
    if (g.can <= 0) { say(state, 'The can is empty — visit the pond!'); return 'empty'; }
    if (plot.moisture >= MOISTURE_MAX) { say(state, 'This bed is soaked already'); return 'noop'; }
    g.can--;
    plot.moisture = MOISTURE_MAX;
    state.stats.watered++;
    return 'water';
  }

  if (g.tool === 'sickle') {
    if (!plot.crop) return 'noop';
    if (!isMature(plot)) { say(state, 'Not ripe yet — give it another day'); return 'noop'; }
    const price = sellPrice(plot.crop.id, state.day);
    const crop = cropById(plot.crop.id);
    state.coins += price;
    state.coinsEarned += price;
    state.harvests++;
    state.basket[plot.crop.id] = (state.basket[plot.crop.id] || 0) + 1;
    plot.crop = null;
    if (isStarCrop(crop.id, state.day)) say(state, `Star crop! ${crop.name} sold for ${price} coins`);
    return 'harvest';
  }

  if (g.tool === 'net') return 'noop';
  return 'noop';
}

export function refillCan(state) {
  const g = state.gardener;
  if (g.can >= CAN_CAPACITY) { say(state, 'The can is already full'); return 'noop'; }
  g.can = CAN_CAPACITY;
  return 'refill';
}

// ---- the day ---------------------------------------------------------------
// A day ends when the timer runs out or the gardener sleeps. Growth,
// thirst, pests and weeds all happen here, in this order.

export function endDay(state, rng) {
  if (state.over) return;

  // Bees first: every tall sunflower lends a growth point to a neighbour.
  const boosted = new Set();
  state.bees = [];
  state.plots.forEach((plot, i) => {
    if (plot.crop && plot.crop.id === 'sunflower' && stageOf(plot) >= 2 && !plot.pest) {
      const neighbours = neighbourPlots(i).filter((j) => {
        const p = state.plots[j];
        return p.crop && !isMature(p) && !p.pest;
      });
      if (neighbours.length > 0) {
        const target = neighbours[Math.floor(rng.next() * neighbours.length)];
        boosted.add(target);
        state.bees.push({ from: i, to: target });
      }
    }
  });

  // Growth: a crop drinks one water and grows one point; a bee adds one.
  // A pest left on a crop eats the whole plant instead, then moves on.
  state.plots.forEach((plot) => {
    if (!plot.crop) return;
    if (plot.pest) {
      plot.crop = null;
      plot.pest = false;
      return;
    }
    if (plot.moisture >= 1) {
      plot.crop.points += 1;
    }
  });
  boosted.forEach((i) => {
    const plot = state.plots[i];
    if (plot.crop && !isMature(plot)) plot.crop.points += 1;
  });

  // Thirst: every bed dries by one overnight. Water carries between days.
  state.plots.forEach((plot) => {
    plot.moisture = Math.max(0, plot.moisture - 1);
  });

  // New troubles for the morning after.
  const day = state.day;
  if (day >= PEST_FIRST_DAY) {
    const grown = state.plots
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.crop && p.crop.points >= 1 && !p.pest);
    const count = PESTS_PER_DAY[Math.min(3, day - PEST_FIRST_DAY)] ?? 1;
    for (let n = 0; n < count && grown.length > 0; n++) {
      const pick = grown.splice(Math.floor(rng.next() * grown.length), 1)[0];
      state.plots[pick.i].pest = true;
    }
  }
  const empty = state.plots
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => p.tilled && !p.crop && !p.weed);
  const weeds = WEEDS_PER_DAY[Math.min(3, Math.floor(day / 4))] ?? 1;
  for (let n = 0; n < weeds && empty.length > 0; n++) {
    const pick = empty.splice(Math.floor(rng.next() * empty.length), 1)[0];
    state.plots[pick.i].weed = true;
  }

  state.day += 1;
  if (state.day > TOTAL_DAYS) {
    state.over = true;
  }
}

function neighbourPlots(i) {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  const out = [];
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const c = col + dc;
    const r = row + dr;
    if (c >= 0 && c < COLS && r >= 0 && r < ROWS) out.push(r * COLS + c);
  }
  return out;
}
