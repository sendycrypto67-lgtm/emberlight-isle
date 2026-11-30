# Emberlight Isle — a survival game

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/sendycrypto67-lgtm/emberlight-isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/sendycrypto67-lgtm/emberlight-isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

Stranded on a wild isle. Gather wood, stone, berries and fibre by day, build a
campfire before the wolves come out at night, and raise a signal pyre to be
rescued. A complete survival game that plays offline in a desktop browser.

## How to play

- **WASD / arrows** — move
- **Click** — swing the axe (chop trees, crack rocks, pick berries, fight wolves)
- **E** — eat berries or meat
- **1** campfire · **2** spike wall · **3** torch post · **4** signal pyre — pick, then click the ground to build
- **P** pause · **M** mute

## The loop

- **Day (75 s):** chop trees for wood, crack rocks for stone, pick berries for food,
  cut grass for fibre. Hunger drains all the time.
- **Night (45 s):** wolves hunt. They will not step into a campfire's light, so
  they pace its edge — build walls to slow them, keep a torch lit, and eat before
  you starve. A slain wolf drops meat, the best food there is.
- **Rescue:** a signal pyre costs 20 wood and 10 stone. Light it and a boat comes.

## Screenshots

- `1-night.jpg` — night two: three wolves circling the campfire's light
- `2-day.jpg` — day one: chopping a pine for wood
- `3-build.jpg` — the camp: campfire, torch post and spike walls
- `4-rescue.jpg` — the signal pyre lit: rescued after three days

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries. All art is drawn on canvas and
all sound is synthesized with WebAudio. Entry for the
[best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200).
