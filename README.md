[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Masque999/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Masque999/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberwild

An original 2D survival game: play Wren, a hooded wanderer in the Hollow Vale.
Gather by day, keep the campfire lit, and hold the gloomwolves off until dawn.
Everything is procedural — the valley, the trees, the wolves, the sound — and the
game runs offline from static files in a desktop browser.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080/ in desktop Chrome. No network request, no build step.

## Controls

- **W A S D / arrows** — move
- **Mouse click** — chop, mine, pick and strike whatever the cursor is on
- **F** — eat a berry (+25 hunger, +5 health)
- **C** — campfire (5 wood + 3 stone): light, warmth, wolves keep away
- **T** — torch (2 wood + 1 fiber): carry light with you at night
- **V** — spear (3 wood + 2 stone): your clicks hit wolves much harder
- **X** — spike wall (4 wood): a wooden barrier wolves cannot cross
- **H** — bandage (2 fiber + 1 berry): heal 30 health
- **B** — craft panel · **M** — sound on / off · **P** — pause · **R** — restart

## Surviving

Hunger drains all the time and faster at night; starving drains health. A campfire
warms you back up and its light holds the gloomwolves at bay — they only hunt after
dark, and they circle just outside the glow. Berries regrow, trees and rocks come
back a little way off, and every dawn scores 100 points. How many nights can you last?

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one file per job:
  `config.js` (tuning), `random.js` (seeded numbers), `world.js` (rules and state),
  `render.js` (all drawing), `input.js` (keyboard and mouse), `audio.js` (synth
  sound), `shots.js` (staged screenshot scenes), `main.js` (the loop and wiring)
- `screenshots/` — four real renders of the game's own code: day gathering, night at
  the campfire with wolves circling, building by the fire, and the title screen
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
