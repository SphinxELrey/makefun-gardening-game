// Sunnypatch Garden — everything the eye sees, drawn on one canvas.
// One file, one job: the garden, the crops at every stage, the gardener
// with their tool in hand, and the tidy interface around the beds.
// All art is shapes and colours drawn in code; nothing is loaded.

import {
  VIEW_W, VIEW_H, COLS, ROWS, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y,
  GARDEN_X, GARDEN_Y, CROPS, TOOLS, COLORS, POND, DAY_SECONDS,
} from './config.js';
import { cropById, plotCenter, stageOf, isMature, isStarCrop, seasonName, dayInSeason, scoreOf, seasonOf, starCropOf } from './garden.js';
import { makeRng } from './random.js';

// Speckles for the grass, fixed by seed so the garden never shimmers.
const speckles = (() => {
  const rng = makeRng(20261201);
  const dots = [];
  for (let i = 0; i < 260; i++) {
    dots.push({ x: rng.next() * VIEW_W, y: 60 + rng.next() * (VIEW_H - 130), r: 1 + rng.next() * 2.2, light: rng.chance(0.5) });
  }
  return dots;
})();

const flowers = (() => {
  const rng = makeRng(777);
  const list = [];
  for (let i = 0; i < 14; i++) {
    list.push({ x: 20 + rng.next() * 170, y: 420 + rng.next() * 180, color: rng.pick(['#ff8fa3', '#f7b500', '#c084fc', '#ffffff']) });
  }
  return list;
})();

export function drawGame(ctx, state, time) {
  drawGrass(ctx);
  drawFence(ctx);
  drawPond(ctx, time);
  drawFlowerBed(ctx, time);
  drawPlots(ctx, state, time);
  drawBees(ctx, state, time);
  drawButterflies(ctx, time);
  drawGardener(ctx, state, time);
  drawTopBar(ctx, state);
  drawToolbar(ctx, state);
  drawBottomBar(ctx, state, time);
  drawToast(ctx, state);
  if (!state.started) drawTitle(ctx, state, time);
  if (state.over) drawSeasonEnd(ctx, state);
}

// ---- the ground ------------------------------------------------------------

function drawGrass(ctx) {
  ctx.fillStyle = COLORS.grassLight;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.grassDark;
  const s = 64;
  for (let y = 0; y < VIEW_H / s; y++) {
    for (let x = 0; x < VIEW_W / s; x++) {
      if ((x + y) % 2 === 0) ctx.fillRect(x * s, y * s, s, s);
    }
  }
  for (const d of speckles) {
    ctx.fillStyle = d.light ? 'rgba(255,255,255,0.10)' : 'rgba(46,125,50,0.12)';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sandy paths the gardener walks on.
  ctx.fillStyle = COLORS.path;
  roundRect(ctx, GARDEN_X - 18, GARDEN_Y - 18, COLS * PLOT_W + (COLS - 1) * PLOT_GAP_X + 36, ROWS * PLOT_H + (ROWS - 1) * PLOT_GAP_Y + 96, 18);
  ctx.fill();
}

function drawFence(ctx) {
  ctx.strokeStyle = COLORS.fence;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const x0 = GARDEN_X - 30;
  const y0 = GARDEN_Y - 30;
  const x1 = GARDEN_X + COLS * PLOT_W + (COLS - 1) * PLOT_GAP_X + 30;
  const y1 = GARDEN_Y + ROWS * PLOT_H + (ROWS - 1) * PLOT_GAP_Y + 30;
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = COLORS.fence;
  for (let x = x0; x <= x1; x += 90) {
    ctx.fillRect(x - 3, y0 - 12, 6, 20);
    ctx.fillRect(x - 3, y1 - 8, 6, 20);
  }
}

function drawPond(ctx, time) {
  ctx.fillStyle = COLORS.pondDeep;
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.r + 6, POND.r * 0.78 + 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.pond;
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.r, POND.r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sunlight shimmer.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = POND.y - 22 + i * 18 + Math.sin(time * 0.001 + i) * 2;
    ctx.beginPath();
    ctx.arc(POND.x - 8, yy, 16 + i * 6, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Lily pads.
  ctx.fillStyle = '#3f9e4d';
  ctx.beginPath(); ctx.ellipse(POND.x - 26, POND.y + 18, 13, 8, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(POND.x + 24, POND.y - 12, 11, 7, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath(); ctx.arc(POND.x - 26, POND.y + 14, 4, 0, Math.PI * 2); ctx.fill();
  // Sign.
  ctx.fillStyle = COLORS.wood;
  roundRect(ctx, POND.x - 42, POND.y + POND.r * 0.78 + 12, 84, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POND · refill', POND.x, POND.y + POND.r * 0.78 + 28);
}

function drawFlowerBed(ctx, time) {
  for (const f of flowers) {
    const sway = Math.sin(time * 0.0012 + f.x) * 2;
    ctx.strokeStyle = '#3f9e4d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + sway, f.y - 10);
    ctx.stroke();
    ctx.fillStyle = f.color;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + sway + Math.cos(a) * 4, f.y - 12 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f7b500';
    ctx.beginPath();
    ctx.arc(f.x + sway, f.y - 12, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- beds and crops --------------------------------------------------------

function drawPlots(ctx, state, time) {
  state.plots.forEach((plot, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const c = plotCenter(col, row);
    const x = c.x - PLOT_W / 2;
    const y = c.y - PLOT_H / 2;

    if (!plot.tilled) {
      ctx.fillStyle = 'rgba(46,125,50,0.25)';
      roundRect(ctx, x, y, PLOT_W, PLOT_H, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }

    // Tilled soil: wet beds are dark and glossy, dry beds pale.
    ctx.fillStyle = plot.moisture > 0 ? COLORS.soilWet : COLORS.soilTilled;
    roundRect(ctx, x, y, PLOT_W, PLOT_H, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let f = 1; f < 4; f++) {
      const fy = y + (PLOT_H / 4) * f;
      ctx.moveTo(x + 8, fy);
      ctx.lineTo(x + PLOT_W - 8, fy);
    }
    ctx.stroke();
    if (plot.moisture > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      roundRect(ctx, x + 6, y + 6, PLOT_W - 12, 12, 6);
      ctx.fill();
    }

    if (plot.weed) drawWeed(ctx, c.x, c.y, time);
    if (plot.crop) drawCrop(ctx, plot, c.x, c.y, time);
    if (plot.pest) drawPest(ctx, c.x, c.y - 8, time);
  });
}

function drawWeed(ctx, x, y, time) {
  const sway = Math.sin(time * 0.002 + x) * 2;
  ctx.strokeStyle = '#2e7d32';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const dx of [-12, -4, 4, 12]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 18);
    ctx.quadraticCurveTo(x + dx + sway, y, x + dx * 1.4 + sway * 2, y - 22 - Math.abs(dx));
    ctx.stroke();
  }
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath();
  ctx.arc(x + sway, y - 24, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPest(ctx, x, y, time) {
  const wob = Math.sin(time * 0.01 + x) * 2;
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.ellipse(x + wob, y, 9, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d2b1f';
  ctx.beginPath();
  ctx.arc(x + wob + 7, y - 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2b1f';
  ctx.lineWidth = 1.5;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + wob, y - 6);
    ctx.lineTo(x + wob + s * 7, y - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + wob - 4 * s, y + 5);
    ctx.lineTo(x + wob - 9 * s, y + 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + wob + 8, y - 3, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrop(ctx, plot, x, y, time) {
  const crop = cropById(plot.crop.id);
  const stage = stageOf(plot);
  const bob = Math.sin(time * 0.0015 + x * 0.05) * 1.5;
  const baseY = y + 26;

  if (stage === 0) {
    // A seed just poked two leaves out.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x - 6, baseY - 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x + 6, baseY - 10); ctx.stroke();
    ctx.fillStyle = crop.seed;
    ctx.beginPath(); ctx.arc(x, baseY - 2, 3, 0, Math.PI * 2); ctx.fill();
    return;
  }

  if (stage === 1) {
    // A small sprout with three leaves.
    for (const dx of [-12, 0, 12]) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + dx * 0.4, baseY); ctx.lineTo(x + dx, baseY - 16); ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath(); ctx.ellipse(x + dx, baseY - 18, 6, 8, dx * 0.03, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }

  if (stage === 2) {
    // A bushy plant, not yet fruiting.
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-16, -8, 13], [14, -10, 14], [0, -20, 15], [-6, -2, 12], [8, -2, 12]]) {
      ctx.beginPath(); ctx.arc(x + dx, baseY + dy + bob * 0.3, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, baseY + 8); ctx.lineTo(x, baseY - 6); ctx.stroke();
    return;
  }

  // Stage 3: ripe, with the crop's own fruit on show.
  ctx.fillStyle = crop.leaf;
  for (const [dx, dy, r] of [[-18, -6, 14], [16, -8, 15], [0, -18, 16], [-8, 0, 13], [10, 0, 13]]) {
    ctx.beginPath(); ctx.arc(x + dx, baseY + dy + bob * 0.3, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = crop.fruit;
  if (crop.id === 'sunflower') {
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, baseY + 6); ctx.lineTo(x, baseY - 34); ctx.stroke();
    for (let p = 0; p < 10; p++) {
      const a = (p / 10) * Math.PI * 2 + bob * 0.02;
      ctx.fillStyle = '#f7b500';
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 13, baseY - 38 + Math.sin(a) * 13, 7, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath(); ctx.arc(x, baseY - 38, 10, 0, Math.PI * 2); ctx.fill();
  } else if (crop.id === 'pumpkin') {
    ctx.beginPath(); ctx.ellipse(x, baseY + 2, 24, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d96a00';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 8, baseY - 12); ctx.quadraticCurveTo(x - 8, baseY + 12, x - 8, baseY + 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 8, baseY - 12); ctx.quadraticCurveTo(x + 8, baseY + 12, x + 8, baseY + 14); ctx.stroke();
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, baseY - 12); ctx.quadraticCurveTo(x + 4, baseY - 22, x + 10, baseY - 22); ctx.stroke();
  } else if (crop.id === 'radish') {
    ctx.beginPath(); ctx.arc(x - 8, baseY + 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 9, baseY + 4, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 8, baseY - 4); ctx.lineTo(x - 12, baseY - 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 9, baseY - 2); ctx.lineTo(x + 13, baseY - 14); ctx.stroke();
  } else {
    for (const [dx, dy, r] of [[-12, -8, 7], [10, -12, 7], [0, -2, 7], [-2, -16, 6]]) {
      ctx.beginPath(); ctx.arc(x + dx, baseY + dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(x - 14, baseY - 11, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 8, baseY - 15, 2, 0, Math.PI * 2); ctx.fill();
  }
  // A soft glow says "ready to pick".
  ctx.strokeStyle = `rgba(247,181,0,${0.35 + 0.2 * Math.sin(time * 0.004)})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, baseY - 8, 34, 0, Math.PI * 2); ctx.stroke();
}

// ---- creatures ---------------------------------------------------------------

function drawBees(ctx, state, time) {
  for (const bee of state.bees) {
    const target = plotCenter(bee.to % COLS, Math.floor(bee.to / COLS));
    const angle = time * 0.002 + bee.from;
    const bx = target.x + Math.cos(angle) * 34;
    const by = target.y - 30 + Math.sin(angle * 1.7) * 10;
    ctx.fillStyle = '#f7b500';
    ctx.beginPath(); ctx.ellipse(bx, by, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3d2b1f';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx - 1, by - 4); ctx.lineTo(bx - 1, by + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 2, by - 4); ctx.lineTo(bx + 2, by + 4); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(bx - 1, by - 7, 4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawButterflies(ctx, time) {
  for (let i = 0; i < 2; i++) {
    const bx = 300 + i * 420 + Math.sin(time * 0.0004 + i * 2) * 90;
    const by = 90 + Math.cos(time * 0.0007 + i) * 22;
    const flap = Math.sin(time * 0.02 + i) * 0.7;
    ctx.fillStyle = i === 0 ? '#ff8fa3' : '#c084fc';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(bx + s * 5, by, 5, 7, s * flap * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- the gardener ------------------------------------------------------------

function drawGardener(ctx, state, time) {
  const g = state.gardener;
  const walking = state.walkAnim > 0.05;
  const bob = walking ? Math.sin(time * 0.02) * 2 : Math.sin(time * 0.002) * 1;
  const dir = state.facing || 1;
  const x = g.x;
  const y = g.y + bob * 0.4;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, g.y + 20, 16, 5, 0, 0, Math.PI * 2); ctx.fill();

  // Legs.
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const step = walking ? Math.sin(time * 0.02) * 5 : 0;
  ctx.beginPath(); ctx.moveTo(x - 4, y + 6); ctx.lineTo(x - 4 + step, y + 19); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4, y + 6); ctx.lineTo(x + 4 - step, y + 19); ctx.stroke();

  // Apron body.
  ctx.fillStyle = '#4d8fd1';
  roundRect(ctx, x - 11, y - 8, 22, 18, 7);
  ctx.fill();
  ctx.fillStyle = '#f7b500';
  ctx.fillRect(x - 11, y + 2, 22, 3);

  // Head + straw hat.
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(x, y - 16, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.ellipse(x, y - 22, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8a93d';
  ctx.beginPath(); ctx.arc(x, y - 23, 7, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#3d2b1f';
  ctx.beginPath(); ctx.arc(x + dir * 3, y - 17, 1.4, 0, Math.PI * 2); ctx.fill();

  // The held tool, drawn at the hand so the eye finds it at once.
  const hx = x + dir * 14;
  const hy = y - 2;
  if (g.tool === 'water') {
    ctx.fillStyle = '#7fc4e8';
    roundRect(ctx, hx - 2, hy - 8, 16, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#5aa8d0';
    ctx.fillRect(hx + 12, hy - 5, 8, 3);
    ctx.beginPath(); ctx.arc(hx - 4, hy - 8, 4, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#5fb8d9';
    for (let d = 0; d < 3; d++) {
      const dy = ((time * 0.05 + d * 9) % 26);
      ctx.beginPath(); ctx.arc(hx + 22, hy + 2 + dy, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  } else if (g.tool === 'hoe') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy - 12); ctx.lineTo(hx, hy + 8); ctx.stroke();
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(hx - 1, hy - 16, 10, 5);
  } else if (g.tool === 'seeds') {
    ctx.fillStyle = '#d9a05b';
    roundRect(ctx, hx - 6, hy - 8, 14, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(hx + 1, hy - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (g.tool === 'sickle') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy - 6); ctx.lineTo(hx + 2, hy + 8); ctx.stroke();
    ctx.strokeStyle = '#cfd6dd';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hx + 6, hy - 10, 7, -0.6, 1.8); ctx.stroke();
  } else {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy - 12); ctx.lineTo(hx, hy + 8); ctx.stroke();
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(hx + 4, hy - 12, 7, 9, 0.4, 0, Math.PI * 2); ctx.stroke();
  }
}

// ---- interface ---------------------------------------------------------------

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(255,248,230,0.94)';
  roundRect(ctx, 8, 8, VIEW_W - 16, 46, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('🪙 ' + state.coins, 24, 38);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText('Score ' + scoreOf(state), 150, 37);

  // Day and season, centred.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 19px system-ui, sans-serif';
  const label = state.over ? 'Season complete!' : `Day ${state.day} · ${seasonName(state.day)}`;
  ctx.fillText(label, VIEW_W / 2, 30);
  // Day timer: the sun arc drains as the day runs out.
  const frac = Math.max(0, Math.min(1, state.dayTimeLeft / DAY_SECONDS));
  ctx.fillStyle = '#e8d9a8';
  roundRect(ctx, VIEW_W / 2 - 130, 38, 260, 7, 4);
  ctx.fill();
  ctx.fillStyle = '#f7b500';
  roundRect(ctx, VIEW_W / 2 - 130, 38, 260 * frac, 7, 4);
  ctx.fill();

  ctx.textAlign = 'right';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText('M mute · P pause · N sleep', VIEW_W - 24, 37);
}

function drawToolbar(ctx, state) {
  const x = 14;
  const y0 = 128;
  TOOLS.forEach((tool, i) => {
    const y = y0 + i * 62;
    const active = state.gardener.tool === tool.id;
    ctx.fillStyle = active ? '#ffe9a8' : 'rgba(255,248,230,0.94)';
    roundRect(ctx, x, y, 52, 52, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#f7b500' : COLORS.panelEdge;
    ctx.lineWidth = active ? 3 : 2;
    ctx.stroke();
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(toolIcon(tool.id), x + 26, y + 35);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = COLORS.inkSoft;
    ctx.fillText(tool.key, x + 44, y + 14);
  });
  // The can's water, under the watering-can button.
  const canY = y0 + 2 * 62 + 56;
  ctx.fillStyle = 'rgba(255,248,230,0.94)';
  roundRect(ctx, x, canY, 52, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#5fb8d9';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`💧 ${state.gardener.can}/6`, x + 26, canY + 20);
}

function toolIcon(id) {
  return { hoe: '⛏️', seeds: '🌱', water: '🚿', sickle: '🌾', net: '🕸️' }[id] || '•';
}

function drawBottomBar(ctx, state, time) {
  const y = 652;
  ctx.fillStyle = 'rgba(255,248,230,0.94)';
  roundRect(ctx, 8, y, VIEW_W - 16, 60, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Seed pouch: every crop, its count, and what one more seed costs.
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText('SEED POUCH', 24, y + 16);
  CROPS.forEach((crop, i) => {
    const sx = 24 + i * 92;
    const selected = state.gardener.tool === 'seeds' && state.gardener.seedId === crop.id;
    const owned = state.seeds[crop.id] || 0;
    ctx.fillStyle = selected ? '#ffe9a8' : owned > 0 ? '#ffffff' : '#f0e6cc';
    roundRect(ctx, sx, y + 22, 84, 32, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f7b500' : COLORS.panelEdge;
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(sx + 14, y + 38, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`×${owned}`, sx + 26, y + 42);
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`🪙${crop.seedCost}`, sx + 52, y + 42);
    if (isStarCrop(crop.id, state.day)) {
      ctx.fillStyle = '#f7b500';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('★', sx + 72, y + 34);
    }
  });

  // Harvest basket: what the season has paid for so far.
  const bx = 600;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText('HARVEST', bx, y + 16);
  const harvested = CROPS.filter((c) => (state.basket[c.id] || 0) > 0);
  if (harvested.length === 0) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = COLORS.inkSoft;
    ctx.fillText('nothing yet — ripe crops glow gold', bx, y + 40);
  } else {
    harvested.forEach((crop, i) => {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(bx + i * 52 + 8, y + 38, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`×${state.basket[crop.id]}`, bx + i * 52 + 20, y + 42);
    });
  }

  // The season calendar: three seasons, five days each, today ringed.
  const cx = 950;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.fillText('SEASON CALENDAR', cx, y + 16);
  SEASONS.forEach((name, s) => {
    const sx = cx + s * 104;
    const active = seasonOf(state.day) === s;
    ctx.fillStyle = active ? '#ffe9a8' : 'transparent';
    roundRect(ctx, sx - 4, y + 22, 98, 32, 8);
    ctx.fill();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = active ? COLORS.ink : COLORS.inkSoft;
    ctx.fillText(name, sx + 6, y + 34);
    for (let d = 0; d < 5; d++) {
      const day = s * 5 + d + 1;
      const dx = sx + 10 + d * 17;
      const done = day < state.day;
      const today = day === state.day;
      ctx.fillStyle = done ? '#7cc24a' : '#e8d9a8';
      ctx.beginPath(); ctx.arc(dx, y + 46, today ? 6 : 5, 0, Math.PI * 2); ctx.fill();
      if (today) {
        ctx.strokeStyle = '#f7b500';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(dx, y + 46, 8, 0, Math.PI * 2); ctx.stroke();
      }
    }
  });
  // The season's star crop, named so the choice is visible.
  const star = cropById(starCropOf(state.day));
  ctx.fillStyle = '#f7b500';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`★ ${star.name} pays double`, VIEW_W - 24, y + 16);
  ctx.textAlign = 'left';
}

const SEASONS = ['Spring', 'Summer', 'Autumn'];

function drawToast(ctx, state) {
  if (!state.toast) return;
  const age = Date.now() - state.toast.at;
  if (age > 2600) { state.toast = null; return; }
  ctx.globalAlpha = age > 2000 ? 1 - (age - 2000) / 600 : 1;
  ctx.font = 'bold 16px system-ui, sans-serif';
  const w = ctx.measureText(state.toast.text).width + 32;
  ctx.fillStyle = 'rgba(61,43,31,0.88)';
  roundRect(ctx, (VIEW_W - w) / 2, 66, w, 34, 10);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.textAlign = 'center';
  ctx.fillText(state.toast.text, VIEW_W / 2, 89);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

// ---- screens -----------------------------------------------------------------

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(20,60,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,248,230,0.96)';
  roundRect(ctx, 280, 130, 720, 420, 20);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#2e7d32';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('Sunnypatch Garden', VIEW_W / 2, 205);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('A cozy season of planting, watering and harvesting', VIEW_W / 2, 240);

  ctx.fillStyle = COLORS.ink;
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    'Click a bed to walk there and use your tool · 1–5 switch tools',
    'Seeds grow on watered days — sunflowers call bees that help nearby crops',
    'Each season has a star crop that pays double · aphids and weeds need care',
    '15 days, 3 seasons — the richest garden wins the season',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 292 + i * 30));

  const pulse = 0.6 + 0.4 * Math.sin(time * 0.004);
  ctx.fillStyle = `rgba(46,125,50,${pulse})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to start', VIEW_W / 2, 470);
  ctx.textAlign = 'left';
}

function drawSeasonEnd(ctx, state) {
  ctx.fillStyle = 'rgba(20,60,20,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(255,248,230,0.97)';
  roundRect(ctx, 340, 120, 600, 440, 20);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#2e7d32';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('The season is done!', VIEW_W / 2, 185);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Autumn closes over Sunnypatch Garden', VIEW_W / 2, 214);

  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`Final score: ${scoreOf(state)}`, VIEW_W / 2, 272);
  ctx.font = '18px system-ui, sans-serif';
  const rows = [
    `Coins earned: ${state.coinsEarned}  ·  Coins kept: ${state.coins}`,
    `Crops harvested: ${state.harvests}  ·  Seeds planted: ${state.stats.planted}`,
    `Beds watered: ${state.stats.watered}  ·  Weeds pulled: ${state.stats.weedsPulled}  ·  Aphids shooed: ${state.stats.pestsShooed}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, 322 + i * 32));

  // The best crop of the run.
  const best = Object.entries(state.basket).sort((a, b) => b[1] - a[1])[0];
  if (best) {
    const crop = cropById(best[0]);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = COLORS.inkSoft;
    ctx.fillText(`Your best crop: ${crop.name} × ${best[1]}`, VIEW_W / 2, 436);
  }
  ctx.fillStyle = '#2e7d32';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to plant another season', VIEW_W / 2, 510);
  ctx.textAlign = 'left';
}

// ---- helper ------------------------------------------------------------------

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
