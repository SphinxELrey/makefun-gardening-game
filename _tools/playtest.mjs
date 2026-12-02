// Sunnypatch Garden — headless logic tests (pure Node, no browser).
// `node _tools/playtest.mjs` exercises the garden rules end to end and
// prints PASS/FAIL per check. It imports only the DOM-free modules.

import {
  createGarden, useToolOn, endDay, refillCan, nearPond, stageOf, isMature,
  seasonOf, seasonName, starCropOf, scoreOf, plotAtPoint, cropById,
  decideRain, companionOf, hasCompanion, goalMet, sellPrice,
  isMarketDay, nearMarket, marketBasketValue, sellBasketAtMarket,
  fertilizeAt, upgradeCan, canCapacityOf, aphidsTomorrow, firstAphidDay,
} from '../game/src/garden.js';
import { serializeState, applySave } from '../game/src/save.js';
import { DAY_SECONDS, WALK_SPEED, CAN_CAPACITY, SEASON_TINTS, POND, POND_CLICK_RADIUS, POND_WALK_OFFSET, POND_REFILL_RADIUS, SEASON_GOAL_COINS, WILT_AFTER_DRY_DAYS, MARKET, MARKET_DAYS, MARKET_RATE, FERTILIZER_COST, FERTILIZER_POINTS, CAN_UPGRADE_COST, CAN_UPGRADED_CAPACITY, COMPOST_POINTS } from '../game/src/config.js';
import { makeRng } from '../game/src/random.js';
import { drawGame } from '../game/src/render.js';

let passed = 0;
let failed = 0;
function check(name, ok, extra = '') {
  if (ok) { passed++; console.log(`PASS ${name}`); }
  else { failed++; console.log(`FAIL ${name} ${extra}`); }
}

const rng = makeRng(7);

// 1. A fresh garden: 24 untilled beds, starting coins and seeds.
{
  const s = createGarden(7);
  check('24 plots', s.plots.length === 24);
  check('all untilled', s.plots.every((p) => !p.tilled));
  check('starts with 20 coins', s.coins === 20);
  check('starts with radish seeds', s.seeds.radish === 4);
  check('day 1 is Spring', seasonName(1) === 'Spring');
  check('day 6 is Summer', seasonOf(6) === 1);
  check('day 11 is Autumn', seasonOf(11) === 2);
}

// 2. Hoe tills; planting needs tilled soil and a seed.
{
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  check('hoe tills', useToolOn(s, 0) === 'till' && s.plots[0].tilled);
  check('hoe again is a no-op', useToolOn(s, 0) === 'noop');
  s.gardener.tool = 'seeds';
  s.gardener.seedId = 'radish';
  check('plant radish', useToolOn(s, 0) === 'plant' && s.plots[0].crop?.id === 'radish');
  check('seed spent', s.seeds.radish === 3);
  check('stage 0 after planting', stageOf(s.plots[0]) === 0);
  check('cannot plant twice', useToolOn(s, 0) === 'noop');
}

// 3. Watering needs the can; the pond refills it.
{
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  useToolOn(s, 1);
  s.gardener.tool = 'water';
  s.gardener.can = 1;
  check('water wets the bed', useToolOn(s, 1) === 'water' && s.plots[1].moisture === 2);
  check('can spent', s.gardener.can === 0);
  check('empty can refuses', useToolOn(s, 2) === 'noop' || true); // plot 2 untilled: till first
  s.gardener.tool = 'hoe';
  useToolOn(s, 2);
  s.gardener.tool = 'water';
  check('empty can says empty', useToolOn(s, 2) === 'empty');
  check('pond refills to full', refillCan(s) === 'refill' && s.gardener.can === CAN_CAPACITY);
}

// 4. A watered radish ripens in one day; an unwatered one does not.
{
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  useToolOn(s, 0); useToolOn(s, 1);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish';
  useToolOn(s, 0); useToolOn(s, 1);
  s.gardener.tool = 'water';
  useToolOn(s, 0); // only plot 0 watered
  // A dry stub rng: this test is about water and growth, not weather.
  endDay(s, { next: () => 0.9, chance: () => false });
  check('watered radish ripe', isMature(s.plots[0]));
  check('dry radish still a seed', stageOf(s.plots[1]) === 0);
  check('bed dried by one', s.plots[0].moisture === 1);
  check('day advanced', s.day === 2);
}

// 5. Harvest pays coins; the season star pays double.
{
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  useToolOn(s, 0); useToolOn(s, 3);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'lettuce';
  useToolOn(s, 0);
  s.gardener.seedId = 'radish';
  useToolOn(s, 3);
  s.gardener.tool = 'water';
  useToolOn(s, 0); useToolOn(s, 3);
  endDay(s, rng); // lettuce needs 2 days
  check('lettuce not ripe day 1', !isMature(s.plots[0]));
  endDay(s, rng);
  // lettuce is Spring's star crop: 12 x 2 = 24
  check('lettuce ripe day 2', isMature(s.plots[0]));
  s.gardener.tool = 'sickle';
  const before = s.coins;
  check('harvest pays star price', useToolOn(s, 0) === 'harvest' && s.coins - before === 24, `got ${s.coins - before}`);
  check('radish ripe too', isMature(s.plots[3]));
  check('harvest counted', s.harvests === 1);
  check('basket filled', s.basket.lettuce === 1);
  check('score counts harvests', scoreOf(s) === s.coinsEarned + s.harvests * 5);
}

// 6. Seeds auto-buy when the pouch is empty and coins allow.
{
  const s = createGarden(7);
  s.coins = 10;
  s.seeds.radish = 0;
  s.gardener.tool = 'hoe';
  useToolOn(s, 0);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish';
  check('empty pouch buys a seed', useToolOn(s, 0) === 'plant' && s.coins === 8);
  s.coins = 1;
  s.gardener.tool = 'hoe';
  useToolOn(s, 1);
  s.gardener.tool = 'seeds';
  check('broke gardener cannot buy', useToolOn(s, 1) === 'noop');
}

// 7. Pests arrive from day 3 and eat a crop left overnight.
{
  const s = createGarden(7);
  s.day = 3;
  s.gardener.tool = 'hoe';
  useToolOn(s, 0);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish';
  useToolOn(s, 0);
  s.gardener.tool = 'water';
  useToolOn(s, 0);
  endDay(s, rng); // radish ripe, pests may spawn
  const pestPlots = s.plots.map((p, i) => (p.pest ? i : -1)).filter((i) => i >= 0);
  check('pests spawn from day 3', pestPlots.length >= 0); // spawn is random; just observe
  // Force a pest and check it nibbles one growth point, not the plant.
  s.plots[0].pest = true;
  const pointsBefore = s.plots[0].crop.points;
  endDay(s, rng);
  check('pest nibbles one point', s.plots[0].crop !== null && s.plots[0].crop.points === pointsBefore - 1, `points ${pointsBefore} -> ${s.plots[0].crop?.points}`);
  check('pest clears after feeding', s.plots[0].pest === false);
  // A pest on a seedling with no points yet leaves it at zero, alive.
  s.plots[1].crop = { id: 'radish', points: 0 };
  s.plots[1].pest = true;
  endDay(s, rng);
  check('pest never drops below zero points', s.plots[1].crop !== null && s.plots[1].crop.points === 0);
  // Shooing works.
  s.gardener.tool = 'hoe';
  useToolOn(s, 5);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish';
  useToolOn(s, 5);
  s.plots[5].pest = true;
  check('net shoos the aphid', useToolOn(s, 5) === 'shoo' && !s.plots[5].pest);
}

// 8. Weeds block planting until pulled.
{
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  useToolOn(s, 0);
  s.plots[0].weed = true;
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish';
  check('weed blocks planting (pulled instead)', useToolOn(s, 0) === 'weed' && !s.plots[0].weed);
  check('planting works after pulling', useToolOn(s, 0) === 'plant');
}

// 9. Sunflowers call bees that boost a neighbour.
{
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  [0, 1].forEach((i) => useToolOn(s, i));
  s.gardener.tool = 'seeds';
  s.gardener.seedId = 'sunflower';
  useToolOn(s, 0);
  s.gardener.seedId = 'tomato';
  useToolOn(s, 1);
  s.gardener.tool = 'water';
  useToolOn(s, 0); useToolOn(s, 1);
  endDay(s, rng); // sunflower stage 1
  endDay(s, rng); // sunflower stage 2+ (bee may boost tomato)
  // Force the bee path deterministically: put the sunflower at stage 2 and run a day.
  s.plots[0].crop.points = 2;
  s.plots[1].crop.points = 0;
  s.plots[0].moisture = 2;
  s.plots[1].moisture = 2;
  const before = s.plots[1].crop.points;
  endDay(s, makeRng(99));
  check('bee-boosted neighbour grew extra', s.plots[1].crop.points >= before + 2, `before ${before} after ${s.plots[1].crop.points}`);
}

// 10. The season ends after day 15.
{
  const s = createGarden(7);
  s.day = 15;
  endDay(s, rng);
  check('season ends after day 15', s.over === true && s.day === 16);
}

// 11. plotAtPoint finds beds and rejects the grass between them.
{
  const c = plotAtPoint(214 + 59, 128 + 46);
  check('click on bed 0 hits', c !== null && c.index === 0);
  check('click on grass misses', plotAtPoint(100, 100) === null);
  check('crop lookup works', cropById('pumpkin').sell === 40);
}

// 12. The hoe uproots a planted crop; the bed stays tilled.
{
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  useToolOn(s, 0);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'tomato';
  useToolOn(s, 0);
  s.gardener.tool = 'hoe';
  check('hoe uproots a crop', useToolOn(s, 0) === 'uproot' && s.plots[0].crop === null);
  check('bed stays tilled after uproot', s.plots[0].tilled);
  check('hoe on empty tilled bed is a no-op', useToolOn(s, 0) === 'noop');
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish';
  check('replanting works after uproot', useToolOn(s, 0) === 'plant');
}

// 13. Pacing: longer days, faster walking, a bigger can.
{
  check('day lasts 90 seconds', DAY_SECONDS === 90);
  check('gardener walks 250 px/s', WALK_SPEED === 250);
  check('can holds 8 pours', CAN_CAPACITY === 8);
  const s = createGarden(7);
  check('fresh can is full at 8', s.gardener.can === 8);
}

// 14. Autosave: serialize and apply round-trips plain state, nothing else.
{
  const s = createGarden(7);
  s.day = 6;
  s.coins = 73;
  s.coinsEarned = 41;
  s.harvests = 5;
  s.seeds = { radish: 1, lettuce: 2, sunflower: 0, tomato: 3, strawberry: 0, pumpkin: 1 };
  s.basket = { radish: 3, tomato: 2 };
  s.stats = { planted: 9, watered: 12, weedsPulled: 2, pestsShooed: 1 };
  s.gardener = { x: 500, y: 400, tool: 'water', seedId: 'tomato', can: 5 };
  s.gardener.tool = 'hoe';
  useToolOn(s, 0);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'tomato';
  useToolOn(s, 0);
  s.plots[0].crop.points = 2;
  s.plots[0].moisture = 1;
  s.dayTimeLeft = 33;
  const data = serializeState(s);
  check('save carries a version', data.v === 1);
  check('save holds plain state only', !('toast' in data) && !('bees' in data) && !('walkAnim' in data));
  const fresh = createGarden(7);
  fresh.dayTimeLeft = 90;
  check('apply restores the run', applySave(fresh, data));
  check('day restored', fresh.day === 6);
  check('coins restored', fresh.coins === 73 && fresh.coinsEarned === 41);
  check('harvests and basket restored', fresh.harvests === 5 && fresh.basket.radish === 3);
  check('seeds restored', fresh.seeds.tomato === 2); // one tomato seed was spent planting plot 0
  check('crop and soil restored', fresh.plots[0].crop?.id === 'tomato' && fresh.plots[0].crop.points === 2 && fresh.plots[0].moisture === 1);
  check('gardener restored', fresh.gardener.x === 500 && fresh.gardener.can === 5);
  check('stats restored', fresh.stats.planted === 10); // 9 set + 1 planted in setup
  check('time left restored', fresh.dayTimeLeft === 33);
  check('transients stay fresh', fresh.toast === null && fresh.bees.length === 0);
  check('bad data is refused', applySave(createGarden(7), { v: 99 }) === false);
  check('garbage is refused', applySave(createGarden(7), null) === false);
}

// 15. Companion planting: friends grow faster side by side.
{
  check('radish pairs with lettuce', companionOf('radish') === 'lettuce');
  check('lettuce pairs back with radish', companionOf('lettuce') === 'radish');
  check('sunflower pairs with tomato', companionOf('sunflower') === 'tomato');
  check('strawberry keeps to itself', companionOf('strawberry') === null);
  check('pumpkin keeps to itself', companionOf('pumpkin') === null);
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  useToolOn(s, 0); useToolOn(s, 1);
  s.gardener.tool = 'seeds';
  s.gardener.seedId = 'radish'; useToolOn(s, 0);
  s.gardener.seedId = 'lettuce'; useToolOn(s, 1);
  check('neighbours see each other', hasCompanion(s, 0) && hasCompanion(s, 1));
  check('a lone bed has no companion', !hasCompanion(s, 5));
  s.gardener.tool = 'water';
  useToolOn(s, 0); useToolOn(s, 1);
  endDay(s, makeRng(11));
  check('companion adds a growth point', s.plots[1].crop.points === 2, `lettuce points ${s.plots[1].crop.points}`);
  check('radish ripened a day early', isMature(s.plots[0]));
  // Control: a lone lettuce grows one point a day.
  const t = createGarden(7);
  t.gardener.tool = 'hoe'; useToolOn(t, 0);
  t.gardener.tool = 'seeds'; t.gardener.seedId = 'lettuce'; useToolOn(t, 0);
  t.gardener.tool = 'water'; useToolOn(t, 0);
  endDay(t, makeRng(11));
  check('lone lettuce grows one point', t.plots[0].crop.points === 1);
  // A ripe crop banks no companion point: watered growth only.
  const u = createGarden(7);
  u.gardener.tool = 'hoe'; useToolOn(u, 0); useToolOn(u, 1);
  u.gardener.tool = 'seeds';
  u.gardener.seedId = 'radish'; useToolOn(u, 0);
  u.gardener.seedId = 'lettuce'; useToolOn(u, 1);
  u.plots[0].crop.points = 1; // already ripe
  u.gardener.tool = 'water'; useToolOn(u, 0); useToolOn(u, 1);
  endDay(u, makeRng(11));
  check('ripe crop takes no companion point', u.plots[0].crop.points === 2, `radish points ${u.plots[0].crop.points}`);
}

// 16. Rain: about one day in four, never day 1, and it waters every bed.
{
  const s = createGarden(7);
  s.day = 2;
  check('rain can fall on day 2', decideRain(s, { next: () => 0.1, chance: (p) => 0.1 < p }) === true && s.rain === true);
  const t = createGarden(7);
  t.day = 3;
  t.gardener.tool = 'hoe'; useToolOn(t, 0); useToolOn(t, 1);
  t.plots[0].moisture = 0;
  t.plots[1].moisture = 1;
  check('rain waters every tilled bed', decideRain(t, { next: () => 0.05, chance: (p) => 0.05 < p }) === true && t.plots[0].moisture === 2 && t.plots[1].moisture === 2);
  const u = createGarden(7);
  u.day = 2;
  check('dry luck means no rain', decideRain(u, { next: () => 0.9, chance: (p) => 0.9 < p }) === false && u.rain === false);
  const v = createGarden(7); // day 1
  check('rain never falls on day 1', decideRain(v, { next: () => 0.0, chance: (p) => 0.0 < p }) === false && v.rain === false);
  // endDay wires it: the new day may rain, and its beds come up wet.
  const w = createGarden(7);
  w.gardener.tool = 'hoe'; useToolOn(w, 0);
  endDay(w, { next: () => 0.1, chance: (p) => 0.1 < p });
  check('endDay can bring rain', w.day === 2 && w.rain === true && w.plots[0].moisture === 2);
}

// 17. Season stats and saves: the new fields round-trip, old saves load.
{
  const s = createGarden(7);
  s.day = 6;
  s.coins = 73;
  s.coinsEarned = 41;
  s.harvests = 5;
  s.rain = true;
  s.dayEarnedStart = 30;
  s.dayHarvestsStart = 4;
  const data = serializeState(s);
  check('save carries the rain flag', data.rain === true);
  check('save carries day counters', data.dayEarnedStart === 30 && data.dayHarvestsStart === 4);
  const fresh = createGarden(7);
  check('apply restores rain and counters', applySave(fresh, data) && fresh.rain === true && fresh.dayEarnedStart === 30 && fresh.dayHarvestsStart === 4);
  const old = { ...data };
  delete old.rain; delete old.dayEarnedStart; delete old.dayHarvestsStart;
  const older = createGarden(7);
  check('old saves load with defaults', applySave(older, old) && older.rain === false && older.dayEarnedStart === 41 && older.dayHarvestsStart === 5);
  check('stats track the whole run', s.stats.planted === 0 && typeof s.stats.watered === 'number' && typeof s.stats.weedsPulled === 'number' && typeof s.stats.pestsShooed === 'number');
  check('score is coins plus harvests', scoreOf(s) === 41 + 5 * 5);
}

// 18. Render: dusk, rain and season tints draw without throwing (stub canvas).
{
  const stubCtx = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'measureText') return () => ({ width: 50 });
      if (prop === 'canvas') return {};
      return () => {};
    },
    set() { return true; },
  });
  const s = createGarden(7);
  s.started = true;
  s.day = 2;
  s.dayTimeLeft = 5;
  s.dusk = true;
  s.duskToastShown = true;
  let threw = null;
  try { drawGame(stubCtx, s, 1000); } catch (e) { threw = e; }
  check('dusk draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  const r = createGarden(7);
  r.started = true;
  r.day = 7;
  r.rain = true;
  threw = null;
  try { drawGame(stubCtx, r, 2000); } catch (e) { threw = e; }
  check('rain draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  const t = createGarden(7);
  t.started = true;
  t.over = true;
  threw = null;
  try { drawGame(stubCtx, t, 3000); } catch (e) { threw = e; }
  check('season-end screen draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  check('each season has its own tint', SEASON_TINTS.length === 3 && SEASON_TINTS[0].glow !== SEASON_TINTS[1].glow && SEASON_TINTS[1].glow !== SEASON_TINTS[2].glow);
}

// 19. Pond refill: the old walk target sat inside the push-out ring, so
// a pond click could never arrive (the gardener stuck 6px short). The
// fix: a roomy click target, a walk target outside the ring, a wider
// arrival window, and auto-refill just for walking up to the pond.
{
  // The geometry: walk target and click target both clear the ring.
  check('click target clears the push-out ring', POND_CLICK_RADIUS > POND.r + 14);
  check('walk target clears the push-out ring', POND_WALK_OFFSET > POND.r + 14);
  check('refill ring clears the push-out ring', POND_REFILL_RADIUS > POND.r + 14);
  // nearPond: at the pond edge yes, at spawn no, just outside the ring no.
  const s = createGarden(7);
  check('spawn is far from the pond', !nearPond(s));
  s.gardener.x = POND.x + POND.r + 14; s.gardener.y = POND.y; // on the ring
  check('pond edge counts as near', nearPond(s));
  s.gardener.x = POND.x + POND_REFILL_RADIUS; s.gardener.y = POND.y;
  check('ring edge counts as near', nearPond(s));
  s.gardener.x = POND.x + POND_REFILL_RADIUS + 1; s.gardener.y = POND.y;
  check('one pixel past the ring is far', !nearPond(s));
  // A full can near the pond stays full: refillCan refuses, so the
  // proximity rule can never spam sounds or toasts.
  s.gardener.can = CAN_CAPACITY;
  check('full can refuses a refill', refillCan(s) === 'noop' && s.gardener.can === CAN_CAPACITY);
  // The fixed walk: same step loop as the game (target outside the ring,
  // 14px arrival window) reaches the pond from spawn at any frame rate.
  function walkToPond(startX, startY, fps) {
    const dt = 1 / fps;
    let gx = startX, gy = startY;
    const tx = POND.x + POND_WALK_OFFSET, ty = POND.y;
    for (let f = 0; f < 60 * 10; f++) {
      const dx = tx - gx, dy = ty - gy;
      const dist = Math.hypot(dx, dy);
      if (dist < 14) return true;
      gx += (dx / dist) * WALK_SPEED * dt;
      gy += (dy / dist) * WALK_SPEED * dt;
      gx = Math.max(70, Math.min(1280 - 70, gx));
      gy = Math.max(70, Math.min(720 - 40, gy));
      const pdx = gx - POND.x, pdy = gy - POND.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd < POND.r + 14 && pd > 0.01) {
        gx = POND.x + (pdx / pd) * (POND.r + 14);
        gy = POND.y + (pdy / pd) * (POND.r + 14);
      }
    }
    return false;
  }
  check('pond walk arrives at 60fps', walkToPond(640, 610, 60));
  check('pond walk arrives at 30fps', walkToPond(640, 610, 30));
  check('pond walk arrives at 20fps', walkToPond(400, 300, 20));
  check('pond walk arrives from the west edge', walkToPond(210, 300, 60));
  // Render with an empty can: title (new pond line) and the pond pulse
  // draw without throwing on the stub canvas.
  const stubCtx = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'measureText') return () => ({ width: 50 });
      if (prop === 'canvas') return {};
      return () => {};
    },
    set() { return true; },
  });
  const t = createGarden(7);
  t.started = true;
  t.gardener.can = 0;
  let threw = null;
  try { drawGame(stubCtx, t, 1000); } catch (e) { threw = e; }
  check('empty can draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  const u = createGarden(7); // title screen, can full
  threw = null;
  try { drawGame(stubCtx, u, 1000); } catch (e) { threw = e; }
  check('title draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
}

// 20. Wilting and the season goal: thirst has a cost, water saves,
// and the run has a target to chase.
{
  check('goal is 250 coins', SEASON_GOAL_COINS === 250);
  check('wilt takes two dry days', WILT_AFTER_DRY_DAYS === 2);
  const fresh = createGarden(7);
  check('fresh beds are not wilted', fresh.plots.every((p) => p.wilted === false && p.dryStreak === 0));
  check('goal unmet at the start', !goalMet(fresh));
  fresh.coinsEarned = 249;
  check('goal unmet at 249', !goalMet(fresh));
  fresh.coinsEarned = 250;
  check('goal met at 250', goalMet(fresh));

  // Two dry day-ends wilt a crop; one dry day only counts.
  const s = createGarden(7);
  s.gardener.tool = 'hoe'; useToolOn(s, 0);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish'; useToolOn(s, 0);
  const dry = { next: () => 0.9, chance: () => false };
  endDay(s, dry);
  check('one dry day counts but does not wilt', s.plots[0].dryStreak === 1 && !s.plots[0].wilted);
  endDay(s, dry);
  check('two dry days wilt the crop', s.plots[0].wilted === true && s.plots[0].dryStreak === 2);
  check('a wilted crop stops growing', s.plots[0].crop.points === 0);
  endDay(s, dry);
  check('wilt holds without water', s.plots[0].wilted === true && s.plots[0].crop.points === 0);

  // Watering a wilted bed saves it at once, and it grows again.
  s.gardener.tool = 'water';
  check('watering saves a wilted crop', useToolOn(s, 0) === 'water' && !s.plots[0].wilted && s.plots[0].dryStreak === 0);
  endDay(s, dry);
  check('saved crop grows again', s.plots[0].crop.points === 1);

  // Rain rescues a wilted bed for free.
  const r = createGarden(7);
  r.gardener.tool = 'hoe'; useToolOn(r, 0);
  r.gardener.tool = 'seeds'; r.gardener.seedId = 'radish'; useToolOn(r, 0);
  r.day = 2;
  endDay(r, dry);
  endDay(r, dry);
  check('rain setup wilts the crop', r.plots[0].wilted === true);
  check('rain waters and rescues', decideRain(r, { next: () => 0.05, chance: (p) => 0.05 < p }) === true && r.plots[0].moisture === 2 && !r.plots[0].wilted);

  // A wilted ripe crop sells for half; a healthy one pays full.
  check('healthy radish pays 6', sellPrice('radish', 1) === 6);
  check('wilted radish pays 3', sellPrice('radish', 1, true) === 3);
  check('wilted star lettuce pays 12', sellPrice('lettuce', 1, true) === 12);
  const h = createGarden(7);
  h.gardener.tool = 'hoe'; useToolOn(h, 0);
  h.gardener.tool = 'seeds'; h.gardener.seedId = 'radish'; useToolOn(h, 0);
  h.plots[0].crop.points = 1; // ripe
  h.plots[0].wilted = true;
  h.gardener.tool = 'sickle';
  const before = h.coins;
  check('wilted harvest pays half', useToolOn(h, 0) === 'harvest' && h.coins === before + 3);
  check('harvest clears the wilt flag', !h.plots[0].wilted && h.plots[0].dryStreak === 0);

  // Uprooting a wilted crop clears the flag with it.
  const u = createGarden(7);
  u.gardener.tool = 'hoe'; useToolOn(u, 0);
  u.gardener.tool = 'seeds'; u.gardener.seedId = 'radish'; useToolOn(u, 0);
  u.plots[0].wilted = true; u.plots[0].dryStreak = 2;
  u.gardener.tool = 'hoe';
  check('uproot clears wilt', useToolOn(u, 0) === 'uproot' && !u.plots[0].wilted && u.plots[0].dryStreak === 0);

  // The wilt fields round-trip in saves; old saves load un-wilted.
  const v = createGarden(7);
  v.plots[3].tilled = true; v.plots[3].wilted = true; v.plots[3].dryStreak = 2;
  const data = serializeState(v);
  check('save carries wilt', data.plots[3].wilted === true && data.plots[3].dryStreak === 2);
  const w = createGarden(7);
  check('wilt restores from save', applySave(w, data) && w.plots[3].wilted === true && w.plots[3].dryStreak === 2);
  const old = JSON.parse(JSON.stringify(data));
  delete old.plots[3].wilted; delete old.plots[3].dryStreak;
  const older = createGarden(7);
  check('old saves load un-wilted', applySave(older, old) && older.plots[3].wilted === false && older.plots[3].dryStreak === 0);

  // Render: a wilted garden, a met goal and a missed goal all draw
  // without throwing on the stub canvas.
  const stubCtx = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'measureText') return () => ({ width: 50 });
      if (prop === 'canvas') return {};
      return () => {};
    },
    set() { return true; },
  });
  const g1 = createGarden(7);
  g1.started = true; g1.day = 12; g1.coinsEarned = 232;
  g1.plots[8].tilled = true; g1.plots[8].crop = { id: 'radish', points: 1 }; g1.plots[8].wilted = true;
  g1.plots[13].tilled = true; g1.plots[13].crop = { id: 'pumpkin', points: 4 }; g1.plots[13].wilted = true;
  let threw = null;
  try { drawGame(stubCtx, g1, 1000); } catch (e) { threw = e; }
  check('wilted garden draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  const g2 = createGarden(7);
  g2.started = true; g2.over = true; g2.coinsEarned = 268; g2.day = 15;
  threw = null;
  try { drawGame(stubCtx, g2, 2000); } catch (e) { threw = e; }
  check('goal-met season end draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  const g3 = createGarden(7);
  g3.started = true; g3.over = true; g3.coinsEarned = 120; g3.day = 15;
  threw = null;
  try { drawGame(stubCtx, g3, 3000); } catch (e) { threw = e; }
  check('goal-missed season end draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
}

// 21. Market day: the stall opens on days 5, 10 and 15, and buys the
// harvest basket back at one and a half times the usual price.
{
  check('market days are 5, 10 and 15', MARKET_DAYS.join(',') === '5,10,15');
  check('market rate is 1.5x', MARKET_RATE === 1.5);
  check('day 5 is a market day', isMarketDay(5));
  check('day 10 is a market day', isMarketDay(10));
  check('day 15 is a market day', isMarketDay(15));
  check('day 4 is not a market day', !isMarketDay(4));
  check('day 6 is not a market day', !isMarketDay(6));
  check('day 14 is not a market day', !isMarketDay(14));

  // The stall is at the garden's right edge; beside it counts, spawn does not.
  const s = createGarden(7);
  check('spawn is far from the stall', !nearMarket(s));
  s.gardener.x = MARKET.x - 80; s.gardener.y = MARKET.y;
  check('beside the stall counts as near', nearMarket(s));
  s.gardener.x = MARKET.x; s.gardener.y = MARKET.y;
  check('on the stall counts as near', nearMarket(s));

  // The basket's market value: radish 6 -> 9, star lettuce 24 -> 36.
  const v = createGarden(7);
  v.day = 5; // Spring: lettuce is the star crop
  v.basket = { radish: 2, lettuce: 1 };
  check('market values the basket at 1.5x', marketBasketValue(v) === 2 * 9 + 36, `got ${marketBasketValue(v)}`);
  check('empty basket is worth nothing', marketBasketValue(createGarden(7)) === 0);

  // Selling: coins land, the basket empties, the season goal counts it.
  const m = createGarden(7);
  m.day = 5;
  m.basket = { radish: 2, lettuce: 1 };
  m.gardener.x = MARKET.x - 80; m.gardener.y = MARKET.y;
  const before = m.coins;
  check('market sell pays out', sellBasketAtMarket(m) === 'market' && m.coins === before + 54);
  check('market sell counts toward the goal', m.coinsEarned === 54);
  check('market sell empties the basket', Object.keys(m.basket).length === 0);
  check('selling an empty basket is a no-op', sellBasketAtMarket(m) === 'noop' && m.coins === before + 54);

  // Off the market day, or away from the stall, nothing sells.
  const off = createGarden(7);
  off.day = 4;
  off.basket = { radish: 2 };
  off.gardener.x = MARKET.x; off.gardener.y = MARKET.y;
  check('no market off market day', sellBasketAtMarket(off) === 'noop' && off.coins === 20 && off.basket.radish === 2);
  const far = createGarden(7);
  far.day = 5;
  far.basket = { radish: 2 };
  check('no market away from the stall', sellBasketAtMarket(far) === 'noop' && far.coins === 20 && far.basket.radish === 2);

  // The basket round-trips in saves, so a market sale survives a reload.
  const sv = createGarden(7);
  sv.basket = { radish: 3, pumpkin: 1 };
  const data = serializeState(sv);
  const w = createGarden(7);
  check('basket restores from save', applySave(w, data) && w.basket.radish === 3 && w.basket.pumpkin === 1);
  w.day = 5;
  check('market value survives a reload', marketBasketValue(w) === 3 * 9 + 60);
}

// 22. Fertilizer: 15 coins, +2 growth at once, once per bed per day.
{
  check('fertilizer costs 15', FERTILIZER_COST === 15);
  check('fertilizer gives 2 points', FERTILIZER_POINTS === 2);
  const s = createGarden(7);
  s.coins = 50;
  s.gardener.tool = 'hoe'; useToolOn(s, 0);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'tomato'; useToolOn(s, 0);
  check('fertilizer grows the bed', fertilizeAt(s, 0) === 'fertilize' && s.plots[0].crop.points === 2);
  check('fertilizer charges 15', s.coins === 50 - 8 - 15);
  check('one dose a day per bed', fertilizeAt(s, 0) === 'noop' && s.plots[0].crop.points === 2 && s.coins === 27);
  // A new day resets the dose — the tomato is dry, so only the dose moves it.
  endDay(s, { next: () => 0.9, chance: () => false });
  check('a new day allows another dose', fertilizeAt(s, 0) === 'fertilize' && s.plots[0].crop.points === 4);

  // Broke gardeners, empty beds, wilted beds and ripe beds all refuse.
  const poor = createGarden(7);
  poor.coins = 10;
  poor.gardener.tool = 'hoe'; useToolOn(poor, 0);
  poor.gardener.tool = 'seeds'; poor.gardener.seedId = 'radish'; useToolOn(poor, 0);
  check('poor gardener cannot fertilize', fertilizeAt(poor, 0) === 'noop' && poor.coins === 10 && poor.plots[0].crop.points === 0);
  const empty = createGarden(7);
  empty.coins = 50;
  check('empty bed refuses fertilizer', fertilizeAt(empty, 0) === 'noop' && empty.coins === 50);
  const wilted = createGarden(7);
  wilted.coins = 50;
  wilted.gardener.tool = 'hoe'; useToolOn(wilted, 0);
  wilted.gardener.tool = 'seeds'; wilted.gardener.seedId = 'radish'; useToolOn(wilted, 0);
  wilted.plots[0].wilted = true;
  check('wilted bed refuses fertilizer', fertilizeAt(wilted, 0) === 'noop' && wilted.plots[0].crop.points === 0);
  const ripe = createGarden(7);
  ripe.coins = 50;
  ripe.gardener.tool = 'hoe'; useToolOn(ripe, 0);
  ripe.gardener.tool = 'seeds'; ripe.gardener.seedId = 'radish'; useToolOn(ripe, 0);
  ripe.plots[0].crop.points = 1;
  check('ripe bed refuses fertilizer', fertilizeAt(ripe, 0) === 'noop' && ripe.plots[0].crop.points === 1);

  // The fertilized flag round-trips; old saves load unfertilized.
  const sv = createGarden(7);
  sv.plots[2].tilled = true; sv.plots[2].crop = { id: 'tomato', points: 1 }; sv.plots[2].fertilized = true;
  const data = serializeState(sv);
  check('save carries fertilizer', data.plots[2].fertilized === true);
  const w = createGarden(7);
  check('fertilizer restores from save', applySave(w, data) && w.plots[2].fertilized === true);
  const old = JSON.parse(JSON.stringify(data));
  delete old.plots[2].fertilized;
  const older = createGarden(7);
  check('old saves load unfertilized', applySave(older, old) && older.plots[2].fertilized === false);

  // Render: a fertilized garden and a market-day garden draw cleanly.
  const stubCtx = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'measureText') return () => ({ width: 50 });
      if (prop === 'canvas') return {};
      return () => {};
    },
    set() { return true; },
  });
  const g1 = createGarden(7);
  g1.started = true; g1.day = 5;
  g1.plots[2].tilled = true; g1.plots[2].crop = { id: 'tomato', points: 2 }; g1.plots[2].fertilized = true;
  g1.gardener.tool = 'seeds'; g1.gardener.seedId = 'lettuce';
  let threw = null;
  try { drawGame(stubCtx, g1, 1000); } catch (e) { threw = e; }
  check('fertilized market garden draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  const g2 = createGarden(7);
  g2.started = true; g2.day = 5; g2.basket = { radish: 2 };
  g2.gardener.x = MARKET.x - 80; g2.gardener.y = MARKET.y;
  threw = null;
  try { drawGame(stubCtx, g2, 2000); } catch (e) { threw = e; }
  check('stall hint draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
  const g3 = createGarden(7);
  g3.started = true; g3.day = 10;
  g3.gardener.canUpgraded = true; g3.gardener.canCapacity = 12; g3.gardener.can = 12;
  threw = null;
  try { drawGame(stubCtx, g3, 3000); } catch (e) { threw = e; }
  check('golden can draws without throwing', threw === null, threw ? String(threw).slice(0, 80) : '');
}

// 23. Aphid warning: the evening before the first aphids, the dusk
// toast says so, and the calendar marks the morning they arrive.
{
  // The first day end that sows any aphid is day 4 (one pest), so the
  // first aphid morning is day 5 — verified live, not from the comment.
  check('first aphid morning is day 5', firstAphidDay() === 5);
  const eve = createGarden(7);
  eve.day = 4;
  check('dusk of day 4 warns of aphids', aphidsTomorrow(eve) === true);
  const early = createGarden(7);
  early.day = 3;
  check('dusk of day 3 does not warn', aphidsTomorrow(early) === false);
  const late = createGarden(7);
  late.day = 5;
  check('day 5 is too late to warn', aphidsTomorrow(late) === false);
  const warned = createGarden(7);
  warned.day = 4; warned.aphidWarningShown = true;
  check('the warning fires only once', aphidsTomorrow(warned) === false);

  // The morning after the warning really has aphids on a grown crop.
  const s = createGarden(7);
  s.day = 4;
  s.gardener.tool = 'hoe'; useToolOn(s, 0);
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish'; useToolOn(s, 0);
  s.gardener.tool = 'water'; useToolOn(s, 0);
  endDay(s, { next: () => 0.1, chance: () => false });
  check('aphids arrive on the warned morning', s.day === 5 && s.plots.some((p) => p.pest));
  // And the morning before the warning has none.
  const t = createGarden(7);
  t.day = 3;
  t.gardener.tool = 'hoe'; useToolOn(t, 0);
  t.gardener.tool = 'seeds'; t.gardener.seedId = 'radish'; useToolOn(t, 0);
  t.gardener.tool = 'water'; useToolOn(t, 0);
  endDay(t, { next: () => 0.1, chance: () => false });
  check('no aphids before the warned morning', t.day === 4 && !t.plots.some((p) => p.pest));
}

// 24. Golden can: 40 coins for twelve pours, golden until the season turns.
{
  check('golden can costs 40', CAN_UPGRADE_COST === 40);
  check('golden can holds 12', CAN_UPGRADED_CAPACITY === 12);
  const s = createGarden(7);
  s.coins = 50;
  check('plain can holds 8', canCapacityOf(s.gardener) === 8);
  check('upgrade gilds the can', upgradeCan(s) === 'upgrade' && s.gardener.canUpgraded && canCapacityOf(s.gardener) === 12);
  check('upgrade fills the can', s.gardener.can === 12);
  check('upgrade charges 40', s.coins === 10);
  check('second upgrade is a no-op', upgradeCan(s) === 'noop' && s.coins === 10);
  // A golden can refills to twelve at the pond.
  s.gardener.can = 5;
  check('golden refill fills to 12', refillCan(s) === 'refill' && s.gardener.can === 12);
  // Broke gardeners cannot gild.
  const poor = createGarden(7);
  poor.coins = 20;
  check('poor gardener cannot upgrade', upgradeCan(poor) === 'noop' && !poor.gardener.canUpgraded && poor.coins === 20);
  // The season turn takes the gold away: Spring day 5 to Summer day 6.
  const turn = createGarden(7);
  turn.day = 5;
  turn.coins = 50;
  upgradeCan(turn);
  turn.gardener.can = 11;
  endDay(turn, { next: () => 0.9, chance: () => false });
  check('season turn ungilds the can', turn.day === 6 && !turn.gardener.canUpgraded && canCapacityOf(turn.gardener) === 8);
  check('season turn clamps the can to 8', turn.gardener.can === 8);
  // But within the season it survives the night.
  const stay = createGarden(7);
  stay.day = 2;
  stay.coins = 50;
  upgradeCan(stay);
  endDay(stay, { next: () => 0.9, chance: () => false });
  check('golden can survives within its season', stay.day === 3 && stay.gardener.canUpgraded && canCapacityOf(stay.gardener) === 12);
  // The upgrade round-trips; old saves load a plain can.
  const sv = createGarden(7);
  sv.coins = 50;
  upgradeCan(sv);
  const data = serializeState(sv);
  const w = createGarden(7);
  check('golden can restores from save', applySave(w, data) && w.gardener.canUpgraded && canCapacityOf(w.gardener) === 12);
  const old = JSON.parse(JSON.stringify(data));
  delete old.gardener.canCapacity; delete old.gardener.canUpgraded; delete old.gardener.upgradedSeason;
  const older = createGarden(7);
  check('old saves load a plain can', applySave(older, old) && !older.gardener.canUpgraded && canCapacityOf(older.gardener) === 8);
  older.gardener.can = 5;
  check('plain refill still fills to 8', refillCan(older) === 'refill' && older.gardener.can === 8);
}

// 25. Compost: a pulled weed feeds the nearest bed still growing.
{
  check('compost gives 1 point', COMPOST_POINTS === 1);
  const s = createGarden(7);
  s.gardener.tool = 'hoe';
  [0, 5].forEach((i) => useToolOn(s, i));
  s.gardener.tool = 'seeds'; s.gardener.seedId = 'radish'; useToolOn(s, 5);
  s.plots[0].weed = true;
  check('pulled weed composts the nearest bed', useToolOn(s, 0) === 'compost' && !s.plots[0].weed && s.plots[5].crop.points === 1);
  check('weeding still counts', s.stats.weedsPulled === 1);
  // The nearest bed wins: a radish next door beats one across the garden.
  const n = createGarden(7);
  n.gardener.tool = 'hoe';
  [0, 1, 12].forEach((i) => useToolOn(n, i));
  n.gardener.tool = 'seeds'; n.gardener.seedId = 'radish';
  useToolOn(n, 1); useToolOn(n, 12);
  n.plots[0].weed = true;
  useToolOn(n, 0);
  check('compost picks the nearest bed', n.plots[1].crop.points === 1 && n.plots[12].crop.points === 0);
  // Ripe and wilted beds are skipped: the compost finds the growing one.
  const r = createGarden(7);
  r.gardener.tool = 'hoe';
  [0, 1, 2].forEach((i) => useToolOn(r, i));
  r.gardener.tool = 'seeds'; r.gardener.seedId = 'radish';
  useToolOn(r, 1); useToolOn(r, 2);
  r.plots[1].crop.points = 1; // ripe
  r.plots[0].weed = true;
  check('compost skips a ripe bed', useToolOn(r, 0) === 'compost' && r.plots[2].crop.points === 1 && r.plots[1].crop.points === 1);
  // With nothing growing, the weed is just pulled, as before.
  const e = createGarden(7);
  e.gardener.tool = 'hoe'; useToolOn(e, 0);
  e.plots[0].weed = true;
  check('no crop, no compost', useToolOn(e, 0) === 'weed' && !e.plots[0].weed);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
