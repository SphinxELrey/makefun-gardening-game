// Sunnypatch Garden — the loop that ties the garden together.
// One file, one job: boot the game, run the frame loop, move the gardener,
// tick the day timer, and hand every action to the file that owns it.

import { VIEW_W, VIEW_H, DAY_SECONDS, WALK_SPEED, POND, COLS } from './config.js';
import { createGarden, useToolOn, refillCan, endDay, plotCenter, plotAtPoint } from './garden.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { sfx, startMusic, setMuted } from './sound.js';
import { makeRng, seedFromQuery } from './random.js';
import { stageShot } from './shots.js';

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

let lastTime = performance.now();
let dayRolloverAt = 0;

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
  const event = useToolOn(state, index);
  playEvent(event);
}

function playEvent(event) {
  if (event === 'plant') sfx.plant();
  else if (event === 'till') sfx.till();
  else if (event === 'water') sfx.water();
  else if (event === 'harvest') { sfx.harvest(); sfx.coin(); }
  else if (event === 'shoo') sfx.shoo();
  else if (event === 'weed') sfx.weed();
  else if (event === 'refill') sfx.refill();
  else if (event === 'empty') sfx.click();
}

function sleep() {
  if (state.over || !state.started) return;
  finishDay();
}

function finishDay() {
  const hadPests = state.plots.some((p) => p.pest);
  endDay(state, rng);
  state.dayTimeLeft = DAY_SECONDS;
  if (state.over) {
    sfx.dayEnd();
    return;
  }
  sfx.dayEnd();
  if (state.plots.some((p) => p.pest) && !hadPests) sfx.pest();
  if (state.plots.some((p) => p.pest)) {
    const count = state.plots.filter((p) => p.pest).length;
    state.toast = { text: `Aphids on ${count} bed${count > 1 ? 's' : ''} — shoo them!`, at: Date.now() };
  }
}

function restart() {
  const fresh = createGarden(seedFromQuery(location.search));
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  state.dayTimeLeft = DAY_SECONDS;
  state.facing = 1;
  state.walkAnim = 0;
  input.walkTarget = null;
  input.arriveAction = null;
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
  onStart: () => {
    state.started = true;
    startMusic();
  },
  onUseNearest: () => {
    const i = nearestPlot();
    if (i !== null) actOnPlot(i);
  },
});

// A click on the canvas starts the game from the title screen.
canvas.addEventListener('mousedown', () => {
  if (!state.started) {
    state.started = true;
    startMusic();
  }
});

// Staged screenshots: ?shot=day|summer|harvest|season&seed=7
const shotName = params.get('shot');
if (shotName) {
  stageShot(state, shotName);
}

// The debug handle the playtest scripts use.
window.__sunnypatch = { state, endDay: () => finishDay(), useToolOn: (i) => actOnPlot(i) };

function step(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.started && !state.over && !state.paused && !state.shot) {
    state.dayTimeLeft -= dt;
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
    if (dist < 6) {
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

  drawGame(ctx, state, now);
  requestAnimationFrame(step);
}

requestAnimationFrame(step);
