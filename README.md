# Lantern Pier

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Jihuayz/lantern-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Jihuayz/lantern-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

One day on a harbour pier, 06:00 to lantern-light at 19:00. Cast into the shallows for sure things, mid-water for a living, or the deep channel where the Old Kingfish and the Golden Koi wait — then sell the catch, buy better bait and tackle, and make the harbourmaster's 300-coin quota before the market closes.

## How to play

| Control | Action |
| --- | --- |
| ← → / mouse | Aim the cast (shallows · mid-water · deep channel) |
| Hold SPACE / mouse | Charge cast power, release to throw |
| SPACE on the dive | Hook the fish inside the window |
| Hold / release SPACE | Reel in — ease off when tension screams or the fish surges |
| B | Pier shop (bait, rods, line, sell) |
| S | Sell all unsold catch |
| Q | Swap bait |
| M | Mute |

## Features

- A full fishing loop with feel: charge-and-release casting, a bobber that nibbles before it dives, a hook window, and a tension line that bends the rod, changes colour and snaps if you bully a surge.
- Eleven species across three depth zones and four rarities, from Minnows to the legendary Golden Koi; dusk and better bait tilt the odds toward rare fish.
- A day that visibly passes: dawn to noon to lantern-lit dusk, a setting sun, a lighthouse beam, and a clock that every cast advances.
- A catch log and shop that show what the day was worth: weights, rarities, unsold value, quota progress, shrimp and glow lures, rod and line upgrades that widen the hook window and forgive tension.
- Ambient fish shadows, ripples, splashes, seaweed, synthesised WebAudio (casts, bites, reel clicks, catch fanfares), no libraries, no network, no external assets.

## Run locally

```sh
node serve.ts --port=8080
```

Then open <http://localhost:8080>. Deterministic screenshot presets: `?shot=reel&seed=14`, `?shot=title`, `?shot=shop`, `?shot=dayend`.

## Code structure

| File | Job |
| --- | --- |
| `game/index.html` | Page + canvas |
| `game/src/world.js` | Species, bait, tackle, seeded RNG, odds |
| `game/src/main.js` | Game state, casting, bite, tension reeling, shop, shot presets |
| `game/src/render.js` | Harbour scene, angler, line, log/shop sidebar, overlays |
| `game/src/audio.js` | WebAudio synth sound board |
| `main.ts` | Builds `dossier.json` for make.fun |
| `serve.ts` | Local static server |

## License

MIT — see [LICENSE](LICENSE).

---

Built for the [best-fishing-game-20261213-1200](https://make.fun/bounty/best-fishing-game-20261213-1200) competition on make.fun.
