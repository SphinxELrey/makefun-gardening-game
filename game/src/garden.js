// Sunnypatch Garden — the garden itself: plots, crops, water, pests.
// One file, one job: every rule of the game lives here, with no DOM and no
// canvas in it, so the same code runs in the browser and in a test.
//
// A plot is { tilled, moisture, weed, pest, crop } where crop is null or
// { id, points }. A crop ripens after `growDays` watered day-ends; its
// visible stage is 0..3, from the points it has banked.

import {
  COLS, ROWS, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y, GARDEN_X, GARDEN_Y,
  CROPS, STAR_CROP, COMPANIONS, RAIN_CHANCE, START_COINS, START_SEEDS, MOISTURE_MAX, CAN_CAPACITY,
  DAYS_PER_SEASON, TOTAL_DAYS, PEST_FIRST_DAY, PESTS_PER_DAY, WEEDS_PER_DAY,
  SPAWN, POND, POND_REFILL_RADIUS, SEASON_GOAL_COINS, WILT_AFTER_DRY_DAYS, WILT_VALUE_RATE,
  MARKET_DAYS, MARKET_RATE, MARKET, FERTILIZER_COST, FERTILIZER_POINTS,
  CAN_UPGRADE_COST, CAN_UPGRADED_CAPACITY, COMPOST_POINTS,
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

// The crop this one grows faster beside, or null when it keeps to itself.
export function companionOf(cropId) {
  return COMPANIONS[cropId] || null;
}

// True when a neighbouring bed holds this crop's companion.
export function hasCompanion(state, index) {
  const plot = state.plots[index];
  if (!plot.crop) return false;
  const friend = companionOf(plot.crop.id);
  if (!friend) return false;
  return neighbourPlots(index).some((j) => state.plots[j].crop?.id === friend);
}

export function sellPrice(cropId, day, wilted = false) {
  const base = cropById(cropId).sell;
  const priced = isStarCrop(cropId, day) ? base * 2 : base;
  return wilted ? Math.max(1, Math.floor(priced * WILT_VALUE_RATE)) : priced;
}

// Market day: the stall opens on days 5, 10 and 15, the last day of
// each season — a good moment to cash a basket in.
export function isMarketDay(day) {
  return MARKET_DAYS.includes(day);
}

// The day aphids first show up in the morning: pests are sown at a day
// end, and the first day end that sows any is PEST_FIRST_DAY plus the
// first non-zero entry of PESTS_PER_DAY — the morning after that.
export function firstAphidDay() {
  for (let k = 0; k < PESTS_PER_DAY.length; k++) {
    if (PESTS_PER_DAY[k] > 0) return PEST_FIRST_DAY + k + 1;
  }
  return PEST_FIRST_DAY + PESTS_PER_DAY.length;
}

// True on the evening before the first aphid morning — the one dusk
// the warning is for, so it fires once and never nags again.
export function aphidsTomorrow(state) {
  return state.day === firstAphidDay() - 1 && !state.aphidWarningShown;
}

// The can's real capacity: a golden can holds more, a plain can holds
// eight. Old saves have no canCapacity field, so they read as plain.
export function canCapacityOf(gardener) {
  return gardener.canCapacity || CAN_CAPACITY;
}

// The season goal, met when the coins earned this run reach the target.
export function goalMet(state) {
  return state.coinsEarned >= SEASON_GOAL_COINS;
}

export function scoreOf(state) {
  return state.coinsEarned + state.harvests * 5;
}

export function createGarden(seed) {
  const plots = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    plots.push({ tilled: false, moisture: 0, weed: false, pest: false, crop: null, wilted: false, dryStreak: 0, fertilized: false });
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
    popups: [],
    rain: false,
    dayEarnedStart: 0,
    dayHarvestsStart: 0,
    gardener: { x: SPAWN.x, y: SPAWN.y, tool: 'water', seedId: 'radish', can: CAN_CAPACITY, canCapacity: CAN_CAPACITY, canUpgraded: false, upgradedSeason: -1 },
    toast: null,
    dusk: false,
    duskToastShown: false,
    aphidWarningShown: false,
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
  // A pulled weed becomes compost on the spot: it feeds the nearest bed
  // that is still growing one point at once, and says so over that bed.
  if (plot.weed) {
    plot.weed = false;
    state.stats.weedsPulled++;
    const fed = compostNearest(state, index);
    if (fed !== null) {
      const target = state.plots[fed];
      const c = plotCenter(fed % COLS, Math.floor(fed / COLS));
      state.popups.push({ x: c.x, y: c.y - 30, text: `+${COMPOST_POINTS} 🌱 ${cropById(target.crop.id).name}`, at: Date.now() });
      return 'compost';
    }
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
    if (plot.crop) {
      // Pull a planted crop out by the roots: no refund, the bed stays tilled.
      plot.crop = null;
      plot.wilted = false;
      plot.dryStreak = 0;
      return 'uproot';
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
    // Water in time saves a wilted crop: the thirst ends at once.
    if (plot.wilted) {
      plot.wilted = false;
      plot.dryStreak = 0;
      say(state, 'Saved from wilting!');
    }
    return 'water';
  }

  if (g.tool === 'sickle') {
    if (!plot.crop) return 'noop';
    if (!isMature(plot)) { say(state, 'Not ripe yet — give it another day'); return 'noop'; }
    const wasWilted = !!plot.wilted;
    const price = sellPrice(plot.crop.id, state.day, wasWilted);
    const crop = cropById(plot.crop.id);
    state.coins += price;
    state.coinsEarned += price;
    state.harvests++;
    state.basket[plot.crop.id] = (state.basket[plot.crop.id] || 0) + 1;
    plot.crop = null;
    plot.wilted = false;
    plot.dryStreak = 0;
    if (isStarCrop(crop.id, state.day)) say(state, `Star crop! ${crop.name} sold for ${price} coins`);
    else if (wasWilted) say(state, `Wilted ${crop.name} sold for ${price} coins — water thirsty beds in time`);
    return 'harvest';
  }

  if (g.tool === 'net') return 'noop';
  return 'noop';
}

export function refillCan(state) {
  const g = state.gardener;
  const cap = canCapacityOf(g);
  if (g.can >= cap) { say(state, 'The can is already full'); return 'noop'; }
  g.can = cap;
  return 'refill';
}

// Close enough to the pond to dip the can in. The ring is wider than
// the pond's push-out ring, so the gardener can stand at the water's
// edge and still be inside it.
export function nearPond(state) {
  const g = state.gardener;
  return Math.hypot(g.x - POND.x, g.y - POND.y) <= POND_REFILL_RADIUS;
}

// Close enough to the market stall to sell: a generous arm's reach, so
// standing anywhere beside the stall counts.
export function nearMarket(state) {
  const g = state.gardener;
  return Math.hypot(g.x - MARKET.x, g.y - MARKET.y) <= 130;
}

// What the harvest basket is worth at the market stall today: every
// crop at one and a half times its usual price, star doubling included.
export function marketBasketValue(state) {
  let total = 0;
  for (const [cropId, count] of Object.entries(state.basket)) {
    total += Math.floor(sellPrice(cropId, state.day) * MARKET_RATE) * count;
  }
  return total;
}

// Sell the whole basket at the market stall. Only on a market day, only
// beside the stall, and only with something to sell — the basket empties
// and the coins land at once.
export function sellBasketAtMarket(state) {
  if (!isMarketDay(state.day)) return 'noop';
  if (!nearMarket(state)) { say(state, 'Walk up to the market stall to sell'); return 'noop'; }
  const value = marketBasketValue(state);
  if (value <= 0) { say(state, 'Nothing to sell — harvest some crops first!'); return 'noop'; }
  state.coins += value;
  state.coinsEarned += value;
  state.basket = {};
  state.popups.push({ x: MARKET.x, y: MARKET.y - 90, text: `+${value} 🪙 MARKET!`, at: Date.now() });
  say(state, `Market day! Sold the harvest for ${value} coins`);
  return 'market';
}

// Fertilizer on the bed at the gardener's feet: two growth points at
// once, for 15 coins, once per bed per day. A wilted bed needs water
// first, and a ripe bed needs nothing — both say so instead of charging.
export function fertilizeAt(state, index) {
  const plot = state.plots[index];
  if (!plot || !plot.crop) { say(state, 'Fertilizer needs a planted bed'); return 'noop'; }
  if (plot.wilted) { say(state, 'Water this wilted bed first!'); return 'noop'; }
  if (isMature(plot)) { say(state, 'Already ripe — no need for fertilizer'); return 'noop'; }
  if (plot.fertilized) { say(state, 'Already fertilized today'); return 'noop'; }
  if (state.coins < FERTILIZER_COST) { say(state, `Not enough coins — fertilizer costs ${FERTILIZER_COST}`); return 'noop'; }
  state.coins -= FERTILIZER_COST;
  plot.crop.points += FERTILIZER_POINTS;
  plot.fertilized = true;
  const c = plotCenter(index % COLS, Math.floor(index / COLS));
  state.popups.push({ x: c.x, y: c.y - 30, text: `+${FERTILIZER_POINTS} growth! ✨`, at: Date.now() });
  return 'fertilize';
}

// The golden can: 40 coins for twelve pours instead of eight, filled up
// on the spot, golden until the season turns.
export function upgradeCan(state) {
  const g = state.gardener;
  if (g.canUpgraded) { say(state, 'The can is already golden this season'); return 'noop'; }
  if (state.coins < CAN_UPGRADE_COST) { say(state, `Not enough coins — a golden can costs ${CAN_UPGRADE_COST}`); return 'noop'; }
  state.coins -= CAN_UPGRADE_COST;
  g.canUpgraded = true;
  g.canCapacity = CAN_UPGRADED_CAPACITY;
  g.can = CAN_UPGRADED_CAPACITY;
  g.upgradedSeason = seasonOf(state.day);
  state.popups.push({ x: g.x, y: g.y - 40, text: '✦ Golden can! 12 pours ✦', at: Date.now() });
  say(state, 'Golden can! 12 pours until the season turns');
  return 'upgrade';
}

// Compost's target: the nearest bed that is still growing — ripe beds
// need nothing and wilted beds need water, so both are skipped. When
// every bed is ripe, wilted or empty, the weed feeds nothing.
function compostNearest(state, fromIndex) {
  const fromCol = fromIndex % COLS;
  const fromRow = Math.floor(fromIndex / COLS);
  let best = null;
  let bestDist = Infinity;
  state.plots.forEach((plot, i) => {
    if (i === fromIndex || !plot.crop || plot.wilted || isMature(plot)) return;
    const d = Math.abs((i % COLS) - fromCol) + Math.abs(Math.floor(i / COLS) - fromRow);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  if (best === null) return null;
  state.plots[best].crop.points += COMPOST_POINTS;
  return best;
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

  // Companion planting: a crop with its friend in a neighbouring bed
  // banks one extra growth point, on top of its watered point.
  const companioned = new Set();
  state.plots.forEach((plot, i) => {
    if (plot.crop && !isMature(plot) && !plot.pest && hasCompanion(state, i)) {
      companioned.add(i);
    }
  });

  // Growth: a crop drinks one water and grows one point; a bee adds one,
  // and a companion adds one more.
  // A pest left on a crop nibbles one growth point overnight, then moves
  // on — the plant survives, just set back a little.
  // Thirst: a crop left dry at a day-end counts a dry day. Two dry
  // day-ends in a row wilt it, and a wilted crop stops growing until
  // it is watered again.
  state.plots.forEach((plot) => {
    if (!plot.crop) return;
    if (plot.pest) {
      plot.crop.points = Math.max(0, plot.crop.points - 1);
      plot.pest = false;
      return;
    }
    if (plot.moisture >= 1) {
      if (!plot.wilted) plot.crop.points += 1;
      plot.dryStreak = 0;
    } else {
      plot.dryStreak = (plot.dryStreak || 0) + 1;
      if (plot.dryStreak >= WILT_AFTER_DRY_DAYS) plot.wilted = true;
    }
  });
  boosted.forEach((i) => {
    const plot = state.plots[i];
    if (plot.crop && !isMature(plot) && !plot.wilted) plot.crop.points += 1;
  });
  companioned.forEach((i) => {
    const plot = state.plots[i];
    if (plot.crop && !isMature(plot) && !plot.wilted) plot.crop.points += 1;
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
  // A new day, a fresh dose: every bed can take fertilizer again.
  state.plots.forEach((plot) => { plot.fertilized = false; });
  // The golden can only lasts its season: when the season turns, the can
  // goes back to plain tin and eight pours.
  const g = state.gardener;
  if (g.canUpgraded && seasonOf(state.day) !== g.upgradedSeason) {
    g.canUpgraded = false;
    g.canCapacity = CAN_CAPACITY;
    g.can = Math.min(g.can, CAN_CAPACITY);
  }
  if (state.day > TOTAL_DAYS) {
    state.over = true;
    state.rain = false;
  } else {
    decideRain(state, rng);
  }
}

// The new day's weather: about one day in four rains (never day 1), and
// rain waters every tilled bed for free, so the day's growth costs no
// water at all. Returns true when it rains.
export function decideRain(state, rng) {
  const rains = state.day > 1 && rng.chance(RAIN_CHANCE);
  state.rain = rains;
  if (rains) {
    state.plots.forEach((plot) => {
      if (plot.tilled) plot.moisture = MOISTURE_MAX;
      // Rain saves thirsty crops too: a wilted bed drinks and recovers.
      if (plot.crop && plot.wilted) {
        plot.wilted = false;
        plot.dryStreak = 0;
      }
    });
  }
  return rains;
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
