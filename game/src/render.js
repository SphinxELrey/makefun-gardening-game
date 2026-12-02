// Sunnypatch Garden — everything the eye sees, drawn on one canvas.
// One file, one job: the garden, the crops at every stage, the gardener
// with their tool in hand, and the tidy interface around the beds.
// All art is shapes and colours drawn in code; nothing is loaded.

import {
  VIEW_W, VIEW_H, COLS, ROWS, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y,
  GARDEN_X, GARDEN_Y, CROPS, TOOLS, POND, DAY_SECONDS, CAN_CAPACITY,
  SEASON_GOAL_COINS, MARKET, MARKET_DAYS, FERTILIZER_COST, CAN_UPGRADE_COST,
} from './config.js';
import { cropById, plotCenter, stageOf, isStarCrop, seasonName, scoreOf, seasonOf, starCropOf, companionOf, hasCompanion, goalMet, isMarketDay, nearMarket, firstAphidDay, marketBasketValue, canCapacityOf } from './garden.js';
import { makeRng } from './random.js';
import {
  V7, shade, mix, alpha, CROP_LOOK, TREE_LOOK, SEASON_LOOK,
  FLOWER_COLORS, BUTTERFLY_COLORS, CONFETTI_COLORS, BUNTING_COLORS, font,
} from './palette.js';
import {
  assetsAvailable, drawGroundPhoto, drawSoilPhoto, drawCropPhoto,
  drawTreePhoto, drawPondPhoto, drawGardenerPhoto,
} from './assets.js';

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
  // A wildflower bed down the left edge, by the pond.
  for (let i = 0; i < 14; i++) {
    list.push({ x: 20 + rng.next() * 170, y: 420 + rng.next() * 180, color: rng.pick(FLOWER_COLORS) });
  }
  // And a matching bed down the right edge, so both sides of the garden bloom.
  for (let i = 0; i < 10; i++) {
    list.push({ x: 1100 + rng.next() * 160, y: 420 + rng.next() * 180, color: rng.pick(FLOWER_COLORS) });
  }
  return list;
})();

// Corner flower clusters for the empty grass: top-left, top-right and
// bottom-right, so no corner of the garden sits bare.
const cornerFlowers = (() => {
  const rng = makeRng(4242);
  const list = [];
  const spots = [
    { x: 30, y: 66, w: 150, h: 52 },
    { x: 1090, y: 66, w: 160, h: 52 },
    { x: 1100, y: 592, w: 150, h: 50 },
  ];
  for (const s of spots) {
    for (let i = 0; i < 7; i++) {
      list.push({
        x: s.x + rng.next() * s.w, y: s.y + rng.next() * s.h,
        color: rng.pick([...FLOWER_COLORS, V7.red]),
        big: rng.chance(0.3),
      });
    }
  }
  return list;
})();

// Grass tufts, clover and pebbles scattered over the open lawn, fixed by
// seed so the ground reads as a meadow instead of a flat green sheet.
const lawnBits = (() => {
  const rng = makeRng(5150);
  const tufts = [];
  const clovers = [];
  const pebbles = [];
  for (let i = 0; i < 70; i++) {
    tufts.push({ x: 16 + rng.next() * (VIEW_W - 32), y: 62 + rng.next() * (VIEW_H - 140), lean: rng.next() * 6 - 3, tall: 5 + rng.next() * 5 });
  }
  for (let i = 0; i < 14; i++) {
    clovers.push({ x: 30 + rng.next() * (VIEW_W - 60), y: 70 + rng.next() * (VIEW_H - 160) });
  }
  for (let i = 0; i < 22; i++) {
    pebbles.push({ x: 20 + rng.next() * (VIEW_W - 40), y: 66 + rng.next() * (VIEW_H - 150), r: 2 + rng.next() * 3.5 });
  }
  return { tufts, clovers, pebbles };
})();

// Flat stepping stones along the sandy path, so the walk reads as a path
// and not just a pale rectangle.
const pathStones = (() => {
  const rng = makeRng(808);
  const list = [];
  for (let i = 0; i < 9; i++) {
    list.push({ x: 260 + i * 92 + rng.next() * 20, y: 618 + rng.next() * 10, rx: 26 + rng.next() * 8, ry: 9 + rng.next() * 3 });
  }
  for (let i = 0; i < 5; i++) {
    list.push({ x: 1058 + rng.next() * 14, y: 170 + i * 84 + rng.next() * 16, rx: 22 + rng.next() * 6, ry: 9 + rng.next() * 3 });
  }
  return list;
})();

// Mushrooms by the pond and the fence, for a little woodland corner.
const mushrooms = [
  { x: 196, y: 396, s: 1 },
  { x: 214, y: 410, s: 0.7 },
  { x: 1088, y: 588, s: 0.9 },
];

// Clouds drifting over the top of the garden, with soft shadows on the
// grass below so the sky feels present even in a top-down view. Each cloud
// has its own shape — a tall cumulus, a wide flat stratus, a thin wisp —
// so the sky is not four copies of the same puff.
const clouds = [
  { x: 180, y: 78, s: 1, speed: 0.006, kind: 'puff' },
  { x: 620, y: 66, s: 1.3, speed: 0.004, kind: 'flat' },
  { x: 1020, y: 84, s: 0.9, speed: 0.007, kind: 'wispy' },
  { x: 420, y: 96, s: 0.7, speed: 0.005, kind: 'puff' },
];

// Corner fruit trees, drawn in detail — clustered leaf puffs with light
// and shade, a barked trunk, and fruit or blossom that follows the season.
// Two big ones frame the top corners; a small one sits bottom-right.
const trees = [
  { x: 130, groundY: 208, s: 1, kind: 'apple' },
  { x: 1150, groundY: 208, s: 1, kind: 'cherry' },
  { x: 1180, groundY: 640, s: 0.55, kind: 'apple' },
];

// Canopy colours live in palette.js (TREE_LOOK): cream blossom in
// spring, deep green with red fruit in summer, warm soil-brown in
// autumn — all nine-colour palette, no free-picked hues.

// Things falling through the air, different each season: pink petals in
// spring, golden pollen in summer, tumbling leaves in autumn.
const seasonBits = (() => {
  const rng = makeRng(31337);
  const list = [];
  for (let i = 0; i < 14; i++) {
    list.push({
      x: rng.next() * VIEW_W, off: rng.next() * VIEW_H,
      speed: 12 + rng.next() * 18, sway: 14 + rng.next() * 22,
      size: 3 + rng.next() * 3.5, phase: rng.next() * Math.PI * 2,
    });
  }
  return list;
})();

// Soil texture per bed: clods and crumbs, fixed by seed so every bed has
// its own grain instead of one flat brown.
const soilDots = (() => {
  const rng = makeRng(909);
  const perPlot = [];
  for (let i = 0; i < 24; i++) {
    const dots = [];
    for (let j = 0; j < 9; j++) {
      dots.push({
        dx: -44 + rng.next() * 88, dy: -32 + rng.next() * 64,
        r: 1.5 + rng.next() * 2.4, dark: rng.chance(0.55),
      });
    }
    perPlot.push(dots);
  }
  return perPlot;
})();

// Confetti for the season-end screen, fixed by seed.
const confetti = (() => {
  const rng = makeRng(2026);
  const list = [];
  for (let i = 0; i < 26; i++) {
    list.push({
      x: rng.next() * VIEW_W, off: rng.next() * VIEW_H,
      speed: 18 + rng.next() * 26, size: 4 + rng.next() * 4,
      color: rng.pick(CONFETTI_COLORS),
      spin: rng.next() * Math.PI,
    });
  }
  return list;
})();

// Offscreen sprite cache: a static picture (a cloud, a tree, a plant) is
// drawn once into a small canvas and blitted per frame, so a garden full
// of detailed art costs one drawImage each instead of hundreds of little
// paths. In Node (no document) this stays off and everything draws
// directly, so the logic tests keep working.
const spriteCache = new Map();
function sprite(key, w, h, draw) {
  if (typeof document === 'undefined') return null;
  let c = spriteCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'));
    spriteCache.set(key, c);
  }
  return c;
}

export function drawGame(ctx, state, time) {
  drawGrass(ctx, state);
  drawClouds(ctx, time);
  drawTrees(ctx, state, time);
  drawFence(ctx);
  drawPond(ctx, state, time);
  drawDragonfly(ctx, time);
  drawFlowerBed(ctx, state, time);
  drawPlots(ctx, state, time);
  drawBees(ctx, state, time);
  drawButterflies(ctx, time);
  drawSeasonBits(ctx, state, time);
  drawGardener(ctx, state, time);
  drawMarketStall(ctx, state, time);
  drawForeground(ctx, time);
  drawRain(ctx, state, time);
  drawPopups(ctx, state);
  drawTopBar(ctx, state, time);
  drawMarketBanner(ctx, state, time);
  drawToolbar(ctx, state);
  drawBottomBar(ctx, state, time);
  drawCompanionHint(ctx, state);
  drawToast(ctx, state);
  if (!state.started) drawTitle(ctx, state, time);
  if (state.over) drawSeasonEnd(ctx, state, time);
  // Paper over everything, very faint: the whole picture is a page from
  // a storybook, not a screen.
  drawGrain(ctx);
  drawVignette(ctx);
}

// ---- paper and depth ------------------------------------------------------

// Paper grain: a faint tile of ink and cream speckles, baked once and
// blitted over the whole picture. Deliberately faint — it should kill
// the plastic flatness, never read as dirt. Skipped in photo mode: the
// real grass and soil already carry their own texture.
function drawGrain(ctx) {
  if (assetsAvailable()) return;
  const tile = sprite('paper-grain', 256, 256, (cc) => {
    const rng = makeRng(424242);
    for (let i = 0; i < 90; i++) {
      cc.fillStyle = rng.chance(0.5) ? alpha(V7.ink, 0.05) : alpha(V7.cream, 0.09);
      cc.beginPath();
      cc.arc(rng.next() * 256, rng.next() * 256, 0.6 + rng.next() * 1.4, 0, Math.PI * 2);
      cc.fill();
    }
  });
  if (!tile) return;
  for (let y = 0; y < VIEW_H; y += 256) {
    for (let x = 0; x < VIEW_W; x += 256) ctx.drawImage(tile, x, y);
  }
}

// A soft neutral vignette: the picture is brightest in the middle
// and darkens a little toward the edges, so the garden sits in the
// frame. Skipped where the canvas has no gradients (the Node logic
// tests use a stub context).
function drawVignette(ctx) {
  if (typeof ctx.createRadialGradient !== 'function') return;
  const g = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, Math.min(VIEW_W, VIEW_H) * 0.42,
    VIEW_W / 2, VIEW_H / 2, Math.max(VIEW_W, VIEW_H) * 0.72,
  );
  if (!g || typeof g.addColorStop !== 'function') return;
  g.addColorStop(0, 'rgba(20,16,8,0)');
  g.addColorStop(1, 'rgba(20,16,8,0.20)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Foreground grass: a few big soft blades along the left and right
// edges and the bottom corners, in front of the world but under the
// interface — the garden has a near layer as well as a far one.
const foregroundBlades = (() => {
  const rng = makeRng(112233);
  const list = [];
  const spots = [
    { x: 4, y: 470, n: 3 }, { x: 8, y: 560, n: 3 },
    { x: 1276, y: 470, n: 3 }, { x: 1272, y: 560, n: 3 },
    { x: 40, y: 640, n: 2 }, { x: 1240, y: 640, n: 2 },
  ];
  for (const s of spots) {
    for (let i = 0; i < s.n; i++) {
      list.push({
        x: s.x + (rng.next() - 0.5) * 26, y: s.y + (rng.next() - 0.5) * 14,
        lean: (rng.next() - 0.5) * 22, tall: 26 + rng.next() * 22,
        wide: 3 + rng.next() * 2, dark: rng.chance(0.5),
      });
    }
  }
  return list;
})();

function drawForeground(ctx, time) {
  const sway = Math.sin(time * 0.0009) * 3;
  ctx.lineCap = 'round';
  for (const b of foregroundBlades) {
    ctx.strokeStyle = alpha(b.dark ? V7.deepLeaf : V7.sage, 0.55);
    ctx.lineWidth = b.wide;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.quadraticCurveTo(b.x + b.lean * 0.4 + sway, b.y - b.tall * 0.6, b.x + b.lean + sway, b.y - b.tall);
    ctx.stroke();
  }
}

// ---- the ground ------------------------------------------------------------

function drawGrass(ctx, state) {
  // The lawn: real grass in photo mode, one sage lawn in code mode —
  // with a faint warm veil on top either way, so the season still
  // reads at a glance (spring paper light, summer gold, autumn amber).
  const photo = drawGroundPhoto(ctx, VIEW_W, VIEW_H);
  if (!photo) {
    ctx.fillStyle = V7.sage;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = alpha(V7.deepLeaf, 0.14);
    const s = 64;
    for (let y = 0; y < VIEW_H / s; y++) {
      for (let x = 0; x < VIEW_W / s; x++) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * s, y * s, s, s);
      }
    }
  }
  for (const d of speckles) {
    ctx.fillStyle = d.light ? alpha(V7.cream, 0.28) : alpha(V7.deepLeaf, 0.25);
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass tufts: three blades each, so the lawn has texture up close.
  ctx.strokeStyle = alpha(V7.deepLeaf, 0.45);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const t of lawnBits.tufts) {
    for (const dx of [-3, 0, 3]) {
      ctx.beginPath();
      ctx.moveTo(t.x + dx, t.y);
      ctx.lineTo(t.x + dx + t.lean * 0.4, t.y - t.tall - Math.abs(dx) * 0.5);
      ctx.stroke();
    }
  }
  // Clover patches: three little hearts of green.
  ctx.fillStyle = alpha(V7.deepLeaf, 0.5);
  for (const c of lawnBits.clovers) {
    for (const [dx, dy] of [[-4, -3], [4, -3], [0, 4]]) {
      ctx.beginPath();
      ctx.arc(c.x + dx, c.y + dy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Pebbles half-buried in the lawn.
  for (const p of lawnBits.pebbles) {
    ctx.fillStyle = alpha(V7.wood, 0.55);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alpha(V7.cream, 0.5);
    ctx.beginPath();
    ctx.ellipse(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.45, p.r * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The season's light, washed over the grass.
  ctx.fillStyle = SEASON_LOOK[seasonOf(state.day)].glow;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sandy paths the gardener walks on — warm cream, a step toward soil.
  ctx.fillStyle = mix(V7.cream, V7.soil, 0.28);
  roundRect(ctx, GARDEN_X - 18, GARDEN_Y - 18, COLS * PLOT_W + (COLS - 1) * PLOT_GAP_X + 36, ROWS * PLOT_H + (ROWS - 1) * PLOT_GAP_Y + 96, 18);
  ctx.fill();
  // Flat stepping stones set into the path.
  for (const s of pathStones) {
    ctx.fillStyle = alpha(V7.wood, 0.5);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = alpha(V7.cream, 0.45);
    ctx.beginPath();
    ctx.ellipse(s.x - s.rx * 0.2, s.y - s.ry * 0.35, s.rx * 0.5, s.ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mushrooms by the pond and the fence.
  for (const m of mushrooms) {
    ctx.fillStyle = V7.cream;
    ctx.fillRect(m.x - 2 * m.s, m.y - 6 * m.s, 4 * m.s, 8 * m.s);
    ctx.fillStyle = V7.red;
    ctx.beginPath();
    ctx.arc(m.x, m.y - 6 * m.s, 7 * m.s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = V7.cream;
    ctx.beginPath(); ctx.arc(m.x - 3 * m.s, m.y - 9 * m.s, 1.4 * m.s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(m.x + 2.5 * m.s, m.y - 11 * m.s, 1.2 * m.s, 0, Math.PI * 2); ctx.fill();
  }
}

// A four-point sparkle star, for ripe crops, pollen and pond glints.
function sparkle(ctx, x, y, r, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = mix(V7.sun, V7.cream, 0.55);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.22, y - r * 0.22, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.22, y + r * 0.22, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.22, y + r * 0.22, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.22, y - r * 0.22, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Clouds drift slowly over the top of the garden; each one throws a soft
// shadow on the grass below, so the sky is felt and not just implied.
// Every cloud is built in layers — a grey-blue belly underneath, plump
// white puffs in the middle, bright lit tops on the sun side — so it has
// volume instead of reading as a flat white blob. The shape is baked once
// per kind into a sprite; only the drift and the shadow are live.
function drawClouds(ctx, time) {
  const dims = {
    puff: [150, 70, 75, 35],
    flat: [220, 60, 110, 30],
    wispy: [200, 50, 100, 25],
  };
  for (const c of clouds) {
    const span = VIEW_W + 320;
    const cx = (((c.x + time * c.speed) % span) + span) % span - 160;
    const s = c.s;
    // Shadow first, on the grass — it drifts with the cloud.
    ctx.fillStyle = c.kind === 'wispy' ? alpha(V7.deepLeaf, 0.05) : alpha(V7.deepLeaf, 0.09);
    ctx.beginPath();
    ctx.ellipse(cx + 30, 330, 95 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const [w, h, ax, ay] = dims[c.kind];
    // Baked at this cloud's own scale, so the blit is 1:1 at whole pixels
    // — scaled or fractional blits cost real frame rate in software rendering.
    const sw = Math.round(w * s);
    const sh = Math.round(h * s);
    const spr = sprite(`cloud-${c.kind}-${s}`, sw, sh, (cc) => drawCloudShape(cc, c.kind, Math.round(ax * s), Math.round(ay * s), s));
    if (spr) ctx.drawImage(spr, Math.round(cx - ax * s), Math.round(c.y - ay * s));
    else drawCloudShape(ctx, c.kind, cx, c.y, s);
  }
}

// One cloud shape, centred at (cx, cy) — the same drawing bakes the
// sprite and draws directly where there is no document. Paper-cut
// clouds: cream bodies, a cool sage belly underneath, a warm sunlit
// crown on the upper-left side where the afternoon sun hits.
function drawCloudShape(ctx, kind, cx, cy, s) {
  // One puff of cloud: an ellipse, centred where asked.
  const puff = (x, y, rx, ry, color) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  };
  const belly = alpha(V7.deepLeaf, 0.22);
  if (kind === 'wispy') {
    // A thin wisp: three pale streaks, no belly, barely there.
    ctx.globalAlpha = 0.55;
    puff(cx - 34 * s, cy - 4 * s, 42 * s, 5 * s, V7.cream);
    puff(cx + 12 * s, cy, 48 * s, 5 * s, V7.cream);
    puff(cx - 6 * s, cy + 6 * s, 36 * s, 4 * s, alpha(V7.sage, 0.9));
    ctx.globalAlpha = 1;
    return;
  }
  if (kind === 'flat') {
    // A wide flat stratus: long and low, sunlit on top, sage below.
    puff(cx, cy + 9 * s, 52 * s, 8 * s, belly);
    puff(cx - 42 * s, cy + 3 * s, 42 * s, 10 * s, alpha(V7.cream, 0.9));
    puff(cx, cy, 54 * s, 12 * s, alpha(V7.cream, 0.92));
    puff(cx + 42 * s, cy + 3 * s, 42 * s, 10 * s, alpha(V7.cream, 0.9));
    puff(cx - 16 * s, cy - 7 * s, 30 * s, 9 * s, alpha(V7.cream, 0.95));
    puff(cx + 20 * s, cy - 5 * s, 26 * s, 8 * s, alpha(V7.cream, 0.95));
    puff(cx - 22 * s, cy - 9 * s, 16 * s, 5 * s, V7.cream);
    return;
  }
  // A tall cumulus: stacked puffs, belly sage, crown bright.
  puff(cx - 20 * s, cy + 11 * s, 26 * s, 11 * s, belly);
  puff(cx + 16 * s, cy + 11 * s, 28 * s, 11 * s, belly);
  puff(cx, cy + 12 * s, 32 * s, 10 * s, belly);
  puff(cx - 28 * s, cy + 2 * s, 24 * s, 13 * s, alpha(V7.cream, 0.92));
  puff(cx, cy - 4 * s, 30 * s, 16 * s, alpha(V7.cream, 0.95));
  puff(cx + 28 * s, cy + 2 * s, 24 * s, 13 * s, alpha(V7.cream, 0.92));
  puff(cx - 10 * s, cy - 15 * s, 20 * s, 12 * s, alpha(V7.cream, 0.95));
  puff(cx + 14 * s, cy - 11 * s, 18 * s, 11 * s, alpha(V7.cream, 0.95));
  // The sunlit crown: small warm puffs on the upper-left edge.
  puff(cx - 14 * s, cy - 18 * s, 12 * s, 6 * s, alpha(V7.sun, 0.55));
  puff(cx + 6 * s, cy - 20 * s, 10 * s, 5 * s, alpha(V7.sun, 0.45));
  // A soft sage rim under the belly, so the cloud sits in the sky.
  ctx.strokeStyle = alpha(V7.deepLeaf, 0.3);
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10 * s, 46 * s, 9 * s, 0, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

// Corner fruit trees: a barked trunk, branches, and a canopy built from
// clustered puffs — each puff shaded dark underneath and lit on top —
// with fruit or blossom that follows the season.
function drawTrees(ctx, state, time) {
  const season = seasonOf(state.day);
  for (const t of trees) drawTree(ctx, t, season, time);
}

function drawTree(ctx, t, season, time) {
  const s = t.s;
  const sway = Math.sin(time * 0.0008 + t.x * 0.05) * 1.6 * s;
  // A soft shadow grounds the tree on the lawn, cast to the lower right
  // where the afternoon sun puts it.
  ctx.fillStyle = alpha(V7.ink, 0.15);
  ctx.beginPath(); ctx.ellipse(t.x + 4 * s, t.groundY + 5, 36 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  // The photo canopy in the season's tint, with a short trunk below it.
  // If the photos are not loaded, the code-drawn tree below is used.
  if (drawTreePhoto(ctx, t.kind, season, t.x + sway, t.groundY, s)) return;
  // The tree itself is baked once per kind, season and size; per frame it
  // is one 1:1 blit at whole pixels, swaying a pixel or two.
  const sw = Math.round(170 * s);
  const sh = Math.round(150 * s);
  const spr = sprite(`tree-${t.kind}-${season}-${s}`, sw, sh, (cc) => drawTreeShape(cc, Math.round(85 * s), Math.round(140 * s), s, t.kind, season));
  if (spr) ctx.drawImage(spr, Math.round(t.x - 85 * s + sway), Math.round(t.groundY - 140 * s));
  else drawTreeShape(ctx, t.x + sway, t.groundY, s, t.kind, season);
}

// One tree, trunk base at (tx, groundY) — the same drawing bakes the
// sprite and draws directly where there is no document.
function drawTreeShape(ctx, tx, groundY, s, kind, season) {
  const topY = groundY - 62 * s;
  // The trunk: tapered, with bark strokes and a lit stripe on the sun side.
  ctx.fillStyle = V7.wood;
  ctx.beginPath();
  ctx.moveTo(tx - 8 * s, groundY);
  ctx.lineTo(tx - 4.5 * s, topY);
  ctx.lineTo(tx + 4.5 * s, topY);
  ctx.lineTo(tx + 8 * s, groundY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = alpha(V7.ink, 0.5);
  ctx.lineWidth = 1.4 * s;
  ctx.lineCap = 'round';
  for (const [dx, dy0, dy1] of [[-3, 0, -52], [1, -6, -58], [4, 0, -46]]) {
    ctx.beginPath();
    ctx.moveTo(tx + dx * s, groundY + dy0 * s);
    ctx.lineTo(tx + (dx + 1) * s, groundY + dy1 * s);
    ctx.stroke();
  }
  ctx.strokeStyle = alpha(V7.sun, 0.55);
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(tx - 5 * s, groundY - 4 * s);
  ctx.lineTo(tx - 3 * s, topY + 6 * s);
  ctx.stroke();
  // Two branches reaching up into the canopy.
  ctx.strokeStyle = V7.wood;
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(tx - 2 * s, topY + 12 * s);
  ctx.quadraticCurveTo(tx - 22 * s, topY - 6 * s, tx - 34 * s, topY - 18 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tx + 2 * s, topY + 12 * s);
  ctx.quadraticCurveTo(tx + 22 * s, topY - 8 * s, tx + 34 * s, topY - 20 * s);
  ctx.stroke();
  // The canopy: six clustered puffs, each dark underneath and lit on top.
  const pal = TREE_LOOK[season];
  const puffs = [[-30, -16, 26], [0, -34, 30], [30, -16, 26], [-16, 2, 24], [16, 2, 24], [0, -12, 28]];
  for (const [dx, dy, r] of puffs) {
    const px = tx + dx * s;
    const py = topY + dy * s;
    ctx.fillStyle = pal.dark;
    ctx.beginPath(); ctx.arc(px + 2 * s, py + 5 * s, r * 0.92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.base;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    // The lit top is a soft touch, not a white cap — the base colour
    // stays in charge, so the canopy reads as leaves, not cloud.
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = pal.light;
    ctx.beginPath(); ctx.arc(px - r * 0.25, py - r * 0.3, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // A few darker leaf dots on the puff edges, for texture.
  ctx.fillStyle = pal.dark;
  ctx.globalAlpha = 0.5;
  for (const [dx, dy] of [[-38, -28], [36, -30], [-8, -58], [20, -44], [-28, 8], [30, 6]]) {
    ctx.beginPath(); ctx.arc(tx + dx * s, topY + dy * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Fruit or blossom, tucked into the canopy — it follows the season.
  const spots = [[-24, -26], [6, -40], [26, -20], [-8, -10], [18, -36], [-32, -8]];
  if (season === 0) {
    // Spring: tiny five-petal blossoms, cream with a sunny heart.
    for (const [dx, dy] of spots) {
      const bx = tx + dx * s;
      const by = topY + dy * s;
      ctx.fillStyle = V7.cream;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(bx + Math.cos(a) * 2.6 * s, by + Math.sin(a) * 2.6 * s, 1.8 * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = V7.sun;
      ctx.beginPath(); ctx.arc(bx, by, 1.8 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'cherry') {
    // Cherries hang in pairs on a shared stem.
    ctx.strokeStyle = V7.deepLeaf;
    ctx.lineWidth = 1.2 * s;
    for (const [dx, dy] of [[-24, -26], [6, -40], [26, -20], [-8, -10], [18, -36]]) {
      const bx = tx + dx * s;
      const by = topY + dy * s;
      const red = season === 2 ? shade(V7.red, 0.85) : V7.red;
      ctx.beginPath(); ctx.moveTo(bx, by - 3 * s); ctx.lineTo(bx - 3 * s, by + 2 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by - 3 * s); ctx.lineTo(bx + 3 * s, by + 2 * s); ctx.stroke();
      ctx.fillStyle = red;
      ctx.beginPath(); ctx.arc(bx - 3 * s, by + 3 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(bx + 3 * s, by + 3 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = alpha(V7.cream, 0.8);
      ctx.beginPath(); ctx.arc(bx - 4 * s, by + 2 * s, 0.9 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(bx + 2 * s, by + 2 * s, 0.9 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Apples: round, shaded, with a white specular dot and a stem.
    // Golden in summer, red in autumn.
    for (const [dx, dy] of spots) {
      const ax = tx + dx * s;
      const ay = topY + dy * s;
      const col = season === 2 ? V7.red : V7.sun;
      roundFruit(ctx, ax, ay, 3.8 * s, col, shade(col, 0.6));
      ctx.strokeStyle = V7.ink;
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath(); ctx.moveTo(ax, ay - 3.8 * s); ctx.lineTo(ax + 1 * s, ay - 6 * s); ctx.stroke();
    }
  }
}

// The season's falling things: petals in spring, pollen in summer, leaves
// in autumn — the air above the garden is never empty.
function drawSeasonBits(ctx, state, time) {
  const season = seasonOf(state.day);
  for (const b of seasonBits) {
    const y = ((b.off + time * b.speed * 0.06) % (VIEW_H + 40)) - 20;
    const x = b.x + Math.sin(time * 0.001 + b.phase) * b.sway;
    if (season === 0) {
      // Cream petals, turning slowly as they fall.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(time * 0.0015 + b.phase) * 0.9);
      ctx.fillStyle = alpha(V7.cream, 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, b.size, b.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (season === 1) {
      // Golden pollen motes, pulsing as they drift.
      const a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 0.004 + b.phase));
      sparkle(ctx, x, y, b.size, a);
    } else {
      // Warm soil-brown leaves tumbling down.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.0012 + b.phase);
      ctx.fillStyle = alpha(V7.soil, 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, b.size + 1, b.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = alpha(V7.wood, 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-b.size, 0); ctx.lineTo(b.size, 0); ctx.stroke();
      ctx.restore();
    }
  }
}

function drawFence(ctx) {
  const x0 = GARDEN_X - 30;
  const y0 = GARDEN_Y - 30;
  const x1 = GARDEN_X + COLS * PLOT_W + (COLS - 1) * PLOT_GAP_X + 30;
  const y1 = GARDEN_Y + ROWS * PLOT_H + (ROWS - 1) * PLOT_GAP_Y + 30;
  // A soft shadow to the lower right, so the fence stands on the lawn.
  ctx.strokeStyle = alpha(V7.ink, 0.12);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0 + 3, y0 + 4); ctx.lineTo(x1 + 3, y0 + 4); ctx.lineTo(x1 + 3, y1 + 4); ctx.lineTo(x0 + 3, y1 + 4); ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = V7.wood;
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = V7.wood;
  for (let x = x0; x <= x1; x += 90) {
    ctx.fillRect(x - 3, y0 - 12, 6, 20);
    ctx.fillRect(x - 3, y1 - 8, 6, 20);
    // Rounded caps on the posts.
    ctx.beginPath(); ctx.arc(x, y0 - 12, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y1 - 8, 4, 0, Math.PI * 2); ctx.fill();
  }
  // A vine climbs the top-left corner of the fence, with tiny red blooms.
  ctx.strokeStyle = V7.deepLeaf;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0 + 8, y0 + 34);
  ctx.quadraticCurveTo(x0 + 26, y0 + 12, x0 + 52, y0 + 6);
  ctx.stroke();
  ctx.fillStyle = V7.deepLeaf;
  for (const [vx, vy] of [[x0 + 16, y0 + 24], [x0 + 34, y0 + 12], [x0 + 48, y0 + 8]]) {
    ctx.beginPath(); ctx.ellipse(vx, vy, 5, 3, 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = V7.red;
  for (const [fx, fy] of [[x0 + 22, y0 + 18], [x0 + 44, y0 + 8]]) {
    ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // And a second vine on the bottom-right corner.
  ctx.strokeStyle = V7.deepLeaf;
  ctx.beginPath();
  ctx.moveTo(x1 - 8, y1 - 34);
  ctx.quadraticCurveTo(x1 - 26, y1 - 12, x1 - 52, y1 - 6);
  ctx.stroke();
  ctx.fillStyle = V7.red;
  ctx.beginPath(); ctx.arc(x1 - 24, y1 - 18, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x1 - 44, y1 - 8, 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawPond(ctx, state, time) {
  // The water: the rock-rimmed photo pond in photo mode (it already
  // carries its own lily pads and reeds), the code-drawn pond below.
  if (!drawPondPhoto(ctx, POND.x, POND.y, POND.r + 6, POND.r * 0.78 + 6)) {
  ctx.fillStyle = shade(V7.pond, 0.72);
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.r + 6, POND.r * 0.78 + 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = V7.pond;
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.r, POND.r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  // A soft brown rim, so the water sits in the grass like a drawn pond.
  ctx.strokeStyle = alpha(V7.ink, 0.3);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(POND.x, POND.y, POND.r, POND.r * 0.78, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Sunlight shimmer.
  ctx.strokeStyle = alpha(V7.cream, 0.6);
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const yy = POND.y - 22 + i * 18 + Math.sin(time * 0.001 + i) * 2;
    ctx.beginPath();
    ctx.arc(POND.x - 8, yy, 16 + i * 6, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Lily pads.
  ctx.fillStyle = V7.deepLeaf;
  ctx.beginPath(); ctx.ellipse(POND.x - 26, POND.y + 18, 13, 8, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(POND.x + 24, POND.y - 12, 11, 7, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = V7.red;
  ctx.beginPath(); ctx.arc(POND.x - 26, POND.y + 14, 4, 0, Math.PI * 2); ctx.fill();
  // Reeds and cattails at the pond's edge.
  ctx.strokeStyle = V7.deepLeaf;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [rx, ry, h] of [[-52, -18, 26], [-44, -26, 32], [48, 22, 24]]) {
    ctx.beginPath();
    ctx.moveTo(POND.x + rx, POND.y + ry + 10);
    ctx.lineTo(POND.x + rx + 3, POND.y + ry - h);
    ctx.stroke();
  }
  ctx.fillStyle = V7.wood;
  ctx.beginPath(); ctx.ellipse(POND.x - 41, POND.y - 52, 4, 9, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(POND.x + 51, POND.y + 0, 3.5, 8, -0.1, 0, Math.PI * 2); ctx.fill();
  }
  // A koi circling the pond, a flash of red under the water.
  const koiA = time * 0.0006;
  const kx = POND.x + Math.cos(koiA) * 30;
  const ky = POND.y + Math.sin(koiA) * 20;
  ctx.fillStyle = alpha(V7.red, 0.85);
  ctx.beginPath(); ctx.ellipse(kx, ky, 9, 5, koiA + Math.PI / 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(kx - Math.cos(koiA) * 10, ky - Math.sin(koiA) * 10, 5, 3.5, koiA + Math.PI / 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = alpha(V7.cream, 0.8);
  ctx.beginPath(); ctx.arc(kx + 3, ky - 1, 1.6, 0, Math.PI * 2); ctx.fill();
  // Sun glints: twinkling sparkles on the water.
  sparkle(ctx, POND.x + 18, POND.y - 26, 5, 0.4 + 0.35 * Math.sin(time * 0.003));
  sparkle(ctx, POND.x - 34, POND.y + 4, 4, 0.4 + 0.35 * Math.sin(time * 0.003 + 2));
  sparkle(ctx, POND.x + 6, POND.y + 26, 4.5, 0.4 + 0.35 * Math.sin(time * 0.003 + 4));
  // Ripples that widen and fade, so the water never sits still.
  ctx.strokeStyle = alpha(V7.cream, 0.45);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) {
    const phase = (time * 0.0004 + i * 0.5) % 1;
    const rr = 12 + phase * (POND.r - 12);
    ctx.globalAlpha = 0.4 * (1 - phase);
    ctx.beginPath();
    ctx.ellipse(POND.x, POND.y, rr, rr * 0.78, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Sign.
  ctx.fillStyle = V7.wood;
  roundRect(ctx, POND.x - 48, POND.y + POND.r * 0.78 + 12, 96, 26, 6);
  ctx.fill();
  ctx.fillStyle = V7.cream;
  ctx.font = font(14, 700);
  ctx.textAlign = 'center';
  ctx.fillText('POND · refill', POND.x, POND.y + POND.r * 0.78 + 29);
  // When the can is empty the pond calls for attention: a slow gold
  // pulse around the water and a droplet overhead, so the player sees
  // where the refill is instead of guessing.
  if (state.started && !state.over && state.gardener.can <= 0) {
    const pulse = 0.35 + 0.3 * Math.sin(time * 0.005);
    ctx.strokeStyle = alpha(V7.sun, pulse);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(POND.x, POND.y, POND.r + 12, POND.r * 0.78 + 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = font(26, 700);
    ctx.textAlign = 'center';
    ctx.fillStyle = alpha(V7.cream, 0.6 + 0.4 * Math.sin(time * 0.005));
    ctx.fillText('💧', POND.x, POND.y - POND.r * 0.78 - 14);
  }
}

function drawDragonfly(ctx, time) {
  // A dragonfly patrols the pond, a small flash of blue over the water.
  const dx = POND.x + Math.sin(time * 0.0009) * 40;
  const dy = POND.y - 30 + Math.cos(time * 0.0013) * 16;
  const flap = Math.sin(time * 0.05) * 0.6;
  ctx.fillStyle = alpha(V7.cream, 0.7);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dx + s * 7, dy - 2, 8, 3, s * flap * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = shade(V7.pond, 0.65);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(dx - 10, dy); ctx.lineTo(dx + 10, dy); ctx.stroke();
}

function drawFlowerBed(ctx, state, time) {
  // The wildflowers change their dress with the season: cream and red
  // in spring, hot yellow and soil in summer, deep red and amber in
  // autumn — so the edges of the garden never look the same twice.
  const palettes = [
    [V7.cream, V7.red, V7.sun, V7.pond],
    [V7.red, V7.sun, V7.soil, V7.cream],
    [V7.soil, V7.red, V7.sun, V7.cream],
  ];
  const palette = palettes[seasonOf(state.day)] || palettes[0];
  const drawBloom = (fx, fy, color, big) => {
    const sway = Math.sin(time * 0.0012 + fx) * 2;
    ctx.strokeStyle = V7.deepLeaf;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + sway, fy - 10);
    ctx.stroke();
    ctx.fillStyle = color;
    const pr = big ? 4 : 3;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + sway + Math.cos(a) * pr, fy - 12 + Math.sin(a) * pr, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = V7.sun;
    ctx.beginPath();
    ctx.arc(fx + sway, fy - 12, 2.6, 0, Math.PI * 2);
    ctx.fill();
  };
  flowers.forEach((f, i) => drawBloom(f.x, f.y, palette[i % palette.length], false));
  for (const f of cornerFlowers) drawBloom(f.x, f.y, f.color, f.big);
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
      ctx.fillStyle = alpha(V7.deepLeaf, 0.22);
      roundRect(ctx, x, y, PLOT_W, PLOT_H, 10);
      ctx.fill();
      ctx.strokeStyle = alpha(V7.cream, 0.65);
      ctx.lineWidth = 3;
      ctx.stroke();
      // A few blades poke out of the untilled turf, so it reads as grass.
      ctx.strokeStyle = alpha(V7.deepLeaf, 0.55);
      ctx.lineWidth = 1.6;
      for (const [bx, by] of [[x + 22, y + 60], [x + 58, y + 34], [x + 92, y + 66]]) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 2, by - 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx + 4, by);
        ctx.lineTo(bx + 7, by - 7);
        ctx.stroke();
      }
      return;
    }

    // A soft shadow grounds the bed on the lawn, cast down and right.
    ctx.fillStyle = alpha(V7.ink, 0.14);
    roundRect(ctx, x + 2, y + 5, PLOT_W, PLOT_H, 10);
    ctx.fill();
    // Tilled soil: the real furrowed soil in photo mode (dark and wet
    // when watered, warm brown when dry), the code-drawn soil below.
    let soilPhoto = false;
    ctx.save();
    roundRect(ctx, x, y, PLOT_W, PLOT_H, 10);
    ctx.clip();
    soilPhoto = drawSoilPhoto(ctx, plot.moisture > 0, x, y, PLOT_W, PLOT_H);
    ctx.restore();
    if (!soilPhoto) {
    ctx.fillStyle = plot.moisture > 0 ? shade(V7.soil, 0.85) : V7.soil;
    roundRect(ctx, x, y, PLOT_W, PLOT_H, 10);
    ctx.fill();
    // Light from above: a pale band at the top, a darker one at the
    // bottom, so the soil has depth instead of one flat brown.
    ctx.fillStyle = alpha(V7.cream, 0.25);
    roundRect(ctx, x + 4, y + 4, PLOT_W - 8, 10, 5);
    ctx.fill();
    ctx.fillStyle = alpha(V7.ink, 0.08);
    roundRect(ctx, x + 4, y + PLOT_H - 14, PLOT_W - 8, 10, 5);
    ctx.fill();
    // Clods and crumbs: every bed has its own grain.
    for (const d of soilDots[i]) {
      ctx.fillStyle = d.dark ? alpha(V7.ink, 0.2) : alpha(V7.cream, 0.35);
      ctx.beginPath();
      ctx.arc(x + PLOT_W / 2 + d.dx, y + PLOT_H / 2 + d.dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = alpha(V7.ink, 0.18);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let f = 1; f < 4; f++) {
      const fy = y + (PLOT_H / 4) * f;
      ctx.moveTo(x + 8, fy);
      ctx.lineTo(x + PLOT_W - 8, fy);
    }
    ctx.stroke();
    // A pale ridge under each furrow line, so the rows read as dug earth.
    ctx.strokeStyle = alpha(V7.cream, 0.25);
    ctx.beginPath();
    for (let f = 1; f < 4; f++) {
      const fy = y + (PLOT_H / 4) * f + 3;
      ctx.moveTo(x + 8, fy);
      ctx.lineTo(x + PLOT_W - 8, fy);
    }
    ctx.stroke();
    if (plot.moisture > 0) {
      ctx.fillStyle = alpha(V7.cream, 0.22);
      roundRect(ctx, x + 6, y + 6, PLOT_W - 12, 12, 6);
      ctx.fill();
      // Wet beds glisten: two bright speckles of reflected sky.
      ctx.fillStyle = alpha(V7.cream, 0.4);
      ctx.beginPath(); ctx.ellipse(x + 26, y + 22, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 88, y + 70, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    }
    }

    // A bold bed outline, so every bed reads as a bed even when the
    // photo soil blurs in a thumbnail. Ripe beds keep their gold ring
    // on top of this one.
    ctx.strokeStyle = alpha(V7.ink, 0.55);
    ctx.lineWidth = 3;
    roundRect(ctx, x + 1.5, y + 1.5, PLOT_W - 3, PLOT_H - 3, 9);
    ctx.stroke();

    if (plot.weed) drawWeed(ctx, c.x, c.y, time);
    if (plot.crop) drawCrop(ctx, plot, c.x, c.y, time);
    if (plot.pest) drawPest(ctx, c.x, c.y - 8, time);
    if (plot.crop) {
      const stage = stageOf(plot);
      // A growth meter in the gap under the bed: four notches, filled to
      // the stage, so the growth stages read even in a thumbnail.
      const mw = 40;
      const mx = c.x - mw / 2;
      const my = y + PLOT_H + 5;
      ctx.fillStyle = alpha(V7.ink, 0.5);
      roundRect(ctx, mx, my, mw, 5, 2.5);
      ctx.fill();
      // A wilted bed's meter turns dry amber instead of gold.
      ctx.fillStyle = plot.wilted ? '#c9973f' : V7.sun;
      roundRect(ctx, mx, my, (mw * (stage + 1)) / 4, 5, 2.5);
      ctx.fill();
      if (stage === 3) {
        // A ripe bed wears a gold ring: ready to pick, at a glance.
        ctx.strokeStyle = V7.sun;
        ctx.lineWidth = 3;
        roundRect(ctx, x, y, PLOT_W, PLOT_H, 10);
        ctx.stroke();
      }
      if (isStarCrop(plot.crop.id, state.day)) {
        // The season's star crop wears a gold star on its bed.
        ctx.fillStyle = V7.sun;
        ctx.beginPath(); ctx.arc(x + PLOT_W - 14, y + 14, 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = alpha(V7.ink, 0.6);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = V7.ink;
        ctx.font = font(13, 700);
        ctx.textAlign = 'center';
        ctx.fillText('★', x + PLOT_W - 14, y + 19);
        ctx.textAlign = 'left';
      }
    }
    // A pink pill with a heart marks a bed whose crop grows faster
    // beside its friend — the companion pair, visible in the thumbnail.
    if (plot.crop && hasCompanion(state, i)) {
      ctx.fillStyle = alpha(V7.red, 0.9);
      roundRect(ctx, x + 6, y + 6, 26, 18, 9);
      ctx.fill();
      ctx.fillStyle = V7.cream;
      ctx.font = font(15, 700);
      ctx.textAlign = 'center';
      ctx.fillText('♥', x + 19, y + 20);
      ctx.textAlign = 'left';
    }
    // A fertilized bed glints gold: sparkles over the plant and a gold
    // star at the bed's corner, so the dose shows in the picture.
    if (plot.fertilized) {
      sparkle(ctx, c.x - 20, c.y - 34, 4, 0.7 + 0.3 * Math.sin(time * 0.005 + i));
      sparkle(ctx, c.x + 22, c.y - 28, 3.5, 0.7 + 0.3 * Math.sin(time * 0.005 + i + 2));
      ctx.fillStyle = V7.sun;
      ctx.font = font(15, 700);
      ctx.textAlign = 'center';
      ctx.fillText('✦', x + 12, y + PLOT_H - 8);
      ctx.textAlign = 'left';
    }
  });
}

function drawWeed(ctx, x, y, time) {
  const sway = Math.sin(time * 0.002 + x) * 2;
  ctx.strokeStyle = V7.deepLeaf;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const dx of [-12, -4, 4, 12]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 18);
    ctx.quadraticCurveTo(x + dx + sway, y, x + dx * 1.4 + sway * 2, y - 22 - Math.abs(dx));
    ctx.stroke();
  }
  ctx.fillStyle = V7.red;
  ctx.beginPath();
  ctx.arc(x + sway, y - 24, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPest(ctx, x, y, time) {
  const wob = Math.sin(time * 0.01 + x) * 2;
  ctx.fillStyle = V7.wood;
  ctx.beginPath();
  ctx.ellipse(x + wob, y, 9, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = V7.ink;
  ctx.beginPath();
  ctx.arc(x + wob + 7, y - 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = V7.ink;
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
  ctx.fillStyle = V7.cream;
  ctx.beginPath();
  ctx.arc(x + wob + 8, y - 3, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

// shade() lives in palette.js now: darker or lighter turns of one of
// the nine colours, so shaded leaves and fruit never leave the palette.

// One leaf: an ellipse tipped at `angle`, with a pale midrib and side
// veins, so leaves read as leaves instead of green blobs. Drawn with the
// ellipse's own rotation — no save/restore per leaf, so a full garden of
// them stays cheap.
function leaf(ctx, x, y, rx, ry, angle, color, vein) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2); ctx.fill();
  // A dark rim, so every leaf keeps its edge against the soil and
  // against its neighbours in a thumbnail.
  ctx.strokeStyle = alpha(V7.deepLeaf, 0.55);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const at = (dx, dy) => [x + dx * ca - dy * sa, y + dx * sa + dy * ca];
  ctx.strokeStyle = vein;
  ctx.lineWidth = 1;
  let p = at(-rx * 0.8, 0);
  let q = at(rx * 0.8, 0);
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  p = at(-rx * 0.2, 0); q = at(rx * 0.2, -ry * 0.55);
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  p = at(rx * 0.1, 0); q = at(rx * 0.35, ry * 0.55);
  ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
}

// A round fruit with a shaded lower-right, a lit upper-left and a white
// specular dot — the same cheap shading everywhere, so fruit looks round.
// The shade blobs are sized to stay inside the fruit, so no clipping is
// needed (clipping every fruit each frame costs real frame rate).
function roundFruit(ctx, x, y, r, base, dark) {
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark;
  ctx.globalAlpha = 0.4;
  ctx.beginPath(); ctx.arc(x + r * 0.3, y + r * 0.35, r * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = V7.cream;
  ctx.globalAlpha = 0.35;
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = alpha(V7.cream, 0.85);
  ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
}

// A tiny five-petal flower with a yellow heart, for buds and blossoms.
function miniFlower(ctx, x, y, r, petal, heart) {
  ctx.fillStyle = petal;
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = heart;
  ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
}

// The plant itself is baked once per crop and stage into an offscreen
// sprite and blitted per frame — a full garden of detailed plants costs
// one drawImage each instead of hundreds of little paths. Only the
// shadow, the ripe halo and the sparkles stay live.
function drawCrop(ctx, plot, x, y, time) {
  const crop = cropById(plot.crop.id);
  const stage = stageOf(plot);
  const bob = Math.sin(time * 0.0015 + x * 0.05) * 1.5;
  const baseY = y + 26;

  // A soft shadow grounds the plant on its bed, cast down and right —
  // dark enough that the plant separates from the soil at a glance.
  ctx.fillStyle = alpha(V7.ink, 0.22);
  ctx.beginPath();
  ctx.ellipse(x + 3, baseY + 8, 20, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // The photo plant when the atlases are loaded; otherwise the
  // code-drawn plant, baked once into a sprite per crop and stage.
  if (!drawCropPhoto(ctx, crop.id, stage, x, baseY, bob)) {
    const spr = sprite(`crop-${crop.id}-${stage}`, 80, 92, (c) => drawCropShape(c, crop, stage, 40, 70, 0));
    if (spr) ctx.drawImage(spr, Math.round(x - 40), Math.round(baseY - 70 + bob));
    else drawCropShape(ctx, crop, stage, x, baseY, bob);
  }

  if (plot.wilted) {
    // Wilted: a dry yellow wash over the plant, drooping strokes down
    // the wash, and a badge on the bed — a thirsty bed must read as
    // thirsty at any stage, not just smaller. The wash scales with the
    // plant so a sprout is not buried under it.
    const wrx = 12 + stage * 6;
    const wry = 10 + stage * 5;
    ctx.fillStyle = alpha('#c9973f', 0.30);
    ctx.beginPath();
    ctx.ellipse(x, baseY - 12, wrx, wry, 0, 0, Math.PI * 2);
    ctx.fill();
    const wtop = baseY - 12 - wry;
    const wbot = baseY - 12 + wry;
    ctx.strokeStyle = '#7a5a1e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const dx of [-wrx * 0.5, 0, wrx * 0.5]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, wtop + 2);
      ctx.quadraticCurveTo(x + dx + 5, (wtop + wbot) / 2, x + dx - 3, wbot - 2);
      ctx.stroke();
    }
    // A wilt badge, bottom-right of the bed, drawn in strokes so it
    // reads in any browser: a drooping sprout on a dark amber disc.
    const bx = x + PLOT_W / 2 - 14;
    const by = y + PLOT_H / 2 - 14;
    ctx.fillStyle = '#8a5a1e';
    ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = V7.cream;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(bx, by + 5); ctx.quadraticCurveTo(bx - 1, by - 2, bx + 3, by - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by + 5); ctx.quadraticCurveTo(bx + 1, by - 1, bx - 4, by - 5); ctx.stroke();
  }

  if (stage !== 3) return;
  // A soft halo says "ready to pick" — warm light, no hard ring.
  ctx.fillStyle = alpha(V7.sun, 0.09);
  ctx.beginPath(); ctx.arc(x, baseY - 8, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = alpha(V7.sun, 0.1);
  ctx.beginPath(); ctx.arc(x, baseY - 8, 36, 0, Math.PI * 2); ctx.fill();
  // Twinkling sparkles over the ripe fruit, so a ready bed catches the eye.
  sparkle(ctx, x - 26, baseY - 28, 5, 0.4 + 0.4 * Math.sin(time * 0.005 + x));
  sparkle(ctx, x + 24, baseY - 30, 4, 0.4 + 0.4 * Math.sin(time * 0.005 + x + 2.4));
  sparkle(ctx, x + 4, baseY - 40, 3.5, 0.4 + 0.4 * Math.sin(time * 0.005 + x + 4.1));
}

// One plant, base at (x, baseY) — the same drawing bakes the sprite and
// draws directly where there is no document. Every colour comes from
// CROP_LOOK (palette.js): the crop's own green, its identity colour,
// its seed colour — dark and light leaves are shade() of the same green.
function drawCropShape(ctx, crop, stage, x, baseY, bob) {
  const look = CROP_LOOK[crop.id];
  const vein = alpha(V7.cream, 0.5);
  if (stage === 0) {
    // A seed just poked two veined leaves out of a fresh little mound.
    ctx.fillStyle = alpha(V7.ink, 0.18);
    ctx.beginPath();
    ctx.ellipse(x, baseY + 2, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(look.seed, 0.7);
    for (const [dx, dy] of [[-7, 1], [5, 3], [1, 4]]) {
      ctx.beginPath(); ctx.arc(x + dx, baseY + dy, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = look.leaf;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x - 5, baseY - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x + 5, baseY - 9); ctx.stroke();
    leaf(ctx, x - 7, baseY - 12, 4.5, 6.5, -0.5, look.leaf, vein);
    leaf(ctx, x + 7, baseY - 12, 4.5, 6.5, 0.5, look.leaf, vein);
    roundFruit(ctx, x, baseY - 2, 3, look.seed, shade(look.seed, 0.6));
    return;
  }

  if (stage === 1) {
    // A small sprout: a curved stem and four veined leaves, the lower pair
    // broad and dark, the upper pair small and sunlit.
    const dark = shade(look.leaf, 0.7);
    const light = shade(look.leaf, 1.25);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.quadraticCurveTo(x - 1, baseY - 9, x + 1, baseY - 15); ctx.stroke();
    leaf(ctx, x - 10, baseY - 12, 9, 5.5, -0.5, dark, vein);
    leaf(ctx, x + 10, baseY - 12, 9, 5.5, 0.5, look.leaf, vein);
    leaf(ctx, x - 4, baseY - 21, 5.5, 7.5, -0.2, light, vein);
    leaf(ctx, x + 5, baseY - 21, 5.5, 7.5, 0.2, light, vein);
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(x + 1, baseY - 24, 2.2, 0, Math.PI * 2); ctx.fill();
    return;
  }

  if (stage === 2) {
    // A bushy plant, not yet fruiting — three layers of veined leaves
    // (dark at the back, sunlit in front), pink-tinged buds and two little
    // white flowers promising what is coming.
    const dark = shade(look.leaf, 0.65);
    const light = shade(look.leaf, 1.3);
    const sway = bob * 0.3;
    ctx.strokeStyle = V7.deepLeaf;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY + 8); ctx.lineTo(x, baseY - 6); ctx.stroke();
    // Back layer, darker and lower.
    leaf(ctx, x - 17, baseY - 6 + sway, 13, 8, -0.5, dark, vein);
    leaf(ctx, x + 15, baseY - 8 + sway, 13, 8, 0.5, dark, vein);
    leaf(ctx, x, baseY - 16 + sway, 12, 8, 0.1, dark, vein);
    // Middle layer, the crop's own green.
    leaf(ctx, x - 14, baseY - 14 + sway, 12, 7.5, -0.35, look.leaf, vein);
    leaf(ctx, x + 13, baseY - 15 + sway, 12, 7.5, 0.35, look.leaf, vein);
    leaf(ctx, x - 3, baseY - 22 + sway, 11, 7, -0.15, look.leaf, vein);
    leaf(ctx, x + 4, baseY - 10 + sway, 11, 7, 0.2, look.leaf, vein);
    // Front layer, sunlit, with the buds between them.
    leaf(ctx, x - 8, baseY - 24 + sway, 9, 6, -0.4, light, vein);
    leaf(ctx, x + 9, baseY - 25 + sway, 9, 6, 0.4, light, vein);
    miniFlower(ctx, x - 11, baseY - 30 + sway, 3, V7.cream, V7.sun);
    miniFlower(ctx, x + 7, baseY - 33 + sway, 3, V7.cream, V7.sun);
    miniFlower(ctx, x + 15, baseY - 21 + sway, 2.6, mix(V7.cream, V7.red, 0.2), V7.sun);
    return;
  }

  // Stage 3: ripe, with the crop's own fruit on show — a leafy base first,
  // then each crop's fruit drawn with its own shading and texture.
  const dark = shade(look.leaf, 0.65);
  const light = shade(look.leaf, 1.3);
  const sway = bob * 0.3;
  if (crop.id !== 'sunflower') {
    leaf(ctx, x - 18, baseY - 4 + sway, 13, 8, -0.5, dark, vein);
    leaf(ctx, x + 16, baseY - 6 + sway, 13, 8, 0.5, dark, vein);
    leaf(ctx, x - 12, baseY - 14 + sway, 12, 7.5, -0.3, look.leaf, vein);
    leaf(ctx, x + 12, baseY - 15 + sway, 12, 7.5, 0.3, look.leaf, vein);
    leaf(ctx, x, baseY - 20 + sway, 11, 7, 0, light, vein);
  }
  if (crop.id === 'sunflower') {
    // A tall stem, two veined leaves, and a big head: veined yellow
    // petals around a brown seed disc dotted with seeds.
    ctx.strokeStyle = V7.deepLeaf;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY + 6); ctx.quadraticCurveTo(x - 2, baseY - 14, x, baseY - 34); ctx.stroke();
    leaf(ctx, x - 12, baseY - 14, 10, 6, -0.6, look.leaf, vein);
    leaf(ctx, x + 12, baseY - 22, 10, 6, 0.6, light, vein);
    const hx = x;
    const hy = baseY - 40 + sway * 0.5;
    for (let p = 0; p < 12; p++) {
      const a = (p / 12) * Math.PI * 2 + bob * 0.02;
      ctx.fillStyle = p % 2 ? V7.sun : mix(V7.sun, V7.cream, 0.35);
      ctx.beginPath();
      ctx.ellipse(hx + Math.cos(a) * 14, hy + Math.sin(a) * 14, 7.5, 4, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = alpha(V7.wood, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(a) * 8, hy + Math.sin(a) * 8);
      ctx.lineTo(hx + Math.cos(a) * 17, hy + Math.sin(a) * 17);
      ctx.stroke();
    }
    ctx.fillStyle = V7.wood;
    ctx.beginPath(); ctx.arc(hx, hy, 10.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = V7.ink;
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(hx + Math.cos(a) * 6, hy + Math.sin(a) * 6, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(hx, hy, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = alpha(V7.cream, 0.4);
    ctx.beginPath(); ctx.arc(hx - 4, hy - 4, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (crop.id === 'pumpkin') {
    // A big ribbed pumpkin: warm amber with darker ribs, a pale crown and
    // a curling stem, flanked by two veined leaves.
    leaf(ctx, x - 26, baseY - 2, 11, 7, -0.5, dark, vein);
    leaf(ctx, x + 26, baseY - 4, 11, 7, 0.5, look.leaf, vein);
    ctx.fillStyle = look.fruit;
    ctx.beginPath(); ctx.ellipse(x, baseY + 2, 25, 18, 0, 0, Math.PI * 2); ctx.fill();
    // Shade blobs sized to stay inside the pumpkin — no clipping needed.
    ctx.fillStyle = shade(look.fruit, 0.65);
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.ellipse(x + 7, baseY + 7, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = V7.cream;
    ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.ellipse(x - 8, baseY - 6, 10, 6, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = shade(look.fruit, 0.7);
    ctx.lineWidth = 2;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, baseY - 14);
      ctx.quadraticCurveTo(x + dx * 1.4, baseY + 2, x + dx, baseY + 18);
      ctx.stroke();
    }
    ctx.strokeStyle = V7.deepLeaf;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, baseY - 14); ctx.quadraticCurveTo(x + 4, baseY - 24, x + 11, baseY - 23); ctx.stroke();
    ctx.fillStyle = alpha(V7.cream, 0.55);
    ctx.beginPath(); ctx.ellipse(x - 10, baseY - 6, 4, 2.4, -0.5, 0, Math.PI * 2); ctx.fill();
  } else if (crop.id === 'radish') {
    // Three roots, red with cream tips, each crowned with veined leaves.
    const roots = [[-12, 2, -0.3], [9, 4, 0.25], [0, 6, 0]];
    for (const [dx, dy, tilt] of roots) {
      const rx = x + dx;
      const ry = baseY + dy;
      ctx.fillStyle = look.fruit;
      ctx.beginPath(); ctx.ellipse(rx, ry, 8, 11, tilt, 0, Math.PI * 2); ctx.fill();
      // Cream tip and shade, sized to stay inside the root — no clipping.
      ctx.fillStyle = V7.cream;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(rx, ry + 7, 5, 3, tilt, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(look.fruit, 0.6);
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.ellipse(rx + 3, ry + 2, 3, 6, tilt, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = alpha(V7.cream, 0.75);
      ctx.beginPath(); ctx.ellipse(rx - 3, ry - 5, 2.2, 3.4, tilt, 0, Math.PI * 2); ctx.fill();
      leaf(ctx, rx - 3, ry - 14, 5, 7, -0.4, look.leaf, vein);
      leaf(ctx, rx + 4, ry - 14, 5, 7, 0.4, light, vein);
    }
  } else if (crop.id === 'lettuce') {
    // A ruffled head: dark outer leaves, lighter inner ones, a pale heart
    // with vein arcs.
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2 + 0.3;
      leaf(ctx, x + Math.cos(a) * 13, baseY - 6 + Math.sin(a) * 9, 11, 7, a + 0.6, dark, vein);
    }
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2 + 0.8;
      leaf(ctx, x + Math.cos(a) * 7, baseY - 10 + Math.sin(a) * 5, 9, 6, a + 0.6, look.leaf, vein);
    }
    ctx.fillStyle = shade(look.leaf, 1.45);
    ctx.beginPath(); ctx.arc(x, baseY - 10, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = alpha(V7.cream, 0.55);
    ctx.lineWidth = 1;
    for (const r of [3, 5]) {
      ctx.beginPath(); ctx.arc(x, baseY - 10, r, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    }
  } else if (crop.id === 'strawberry') {
    // Heart-shaped berries with seed dots and a green calyx, over
    // three-leaflet leaves.
    const berry = (bx, by, r) => {
      ctx.fillStyle = look.fruit;
      ctx.beginPath();
      ctx.moveTo(bx, by - r * 0.9);
      ctx.bezierCurveTo(bx - r * 1.05, by - r * 1.1, bx - r * 1.05, by + r * 0.3, bx, by + r);
      ctx.bezierCurveTo(bx + r * 1.05, by + r * 0.3, bx + r * 1.05, by - r * 1.1, bx, by - r * 0.9);
      ctx.fill();
      ctx.fillStyle = shade(look.fruit, 0.6);
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.arc(bx + r * 0.35, by + r * 0.4, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mix(V7.cream, V7.sun, 0.5);
      ctx.globalAlpha = 0.9;
      for (const [sx, sy] of [[-0.45, -0.2], [0.4, -0.1], [-0.1, 0.35], [0.5, 0.45], [-0.55, 0.4]]) {
        ctx.beginPath(); ctx.arc(bx + sx * r, by + sy * r, 0.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = alpha(V7.cream, 0.7);
      ctx.beginPath(); ctx.ellipse(bx - r * 0.35, by - r * 0.45, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.leaf;
      for (const a of [-0.7, 0, 0.7]) {
        ctx.beginPath();
        ctx.moveTo(bx, by - r * 0.8);
        ctx.lineTo(bx + Math.sin(a) * 3.4, by - r * 0.8 - 4);
        ctx.lineTo(bx + Math.sin(a + 0.5) * 3.4, by - r * 0.8 - 1);
        ctx.closePath(); ctx.fill();
      }
    };
    berry(x - 12, baseY - 4, 7);
    berry(x + 11, baseY - 8, 7);
    berry(x, baseY - 16, 6.5);
  } else {
    // Tomatoes (and any other round fruit): a vine with veined leaves and
    // shaded red fruit, each with a star calyx on top.
    ctx.strokeStyle = V7.deepLeaf;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseY + 6); ctx.quadraticCurveTo(x - 3, baseY - 10, x - 2, baseY - 20); ctx.stroke();
    leaf(ctx, x - 13, baseY - 12, 9, 5.5, -0.6, dark, vein);
    leaf(ctx, x + 12, baseY - 18, 9, 5.5, 0.6, light, vein);
    const fruits = [[-12, -6, 7], [11, -10, 7], [-1, -18, 6]];
    for (const [dx, dy, r] of fruits) {
      roundFruit(ctx, x + dx, baseY + dy, r, look.fruit, shade(look.fruit, 0.6));
      ctx.strokeStyle = look.leaf;
      ctx.lineWidth = 1.5;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(x + dx, baseY + dy - r + 1);
        ctx.lineTo(x + dx + Math.cos(a) * 3.4, baseY + dy - r + 1 + Math.sin(a) * 3.4);
        ctx.stroke();
      }
    }
    miniFlower(ctx, x + 14, baseY - 24, 2.6, V7.cream, V7.sun);
  }
}

// ---- rain and popups ---------------------------------------------------------

// Rainy days: diagonal streaks drifting down over the garden, plus a soft
// grey-blue wash so the weather reads at a glance.
function drawRain(ctx, state, time) {
  if (!state.rain || !state.started || state.over) return;
  // Far rain: short, faint streaks.
  ctx.strokeStyle = alpha(V7.pond, 0.4);
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const rx = (i * 173 + 41) % VIEW_W;
    const ry = ((time * 0.7 + i * 61) % (VIEW_H + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 4, ry + 11);
    ctx.stroke();
  }
  // Near rain: longer, brighter streaks with a slant.
  ctx.strokeStyle = alpha(V7.pond, 0.75);
  ctx.lineWidth = 2;
  for (let i = 0; i < 30; i++) {
    const rx = (i * 97 + 53) % VIEW_W;
    const ry = ((time * 0.9 + i * 47) % (VIEW_H + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + 18);
    ctx.stroke();
  }
  // Splash rings where drops land, widening and fading.
  ctx.strokeStyle = alpha(V7.cream, 0.6);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const sx = (i * 211 + 90) % VIEW_W;
    const sy = 120 + ((i * 137) % 480);
    const phase = (time * 0.0016 + i * 0.37) % 1;
    ctx.globalAlpha = 0.55 * (1 - phase);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 3 + phase * 9, (3 + phase * 9) * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = alpha(V7.pond, 0.07);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Harvest popups: "+N coins" rising from the bed that paid, fading fast.
function drawPopups(ctx, state) {
  if (!state.popups || state.popups.length === 0) return;
  const nowMs = Date.now();
  state.popups = state.popups.filter((p) => nowMs - p.at < 1300);
  ctx.textAlign = 'center';
  ctx.font = font(18, 700);
  for (const p of state.popups) {
    const age = nowMs - p.at;
    const rise = (age / 1300) * 28;
    const fade = age > 800 ? Math.max(0, 1 - (age - 800) / 500) : 1;
    ctx.globalAlpha = fade;
    ctx.strokeStyle = alpha(V7.ink, 0.85);
    ctx.lineWidth = 3;
    ctx.strokeText(p.text, p.x, p.y - rise);
    ctx.fillStyle = V7.sun;
    ctx.fillText(p.text, p.x, p.y - rise);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// ---- creatures ---------------------------------------------------------------

// One bee, drawn at a point: body, stripes and a wing. Bees are the
// garden's helpers, so they are drawn big enough to spot in a thumbnail.
function drawBee(ctx, bx, by) {
  ctx.fillStyle = V7.sun;
  ctx.beginPath(); ctx.ellipse(bx, by, 9, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = V7.ink;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(bx - 2, by - 6); ctx.lineTo(bx - 2, by + 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 3, by - 6); ctx.lineTo(bx + 3, by + 6); ctx.stroke();
  ctx.fillStyle = alpha(V7.cream, 0.85);
  ctx.beginPath(); ctx.ellipse(bx - 2, by - 10, 6, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
}

function drawBees(ctx, state, time) {
  // Bees the day-end boost sent out, orbiting the crop they help. A gold
  // ring around the boosted bed says which crop the bee is helping.
  for (const bee of state.bees) {
    const target = plotCenter(bee.to % COLS, Math.floor(bee.to / COLS));
    ctx.strokeStyle = alpha(V7.sun, 0.85);
    ctx.lineWidth = 2.5;
    roundRect(ctx, target.x - PLOT_W / 2 - 3, target.y - PLOT_H / 2 - 3, PLOT_W + 6, PLOT_H + 6, 12);
    ctx.stroke();
    const angle = time * 0.002 + bee.from;
    drawBee(ctx, target.x + Math.cos(angle) * 34, target.y - 30 + Math.sin(angle * 1.7) * 10);
  }
  // Ambient bees: a tall sunflower hums with a bee of its own, even
  // between boosts, so the garden feels alive at a glance.
  let ambient = 0;
  state.plots.forEach((plot, i) => {
    if (ambient >= 2) return;
    if (!plot.crop || plot.crop.id !== 'sunflower' || stageOf(plot) < 2 || plot.pest) return;
    const c = plotCenter(i % COLS, Math.floor(i / COLS));
    const angle = time * 0.0025 + i * 1.3;
    drawBee(ctx, c.x + Math.cos(angle) * 30, c.y - 34 + Math.sin(angle * 1.7) * 9);
    ambient += 1;
  });
}

function drawButterflies(ctx, time) {
  // Six butterflies drift over the garden at different heights and in
  // different colours, so the sky above the beds always has movement.
  const flights = [
    { x0: 300, y0: 92, color: BUTTERFLY_COLORS[0] },
    { x0: 720, y0: 76, color: BUTTERFLY_COLORS[3] },
    { x0: 1050, y0: 104, color: BUTTERFLY_COLORS[1] },
    { x0: 520, y0: 130, color: BUTTERFLY_COLORS[5] },
    { x0: 150, y0: 150, color: BUTTERFLY_COLORS[0] },
    { x0: 900, y0: 140, color: BUTTERFLY_COLORS[4] },
  ];
  flights.forEach((f, i) => {
    const bx = f.x0 + Math.sin(time * 0.0004 + i * 2) * 90;
    const by = f.y0 + Math.cos(time * 0.0007 + i) * 18;
    const flap = Math.sin(time * 0.02 + i) * 0.7;
    ctx.fillStyle = f.color;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(bx + s * 5, by, 5, 7, s * flap * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// ---- the gardener ------------------------------------------------------------

function drawGardener(ctx, state, time) {
  const g = state.gardener;
  const walking = state.walkAnim > 0.05;
  const bob = walking ? Math.sin(time * 0.02) * 2 : Math.sin(time * 0.002) * 1;
  const dir = state.facing || 1;
  const x = g.x;
  const y = g.y + bob * 0.4;

  // In a staged shot the gardener is the proof of the watering can, so
  // a soft gold glow behind them makes the eye find them at once.
  if (state.shot) {
    ctx.fillStyle = alpha(V7.sun, 0.10);
    ctx.beginPath(); ctx.ellipse(x, y - 8, 46, 40, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = alpha(V7.sun, 0.12);
    ctx.beginPath(); ctx.ellipse(x, y - 8, 34, 30, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Shadow: a soft double ellipse, so the gardener sits on the ground.
  ctx.fillStyle = alpha(V7.ink, 0.10);
  ctx.beginPath(); ctx.ellipse(x + 3, g.y + 20, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = alpha(V7.ink, 0.16);
  ctx.beginPath(); ctx.ellipse(x + 3, g.y + 20, 14, 5, 0, 0, Math.PI * 2); ctx.fill();

  // The photo gardener when the atlases are loaded: frame 0 standing,
  // frames 1 and 2 alternating while walking. The code-drawn body below
  // is the fallback; the tool in hand is always drawn in code, since
  // the photo figure's hands are empty.
  const frame = walking ? (Math.floor(time / 160) % 2) + 1 : 0;
  const photo = drawGardenerPhoto(ctx, frame, x, y + 19);
  if (!photo) {
  // Legs.
  ctx.strokeStyle = V7.ink;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const step = walking ? Math.sin(time * 0.02) * 5 : 0;
  ctx.beginPath(); ctx.moveTo(x - 4, y + 6); ctx.lineTo(x - 4 + step, y + 19); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4, y + 6); ctx.lineTo(x + 4 - step, y + 19); ctx.stroke();

  // Apron body.
  ctx.fillStyle = V7.pond;
  roundRect(ctx, x - 11, y - 8, 22, 18, 7);
  ctx.fill();
  ctx.fillStyle = V7.sun;
  ctx.fillRect(x - 11, y + 2, 22, 3);
  // A pocket on the apron, with a seed peeking out.
  ctx.fillStyle = shade(V7.pond, 0.7);
  roundRect(ctx, x + 2, y + 5, 7, 6, 2);
  ctx.fill();
  ctx.fillStyle = V7.sun;
  ctx.beginPath(); ctx.arc(x + 5, y + 4, 2, 0, Math.PI * 2); ctx.fill();

  // Head + straw hat.
  ctx.fillStyle = mix(V7.cream, V7.soil, 0.3);
  ctx.beginPath(); ctx.arc(x, y - 16, 9, 0, Math.PI * 2); ctx.fill();
  // A cheek blush, for a warmer face.
  ctx.fillStyle = alpha(V7.red, 0.45);
  ctx.beginPath(); ctx.arc(x + dir * 5, y - 14, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = V7.sun;
  ctx.beginPath(); ctx.ellipse(x, y - 22, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(V7.sun, 0.85);
  ctx.beginPath(); ctx.arc(x, y - 23, 7, Math.PI, 0); ctx.fill();
  // A red ribbon around the hat.
  ctx.fillStyle = V7.red;
  ctx.fillRect(x - 7, y - 24, 14, 3);
  ctx.fillStyle = V7.ink;
  ctx.beginPath(); ctx.arc(x + dir * 3, y - 17, 1.4, 0, Math.PI * 2); ctx.fill();
  }

  // The held tool, drawn at the hand so the eye finds it at once.
  const hx = x + dir * 14;
  const hy = y - 2;
  if (g.tool === 'water') {
    // The can is the proof of watering: big, blue, dripping — gold
    // while the upgrade lasts, so the garden shows it too.
    const canCol = g.canUpgraded ? V7.sun : V7.pond;
    ctx.fillStyle = canCol;
    roundRect(ctx, hx - 2, hy - 10, 21, 15, 4);
    ctx.fill();
    ctx.fillStyle = shade(canCol, 0.75);
    ctx.fillRect(hx + 17, hy - 6, 10, 4);
    ctx.beginPath(); ctx.arc(hx - 4, hy - 10, 5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = canCol;
    for (let d = 0; d < 3; d++) {
      const dy = ((time * 0.05 + d * 9) % 26);
      ctx.beginPath(); ctx.arc(hx + 29, hy + 4 + dy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (g.tool === 'hoe') {
    ctx.strokeStyle = V7.wood;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy - 12); ctx.lineTo(hx, hy + 8); ctx.stroke();
    ctx.fillStyle = V7.cream;
    ctx.fillRect(hx - 1, hy - 16, 10, 5);
  } else if (g.tool === 'seeds') {
    ctx.fillStyle = V7.wood;
    roundRect(ctx, hx - 6, hy - 8, 14, 11, 3);
    ctx.fill();
    ctx.fillStyle = V7.sun;
    ctx.beginPath(); ctx.arc(hx + 1, hy - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (g.tool === 'sickle') {
    ctx.strokeStyle = V7.wood;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy - 6); ctx.lineTo(hx + 2, hy + 8); ctx.stroke();
    ctx.strokeStyle = V7.cream;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hx + 6, hy - 10, 7, -0.6, 1.8); ctx.stroke();
  } else {
    ctx.strokeStyle = V7.wood;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy - 12); ctx.lineTo(hx, hy + 8); ctx.stroke();
    ctx.strokeStyle = V7.cream;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(hx + 4, hy - 12, 7, 9, 0.4, 0, Math.PI * 2); ctx.stroke();
  }
}

// ---- the market stall ------------------------------------------------------

// The market stall, open on days 5, 10 and 15 at the garden's right edge:
// a striped awning, a wooden counter full of produce, a MARKET sign and a
// gold 1.5× tag — the day's business, impossible to walk past.
function drawMarketStall(ctx, state, time) {
  if (!isMarketDay(state.day)) return;
  const sx = MARKET.x;
  const sy = MARKET.y;
  // A soft shadow grounds the stall on the path.
  ctx.fillStyle = alpha(V7.ink, 0.14);
  ctx.beginPath(); ctx.ellipse(sx, sy + 48, 74, 12, 0, 0, Math.PI * 2); ctx.fill();
  // When the basket has something to sell, a slow gold pulse calls the
  // gardener over — the stall is where the coins are.
  const basketValue = marketBasketValue(state);
  if (state.started && !state.over && basketValue > 0) {
    const pulse = 0.3 + 0.25 * Math.sin(time * 0.005);
    ctx.strokeStyle = alpha(V7.sun, pulse);
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(sx, sy - 6, 84, 66, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Two posts hold the awning up.
  ctx.fillStyle = V7.wood;
  ctx.fillRect(sx - 62, sy - 44, 7, 88);
  ctx.fillRect(sx + 55, sy - 44, 7, 88);
  // The counter: planks, a pale top edge, and a dark base line.
  ctx.fillStyle = shade(V7.wood, 0.9);
  roundRect(ctx, sx - 68, sy + 8, 136, 38, 6);
  ctx.fill();
  ctx.fillStyle = V7.wood;
  roundRect(ctx, sx - 68, sy + 8, 136, 10, 5);
  ctx.fill();
  ctx.strokeStyle = alpha(V7.ink, 0.35);
  ctx.lineWidth = 2;
  for (const dx of [-34, 0, 34]) {
    ctx.beginPath(); ctx.moveTo(sx + dx, sy + 20); ctx.lineTo(sx + dx, sy + 44); ctx.stroke();
  }
  // Produce on the counter: three little baskets, each with its own crop.
  const baskets = [
    { dx: -44, fruit: V7.red },
    { dx: -8, fruit: V7.deepLeaf },
    { dx: 28, fruit: V7.sun },
  ];
  for (const b of baskets) {
    ctx.fillStyle = shade(V7.wood, 0.7);
    ctx.beginPath(); ctx.arc(sx + b.dx, sy + 6, 11, 0, Math.PI); ctx.fill();
    ctx.fillStyle = b.fruit;
    for (const [ox, oy] of [[-5, -2], [0, -5], [5, -2]]) {
      ctx.beginPath(); ctx.arc(sx + b.dx + ox, sy + 6 + oy, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // A stack of gold coins at the counter's right end.
  ctx.fillStyle = V7.sun;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(sx + 54, sy + 2 - i * 4, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = alpha(V7.ink, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(sx + 54, sy - 10, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
  // The striped awning: red and cream panels over a dark rim, with a
  // scalloped edge so it reads as cloth, not a roof.
  const stripes = [V7.red, V7.cream, V7.red, V7.cream, V7.red, V7.cream];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = stripes[i];
    const x0 = sx - 72 + i * 24;
    ctx.beginPath();
    ctx.moveTo(x0, sy - 62);
    ctx.lineTo(x0 + 24, sy - 62);
    ctx.lineTo(x0 + 20, sy - 34);
    ctx.lineTo(x0 + 4, sy - 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = V7.red;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(sx - 60 + i * 24, sy - 34, 6, 0, Math.PI); ctx.fill();
  }
  // The MARKET sign hangs from the awning, gold-bordered cream.
  ctx.fillStyle = alpha(V7.ink, 0.2);
  roundRect(ctx, sx - 43, sy - 30, 86, 24, 6);
  ctx.fill();
  ctx.fillStyle = V7.cream;
  roundRect(ctx, sx - 45, sy - 32, 86, 24, 6);
  ctx.fill();
  ctx.strokeStyle = V7.sun;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = V7.ink;
  ctx.font = font(15, 700);
  ctx.textAlign = 'center';
  ctx.fillText('MARKET', sx - 2, sy - 15);
  ctx.textAlign = 'left';
  // The 1.5× tag hangs off the counter's front, so the deal is on the stall.
  ctx.fillStyle = V7.sun;
  roundRect(ctx, sx - 22, sy + 48, 44, 20, 6);
  ctx.fill();
  ctx.strokeStyle = alpha(V7.ink, 0.5);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = V7.ink;
  ctx.font = font(13, 700);
  ctx.textAlign = 'center';
  ctx.fillText('1.5×', sx, sy + 63);
  ctx.textAlign = 'left';
  // Beside the stall with a basket to sell, the stall says so plainly.
  if (state.started && !state.over && basketValue > 0 && nearMarket(state)) {
    const text = `Press E — sell for +${basketValue} 🪙`;
    ctx.font = font(15, 700);
    const w = ctx.measureText(text).width + 24;
    panelShadow(ctx, sx - w / 2, sy - 108, w, 28, 10);
    ctx.fillStyle = alpha(V7.cream, 0.97);
    roundRect(ctx, sx - w / 2, sy - 108, w, 28, 10);
    ctx.fill();
    ctx.strokeStyle = V7.sun;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = V7.ink;
    ctx.textAlign = 'center';
    ctx.fillText(text, sx, sy - 89);
    ctx.textAlign = 'left';
  }
}

// The MARKET DAY banner across the top of the garden, so the day's deal
// is the first thing the eye finds — gold, centred, under the top bar.
function drawMarketBanner(ctx, state, time) {
  if (!isMarketDay(state.day) || !state.started || state.over) return;
  const text = '★ MARKET DAY ★  Sell your harvest at the stall for 1.5×!';
  ctx.font = font(17, 700);
  const w = ctx.measureText(text).width + 36;
  const x = (VIEW_W - w) / 2;
  const y = 58;
  const glow = 0.85 + 0.15 * Math.sin(time * 0.004);
  ctx.globalAlpha = glow;
  ctx.fillStyle = V7.sun;
  roundRect(ctx, x, y, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = alpha(V7.ink, 0.55);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = V7.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y + 21);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

// ---- interface ---------------------------------------------------------------

function drawTopBar(ctx, state, time) {
  panelShadow(ctx, 8, 8, VIEW_W - 16, 46, 12);
  ctx.fillStyle = alpha(V7.cream, 0.94);
  roundRect(ctx, 8, 8, VIEW_W - 16, 46, 12);
  ctx.fill();
  panelSheen(ctx, 8, 8, VIEW_W - 16);
  ctx.strokeStyle = mix(V7.cream, V7.wood, 0.45);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = V7.ink;
  ctx.font = font(24, 700);
  ctx.fillText('🪙 ' + state.coins, 24, 40);
  ctx.font = font(18, 700);
  ctx.fillStyle = alpha(V7.ink, 0.75);
  ctx.fillText('Score ' + scoreOf(state), 168, 39);

  // Day and season, centred — with a rain badge on rainy days.
  ctx.textAlign = 'center';
  ctx.fillStyle = V7.ink;
  ctx.font = font(22, 700);
  // On a market day the day label says so too — the stall is the day's
  // business, and the top bar is where the eye lands first.
  const label = state.over ? 'Season complete!'
    : isMarketDay(state.day) ? `Day ${state.day} · ${seasonName(state.day)} ★ MARKET DAY`
    : `Day ${state.day} · ${seasonName(state.day)}`;
  ctx.fillText(label, VIEW_W / 2, 32);
  if (state.rain && !state.over) {
    ctx.textAlign = 'left';
    ctx.fillStyle = shade(V7.pond, 0.7);
    ctx.font = font(16, 700);
    ctx.fillText('🌧', VIEW_W / 2 + ctx.measureText(label).width / 2 + 10, 30);
    ctx.textAlign = 'center';
  }
  // Day timer: the sun arc drains as the day runs out. At dusk the bar
  // pulses red-orange so the end of the day is impossible to miss.
  const frac = Math.max(0, Math.min(1, state.dayTimeLeft / DAY_SECONDS));
  ctx.fillStyle = mix(V7.cream, V7.soil, 0.5);
  roundRect(ctx, VIEW_W / 2 - 130, 37, 260, 9, 4.5);
  ctx.fill();
  if (state.dusk && !state.over) {
    const pulse = 0.55 + 0.35 * Math.sin(time * 0.012);
    ctx.fillStyle = alpha(V7.red, pulse);
  } else {
    ctx.fillStyle = V7.sun;
  }
  roundRect(ctx, VIEW_W / 2 - 130, 37, 260 * frac, 9, 4.5);
  ctx.fill();
  if (state.dusk && !state.over) {
    ctx.fillStyle = alpha(V7.red, 0.65 + 0.35 * Math.sin(time * 0.012));
    ctx.font = font(15, 700);
    ctx.textAlign = 'left';
    ctx.fillText('🌇 dusk — day ends soon', VIEW_W / 2 + 142, 32);
    ctx.textAlign = 'center';
  }

  // The season goal on the right: what the season is working toward and
  // how close it is, on every screen — the run's arc at a glance.
  const goal = SEASON_GOAL_COINS;
  const earned = state.coinsEarned;
  const gfrac = Math.max(0, Math.min(1, earned / goal));
  const gx = 1010;
  const gw = VIEW_W - 24 - gx;
  const met = goalMet(state);
  ctx.textAlign = 'left';
  ctx.fillStyle = V7.ink;
  ctx.font = font(15, 700);
  ctx.fillText(met ? `🎯 Goal ✓ ${earned}/${goal}` : `🎯 Goal ${earned}/${goal}`, gx, 28);
  ctx.fillStyle = mix(V7.cream, V7.soil, 0.5);
  roundRect(ctx, gx, 33, gw, 8, 4);
  ctx.fill();
  ctx.fillStyle = met ? V7.deepLeaf : V7.sun;
  roundRect(ctx, gx, 33, Math.max(8, gw * gfrac), 8, 4);
  ctx.fill();
}

function drawToolbar(ctx, state) {
  const x = 14;
  const y0 = 128;
  TOOLS.forEach((tool, i) => {
    const y = y0 + i * 62;
    const active = state.gardener.tool === tool.id;
    panelShadow(ctx, x, y, 52, 52, 10);
    ctx.fillStyle = active ? mix(V7.sun, V7.cream, 0.55) : alpha(V7.cream, 0.94);
    roundRect(ctx, x, y, 52, 52, 10);
    ctx.fill();
    panelSheen(ctx, x, y, 52);
    ctx.strokeStyle = active ? V7.sun : mix(V7.cream, V7.wood, 0.45);
    ctx.lineWidth = active ? 3 : 2;
    ctx.stroke();
    ctx.font = font(24, 600);
    ctx.textAlign = 'center';
    ctx.fillText(toolIcon(tool.id), x + 26, y + 35);
    ctx.font = font(10, 700);
    ctx.fillStyle = alpha(V7.ink, 0.6);
    ctx.fillText(tool.key, x + 44, y + 14);
    // A golden can stars its own button, so the upgrade shows on the tool.
    if (tool.id === 'water' && state.gardener.canUpgraded) {
      ctx.fillStyle = V7.sun;
      ctx.font = font(13, 700);
      ctx.fillText('★', x + 9, y + 15);
    }
  });
  // The can's water, under the watering-can button. A golden can reads
  // gold: a gilded panel with a star, so the upgrade is visible here
  // at a glance — and bigger than the plain tin's quiet cream.
  const canY = y0 + 2 * 62 + 56;
  const golden = state.gardener.canUpgraded;
  panelShadow(ctx, x, canY, 52, 30, 8);
  ctx.fillStyle = golden ? V7.sun : alpha(V7.cream, 0.94);
  roundRect(ctx, x, canY, 52, 30, 8);
  ctx.fill();
  if (golden) {
    ctx.strokeStyle = alpha(V7.ink, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = golden ? V7.ink : V7.pond;
  ctx.font = font(golden ? 14 : 15, 700);
  ctx.fillText(golden ? `✦${state.gardener.can}/${canCapacityOf(state.gardener)}` : `💧 ${state.gardener.can}/${canCapacityOf(state.gardener)}`, x + 26, canY + 21);
}

function toolIcon(id) {
  return { hoe: '⛏️', seeds: '🌱', water: '🚿', sickle: '🌾', net: '🕸️' }[id] || '•';
}

function drawBottomBar(ctx, state, time) {
  const y = 652;
  panelShadow(ctx, 8, y, VIEW_W - 16, 60, 12);
  ctx.fillStyle = alpha(V7.cream, 0.97);
  roundRect(ctx, 8, y, VIEW_W - 16, 60, 12);
  ctx.fill();
  panelSheen(ctx, 8, y, VIEW_W - 16);
  ctx.strokeStyle = mix(V7.cream, V7.wood, 0.45);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Seed pouch: every crop, its count, and what one more seed costs.
  ctx.textAlign = 'left';
  ctx.font = font(13, 700);
  ctx.fillStyle = alpha(V7.ink, 0.6);
  ctx.fillText('SEED POUCH', 24, y + 16);
  CROPS.forEach((crop, i) => {
    const sx = 24 + i * 92;
    const selected = state.gardener.tool === 'seeds' && state.gardener.seedId === crop.id;
    const owned = state.seeds[crop.id] || 0;
    ctx.fillStyle = selected ? mix(V7.sun, V7.cream, 0.55) : owned > 0 ? V7.cream : mix(V7.cream, V7.soil, 0.25);
    roundRect(ctx, sx, y + 22, 84, 32, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? V7.sun : mix(V7.cream, V7.wood, 0.45);
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = CROP_LOOK[crop.id].fruit;
    ctx.beginPath(); ctx.arc(sx + 14, y + 38, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = V7.ink;
    ctx.font = font(14, 700);
    ctx.fillText(`×${owned}`, sx + 26, y + 43);
    ctx.fillStyle = alpha(V7.ink, 0.6);
    ctx.font = font(11, 500);
    ctx.fillText(`🪙${crop.seedCost}`, sx + 52, y + 43);
    if (isStarCrop(crop.id, state.day)) {
      ctx.fillStyle = V7.sun;
      ctx.font = font(13, 700);
      ctx.fillText('★', sx + 72, y + 35);
    }
  });

  // Harvest basket: what the season has paid for so far.
  const bx = 600;
  ctx.font = font(13, 700);
  ctx.fillStyle = alpha(V7.ink, 0.6);
  ctx.fillText('HARVEST', bx, y + 16);
  const harvested = CROPS.filter((c) => (state.basket[c.id] || 0) > 0);
  if (harvested.length === 0) {
    ctx.font = font(13, 500);
    ctx.fillStyle = alpha(V7.ink, 0.6);
    ctx.fillText('nothing yet — ripe crops glow gold', bx, y + 40);
  } else {
    harvested.forEach((crop, i) => {
      ctx.fillStyle = CROP_LOOK[crop.id].fruit;
      ctx.beginPath(); ctx.arc(bx + i * 52 + 8, y + 38, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = V7.ink;
      ctx.font = font(15, 700);
      ctx.fillText(`×${state.basket[crop.id]}`, bx + i * 52 + 20, y + 43);
    });
  }

  // The season calendar: three seasons, five days each, today ringed.
  const cx = 950;
  ctx.font = font(13, 700);
  ctx.fillStyle = alpha(V7.ink, 0.6);
  ctx.fillText('SEASON CALENDAR', cx, y + 16);
  SEASONS.forEach((name, s) => {
    const sx = cx + s * 104;
    const active = seasonOf(state.day) === s;
    ctx.fillStyle = active ? mix(V7.sun, V7.cream, 0.55) : 'transparent';
    roundRect(ctx, sx - 4, y + 22, 98, 32, 8);
    ctx.fill();
    ctx.font = font(13, 700);
    ctx.fillStyle = active ? V7.ink : alpha(V7.ink, 0.6);
    ctx.fillText(name, sx + 6, y + 34);
    if (active) {
      // A gold star marks the season in play, so the calendar reads at a glance.
      ctx.fillStyle = V7.sun;
      ctx.fillText('★', sx + 6 + ctx.measureText(name).width + 4, y + 34);
    }
    for (let d = 0; d < 5; d++) {
      const day = s * 5 + d + 1;
      const dx = sx + 10 + d * 17;
      const done = day < state.day;
      const today = day === state.day;
      // Market days wear gold on the calendar, so the stall days are
      // visible before the season even starts.
      ctx.fillStyle = isMarketDay(day) ? V7.sun : done ? V7.deepLeaf : mix(V7.cream, V7.soil, 0.3);
      ctx.beginPath(); ctx.arc(dx, y + 46, today ? 7 : 6, 0, Math.PI * 2); ctx.fill();
      if (isMarketDay(day)) {
        ctx.strokeStyle = alpha(V7.ink, 0.6);
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(dx, y + 46, 6, 0, Math.PI * 2); ctx.stroke();
      }
      if (today) {
        ctx.strokeStyle = V7.sun;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(dx, y + 46, 9, 0, Math.PI * 2); ctx.stroke();
      }
      // A little bug marks the morning the aphids first arrive, so the
      // warning has somewhere to point.
      if (day === firstAphidDay()) {
        ctx.font = font(11, 700);
        ctx.textAlign = 'center';
        ctx.fillText('🐛', dx, y + 50);
        ctx.textAlign = 'left';
      }
    }
  });
  // The season's star crop, named so the choice is visible.
  const star = cropById(starCropOf(state.day));
  ctx.fillStyle = V7.sun;
  ctx.font = font(14, 700);
  ctx.textAlign = 'right';
  ctx.fillText(`★ ${star.name} pays double`, VIEW_W - 24, y + 16);
  ctx.textAlign = 'left';
}

// Hint pills above the bottom bar: while the seed pouch is open, the
// fertilizer deal and the chosen crop's companion; while the can is in
// hand, the golden-can deal. The prices live where the choice is made.
function drawCompanionHint(ctx, state) {
  const tool = state.gardener.tool;
  const pill = (text, y, accent) => {
    ctx.font = font(14, 700);
    const w = ctx.measureText(text).width + 28;
    panelShadow(ctx, (VIEW_W - w) / 2, y, w, 28, 14);
    ctx.fillStyle = alpha(V7.cream, 0.95);
    roundRect(ctx, (VIEW_W - w) / 2, y, w, 28, 14);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = shade(accent, 0.85);
    ctx.textAlign = 'center';
    ctx.fillText(text, VIEW_W / 2, y + 19);
    ctx.textAlign = 'left';
  };
  if (tool === 'seeds') {
    pill(`✦ F — fertilizer ${FERTILIZER_COST}🪙: +2 growth now, once a day per bed`, 584, V7.sun);
    const friend = companionOf(state.gardener.seedId);
    if (friend) {
      const crop = cropById(state.gardener.seedId);
      pill(`♥ ${crop.name} grows faster beside ${cropById(friend).name} — plant them side by side`, 616, V7.red);
    }
    return;
  }
  if (tool === 'water' && !state.gardener.canUpgraded) {
    pill(`G — golden can ${CAN_UPGRADE_COST}🪙: 12 pours instead of 8, this season only`, 616, V7.sun);
  }
}

const SEASONS = ['Spring', 'Summer', 'Autumn'];

function drawToast(ctx, state) {
  if (!state.toast) return;
  const age = Date.now() - state.toast.at;
  if (age > 2600) { state.toast = null; return; }
  ctx.globalAlpha = age > 2000 ? 1 - (age - 2000) / 600 : 1;
  ctx.font = font(16, 700);
  const w = ctx.measureText(state.toast.text).width + 32;
  panelShadow(ctx, (VIEW_W - w) / 2, 66, w, 34, 10);
  ctx.fillStyle = alpha(V7.ink, 0.88);
  roundRect(ctx, (VIEW_W - w) / 2, 66, w, 34, 10);
  ctx.fill();
  ctx.fillStyle = V7.cream;
  ctx.textAlign = 'center';
  ctx.fillText(state.toast.text, VIEW_W / 2, 89);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

// ---- screens -----------------------------------------------------------------

function drawTitle(ctx, state, time) {
  ctx.fillStyle = alpha(V7.ink, 0.45);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panelShadow(ctx, 280, 130, 720, 420, 20);
  ctx.fillStyle = alpha(V7.cream, 0.96);
  roundRect(ctx, 280, 130, 720, 420, 20);
  ctx.fill();
  panelSheen(ctx, 280, 130, 720);
  ctx.strokeStyle = mix(V7.cream, V7.wood, 0.45);
  ctx.lineWidth = 3;
  ctx.stroke();

  // Bunting across the top of the panel, so the title feels like a party.
  ctx.strokeStyle = V7.wood;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(300, 148);
  ctx.quadraticCurveTo(640, 176, 980, 148);
  ctx.stroke();
  const buntColors = BUNTING_COLORS;
  for (let i = 0; i < 9; i++) {
    const bx = 330 + i * 76;
    const by = 152 + Math.sin((i / 8) * Math.PI) * 12;
    ctx.fillStyle = buntColors[i % buntColors.length];
    ctx.beginPath();
    ctx.moveTo(bx - 11, by);
    ctx.lineTo(bx + 11, by);
    ctx.lineTo(bx, by + 18);
    ctx.closePath();
    ctx.fill();
  }
  // Little blooms in the panel's corners.
  ctx.fillStyle = V7.red;
  for (const [fx, fy] of [[306, 522], [974, 522], [306, 158], [974, 158]]) {
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = V7.sun;
    ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = V7.red;
  }
  // Petals drifting around the panel, so the title screen is alive too.
  for (const b of seasonBits.slice(0, 8)) {
    const py = ((b.off + time * b.speed * 0.05) % (VIEW_H + 40)) - 20;
    const px = b.x + Math.sin(time * 0.001 + b.phase) * 18;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.sin(time * 0.0015 + b.phase) * 0.9);
    ctx.fillStyle = alpha(V7.red, 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, b.size, b.size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = V7.deepLeaf;
  ctx.font = font(54, 700);
  ctx.fillText('Sunnypatch Garden', VIEW_W / 2, 205);
  ctx.fillStyle = alpha(V7.ink, 0.6);
  ctx.font = font(18, 500);
  ctx.fillText('A cozy season of planting, watering and harvesting', VIEW_W / 2, 240);

  ctx.fillStyle = V7.ink;
  ctx.font = font(16, 500);
  const lines = [
    `Goal: earn ${SEASON_GOAL_COINS} coins in 15 days — market days 5, 10, 15 pay 1.5×`,
    'Click a bed to walk there and use your tool · 1–5 switch tools · F fertilize · G golden can',
    'Star crop pays double: Spring lettuce · Summer tomato · Autumn pumpkin',
    'Friends grow faster side by side: Radish ♥ Lettuce · Sunflower ♥ Tomato',
    'Rain waters every bed for free · sunflowers call bees that help neighbours',
    'Watering can empty? Walk up to the pond — it refills free',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 284 + i * 26));

  const pulse = 0.6 + 0.4 * Math.sin(time * 0.004);
  ctx.fillStyle = alpha(V7.deepLeaf, pulse);
  ctx.font = font(24, 700);
  if (state.hasSave) {
    ctx.fillText('💾 Saved garden found — press C to continue', VIEW_W / 2, 440);
    ctx.fillText('Press Enter or click to start a new season', VIEW_W / 2, 470);
  } else {
    ctx.fillText('Press Enter or click to start', VIEW_W / 2, 470);
  }
  ctx.textAlign = 'left';
}

function drawSeasonEnd(ctx, state, time) {
  ctx.fillStyle = alpha(V7.ink, 0.5);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Confetti falling around the panel to celebrate the finished season.
  for (const c of confetti) {
    const cy = ((c.off + time * c.speed * 0.06) % (VIEW_H + 40)) - 20;
    const cx = c.x + Math.sin(time * 0.001 + c.spin) * 24;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.001 + c.spin);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  panelShadow(ctx, 340, 120, 600, 440, 20);
  ctx.fillStyle = alpha(V7.cream, 0.97);
  roundRect(ctx, 340, 120, 600, 440, 20);
  ctx.fill();
  panelSheen(ctx, 340, 120, 600);
  ctx.strokeStyle = mix(V7.cream, V7.wood, 0.45);
  ctx.lineWidth = 3;
  ctx.stroke();
  // Three gold stars above the headline.
  sparkle(ctx, 560, 148, 8, 0.95);
  sparkle(ctx, 640, 138, 10, 1);
  sparkle(ctx, 720, 148, 8, 0.95);

  ctx.textAlign = 'center';
  ctx.fillStyle = V7.deepLeaf;
  ctx.font = font(40, 700);
  ctx.fillText('The season is done!', VIEW_W / 2, 185);
  ctx.fillStyle = alpha(V7.ink, 0.6);
  ctx.font = font(16, 500);
  ctx.fillText('Autumn closes over Sunnypatch Garden', VIEW_W / 2, 214);

  ctx.fillStyle = V7.ink;
  ctx.font = font(30, 700);
  ctx.fillText(`Final score: ${scoreOf(state)}`, VIEW_W / 2, 272);
  ctx.fillStyle = alpha(V7.ink, 0.6);
  ctx.font = font(15, 500);
  ctx.fillText('Score = coins earned + 5 per harvest', VIEW_W / 2, 296);
  // The season goal, met or missed, right under the final score.
  ctx.fillStyle = goalMet(state) ? V7.deepLeaf : shade(V7.red, 0.8);
  ctx.font = font(22, 700);
  ctx.fillText(goalMet(state)
    ? `🎯 Season goal reached — ${state.coinsEarned}/${SEASON_GOAL_COINS} coins!`
    : `🎯 Season goal missed — ${state.coinsEarned}/${SEASON_GOAL_COINS} coins`, VIEW_W / 2, 322);
  ctx.fillStyle = V7.ink;
  ctx.font = font(18, 500);
  const rows = [
    `Coins earned: ${state.coinsEarned}  ·  Coins kept: ${state.coins}`,
    `Crops harvested: ${state.harvests}  ·  Seeds planted: ${state.stats.planted}`,
    `Beds watered: ${state.stats.watered}  ·  Weeds pulled: ${state.stats.weedsPulled}  ·  Aphids shooed: ${state.stats.pestsShooed}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, 348 + i * 32));

  // The best crop of the run.
  const best = Object.entries(state.basket).sort((a, b) => b[1] - a[1])[0];
  if (best) {
    const crop = cropById(best[0]);
    ctx.font = font(16, 500);
    ctx.fillStyle = alpha(V7.ink, 0.6);
    ctx.fillText(`Your best crop: ${crop.name} × ${best[1]}`, VIEW_W / 2, 452);
  }
  ctx.fillStyle = V7.deepLeaf;
  ctx.font = font(22, 700);
  ctx.fillText('Press R to plant another season', VIEW_W / 2, 510);
  ctx.textAlign = 'left';
}

// ---- helper ------------------------------------------------------------------

// A soft drop shadow under a panel, and a pale sheen along its top edge,
// so flat panels read as cards with depth instead of painted rectangles.
function panelShadow(ctx, x, y, w, h, r) {
  ctx.fillStyle = alpha(V7.ink, 0.16);
  roundRect(ctx, x + 1, y + 4, w, h, r);
  ctx.fill();
}

function panelSheen(ctx, x, y, w) {
  ctx.fillStyle = alpha(V7.cream, 0.5);
  roundRect(ctx, x + 8, y + 2, w - 16, 3, 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
