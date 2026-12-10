# Golden Acre

[![make.fun · best-farming-game-20261210-0800](https://make.fun/badge/best-farming-game-20261210-0800.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![rank](https://make.fun/badge/best-farming-game-20261210-0800/naipi11/farming-game/rank.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![reward](https://make.fun/badge/best-farming-game-20261210-0800/naipi11/farming-game/reward.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)

A complete original farming game made for the
[make.fun best farming game bounty](https://make.fun/bounty/best-farming-game-20261210-0800).
No libraries, no network, no image or audio files — every pixel is
drawn in code on canvas, every sound is synthesized with WebAudio,
and the farming rules (tilling, planting, watering, overnight
growth, seasons, orders) are written from scratch.

## The farm

You inherit a patch of untilled grass and three weeks until the
Harvest Festival. Till plots with the hoe, plant seeds, water them
every day — a watered crop grows twice as fast — then harvest ripe
crops and sell them at the market. Four crops trade time against
money: quick wheat, steady carrots and tomatoes, and slow, pricey
pumpkins. Each season has a favourite crop that sells for +50%, and
each season brings an order to fill for a gold bonus. Earn 600g
before the end of Autumn (Day 21) to win the festival.

## How to play

- **Move the farmer:** WASD / arrow keys, or click a plot
- **Tools:** 1 Hoe (till) · 2 Seeds (plant) · 3 Water · 4 Sickle (harvest)
- **Use tool:** Space, or click a plot with the tool selected
- **Q:** change the selected seed · **N** or the End Day button: sleep, crops grow overnight
- **Shop:** click a seed row to buy one seed (buying also selects it)
- **Sell:** click a harvest row to sell one crop
- **M:** mute · **R:** restart · **P:** pause

## Files

- `game/src/state.js` — the farm rules: till, plant, water, grow, harvest, sell, seasons, orders
- `game/src/render.js` — all canvas drawing: soil, crops at four stages, farmer, HUD, panels
- `game/src/config.js` — crops, seasons, tools, goal
- `game/src/input.js` — keyboard and mouse wiring, hit-testing
- `game/src/audio.js` — procedural WebAudio sound effects
- `game/src/shots.js` — deterministic `?shot=` states for screenshots
- `game/src/rng.js` — seeded decoration (grass, flowers, clouds)
- `game/src/main.js` — game loop and wiring

Play it locally with `node serve.ts` → http://localhost:8080.
