# Lullock — a bedtime puzzle that dims you to sleep

[![make.fun · u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/summylower-maker/mf-lullock/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/summylower-maker/mf-lullock/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

A slow puzzle for the end of the day. Three rings turn under a night sky,
each carrying a slice of the moon and a few stars. Drag a ring — mouse or
touch — until its gold dot reaches the top and the ring settles with a soft
chime. Each settled ring dims the night a little and quiets the sound a
little. When all three rings line up, the moon is whole again, and the
session closes with a short breathing cue: a circle that swells and shrinks
as you breathe in and out, three slow breaths, then "good night".

No score. No timer. No fail state. Nothing to win — just a quiet way to
wind down.

## How to open it

The app is the `game/` folder: static files, no install, no network. Serve
the folder with any static server and open `index.html` in desktop Chrome,
for example:

```
cd game
python3 -m http.server 8000
```

then open `http://localhost:8000` — or open `game/index.html` directly from
the file system. Sound starts after your first click or touch; the ♪ button
mutes it, ↺ starts over. Keyboard works too: click a ring to pick it, then
use ← and → to turn it slowly.

The four fixed moments in `screenshots/` come from the app itself, via
`?shot=start`, `?shot=dimmed`, `?shot=breath` and `?shot=goodnight` — each
opens the puzzle in that exact state, so a screenshot always catches the
same picture (see `shots.json`).

## Files

- `game/index.html` — the page: canvas, title, hint, buttons
- `game/src/rings.js` — the three rings: angles, dragging, settling
- `game/src/render.js` — the night sky, moon, stars, dimming veil
- `game/src/audio.js` — soft ambient pad, settle chimes, breath tone
- `game/src/breath.js` — the breathing cue
- `game/src/shots.js` — fixed `?shot=` states for the screenshots
- `game/src/main.js` — the session: play → breath → good night
- `screenshots/` — four renders of the app itself
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`

MIT licensed. Built for the [make.fun bounty "Lullock: the bedtime puzzle
that dims you to sleep"](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95).
