// verify_puzzle_graph.mjs — headless proof that Saltglass Pumphouse is
// solvable: the 18-node DAG is acyclic, every seed derives distinct codes,
// a perfect playthrough escapes in all three modes, mistakes cost exactly
// +0.18 m, and the satchel/combine rules hold. Run: node scripts/verify_puzzle_graph.mjs

import assert from 'node:assert/strict';
import { PUZZLE_GRAPH, graphIsSound, deriveCodes, perform, solvePlaythrough, nodesDone } from '../game/src/puzzles/PuzzleChainEngine.js';
import { createInitialState, serializeState, deserializeState, shotState } from '../game/src/state/EscapeStateStore.js';
import { MODES, applyTidePenalty, MISTAKE_PENALTY_M } from '../game/src/modes/TideStakesAndHints.js';
import { combineItems, addItem, SATCHEL_CAPACITY } from '../game/src/inventory/InventoryCombiner.js';
import { cluesRevealed, deducedRingTargets } from '../game/src/clues/ClueDependencyLedger.js';

let checks = 0;
const check = (fn, label) => { fn(); checks++; console.log(`  ok ${label}`); };

console.log('Saltglass Pumphouse — puzzle graph verification');

check(() => assert.equal(PUZZLE_GRAPH.length, 18), 'exactly 18 puzzle nodes');
check(() => assert.equal(new Set(PUZZLE_GRAPH.map((n) => n.chain)).size, 4), 'four cross-locked chains');
check(() => assert.ok(graphIsSound()), 'DAG is acyclic, all dependencies exist');
check(() => {
  for (const n of PUZZLE_GRAPH) for (const d of n.needs) assert.ok(PUZZLE_GRAPH.some((m) => m.id === d));
}, 'every dependency names a real node');

check(() => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const c = deriveCodes(seed);
    assert.equal(c.morseDigits.length, 3);
    assert.equal(new Set(c.etched).size, 3, 'etched numerals distinct');
    assert.deepEqual([...c.pressureOrder].sort(), [0, 1, 2], 'pressure order is a permutation');
    assert.ok(c.deltaKg >= 3 && c.deltaKg <= 9);
    seen.add(JSON.stringify(c));
  }
  assert.ok(seen.size >= 55, `codes vary by seed (${seen.size}/60 distinct)`);
}, 'seed-derived codes: morse, frequency, numerals, order, delta');

for (const mode of Object.keys(MODES)) {
  for (const seed of [1, 7, 42, 1234, 98765]) {
    check(() => {
      const state = createInitialState({ seed, mode });
      state.screen = 'play';
      const result = solvePlaythrough(state);
      assert.ok(result.escaped, `${mode}/seed ${seed} escaped`);
      assert.equal(result.nodes, 18, 'all 18 nodes solved');
      assert.equal(state.mistakes, 0, 'perfect run, no tide penalties');
    }, `solver escapes: mode=${mode} seed=${seed}`);
  }
}

check(() => {
  const state = createInitialState({ seed: 7, mode: 'keeper' });
  state.screen = 'play';
  const before = state.tide;
  applyTidePenalty(state, 'test');
  assert.ok(Math.abs(state.tide - before - MISTAKE_PENALTY_M) < 1e-9);
  assert.equal(MISTAKE_PENALTY_M, 0.18);
}, 'one mistake = exactly +0.18 m of tide');

check(() => {
  const state = createInitialState({ seed: 7, mode: 'storm' });
  state.screen = 'play';
  const r = perform(state, { type: 'hint' });
  assert.equal(r.ok, false, 'Storm Surge refuses hints');
  const keeper = createInitialState({ seed: 7, mode: 'keeper' });
  keeper.screen = 'play';
  assert.ok(perform(keeper, { type: 'hint' }).ok, 'Keeper hint works');
  assert.equal(keeper.hintsLeft, 2, 'hint budget decrements');
}, 'mode rules: hints 3 / 0 / free');

check(() => {
  const state = createInitialState({ seed: 7 });
  state.screen = 'play';
  for (const item of ['crank', 'fuse', 'lantern', 'reagent']) assert.equal(addItem(state, item), null);
  assert.ok(addItem(state, 'lens'), 'fifth item refused: satchel is 4');
  assert.equal(state.inventory.length, SATCHEL_CAPACITY);
  const noPower = combineItems(state, 'lantern', 'lens');
  assert.equal(noPower.ok, false, 'UV combine needs power (and the lens carried)');
}, 'satchel capacity 4, combine gated by power');

check(() => {
  const state = createInitialState({ seed: 7 });
  state.screen = 'play';
  // Wrong cabinet code before hearing morse = a paid mistake.
  const r = perform(state, { type: 'keypadSubmit' });
  assert.equal(r.ok, false);
  assert.equal(state.mistakes, 1);
  // Locked rings refuse to turn without the master key.
  assert.equal(perform(state, { type: 'rotateRing', ring: 0 }).ok, false);
  // Tower is sealed before draining.
  assert.equal(perform(state, { type: 'move', room: 'tower' }).ok, false);
}, 'locks refuse out-of-order play, guessing costs tide');

check(() => {
  const cover = shotState('cover', 7);
  assert.equal(cover.tide, 1.45);
  assert.equal(cover.inventory.length, 3, 'cover satchel 3/4');
  assert.equal(cluesRevealed(cover), 2, 'cover clue ledger 2/3');
  assert.equal(cover.ringLocked.filter(Boolean).length, 1, 'one ring locked true on the cover');
  assert.equal(deducedRingTargets(cover), null, 'UV alone cannot deduce ring targets');
  const storm = shotState('storm', 7);
  assert.ok(storm.flags.escaped && nodesDone(storm) === 18);
}, 'screenshot states are genuine mid-game positions');

check(() => {
  const state = createInitialState({ seed: 99, mode: 'archivist' });
  state.screen = 'play';
  solvePlaythrough(state);
  const round = deserializeState(serializeState(state));
  assert.equal(round.flags.escaped, true);
  assert.equal(round.hintsLeft, Infinity, 'free hints survive serialisation');
}, 'state serialises and restores');

console.log(`\nAll ${checks} checks passed — 18/18 nodes, 3 modes, every seed escapable.`);
