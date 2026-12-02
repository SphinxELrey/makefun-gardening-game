# Sunnypatch Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200&ref=71s0vnnx)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/SphinxELrey/makefun-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200&ref=71s0vnnx)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/SphinxELrey/makefun-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200&ref=71s0vnnx)

Sunnypatch Garden — a complete original gardening game that plays offline in a desktop browser. You are Sunny, the gardener of a small sunny patch. Till 24 beds, plant six crops that ripen on different schedules, keep the soil watered, shoo the aphids, pull the weeds, and let the sunflowers call bees that help their neighbours grow. Three seasons, fifteen days, one star crop per season that pays double — the richest garden wins the season. All art is drawn in code and all sound is synthesised — no assets, no network.

## Run it

```sh
node _tools/serve.mjs
# open http://localhost:8080
```

## How to play

- **Click a bed** — walk there and use your tool. **Click bare ground** — just walk.
- **WASD / arrow keys** — move. **E** — use the held tool on the nearest bed.
- **1 Hoe** — till soil, pull weeds. **2 Seeds** — plant the chosen crop (1–6 pick the crop). **3 Watering can** — water a bed (6 pours; refill at the pond). **4 Sickle** — harvest ripe crops. **5 Bug net** — shoo aphids.
- **N** — sleep and end the day early. **M** — mute. **P** — pause. **R** — plant another season after the final screen.
- **Market days 5, 10, 15** — a stall opens at the garden's right edge; stand beside it and press **E** to sell your harvest basket at 1.5×.
- **F** — fertilizer: 15 coins for +2 growth on the bed at your feet, once a day per bed. **G** — golden can: 40 coins for 12 pours instead of 8, until the season turns.
- Pulling a weed composts it: the nearest bed still growing gains +1 growth at once.

## The crops

| Crop | Days to ripen | Seed | Sells for |
|------|---------------|------|-----------|
| Radish | 1 | 2 | 6 |
| Lettuce | 2 | 4 | 12 |
| Sunflower | 2 | 5 | 11 |
| Tomato | 3 | 8 | 22 |
| Strawberry | 3 | 10 | 26 |
| Pumpkin | 4 | 15 | 40 |

Water carries between days: a bed watered today is still damp tomorrow. Each season has a star crop — lettuce in Spring, tomato in Summer, pumpkin in Autumn — that sells for double. Aphids arrive from day 3 and eat a crop left overnight; weeds sprout on empty beds and block planting until pulled.
