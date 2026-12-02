// Sunnypatch Garden — staged scenes for the screenshots.
// One file, one job: put the garden into a photogenic state for each shot
// (beds at several stages of growth, the watering can in hand, a full
// inventory and the season calendar on screen), then say it is ready.
// Every scene is fixed by the seed, so the same shot always looks the same.

import { CAN_CAPACITY } from './config.js';

function tillAll(state) {
  state.plots.forEach((p) => {
    p.tilled = true;
    p.moisture = 1;
  });
}

function plantAt(state, index, cropId, points) {
  const plot = state.plots[index];
  plot.tilled = true;
  plot.moisture = 2;
  plot.crop = { id: cropId, points };
}

function setCoinsAndSeeds(state, coins, seeds) {
  state.coins = coins;
  state.seeds = { ...seeds };
}

function placeGardener(state, x, y) {
  state.gardener.x = x;
  state.gardener.y = y;
  state.gardener.tool = 'water';
  state.gardener.can = CAN_CAPACITY;
  state.facing = 1;
  state.walkAnim = 0;
}

// The scenes, keyed by the ?shot= query the page reads.
export const SHOTS = {
  // Cover: Spring day 5, MARKET DAY — a garden already full, the stall
  // open at the right edge, the gardener beside it with a basket to sell.
  day(state) {
    tillAll(state);
    state.day = 5;
    setCoinsAndSeeds(state, 48, { radish: 3, lettuce: 2, sunflower: 2, tomato: 1, strawberry: 1, pumpkin: 0 });
    state.basket = { radish: 3, lettuce: 1, tomato: 1 };
    state.coinsEarned = 64;
    state.harvests = 5;
    // All 24 beds planted: seeds, sprouts, bushes and ripe crops side by side.
    plantAt(state, 0, 'radish', 1);
    plantAt(state, 1, 'lettuce', 1);
    plantAt(state, 2, 'tomato', 2);
    plantAt(state, 3, 'sunflower', 2);
    plantAt(state, 4, 'strawberry', 0);
    // One bed left weedy on purpose: the garden is full, but it still
    // needs tending — the weed reads clearly on its own bed.
    plantAt(state, 6, 'lettuce', 0);
    plantAt(state, 7, 'radish', 0);
    plantAt(state, 8, 'strawberry', 2);
    plantAt(state, 9, 'tomato', 3);
    plantAt(state, 10, 'sunflower', 1);
    plantAt(state, 11, 'lettuce', 2);
    plantAt(state, 12, 'sunflower', 1);
    plantAt(state, 13, 'lettuce', 2);
    plantAt(state, 14, 'radish', 1);
    plantAt(state, 15, 'tomato', 1);
    plantAt(state, 16, 'pumpkin', 2);
    plantAt(state, 17, 'strawberry', 3);
    plantAt(state, 18, 'tomato', 0);
    plantAt(state, 19, 'strawberry', 0);
    plantAt(state, 20, 'sunflower', 2);
    plantAt(state, 21, 'lettuce', 1);
    plantAt(state, 22, 'pumpkin', 4);
    plantAt(state, 23, 'radish', 1);
    state.plots[5].weed = true;
    // Two beds fed with fertilizer this morning: gold sparkles and a
    // star on the bed, so the dose reads in the picture.
    state.plots[2].fertilized = true;
    state.plots[9].fertilized = true;
    // One bed left thirsty on purpose: a wilted radish beside healthy
    // beds, so thirst reads against the green around it.
    state.plots[14].wilted = true;
    state.plots[14].dryStreak = 2;
    state.plots[14].moisture = 0;
    // Bees out from the tall sunflowers, ringing the beds they help.
    state.bees = [{ from: 3, to: 2 }, { from: 20, to: 21 }];
    // The gardener stands beside the market stall, basket full — the
    // stall's "Press E" hint shows over the counter.
    placeGardener(state, 1066, 320);
    state.dayTimeLeft = 52;
  },

  // Summer day 10: MARKET DAY again — the garden in full leaf, sunflowers
  // calling bees, the golden can in hand, the stall open.
  summer(state) {
    tillAll(state);
    state.day = 10;
    setCoinsAndSeeds(state, 96, { radish: 2, lettuce: 3, sunflower: 1, tomato: 2, strawberry: 2, pumpkin: 1 });
    state.basket = { radish: 4, lettuce: 2, sunflower: 1, tomato: 2, strawberry: 2, pumpkin: 1 };
    state.coinsEarned = 148;
    state.harvests = 12;
    plantAt(state, 0, 'tomato', 3);
    plantAt(state, 1, 'sunflower', 2);
    plantAt(state, 2, 'pumpkin', 3);
    plantAt(state, 3, 'strawberry', 3);
    plantAt(state, 4, 'lettuce', 2);
    plantAt(state, 5, 'tomato', 2);
    plantAt(state, 6, 'sunflower', 2);
    plantAt(state, 7, 'pumpkin', 4);
    plantAt(state, 8, 'radish', 1);
    plantAt(state, 9, 'tomato', 3);
    plantAt(state, 10, 'strawberry', 2);
    plantAt(state, 11, 'lettuce', 1);
    plantAt(state, 12, 'pumpkin', 2);
    plantAt(state, 13, 'sunflower', 2);
    plantAt(state, 14, 'tomato', 1);
    plantAt(state, 15, 'radish', 1);
    plantAt(state, 16, 'pumpkin', 3);
    // One bed left weedy on purpose, so the weed reads clearly.
    plantAt(state, 18, 'lettuce', 2);
    plantAt(state, 19, 'strawberry', 3);
    plantAt(state, 20, 'pumpkin', 3);
    plantAt(state, 21, 'tomato', 2);
    plantAt(state, 22, 'sunflower', 2);
    plantAt(state, 23, 'radish', 1);
    state.bees = [{ from: 1, to: 0 }, { from: 6, to: 7 }, { from: 13, to: 12 }, { from: 22, to: 21 }];
    state.plots[17].weed = true;
    // Two fertilized beds, and one wilted radish for the thirst contrast.
    state.plots[0].fertilized = true;
    state.plots[9].fertilized = true;
    state.plots[8].wilted = true;
    state.plots[8].dryStreak = 2;
    state.plots[8].moisture = 0;
    // A clear summer day: no rain streaks over the picture, so the bees
    // and the sunflowers read cleanly in the thumbnail. Rain still
    // happens in the game itself, just not in this shot.
    placeGardener(state, 1066, 320);
    // The golden can, bought this season: twelve pours, gold in the hand
    // and gold in the toolbar.
    state.gardener.canUpgraded = true;
    state.gardener.canCapacity = 12;
    state.gardener.can = 12;
    state.dayTimeLeft = 40;
  },

  // Autumn day 12: pumpkins ripe, the basket full, an aphid to shoo.
  harvest(state) {
    tillAll(state);
    state.day = 12;
    setCoinsAndSeeds(state, 168, { radish: 1, lettuce: 1, sunflower: 0, tomato: 1, strawberry: 1, pumpkin: 2 });
    state.basket = { radish: 6, lettuce: 4, tomato: 5, strawberry: 3, sunflower: 2, pumpkin: 1 };
    state.coinsEarned = 232;
    state.harvests = 23;
    plantAt(state, 0, 'pumpkin', 4);
    plantAt(state, 1, 'tomato', 3);
    plantAt(state, 2, 'pumpkin', 4);
    plantAt(state, 3, 'strawberry', 3);
    plantAt(state, 4, 'tomato', 3);
    plantAt(state, 5, 'lettuce', 2);
    plantAt(state, 6, 'pumpkin', 3);
    plantAt(state, 7, 'tomato', 3);
    plantAt(state, 8, 'radish', 1);
    plantAt(state, 9, 'pumpkin', 4);
    plantAt(state, 10, 'strawberry', 2);
    plantAt(state, 11, 'tomato', 2);
    plantAt(state, 12, 'lettuce', 1);
    plantAt(state, 13, 'pumpkin', 4);
    plantAt(state, 14, 'radish', 1);
    plantAt(state, 15, 'tomato', 3);
    // One bed left weedy on purpose, so the weed reads clearly.
    plantAt(state, 17, 'tomato', 2);
    plantAt(state, 18, 'sunflower', 2);
    plantAt(state, 19, 'strawberry', 3);
    plantAt(state, 20, 'pumpkin', 2);
    plantAt(state, 21, 'lettuce', 2);
    plantAt(state, 22, 'strawberry', 2);
    plantAt(state, 23, 'pumpkin', 4);
    state.plots[3].pest = true;
    state.plots[16].weed = true;
    // Two beds left thirsty on purpose: a wilted radish beside a ripe
    // pumpkin, and a wilted ripe pumpkin between healthy beds — the
    // wilt reads against the healthy green around it.
    state.plots[8].wilted = true;
    state.plots[8].dryStreak = 2;
    state.plots[8].moisture = 0;
    state.plots[13].wilted = true;
    state.plots[13].dryStreak = 2;
    state.plots[13].moisture = 0;
    // Two fertilized beds, and a bee out from the tall sunflower.
    state.plots[1].fertilized = true;
    state.plots[4].fertilized = true;
    state.bees = [{ from: 18, to: 17 }];
    placeGardener(state, 640, 595);
    // Seed pouch open: the fertilizer pill and the lettuce companion
    // hint show above the bottom bar.
    state.gardener.tool = 'seeds';
    state.gardener.seedId = 'lettuce';
    state.dayTimeLeft = 28;
  },

  // The season-end screen, over a garden that paid off.
  season(state) {
    SHOTS.harvest(state);
    state.day = 15;
    state.over = true;
    state.coins = 186;
    state.coinsEarned = 268;
    state.harvests = 26;
    state.stats = { planted: 34, watered: 41, weedsPulled: 9, pestsShooed: 6 };
    state.basket = { radish: 7, lettuce: 5, tomato: 6, strawberry: 4, sunflower: 2, pumpkin: 2 };
    placeGardener(state, 640, 595);
  },
};

// Run one named scene against a fresh state. Unknown names fall back
// to the cover scene. The page is marked ready by main.js once the
// photo atlases have loaded, so screenshots never catch a half-loaded
// garden.
export function stageShot(state, name) {
  const scene = SHOTS[name] || SHOTS.day;
  scene(state);
  state.started = true;
  state.shot = true;
  state.dayTimeLeft = state.dayTimeLeft ?? 60;
}

export const SHOT_NAMES = Object.keys(SHOTS);
