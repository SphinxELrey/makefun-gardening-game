// Sunnypatch Garden — the loop that ties the garden together.
// One file, one job: boot the game, run the frame loop, move the gardener,
// tick the day timer, and hand every action to the file that owns it.

import { VIEW_W, VIEW_H, DAY_SECONDS, WALK_SPEED, POND, COLS } from './config.js';
import { createGarden, useToolOn, refillCan, nearPond, endDay, plotCenter, plotAtPoint, say, isMature, canCapacityOf, fertilizeAt, upgradeCan, sellBasketAtMarket, nearMarket, isMarketDay, aphidsTomorrow } from './garden.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { sfx, startMusic, setMuted } from './sound.js';
import { makeRng, seedFromQuery } from './random.js';
import { stageShot } from './shots.js';
import { assetsReady } from './assets.js';
import { saveGame, loadSave, hasSave, clearSave, applySave } from './save.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);
const rng = makeRng(seed);
const state = createGarden(seed);
state.dayTimeLeft = DAY_SECONDS;
state.facing = 1;
state.walkAnim = 0;
state.hasSave = hasSave();

let lastTime = performance.now();

// Autosaves happen on discrete moments (a day ending, a harvest), never
// every frame; the throttle only guards bursts of quick harvests.
let lastSaveAt = 0;
function saveNow(force = false) {
  const now = Date.now();
  if (!force && now - lastSaveAt < 2000) return;
  lastSaveAt = now;
  saveGame(state);
  state.hasSave = hasSave();
}

function nearestPlot() {
  let best = null;
  let bestDist = 90;
  state.plots.forEach((plot, i) => {
    const c = plotCenter(i % COLS, Math.floor(i / COLS));
    const d = Math.hypot(state.gardener.x - c.x, state.gardener.y - (c.y + 40));
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

function actOnPlot(index) {
  const coinsBefore = state.coins;
  const event = useToolOn(state, index);
  playEvent(event);
  if (event === 'harvest') {
    // A floating "+N coins" popup rises from the bed that paid.
    const earned = state.coins - coinsBefore;
    const c = plotCenter(index % COLS, Math.floor(index / COLS));
    state.popups.push({ x: c.x, y: c.y - 30, text: `+${earned} 🪙`, at: Date.now() });
    saveNow();
  }
}

function playEvent(event) {
  if (event === 'plant') sfx.plant();
  else if (event === 'till') sfx.till();
  else if (event === 'water') sfx.water();
  else if (event === 'harvest') { sfx.harvest(); sfx.coin(); }
  else if (event === 'shoo') sfx.shoo();
  else if (event === 'weed') sfx.weed();
  else if (event === 'uproot') sfx.weed();
  else if (event === 'refill') sfx.refill();
  else if (event === 'empty') sfx.click();
  else if (event === 'fertilize') sfx.plant();
  else if (event === 'compost') sfx.weed();
  else if (event === 'market') { sfx.harvest(); sfx.coin(); }
  else if (event === 'upgrade') { sfx.coin(); sfx.harvest(); }
}

function sleep() {
  if (state.over || !state.started) return;
  finishDay();
}

function finishDay() {
  const endedDay = state.day;
  const matureBefore = state.plots.filter((p) => isMature(p)).length;
  const earnedToday = state.coinsEarned - (state.dayEarnedStart || 0);
  const harvestedToday = state.harvests - (state.dayHarvestsStart || 0);
  const hadPests = state.plots.some((p) => p.pest);
  const rainedBefore = state.rain;
  endDay(state, rng);
  state.dayTimeLeft = DAY_SECONDS;
  state.dusk = false;
  state.duskToastShown = false;
  if (state.over) {
    // A finished season has nothing to continue: drop its save.
    clearSave();
    state.hasSave = false;
    sfx.dayEnd();
    return;
  }
  state.dayEarnedStart = state.coinsEarned;
  state.dayHarvestsStart = state.harvests;
  saveNow(true);
  sfx.dayEnd();
  // One day-end summary: what the day paid, what ripened, and what
  // tomorrow brings — rain, or aphids to shoo.
  const ripened = Math.max(0, state.plots.filter((p) => isMature(p)).length - matureBefore);
  const parts = [`Day ${endedDay} done: +${earnedToday} coins`, `${harvestedToday} harvested`, `${ripened} newly ripe`];
  if (state.rain) parts.push('🌧 rain waters the beds');
  const pestCount = state.plots.filter((p) => p.pest).length;
  if (pestCount > 0) parts.push(`aphids on ${pestCount} bed${pestCount > 1 ? 's' : ''}!`);
  state.toast = { text: parts.join(' · '), at: Date.now() };
  if (state.rain && !rainedBefore) sfx.rain();
  if (pestCount > 0 && !hadPests) sfx.pest();
}

function restart() {
  const fresh = createGarden(seedFromQuery(location.search));
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  state.dayTimeLeft = DAY_SECONDS;
  state.facing = 1;
  state.walkAnim = 0;
  state.hasSave = hasSave();
  input.walkTarget = null;
  input.arriveAction = null;
}

// Start a brand-new season from the title screen; any saved garden is
// dropped so Continue never offers a season already abandoned.
function startNewGame() {
  clearSave();
  state.hasSave = false;
  state.started = true;
  startMusic();
}

// Pick up a saved garden from the title screen. A save that fails to load
// is corrupt or stale, so it is dropped and a new season starts instead.
function continueGame() {
  const data = loadSave();
  if (data && applySave(state, data)) {
    state.started = true;
    state.hasSave = true;
    startMusic();
    input.walkTarget = null;
    input.arriveAction = null;
    return true;
  }
  clearSave();
  state.hasSave = false;
  state.started = true;
  startMusic();
  return false;
}

const input = createInput(canvas, state, {
  onTool: () => sfx.click(),
  onSeed: () => sfx.click(),
  onMute: () => {
    state.muted = !state.muted;
    setMuted(state.muted);
  },
  onPause: () => {
    state.paused = !state.paused;
  },
  onSleep: () => sleep(),
  onRestart: () => restart(),
  onStart: () => startNewGame(),
  onContinue: () => continueGame(),
  onUseNearest: () => {
    // On a market day, E beside the stall sells the basket instead of
    // using the tool — the stall is the day's business.
    if (isMarketDay(state.day) && nearMarket(state)) {
      const event = sellBasketAtMarket(state);
      playEvent(event);
      if (event === 'market') saveNow();
      return;
    }
    const i = nearestPlot();
    if (i !== null) actOnPlot(i);
  },
  // F feeds the bed at the gardener's feet; G gilds the can.
  onFertilize: () => {
    const i = nearestPlot();
    if (i === null) { say(state, 'Stand beside a planted bed to fertilize'); return; }
    playEvent(fertilizeAt(state, i));
  },
  onUpgradeCan: () => {
    playEvent(upgradeCan(state));
  },
});

// A click on the canvas starts a new game from the title screen.
canvas.addEventListener('mousedown', () => {
  if (!state.started) startNewGame();
});

// Staged screenshots: ?shot=day|summer|harvest|season&seed=7
const shotName = params.get('shot');
if (shotName) {
  stageShot(state, shotName);
  // The shot is ready only once the photo atlases have loaded (or
  // failed and the v7 fallback is in place), so a screenshot never
  // catches a half-loaded garden. The 8s cap keeps the wait bounded.
  Promise.race([assetsReady, new Promise((r) => setTimeout(r, 8000))]).then(() => {
    window.__shotReady = true;
  });
}

// The debug handle the playtest scripts use.
window.__sunnypatch = {
  state,
  endDay: () => finishDay(),
  useToolOn: (i) => actOnPlot(i),
  fertilizeAt: (i) => playEvent(fertilizeAt(state, i)),
  upgradeCan: () => playEvent(upgradeCan(state)),
  sellBasketAtMarket: () => playEvent(sellBasketAtMarket(state)),
  nearMarket: () => nearMarket(state),
  isMarketDay: (d) => isMarketDay(d),
  saveGame: () => saveNow(true),
  loadSave,
  hasSave,
  clearSave,
  continueGame,
  startNewGame,
};

function step(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.started && !state.over && !state.paused && !state.shot) {
    state.dayTimeLeft -= dt;
    // Dusk: the last ten seconds warn once with a toast and a pulsing HUD.
    // On the evening before the first aphids, the warning says so too.
    if (state.dayTimeLeft <= 10 && state.dayTimeLeft > 0) {
      state.dusk = true;
      if (!state.duskToastShown) {
        state.duskToastShown = true;
        if (aphidsTomorrow(state)) {
          state.aphidWarningShown = true;
          say(state, 'The sun is setting — finish up! 🐛 Aphids are coming tomorrow!');
        } else {
          say(state, 'The sun is setting — finish up!');
        }
      }
    }
    if (state.dayTimeLeft <= 0) finishDay();
  }

  // Walking: keyboard steers directly, a click walks to a point.
  const g = state.gardener;
  let mx = 0;
  let my = 0;
  if (input.keys.has('w') || input.keys.has('arrowup')) my -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) my += 1;
  if (input.keys.has('a') || input.keys.has('arrowleft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) mx += 1;
  if (mx !== 0 || my !== 0) {
    input.walkTarget = null;
    input.arriveAction = null;
    const len = Math.hypot(mx, my);
    g.x += (mx / len) * WALK_SPEED * dt;
    g.y += (my / len) * WALK_SPEED * dt;
    state.facing = mx < 0 ? -1 : mx > 0 ? 1 : state.facing;
    state.walkAnim += dt;
  } else if (input.walkTarget) {
    const dx = input.walkTarget.x - g.x;
    const dy = input.walkTarget.y - g.y;
    const dist = Math.hypot(dx, dy);
    // A refill stop is roomy on purpose: the old target sat inside the
    // pond's push-out ring, so the gardener could never arrive at all.
    // Fourteen pixels is wider than one full step even at a slow frame,
    // so the arrival can no longer be jumped over.
    const arriveAt = input.arriveAction === 'refill' ? 14 : 6;
    if (dist < arriveAt) {
      input.walkTarget = null;
      const action = input.arriveAction;
      input.arriveAction = null;
      if (action === 'refill') playEvent(refillCan(state));
      else if (action && action.kind === 'plot') actOnPlot(action.index);
      state.walkAnim = 0;
    } else {
      g.x += (dx / dist) * WALK_SPEED * dt;
      g.y += (dy / dist) * WALK_SPEED * dt;
      state.facing = dx < 0 ? -1 : 1;
      state.walkAnim += dt;
    }
  } else {
    state.walkAnim = 0;
  }

  // Stay inside the garden walls and out of the pond.
  g.x = Math.max(70, Math.min(VIEW_W - 70, g.x));
  g.y = Math.max(70, Math.min(VIEW_H - 40, g.y));
  const pdx = g.x - POND.x;
  const pdy = g.y - POND.y;
  const pd = Math.hypot(pdx, pdy);
  if (pd < POND.r + 14 && pd > 0.01) {
    g.x = POND.x + (pdx / pd) * (POND.r + 14);
    g.y = POND.y + (pdy / pd) * (POND.r + 14);
  }

  // The pond tops the can up for free: just walking up to it is enough,
  // so a tap that lands a little short still works. It fires once per
  // emptying — a full can never triggers it, so no sound or toast spam.
  if (state.started && !state.over && !state.paused && !state.shot
    && g.can < canCapacityOf(g) && nearPond(state)) {
    playEvent(refillCan(state));
    say(state, 'Can refilled at the pond!');
  }

  drawGame(ctx, state, now);
  requestAnimationFrame(step);
}

requestAnimationFrame(step);
