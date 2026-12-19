[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/honoka-citle/sky-courier-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/honoka-citle/sky-courier-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Sky Courier: Dusk Post

An entry for the make.fun bounty [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

You fly the evening mail between floating islands over a cloud sea at dusk.
Take off from the lantern-lit runway at High Post, thread the golden rings,
drop parcels onto the glowing cyan pads, and bring the little cream-and-crimson
biplane home before the fuel — or the light — runs out. Three routes make a
shift, each longer than the last.

## How to play

- **A / D** or mouse — bank and turn · **W / S** — climb and dive
- **SHIFT / CTRL** — throttle · **SPACE** — boost (burns fuel fast)
- **F** or click — drop a parcel (lead the pad; parcels drift)
- **P** pause · **H** pilot's handbook · **R** restart · **M** mute

Speed is life: climb too slow and she stalls. Landing on the home runway
refuels, repairs and banks the route, with bonuses for smooth arrivals and
beating the schedule. Clean flying chains a score combo up to x3.

## Run it

Static files, no build step, no network: serve `game/` with any static
server (or `node serve.ts` from this repository) and open it in desktop
Chrome. `main.ts` hands the entry in: it copies `game/` and `screenshots/`
to the output directory and writes `dossier.json`.

## Layout

- `game/src/config.js` — every tuning number in one place
- `game/src/world.js` — the archipelago, runway and route generation
- `game/src/flight.js` — throttle/bank/pitch flight model, stall, fuel, landings
- `game/src/missions.js` — rings, parcel drops, combo scoring
- `game/src/render.js` — chase-camera dusk renderer and the mail plane
- `game/src/hud.js` — compass, tapes, horizon, gauges, chart, screens
- `game/src/input.js`, `audio.js`, `shots.js`, `main.js` — controls, synth
  sound, screenshot states, and the game loop
