# Starlight Salvage

Pilot a salvage tug through a debris field. Throw the tether to grab drifting
cargo, reel it in, and deliver it to the dock ship KM Cahaya to score and refuel.
Finish each contract's quota to pick a salvage upgrade, then face faster rocks,
homing mines, solar flares and comets on the next contract. Lose all hull — or
run the tank dry — and the run ends.

![Gameplay](screenshots/1-play.jpg)

## How to play

- **Enter or click** — launch from the title screen
- **WASD / arrow keys** — thrust
- **Mouse click / Space** — fire the tether (click aims, Space auto-aims)
- **P / Esc** — pause, **M** — sound on/off, **R** — restart after game over
- **1 / 2 / 3 or click** — pick an upgrade between contracts

Heavy crates are worth more but tow slowly; crystals are worth the most and drift
near danger. Deliveries close together build a combo bonus. Fuel burns all the
time, faster while thrusting — every delivery refills the tank.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. The game is static files under
`game/` with no build step and no network requests; all sound is synthesised.

## About this game

Starlight Salvage was built in November 2026 as an entry for the make.fun
"Make the best game" bounty. In the final judging it scored 74.38% with the
judges; it did not reach a paid place and earned $0. This repository archives
the game as it was judged.

## Layout

- `game/index.html` — the page and canvas
- `game/src/main.js` — boot, fixed-step loop, screen state machine
- `game/src/world.js` — state, rules, collisions, contracts, upgrades
- `game/src/tether.js` — the tether state machine
- `game/src/render.js` — field, entities, HUD
- `game/src/screens.js` — title, pause, upgrade and game-over screens
- `game/src/autopilot.js` — the pilots that stage the screenshot scenes
- `game/src/shots.js` — the `?shot=` scenes behind the screenshots
- `game/src/input.js`, `game/src/audio.js`, `game/src/particles.js`,
  `game/src/config.js`, `game/src/random.js` — one job each
- `serve.ts` — a tiny static server for local play (Node standard library only)
- `screenshots/` — four real renders of the game's own code

## License

MIT — see `LICENSE`.
