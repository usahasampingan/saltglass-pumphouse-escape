# Saltglass Pumphouse: 6 Rooms, 18 Locks, One Rising Tide

![make.fun](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)
![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/usahasampingan/saltglass-pumphouse-escape/rank.svg)
![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/usahasampingan/saltglass-pumphouse-escape/reward.svg)

An original escape room for the [make.fun Best Escape Room Game](https://make.fun) competition.
You are the keeper of a tidal pumphouse on a salt dock, and the water is already
at the walls. The great lantern shorts out at **2.40 m**, and every mistake — a
guessed keypad code, a wrong ring, a lever pulled too soon — hauls the tide up
one visible step (**+0.18 m per mistake**). Six flooded rooms and eighteen locks
stand between you and the glowing escape hatch: balance the three brass valve
rings, drain the pumphouse, match the tower counterweight and pull the spillway
lever before the light dies. The start screen says it in one strip —
*6 ROOMS · 18 LOCKS · +0.18m PER MISTAKE · ESCAPE BEFORE 2.40m* — over the
pumphouse silhouette, its lit lantern tower and the rising cyan flood.

## The depth is real, and it is wired together

- **6 rooms**: Boat Dock, Brass Valve Room, Pump Workshop, Telegraph Loft,
  Salt Archive, and the Lantern Tower sealed behind the flood hatch.
- **18 puzzle nodes in 4 cross-locked chains** (a single dependency DAG):
  1. *Power & UV optics* — crank + dry fuse → power panel → lantern body +
     salt-etched lens → UV lantern reveals numerals hidden on the rings.
  2. *Tide & telegraph* — torn tide table → receiver frequency → morse digits →
     reagent-cabinet keypad → salt lens and master valve key.
  3. *Salt chemistry* — reagent vial + tidewater → revealing solution → archive
     ink stands up: the pressure order and the counterweight delta.
  4. *Valves & spillway* — master key + three-ring dial → drain → counterweight
     delta → spillway lever.
- **Neither clue solves the rings alone**: the UV numerals name the values, the
  archive ink names the order; the clue ledger deduces the per-ring targets only
  when both are earned.
- **Every code is derived from the run seed** — frequency, morse digits, etched
  numerals, pressure order and delta all change together each game.
- **4-slot satchel with combining**: you cannot hoard the pumphouse. Combine
  lantern + lens, spend crank and fuse into the panel, transform reagent into
  solution — inventory pressure is part of the puzzle.
- **3 modes**: *Keeper* (creeping tide, 3 tiered hints), *Storm Surge* (2.5× tide,
  periodic blackouts, no hints), *Archivist* (tide moves only on mistakes, free
  hints, open clue graph on the map).
- **Objective tracker**: the HUD always names the next lock the DAG allows
  (*▶ NEXT: … — room*, with solved count), derived from puzzle state each frame;
  the map shows a per-room progress bar and marks cleared rooms.
- **Synthesised foley**: brass clicks, telegraph pulses, the surge of a mistake —
  all WebAudio, no audio files. Canvas 2D art, fully offline, no dependencies.

## How to play

Mouse + keyboard. On the start screen, click a mode card (or click anywhere /
press `Enter` for Keeper). In game, click hotspots to inspect and take; click a
satchel item then a hotspot to use it, or a second item to combine. Click a
valve ring to turn it, dial the telegraph receiver, type the cabinet keypad code.
Follow the *▶ NEXT:* line if you lose the thread.

Keys: `A`/`D` or arrows change room · `1`–`6` jump to a room · `M` map ·
`H` hint · `R` restart · `Esc` close overlay.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static server. Add `?seed=7` for a fixed
set of codes, `?mode=storm` to start in Storm Surge, `?shot=cover` for the
start-screen cover hero (the same first screen a player lands on).

## Verify it

```sh
node scripts/verify_puzzle_graph.mjs
```

Headless proof: the 18-node DAG is acyclic, codes vary by seed, a solver escapes
through the exact same `perform()` rulebook the UI uses in all 3 modes across
multiple seeds, mistakes cost exactly +0.18 m, the locks refuse out-of-order
play, and the objective tracker only ever names a lock whose prerequisites are
done. 28 checks, all passing.

## Layout

- `game/src/atmosphere/RoomSceneRenderer.js` — slate/brass/cyan renderer, cover-hero start screen, rings, gauge, rail, NEXT tracker, overlays
- `game/src/interaction/HotspotController.js` — six rooms, RoomGraph, hotspots
- `game/src/puzzles/PuzzleChainEngine.js` — the 18-node DAG, seed-derived codes, solver
- `game/src/clues/ClueDependencyLedger.js` — three master clues and their deduction
- `game/src/inventory/InventoryCombiner.js` — satchel, item catalogue, combine recipes
- `game/src/modes/TideStakesAndHints.js` — modes, tide penalty, hints, outcome
- `game/src/feedback/FoleyAudioSynth.js` — WebAudio foley
- `game/src/state/EscapeStateStore.js` — state factory, serialisation, screenshot states
- `scripts/verify_puzzle_graph.mjs` — solvability verification
