# emberlight-labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/yingzheng126/emberlight-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/yingzheng126/emberlight-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Emberlight Labyrinth: a lantern-lit maze game in the browser. You are the
lantern-keeper of the dusk vaults — cross each stone labyrinth to the glowing
EXIT portal, gather star shards, spend brass keys on locked gates, and keep
clear of the shadow wisps that drift the corridors. The parchment map fills
in everywhere your lantern has been, and every run is timed and step-counted
against par. Five hand-tuned depths grow larger and better patrolled, then
the maze keeps deepening forever. Built for the make.fun
[best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

## Play

- WASD / arrow keys — move the lantern-keeper
- SHIFT — sprint, draining the stamina bar
- Click a corridor — walk there along the shortest route
- H — spend a lantern hint to light the true path to the exit (3 per level)
- P — pause, R — restart the level, M — mute, Enter — start / next level
- Touch: swipe to steer, tap a corridor to walk there

Star shards hide in dead ends and far corners, keys wait in side branches
before the gates they open, and wisps hunt when you stray close — one touch
snuffs your lantern and sends you back to the gate with +10 seconds. Finish
fast, gather shards and explore widely to earn three stars and a bigger
score. All art and sound are drawn and synthesized in code; the game loads
nothing from the network.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand-in check (writes `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
