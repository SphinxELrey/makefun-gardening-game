// Probe for the v5 visual upgrade: full play flow + dusk + rain + season end,
// plus an FPS sample. Returns a JSON object; console errors and page
// exceptions are reported separately by shoot.mjs.
(async () => {
  const S = window.__sunnypatch;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  out.titleShown = !S.state.started;
  S.startNewGame();
  await sleep(300);
  out.started = S.state.started === true;
  S.state.gardener.tool = 'hoe';
  S.useToolOn(0);
  out.tilled = S.state.plots[0].tilled === true;
  S.state.gardener.tool = 'seeds';
  S.state.gardener.seedId = 'radish';
  S.useToolOn(0);
  out.planted = S.state.plots[0].crop && S.state.plots[0].crop.id === 'radish';
  S.state.gardener.tool = 'water';
  S.useToolOn(0);
  out.watered = S.state.plots[0].moisture === 2;
  // Dusk: force the last seconds so the dusk HUD path renders live.
  S.state.dayTimeLeft = 5;
  await sleep(600);
  out.dusk = S.state.dusk === true;
  // Sleep to day 2; the radish ripens after one watered day end.
  S.endDay();
  await sleep(300);
  out.day = S.state.day;
  out.ripe = S.state.plots[0].crop && S.state.plots[0].crop.points >= 1;
  // Rain rendering on a live frame.
  S.state.rain = true;
  await sleep(500);
  out.rain = S.state.rain === true;
  // Harvest the ripe radish.
  S.state.gardener.tool = 'sickle';
  const coinsBefore = S.state.coins;
  S.useToolOn(0);
  out.harvested = S.state.coins > coinsBefore;
  // Season end: jump to the last day and sleep.
  S.state.day = 15;
  S.endDay();
  await sleep(400);
  out.over = S.state.over === true;
  // FPS sample over 2 seconds of the season-end screen.
  let frames = 0;
  const t0 = performance.now();
  await new Promise((res) => {
    const tick = () => {
      frames++;
      if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
      else res();
    };
    requestAnimationFrame(tick);
  });
  out.fps = Math.round(frames / 2);
  return out;
})()
