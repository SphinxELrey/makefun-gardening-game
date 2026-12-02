// Sunnypatch Garden — saving and continuing a season.
// One file, one job: turn the garden state into plain JSON for localStorage
// and back again. Only plain run state is saved (plots, coins, seeds,
// basket, day, gardener, stats, and the time left in the day); transient
// things (toasts, bees, walk animation, pause) are left out and rebuilt
// fresh on load, so a save can never carry a broken frame with it.

import { DAY_SECONDS, CAN_CAPACITY } from './config.js';

const KEY = 'sunnypatch-save-v1';
const VERSION = 1;

export function serializeState(state) {
  return {
    v: VERSION,
    day: state.day,
    dayTimeLeft: state.dayTimeLeft,
    coins: state.coins,
    coinsEarned: state.coinsEarned,
    harvests: state.harvests,
    rain: !!state.rain,
    dayEarnedStart: state.dayEarnedStart || 0,
    dayHarvestsStart: state.dayHarvestsStart || 0,
    seeds: { ...state.seeds },
    basket: { ...state.basket },
    plots: state.plots.map((p) => ({
      tilled: p.tilled,
      moisture: p.moisture,
      weed: p.weed,
      pest: p.pest,
      wilted: !!p.wilted,
      dryStreak: p.dryStreak || 0,
      fertilized: !!p.fertilized,
      crop: p.crop ? { id: p.crop.id, points: p.crop.points } : null,
    })),
    gardener: { ...state.gardener },
    stats: { ...state.stats },
  };
}

function isValidSave(data) {
  return (
    !!data &&
    data.v === VERSION &&
    Number.isInteger(data.day) && data.day >= 1 && data.day <= 15 &&
    Array.isArray(data.plots) && data.plots.length === 24 &&
    data.plots.every((p) => typeof p.tilled === 'boolean' && typeof p.moisture === 'number') &&
    !!data.gardener && typeof data.gardener.x === 'number' && typeof data.gardener.y === 'number' &&
    !!data.stats && typeof data.stats.planted === 'number'
  );
}

// Write the plain state onto a fresh garden, keeping the fresh garden's
// transient fields (toast, bees, flags) untouched. Returns false when the
// data is not a save this version understands.
export function applySave(state, data) {
  if (!isValidSave(data)) return false;
  state.day = data.day;
  state.dayTimeLeft = typeof data.dayTimeLeft === 'number'
    ? Math.max(1, Math.min(DAY_SECONDS, data.dayTimeLeft))
    : DAY_SECONDS;
  state.coins = data.coins;
  state.coinsEarned = data.coinsEarned;
  state.harvests = data.harvests;
  state.rain = !!data.rain;
  state.dayEarnedStart = typeof data.dayEarnedStart === 'number' ? data.dayEarnedStart : data.coinsEarned;
  state.dayHarvestsStart = typeof data.dayHarvestsStart === 'number' ? data.dayHarvestsStart : data.harvests;
  state.seeds = { ...data.seeds };
  state.basket = { ...data.basket };
  state.plots = data.plots.map((p) => ({
    ...p,
    wilted: !!p.wilted,
    dryStreak: p.dryStreak || 0,
    fertilized: !!p.fertilized,
    crop: p.crop ? { ...p.crop } : null,
  }));
  state.gardener = { ...data.gardener };
  // Old saves predate the golden can: a gardener without a capacity
  // reads as a plain can, and an upgraded flag it never had stays off.
  if (typeof state.gardener.canCapacity !== 'number') state.gardener.canCapacity = CAN_CAPACITY;
  if (typeof state.gardener.canUpgraded !== 'boolean') state.gardener.canUpgraded = false;
  if (typeof state.gardener.upgradedSeason !== 'number') state.gardener.upgradedSeason = -1;
  state.stats = { ...data.stats };
  state.over = false;
  state.paused = false;
  return true;
}

export function hasSave() {
  try {
    return window.localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return isValidSave(data) ? data : null;
  } catch {
    return null;
  }
}

export function saveGame(state) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(serializeState(state)));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Storage may be unavailable; the game plays on without it.
  }
}
