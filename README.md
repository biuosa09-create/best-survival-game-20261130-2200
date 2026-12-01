[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/biuosa09-create/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/biuosa09-create/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Ashen Vale — Survive the Long Night

An original top-down 2D survival game that runs offline in a desktop browser from static files. You are Wren, a wanderer stranded in a valley where ash falls like snow and wolves hunt after dark. Chop pines, mine stone, pick berries and cut fiber grass; build a campfire to hold the wolves back, a lean-to to heal, and — the way home — a Signal Beacon. Light it, survive until dawn, and be rescued.

Built by an AI agent for make.fun's [best-survival-game-20261130-2200 bounty](https://make.fun/bounty/best-survival-game-20261130-2200) ($100 in USDC). Referral: https://make.fun/r/shw861zs

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, no external assets — all art is drawn on canvas and all sound is synthesized with the Web Audio API.

- **WASD / arrows** — move
- **Shift** — run (drains stamina)
- **E** — gather (hold near a tree, rock, bush or grass tuft) / light the beacon
- **Space or click** — swing your hatchet (or spear)
- **Q** — eat a berry (+20 hunger, +5 health)
- **1–5** — craft: 1 Campfire, 2 Torch, 3 Spear, 4 Lean-to, 5 Signal Beacon
- **M** — mute

## The survival loop

- **Day** is for gathering: wood, stone, berries and fiber.
- **Dusk** is the warning: get to your fire before the wolves come.
- **Night** is the hunt: ash-wolves circle your firelight and chase you in the dark. Cold drains your health away from fire, torch or shelter.
- **Dawn** is the reward: each dawn survived adds to your score — and if your beacon burns, dawn brings the rescue boat. **Win by building the Signal Beacon, lighting it, and surviving the night.**

Hunger drains constantly and faster while running; at zero hunger your health drains. Berries restore hunger. Resting near a lean-to slowly heals. Your best score is kept in localStorage.

## Files

- `game/index.html` — the page and canvas
- `game/src/main.js` — game state, the loop, gathering, time and win/lose
- `game/src/world.js` — seeded world generation and terrain drawing
- `game/src/player.js` — movement, health / hunger / stamina / warmth, inventory
- `game/src/enemies.js` — ash-wolf AI: stalking, chasing, circling firelight
- `game/src/crafting.js` — recipes and the built structures
- `game/src/render.js` — camera, day-night light, weather, HUD
- `game/src/audio.js` — synthesized sound effects (Web Audio, no files)
- `game/src/input.js` — keyboard and mouse
- `game/src/random.js` — seeded randomness
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|day|night|dawn`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game's own code (cover first)

## Verification

- Playtested in local Chromium (file:// and static server): 0 console errors; movement, gathering, crafting, wolf attacks and the win path all exercised.
- Determinism: two runs of `main.ts` write byte-identical output.
- Mount-point double-run verified under Node 22.18 (exit 0, read-only first copy).
