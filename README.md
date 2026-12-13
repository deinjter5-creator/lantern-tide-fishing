# lantern-tide-fishing

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/deinjter5-creator/lantern-tide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/deinjter5-creator/lantern-tide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Lantern Tide** is a night of fishing from a lantern-lit pier, seen in
cross-section: sky and moon above, the whole water column below. Charge and
release to cast to farther water, sink or lift the bait to the depth the fish
are cruising, jig it, and read the nibbles — strike on the plunge, not before.
Once hooked, every species fights its own way: perch surge, mackerel dash,
carp sulk on the bottom, eels zigzag, and the Old Lantern Leviathan does all
of it. Reel when it rests, ease when it runs, lean the rod against the pull,
and keep the tension out of the red or the line sings and snaps.

Twelve original species live in the bay, each with its own depth, hours,
favourite bait and favourite water across three spots — the pier, the kelp
bed and the deep channel. Weather rolls through the night (calm, breeze, warm
rain, moon current) and changes how the fish feed. Sell each catch, fill the
bay logbook, and spend the purse in the tackle shed on baits that speak to
different fish and gear that changes the cast and the fight. One night runs
dusk to dawn in eight minutes; earn 500 coins before first light.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hold SPACE (or press and hold) to charge the cast, release to throw. W/S sink
or lift the bait, tap SPACE to jig, A/D drift and lean, X reels in. Strike
with SPACE or a click when the bobber plunges; during the fight, hold to reel
and release to ease. 1/2/3 switch spot, Q/E cycle bait, B opens the tackle
shed, L the logbook, P pauses, M mutes. Add `?seed=12345` to fish the same
night as a friend. The game is plain static files under `game/` with no build
step and no network requests; every fish, sound and ripple is drawn or
synthesised in code.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output and writes the
dossier the judge reads, using the kit's vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
