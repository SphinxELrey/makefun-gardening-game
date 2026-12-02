// Sunnypatch Garden v7 — the visual direction, as code.
// One file, one job: every colour the eye sees, and the light that falls
// on it. The whole game draws from nine colours only (v7-ref/PALETTE.md):
// cream paper, sage grass, deep leaf, warm soil, wood, pond blue, apple
// red, sunflower yellow, brown ink. Nothing else is picked freehand —
// lighter or darker tones come from shade() or mix() of two of the nine,
// or from one of the nine at an alpha, so the hues never drift.
//
// The light: one warm afternoon sun from the upper left. Every shadow
// falls to the lower right, soft. Lit faces are warm; shaded faces lean
// a little cool (a touch of pond blue in the alpha).

export const V7 = {
  cream: '#F7ECD7', // paper, panel base, blossom, highlights
  sage: '#A8C686', // grass, pale leaves, lettuce
  deepLeaf: '#7BA05B', // leaves, canopy shade, done marks
  soil: '#C68A5B', // tilled beds, autumn leaves
  wood: '#A9704C', // fence, trunks, buckets, seed discs
  pond: '#7FB3D5', // pond water, apron, rain
  red: '#D94F3D', // apples, radish, berries, hearts
  sun: '#F2C14E', // sunflowers, bees, gold accents
  ink: '#4A3728', // every outline, every word
};

// Scale a hex colour darker (<1) or lighter (>1). The hue stays in the
// palette — this only turns the light up or down on one of the nine.
export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Blend two of the nine, t of the way from a to b. For tints that sit
// between two palette colours — a pale sunlit chip, a warm shadow.
export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round((((pa >> 16) & 255) * (1 - t)) + (((pb >> 16) & 255) * t));
  const g = Math.round((((pa >> 8) & 255) * (1 - t)) + (((pb >> 8) & 255) * t));
  const bl = Math.round((((pa & 255)) * (1 - t)) + ((pb & 255) * t));
  return `rgb(${r},${g},${bl})`;
}

// One of the nine at an alpha — the only other way a colour appears.
export function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// How each crop looks, in palette colours only. `leaf` is the plant's
// green, `fruit` its identity colour (also the dot in the seed pouch),
// `seed` the colour of its seed. Dark and light leaves are shade() of
// the same green at the drawing site.
export const CROP_LOOK = {
  radish: { leaf: V7.deepLeaf, fruit: V7.red, seed: V7.sun },
  lettuce: { leaf: V7.sage, fruit: V7.sage, seed: V7.sun },
  sunflower: { leaf: V7.deepLeaf, fruit: V7.sun, seed: V7.wood },
  tomato: { leaf: V7.deepLeaf, fruit: V7.red, seed: V7.soil },
  strawberry: { leaf: V7.deepLeaf, fruit: V7.red, seed: V7.cream },
  pumpkin: { leaf: V7.sage, fruit: shade(V7.sun, 0.78), seed: V7.sun },
};

// The trees wear the season: cream blossom in spring, deep green with
// red fruit in summer, warm soil-brown leaves with red apples in autumn.
export const TREE_LOOK = [
  { base: V7.sage, dark: V7.deepLeaf, light: V7.cream, fruit: V7.cream },
  { base: V7.deepLeaf, dark: shade(V7.deepLeaf, 0.7), light: V7.sage, fruit: V7.red },
  { base: V7.soil, dark: V7.wood, light: V7.sun, fruit: V7.red },
];

// The season's wash over the grass — the same sage lawn every season,
// with a faint warm veil on top so the season still reads at a glance.
export const SEASON_LOOK = [
  { glow: alpha(V7.cream, 0.10) }, // Spring: soft paper light
  { glow: alpha(V7.sun, 0.08) }, // Summer: warm gold
  { glow: alpha(V7.soil, 0.10) }, // Autumn: amber
];

// Small bright things, all from the palette.
export const FLOWER_COLORS = [V7.red, V7.sun, V7.cream, V7.pond];
export const BUTTERFLY_COLORS = [V7.red, V7.sun, V7.cream, V7.pond, V7.deepLeaf, V7.soil];
export const CONFETTI_COLORS = [V7.red, V7.sun, V7.pond, V7.deepLeaf, V7.cream, V7.soil];
export const BUNTING_COLORS = [V7.red, V7.sun, V7.pond, V7.deepLeaf, V7.cream];

// The display font, loaded from game/fonts/Fredoka.woff2 (offline) —
// with a rounded system fallback if the file ever fails to load.
export const FONT_FAMILY = "'Fredoka', 'Trebuchet MS', system-ui, sans-serif";

// Canvas font strings: Fredoka for everything the player reads, so the
// title, the HUD and the toasts all speak in the same voice.
export function font(px, weight = 600) {
  return `${weight} ${px}px ${FONT_FAMILY}`;
}
