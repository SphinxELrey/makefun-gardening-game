// Sunnypatch Garden — tuning constants.
// One file, one job: every number that shapes the game lives here so the
// rest of the code reads as rules, not magic numbers.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The garden grid: 6 beds across, 4 down.
export const COLS = 6;
export const ROWS = 4;
export const PLOT_W = 118;
export const PLOT_H = 92;
export const PLOT_GAP_X = 26;
export const PLOT_GAP_Y = 22;
export const GARDEN_X = 214;
export const GARDEN_Y = 128;

// A day lasts 90 seconds of play; the run is one season of 15 days.
export const DAY_SECONDS = 90;
export const DAYS_PER_SEASON = 5;
export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn'];
export const TOTAL_DAYS = SEASON_NAMES.length * DAYS_PER_SEASON;

// The gardener walks this fast (pixels per second).
export const WALK_SPEED = 250;

// The watering can holds 8 pours; the pond refills it for free.
export const CAN_CAPACITY = 8;

// Soil holds 0..2 water; a watered day end spends 1. Water carries over.
export const MOISTURE_MAX = 2;

// Tools, in toolbar order.
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'till soil · pull weeds · uproot crops' },
  { id: 'seeds', name: 'Seeds', key: '2', hint: 'plant the chosen crop' },
  { id: 'water', name: 'Watering can', key: '3', hint: 'water a bed' },
  { id: 'sickle', name: 'Sickle', key: '4', hint: 'harvest ripe crops' },
  { id: 'net', name: 'Bug net', key: '5', hint: 'shoo aphids away' },
];

// Crops. growDays is how many watered day-ends a crop needs to ripen.
// Each crop pays on its own schedule: quick radishes or slow pumpkins.
export const CROPS = [
  {
    id: 'radish', name: 'Radish', growDays: 1, seedCost: 2, sell: 6,
    leaf: '#3f9e4d', fruit: '#e2546e', seed: '#f2c14e',
    blurb: 'Quick and crunchy',
  },
  {
    id: 'lettuce', name: 'Lettuce', growDays: 2, seedCost: 4, sell: 12,
    leaf: '#7cc24a', fruit: '#a8d94e', seed: '#8fd14f',
    blurb: 'Leafy and calm',
  },
  {
    id: 'sunflower', name: 'Sunflower', growDays: 2, seedCost: 5, sell: 11,
    leaf: '#4d8f3a', fruit: '#f7b500', seed: '#6b4a2b',
    blurb: 'Calls the bees',
  },
  {
    id: 'tomato', name: 'Tomato', growDays: 3, seedCost: 8, sell: 22,
    leaf: '#3d8b40', fruit: '#e23b2e', seed: '#d97b4f',
    blurb: 'Round and red',
  },
  {
    id: 'strawberry', name: 'Strawberry', growDays: 3, seedCost: 10, sell: 26,
    leaf: '#2f7d32', fruit: '#ff4d6d', seed: '#ff8fa3',
    blurb: 'Sweet as summer',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', growDays: 4, seedCost: 15, sell: 40,
    leaf: '#2e7d32', fruit: '#f2820a', seed: '#f7b500',
    blurb: 'Slow and grand',
  },
];

// The season's star crop pays double while its season lasts.
export const STAR_CROP = ['lettuce', 'tomato', 'pumpkin'];

// Companion planting: these pairs grow faster side by side — a crop with
// its friend in a neighbouring bed banks one extra growth point a day.
// Strawberry and pumpkin keep to themselves.
export const COMPANIONS = {
  radish: 'lettuce',
  lettuce: 'radish',
  sunflower: 'tomato',
  tomato: 'sunflower',
};

// Rain: on about one day in four (never day 1) rain waters every tilled
// bed for free, so the day's growth costs no water at all.
export const RAIN_CHANCE = 0.25;

// Each season's own light: spring soft pink, summer warm gold, autumn
// amber. The grass wears the season's tint so it reads at a glance.
export const SEASON_TINTS = [
  { glow: 'rgba(255,170,200,0.12)', grass: '#93cf6b' }, // Spring
  { glow: 'rgba(255,200,60,0.10)', grass: '#8fce62' },  // Summer
  { glow: 'rgba(220,130,40,0.12)', grass: '#86bd58' },  // Autumn
];

// The season goal: earn this many coins in one season. A good run
// pays around 230–270 coins, so 250 is a stretch goal, not a given —
// the bar should feel earned when it fills, and the season-end screen
// says plainly whether the goal was met.
export const SEASON_GOAL_COINS = 250;

// Wilting: a planted crop left dry (moisture 0) at two day-ends in a
// row wilts. Water — or rain — saves it before it is too late, and a
// wilted crop stops growing until it is watered again.
export const WILT_AFTER_DRY_DAYS = 2;
// A wilted crop still sells, but for half its price while it stays wilted.
export const WILT_VALUE_RATE = 0.5;

// What the gardener starts with.
export const START_COINS = 20;
export const START_SEEDS = { radish: 4, lettuce: 2, sunflower: 1, tomato: 0, strawberry: 0, pumpkin: 0 };

// Pests and weeds. Aphids arrive from day 3; weeds sprout on empty beds.
export const PEST_FIRST_DAY = 3;
export const PESTS_PER_DAY = [0, 1, 1, 2];
export const WEEDS_PER_DAY = [0, 1, 1, 2];

// Market day: on days 5, 10 and 15 a stall opens at the garden's right
// edge, buying the harvest basket back at one and a half times the
// usual price — a good reason to hold a harvest for the market.
export const MARKET_DAYS = [5, 10, 15];
export const MARKET_RATE = 1.5;
export const MARKET = { x: 1150, y: 300 };

// Fertilizer: 15 coins for two growth points at once, on the bed at the
// gardener's feet. One dose per bed per day — the soil can only take
// so much richness before it stops helping.
export const FERTILIZER_COST = 15;
export const FERTILIZER_POINTS = 2;

// The golden can: 40 coins for a bigger can (12 pours instead of 8)
// that stays golden until the season turns, then goes back to plain tin.
export const CAN_UPGRADE_COST = 40;
export const CAN_UPGRADED_CAPACITY = 12;

// Compost: a pulled weed feeds the nearest growing bed one point at once.
export const COMPOST_POINTS = 1;

// Palette: the garden's own warm greens and earth.
export const COLORS = {
  grassLight: '#8fce62',
  grassDark: '#79bd4f',
  grassEdge: '#6aa844',
  soilDry: '#9a6b45',
  soilWet: '#6e4a2f',
  soilTilled: '#8a5a38',
  path: '#e8d9a8',
  fence: '#b08954',
  pond: '#5fb8d9',
  pondDeep: '#3f97bd',
  wood: '#8a6a42',
  panel: '#fff8e6',
  panelEdge: '#d9c48f',
  ink: '#3d2b1f',
  inkSoft: '#7a6a55',
  gold: '#f7b500',
  red: '#e23b2e',
};

// Pond position (world coordinates, centre + radius).
export const POND = { x: 128, y: 300, r: 62 };

// Refill reach: walking up to the pond tops the can up for free. The
// pond's push-out ring sits at POND.r + 14, so the click target and the
// walk target must both live outside it — the old walk target sat 6px
// inside the ring, and the arrival check (strictly under 6px) could
// never fire, so the gardener jittered at the pond edge forever.
export const POND_REFILL_RADIUS = POND.r + 24; // near enough to dip the can in
export const POND_CLICK_RADIUS = POND.r + 30;  // a finger-sized tap target
export const POND_WALK_OFFSET = POND.r + 22;   // walk target, outside the ring

// Where the gardener starts the run.
export const SPAWN = { x: 640, y: 610 };
