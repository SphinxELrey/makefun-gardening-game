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

// A day lasts 75 seconds of play; the run is one season of 15 days.
export const DAY_SECONDS = 75;
export const DAYS_PER_SEASON = 5;
export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn'];
export const TOTAL_DAYS = SEASON_NAMES.length * DAYS_PER_SEASON;

// The gardener walks this fast (pixels per second).
export const WALK_SPEED = 215;

// The watering can holds 6 pours; the pond refills it for free.
export const CAN_CAPACITY = 6;

// Soil holds 0..2 water; a watered day end spends 1. Water carries over.
export const MOISTURE_MAX = 2;

// Tools, in toolbar order.
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'till soil · pull weeds' },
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

// What the gardener starts with.
export const START_COINS = 20;
export const START_SEEDS = { radish: 4, lettuce: 2, sunflower: 1, tomato: 0, strawberry: 0, pumpkin: 0 };

// Pests and weeds. Aphids arrive from day 3; weeds sprout on empty beds.
export const PEST_FIRST_DAY = 3;
export const PESTS_PER_DAY = [0, 1, 1, 2];
export const WEEDS_PER_DAY = [0, 1, 1, 2];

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

// Where the gardener starts the run.
export const SPAWN = { x: 640, y: 610 };
