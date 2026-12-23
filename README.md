# Neon Rush Kart · 霓虹疾驰

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/leoyu-lili1/neon-rush-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/leoyu-lili1/neon-rush-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Neon Rush Kart · 霓虹疾驰** is an original top-down kart racer: four
racers, three laps around Starlight Loop, item boxes, a dirt shortcut across
the hairpin, drifting, and a finish line to cross first. Everything — the
track, the karts, the trees, the sounds — is drawn and synthesised in code.
No images, no audio files, no network requests.

## The race

- **You are Nova** (orange), on the back of the grid. **Momo** (blue),
  **Pip** (green) and **Zed** (purple) want the same win.
- **3 laps** around Starlight Loop: a long main straight, a hairpin, an
  S-curve and a sweeping banked corner — with a **dirt shortcut** cutting
  the hairpin. Shorter, but slower and bumpy: a gamble.
- **Item boxes** glow on the racing line. Drive through one for a random
  item: **Turbo** (a 2-second boost), **Oil Slick** (drop it behind you —
  the next kart through it spins once), or **Shield** (blocks one spin).
  Boxes respawn a few seconds after being taken.
- **Shift to drift** through corners: hold it while steering hard, release
  after half a second for a mini-boost. Drift smoke shows it working.
- The **HUD** shows the lap counter, your position, speed, race time, best
  lap, your held item, and a live **minimap** with every kart on it.
- The rivals rubber-band gently, use their own items, and brake for the
  hairpin — the pack stays a race to the flag.

## How it plays

- **↑ / W** accelerate · **↓ / S** brake & reverse · **← → / A D** steer
- **Space** use item · **Shift** drift · **M** mute · **R** restart
- **Click or press Enter** to start from the title screen; **R** races again
  from the results board, which shows every finisher's time and your best lap.
- Your best race time is remembered between visits.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
