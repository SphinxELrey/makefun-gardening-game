// Sunnypatch Garden — hands on the game: keyboard and mouse.
// One file, one job: turn key presses and clicks into intentions — which
// tool is held, where the gardener should walk, and what to do on arrival.
// The game logic itself lives in garden.js; this file only moves the pointer.

import { plotAtPoint, plotCenter } from './garden.js';
import { CROPS, TOOLS, VIEW_W, VIEW_H, POND, POND_CLICK_RADIUS, POND_WALK_OFFSET } from './config.js';

export function createInput(canvas, state, hooks) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    // Where the gardener is walking to, and what to do when they arrive.
    walkTarget: null,
    arriveAction: null,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  function pickTool(index) {
    const tool = TOOLS[index];
    if (!tool) return;
    state.gardener.tool = tool.id;
    hooks.onTool(tool.id);
  }

  function pickSeed(index) {
    const crop = CROPS[index];
    if (!crop) return;
    state.gardener.seedId = crop.id;
    hooks.onSeed(crop.id);
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (!state.started || state.over) return;
    const p = canvasPoint(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;

    // The pond refills the can: walk there first, then drink. The tap
    // target is generous on purpose — a finger on a phone lands it
    // first time — and the walk target sits outside the pond's
    // push-out ring, so the gardener can actually arrive.
    const pondDx = p.x - POND.x;
    const pondDy = p.y - POND.y;
    if (pondDx * pondDx + pondDy * pondDy < POND_CLICK_RADIUS * POND_CLICK_RADIUS) {
      input.walkTarget = { x: POND.x + POND_WALK_OFFSET, y: POND.y };
      input.arriveAction = 'refill';
      return;
    }

    const hit = plotAtPoint(p.x, p.y);
    if (hit) {
      const center = plotCenter(hit.col, hit.row);
      input.walkTarget = { x: center.x, y: center.y + 58 };
      input.arriveAction = { kind: 'plot', index: hit.index };
      return;
    }

    // Bare ground: just walk there.
    input.walkTarget = { x: p.x, y: p.y };
    input.arriveAction = null;
  });

  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    input.keys.add(key);

    if (key === 'm') { hooks.onMute(); return; }
    if (key === 'p') { hooks.onPause(); return; }
    if (key === 'n' && state.started && !state.over) { hooks.onSleep(); return; }
    if (key === 'r' && state.over) { hooks.onRestart(); return; }
    if (key === 'enter' && !state.started) { hooks.onStart(); return; }
    if (key === 'c' && !state.started) { hooks.onContinue(); return; }
    if (!state.started || state.over) return;

    // Number keys: tools first, seeds while the seed pouch is open.
    if (state.gardener.tool === 'seeds' && ['1', '2', '3', '4', '5', '6'].includes(key)) {
      pickSeed(Number(key) - 1);
      return;
    }
    if (['1', '2', '3', '4', '5'].includes(key)) pickTool(Number(key) - 1);

    // E uses the held tool on the nearest bed.
    if (key === 'e') hooks.onUseNearest();
    // F feeds the bed at the gardener's feet: 15 coins, +2 growth, once
    // a day per bed. G gilds the watering can: 40 coins, 12 pours, this
    // season only. Both keys were free — no tool or menu owns them.
    if (key === 'f') hooks.onFertilize();
    if (key === 'g') hooks.onUpgradeCan();
    // Space waters the bed the gardener stands beside, when the can is held.
    if (key === ' ' && state.gardener.tool === 'water') {
      event.preventDefault();
      hooks.onUseNearest();
    }
  });

  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  window.addEventListener('blur', () => input.keys.clear());

  return input;
}
