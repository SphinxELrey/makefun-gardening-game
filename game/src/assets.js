// Sunnypatch Garden v8 — realistic photo assets.
// One file, one job: load the five generated photo atlases from
// game/assets/, chroma-key the magenta studio background out of the
// sprite sheets, and hand render.js small draw helpers for each one.
// The photos were generated for this game (one garden, one afternoon
// light); nothing here is a web photo or another game's art.
//
// Safety: in a non-DOM environment (the Node logic tests) nothing is
// loaded and every helper returns false, so render.js falls back to
// its v7 code-drawn art. In the browser, if any image fails to load,
// the same fallback applies — the game never breaks on a missing photo.

import { TREE_LOOK, V7 } from './palette.js';

// Magenta is the studio background of the sprite sheets. A pixel is
// "background" when magenta dominates it — red and blue both far above
// green — which also catches the pinkish soft shadows the generator
// baked under the plants and the JPEG bleed at leaf edges. Real plant
// colours are safe: reds have almost no blue (radish, tomato, cherry),
// pinks are too pale (blossom), yellows and greens have blue below
// green. A near-magenta fringe pixel is faded hard, and one final
// erosion pass drops the outermost pixel ring, so no pink outline
// survives around a sprite.
function keyOut(canvas) {
  const cc = canvas.getContext('2d');
  const img = cc.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const w = canvas.width;
  const h = canvas.height;
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = d[i * 4];
    const g = d[i * 4 + 1];
    const b = d[i * 4 + 2];
    if (r - g > 55 && b - g > 55 && r > 110 && b > 110) {
      alpha[i] = 0;
    } else if (r - g > 25 && b - g > 25 && r > 100 && b > 100) {
      alpha[i] = 64;
    } else {
      alpha[i] = 255;
    }
  }
  // One-pixel erosion: a kept pixel touching a cut pixel is cut too.
  const eroded = new Uint8Array(alpha);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha[i] === 0) continue;
      const cut = (x > 0 && alpha[i - 1] === 0)
        || (x < w - 1 && alpha[i + 1] === 0)
        || (y > 0 && alpha[i - w] === 0)
        || (y < h - 1 && alpha[i + w] === 0);
      if (cut) eroded[i] = 0;
    }
  }
  for (let i = 0; i < w * h; i++) {
    d[i * 4 + 3] = eroded[i] === 0 ? 0 : Math.min(d[i * 4 + 3], eroded[i]);
  }
  cc.putImageData(img, 0, 0);
  return canvas;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function toCanvas(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  return c;
}

// ---- measured rects, in the final (downscaled) image pixels ---------------

// crops.jpg is 1440x960: 6 rows (one crop each, in CROPS order) by
// 4 columns (growth stages 0-3). The rects below are tight boxes
// around each plant, measured off the atlas; the helper adds a small
// margin at draw time so no leaf tip is clipped.
const CROP_BOXES = [
  // radish
  [[212, 98, 54, 62], [475, 80, 94, 80], [726, 8, 230, 152], [1058, 17, 218, 143]],
  // lettuce
  [[203, 263, 68, 53], [462, 228, 125, 92], [732, 160, 197, 160], [1060, 160, 212, 160]],
  // sunflower
  [[193, 408, 89, 56], [467, 320, 116, 160], [750, 320, 176, 160], [1060, 320, 203, 160]],
  // tomato
  [[200, 542, 71, 56], [440, 509, 146, 130], [714, 479, 228, 160], [1044, 479, 254, 160]],
  // strawberry
  [[185, 660, 97, 82], [458, 642, 128, 122], [728, 639, 213, 160], [1037, 639, 237, 160]],
  // pumpkin
  [[188, 816, 76, 58], [437, 801, 149, 101], [718, 799, 265, 160], [1038, 799, 253, 160]],
];

const CROP_IDS = ['radish', 'lettuce', 'sunflower', 'tomato', 'strawberry', 'pumpkin'];

// env.jpg is 1200x1200, a 2x2 sheet: pond, apple tree, cherry tree,
// and a stones-and-wildflowers cluster.
const ENV_CELLS = {
  pond: { x: 8, y: 8, w: 580, h: 586 },
  apple: { x: 612, y: 8, w: 580, h: 586 },
  cherry: { x: 8, y: 616, w: 580, h: 576 },
  cluster: { x: 612, y: 616, w: 580, h: 576 },
};

// gardener.jpg is 1824x608: three frames of the same gardener, hands
// empty. Tight boxes around the figure in each frame.
const GARDENER_FRAMES = [
  { x: 169, y: 34, w: 261, h: 535 },
  { x: 785, y: 26, w: 254, h: 555 },
  { x: 1389, y: 29, w: 259, h: 550 },
];

// soil.jpg is 512x512: dry furrowed soil on top, dark wet soil below,
// split by a dark line around y=260.
const SOIL_DRY = { x: 0, y: 0, w: 512, h: 252 };
const SOIL_WET = { x: 0, y: 272, w: 512, h: 240 };

// ---- loading ---------------------------------------------------------------

let ready = false;
let cropsCanvas = null;
let envCanvas = null;
let gardenerCanvas = null;
let groundCanvas = null;
let soilCanvas = null;
// One tinted copy of each tree canopy per season, baked once at load:
// the photo canopy keeps its shape, the season's colour washes over it.
const treeCanopies = { apple: [], cherry: [] };

function bakeTree(kind, season) {
  const cell = ENV_CELLS[kind];
  const c = document.createElement('canvas');
  c.width = cell.w;
  c.height = cell.h;
  const cc = c.getContext('2d');
  cc.drawImage(envCanvas, cell.x, cell.y, cell.w, cell.h, 0, 0, cell.w, cell.h);
  cc.globalCompositeOperation = 'source-atop';
  cc.globalAlpha = 0.28;
  cc.fillStyle = TREE_LOOK[season].base;
  cc.fillRect(0, 0, cell.w, cell.h);
  cc.globalAlpha = 1;
  cc.globalCompositeOperation = 'source-over';
  return c;
}

export const assetsReady = (() => {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }
  const jobs = [
    loadImage('assets/crops.jpg'),
    loadImage('assets/env.jpg'),
    loadImage('assets/gardener.jpg'),
    loadImage('assets/ground.jpg'),
    loadImage('assets/soil.jpg'),
  ];
  return Promise.all(jobs).then(([crops, env, gardener, ground, soil]) => {
    if (!crops || !env || !gardener || !ground || !soil) return false;
    try {
      cropsCanvas = keyOut(toCanvas(crops));
      envCanvas = keyOut(toCanvas(env));
      gardenerCanvas = keyOut(toCanvas(gardener));
      groundCanvas = toCanvas(ground);
      soilCanvas = toCanvas(soil);
      for (const kind of ['apple', 'cherry']) {
        for (let season = 0; season < 3; season++) {
          treeCanopies[kind][season] = bakeTree(kind, season);
        }
      }
    } catch (err) {
      // A tainted canvas (or any keying failure) must never break the
      // game: fall back to the v7 code-drawn art.
      cropsCanvas = null;
      envCanvas = null;
      gardenerCanvas = null;
      groundCanvas = null;
      soilCanvas = null;
      return false;
    }
    ready = true;
    return true;
  });
})();

export function assetsAvailable() {
  return ready;
}

// ---- draw helpers ----------------------------------------------------------
// Each returns true when it drew, false when photos are unavailable —
// render.js then draws the same thing in v7 code, so the picture is
// never left half-drawn.

// The lawn: one stretch of the real grass texture over the whole view.
export function drawGroundPhoto(ctx, w, h) {
  if (!ready || !groundCanvas) return false;
  ctx.drawImage(groundCanvas, 0, 0, w, h);
  return true;
}

// Tilled soil in a bed: dry furrows, or dark wet soil when watered.
export function drawSoilPhoto(ctx, wet, x, y, w, h) {
  if (!ready || !soilCanvas) return false;
  const r = wet ? SOIL_WET : SOIL_DRY;
  ctx.drawImage(soilCanvas, r.x, r.y, r.w, r.h, x, y, w, h);
  return true;
}

// One plant: the tight atlas box for its crop and stage, fitted into
// an 84x76 box with its base sitting on the bed at baseY.
export function drawCropPhoto(ctx, cropId, stage, cx, baseY, bob) {
  if (!ready || !cropsCanvas) return false;
  const row = CROP_IDS.indexOf(cropId);
  if (row < 0) return false;
  const box = CROP_BOXES[row][Math.max(0, Math.min(3, stage))];
  if (!box) return false;
  const m = 3;
  const sx = Math.max(0, box[0] - m);
  const sy = Math.max(0, box[1] - m);
  const sw = Math.min(cropsCanvas.width - sx, box[2] + m * 2);
  const sh = Math.min(cropsCanvas.height - sy, box[3] + m * 2);
  const scale = Math.min(84 / sw, 76 / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(cropsCanvas, sx, sy, sw, sh, cx - dw / 2, baseY + 8 - dh + bob, dw, dh);
  return true;
}

// A fruit tree: the seasonal canopy photo with a short code trunk
// below it, so it reads as a tree and not a bush.
export function drawTreePhoto(ctx, kind, season, cx, groundY, s) {
  if (!ready) return false;
  const canopy = treeCanopies[kind] && treeCanopies[kind][season];
  if (!canopy) return false;
  const w = 150 * s;
  const h = 130 * s;
  const top = groundY - 148 * s;
  ctx.fillStyle = V7.wood;
  ctx.beginPath();
  ctx.moveTo(cx - 5 * s, groundY + 2);
  ctx.lineTo(cx - 3.5 * s, groundY - 26 * s);
  ctx.lineTo(cx + 3.5 * s, groundY - 26 * s);
  ctx.lineTo(cx + 5 * s, groundY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.drawImage(canopy, cx - w / 2, top, w, h);
  return true;
}

// The pond: the rock-rimmed photo pond, clipped to the pond's ellipse.
export function drawPondPhoto(ctx, cx, cy, rx, ry) {
  if (!ready || !envCanvas) return false;
  const cell = ENV_CELLS.pond;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(envCanvas, cell.x, cell.y, cell.w, cell.h, cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.restore();
  return true;
}

// The gardener: one frame of the photo figure, 72px tall, feet at feetY.
export function drawGardenerPhoto(ctx, frame, cx, feetY) {
  if (!ready || !gardenerCanvas) return false;
  const f = GARDENER_FRAMES[Math.max(0, Math.min(2, frame))];
  const h = 72;
  const w = (h * f.w) / f.h;
  ctx.drawImage(gardenerCanvas, f.x, f.y, f.w, f.h, cx - w / 2, feetY - h, w, h);
  return true;
}
