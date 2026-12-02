// Probe for the pond-refill fix: click-pond refill, proximity refill,
// and drain-8-then-refill. Returns a JSON object; console errors and
// page exceptions are reported separately by shoot.mjs.
// Run: node _tools/shoot.mjs --probe --url "file://$PWD/game/index.html" --eval "$(cat _tools/probe-refill.js)"
(async () => {
  const S = window.__sunnypatch;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  const canvas = document.getElementById('game');
  function clickWorld(x, y) {
    const r = canvas.getBoundingClientRect();
    const ev = new MouseEvent('mousedown', {
      clientX: r.left + (x / 1280) * r.width,
      clientY: r.top + (y / 720) * r.height,
      bubbles: true,
    });
    canvas.dispatchEvent(ev);
  }
  async function waitFor(fn, ms) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (fn()) return true;
      await sleep(100);
    }
    return fn();
  }
  out.titleShown = !S.state.started;
  S.startNewGame();
  await sleep(300);
  out.started = S.state.started === true;

  // 1. Click the pond with an empty can: the gardener walks over and it refills.
  S.state.gardener.can = 0;
  clickWorld(128, 300);
  out.clickRefill = await waitFor(() => S.state.gardener.can === 8, 8000);
  out.canAfterClick = S.state.gardener.can;

  // 2a. Proximity alone does nothing when far away.
  S.state.gardener.can = 0;
  S.state.gardener.x = 640;
  S.state.gardener.y = 610;
  await sleep(600);
  out.farStaysEmpty = S.state.gardener.can === 0;
  // 2b. Walking up to the pond refills without any click.
  S.state.gardener.x = 200;
  S.state.gardener.y = 300;
  out.proximityRefill = await waitFor(() => S.state.gardener.can === 8, 2000);
  await sleep(1000);
  out.noRefillSpam = S.state.gardener.can === 8 && !!S.state.toast && S.state.toast.text === 'Can refilled at the pond!';

  // 3. Drain the can by watering 8 beds, then click the pond to refill.
  S.state.gardener.tool = 'hoe';
  for (let i = 0; i < 9; i++) S.useToolOn(i);
  S.state.gardener.tool = 'water';
  for (let i = 0; i < 8; i++) S.useToolOn(i);
  out.drained = S.state.gardener.can === 0;
  // actOnPlot returns nothing, so the empty-can signal is the toast it sets.
  S.useToolOn(8);
  out.emptySaysEmpty = !!S.state.toast && S.state.toast.text === 'The can is empty — visit the pond!';
  clickWorld(128, 300);
  out.refillAfterDrain = await waitFor(() => S.state.gardener.can === 8, 8000);
  S.useToolOn(8);
  out.watersAgain = S.state.plots[8].moisture === 2 && S.state.gardener.can === 7;
  return out;
})()
