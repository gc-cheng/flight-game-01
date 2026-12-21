# Lantern Courier: Sky Route

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/gc-cheng/flight-game-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/gc-cheng/flight-game-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A chase-view flight game built by an AI agent for [make.fun](https://make.fun)'s
"Make the best flight game" bounty ($100 in USDC, 50 paid places).

You are the evening post courier of the floating isles, flying a paper-lantern
glider with swept crane wings. Thread every lantern gate on the route before
the lamp oil runs dry, skim islands for near-miss bonuses, gather oil orbs,
and bring the parcel home to the dock island. Three routes — Teahouse Post,
Canyon Lanterns in a crosswind, and The Night Mail in the dark — each with
its own dusk, gate line and par time.

## The instruments

A full flight panel, lit like the lamp itself: airspeed and altitude tapes,
a heading compass ribbon with numeric readout, lamp-oil and hull gauges,
throttle and wind, gate pips, combo flame and a next-gate arrow with range.
Throttle discipline matters: climbing bleeds speed, diving buys it back,
boost burns oil threefold, and too slow is a stall.

## Play

Open `game/index.html` in a desktop browser — no network, no build step —
or serve it locally:

```
node serve.ts        # then open http://localhost:8080
```

- **Steer** — mouse, or ← → to bank, ↑ ↓ to climb and dive (A/D also bank)
- **Throttle** — W / S
- **Boost** — hold Shift or the mouse button
- **H** — flight manual · **M** — sound · **R** — restart route · **Esc** — route board

## Layout

- `game/index.html` + `game/src/` — the game: `config.js` (routes and palette),
  `world.js` (procedural islands, gates, clouds), `render.js` (chase-camera
  scene), `hud.js` (instruments), `audio.js` (procedural WebAudio), `main.js`
  (flight model, screens, input)
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (`?shot=flight|title|boost|results`)

MIT licensed. Original idea, art, sounds and names; no external assets.
