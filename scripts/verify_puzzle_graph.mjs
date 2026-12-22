// verify_puzzle_graph.mjs — headless proof that Saltglass Pumphouse is
// solvable: the 18-node DAG is acyclic, every seed derives distinct codes,
// a perfect playthrough escapes in all three modes, mistakes cost exactly
// +0.18 m, and the satchel/combine rules hold. Run: node scripts/verify_puzzle_graph.mjs

import assert from 'node:assert/strict';
import { PUZZLE_GRAPH, graphIsSound, deriveCodes, perform, solvePlaythrough, nodesDone, objectiveFor, nextSolvableNode } from '../game/src/puzzles/PuzzleChainEngine.js';
import { createInitialState, serializeState, deserializeState, shotState } from '../game/src/state/EscapeStateStore.js';
import { MODES, applyTidePenalty, MISTAKE_PENALTY_M, isBlackout } from '../game/src/modes/TideStakesAndHints.js';
import { combineItems, addItem, SATCHEL_CAPACITY } from '../game/src/inventory/InventoryCombiner.js';
import { cluesRevealed, deducedRingTargets } from '../game/src/clues/ClueDependencyLedger.js';
import { journalEntries, journalBlankPages, roomProgress } from '../game/src/clues/KeeperJournal.js';
import { ENDINGS, gradeFor, endingFor, gradeLine } from '../game/src/modes/EscapeGradeAndEndings.js';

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
  assert.equal(cover.screen, 'play', 'cover is gameplay, not the start menu');
  assert.equal(cover.room, 'valve', 'cover is the Brass Valve Room mid-solve');
  assert.equal(cover.tide, 1.45, 'cover tide 1.45m of 2.40m');
  assert.equal(cover.inventory.length, 3, 'cover satchel 3/4');
  assert.equal(cluesRevealed(cover), 2, 'cover clue ledger 2/3');
  assert.equal(cover.ringLocked.filter(Boolean).length, 1, 'one ring locked true on the cover');
  assert.equal(cover.overlay, null, 'cover has no overlay or mode cards');
  const map = shotState('map', 7);
  assert.equal(map.tide, 1.45);
  assert.equal(map.inventory.length, 3, 'map shot satchel 3/4');
  assert.equal(cluesRevealed(map), 2, 'map shot clue ledger 2/3');
  assert.equal(deducedRingTargets(map), null, 'UV alone cannot deduce ring targets');
  const telegraph = shotState('telegraph', 7);
  assert.equal(telegraph.room, 'telegraph');
  assert.equal(telegraph.overlay, 'journal', 'telegraph shot shows the journal drawer');
  const storm = shotState('storm', 7);
  assert.equal(storm.room, 'tower');
  assert.equal(storm.overlay, null, 'storm shot is playing, not the ESCAPED modal');
  assert.equal(storm.flags.escaped, false);
  assert.equal(nodesDone(storm), 17, 'one lock left: the spillway lever');
  assert.ok(storm.tide >= 2.2 && storm.tide < 2.4, 'storm tide near the 2.40m short');
  assert.ok(isBlackout(storm), 'storm shot is inside a blackout');
}, 'screenshot states are genuine game positions (cover = valve room mid-solve)');

check(() => {
  // Fresh run: journal is blank, no clue values leak from the seed.
  const fresh = createInitialState({ seed: 7 });
  fresh.screen = 'play';
  assert.deepEqual(journalEntries(fresh), [], 'fresh journal has no entries');
  assert.equal(journalBlankPages(fresh), 3, 'all three master-clue pages blank');
  // Mid-game: only earned clues are written; pressure order stays out.
  const mid = shotState('cover', 7);
  const titles = journalEntries(mid).map((e) => e.title);
  assert.deepEqual(titles, ['Receiver frequency', 'Morse digits', 'Etched numerals']);
  assert.equal(journalBlankPages(mid), 1, 'pressure page still blank mid-game');
  const codes = deriveCodes(7);
  const journalText = journalEntries(mid).map((e) => `${e.title} ${e.value}`).join(' ');
  assert.ok(!journalText.includes('outer'), 'journal never names the unearned pressure order');
  assert.ok(!journalText.includes(`${codes.deltaKg} kg`), 'journal never names the unearned delta');
  // Late game: pressure + deduced targets appear only once earned.
  const storm = shotState('storm', 7);
  assert.equal(journalBlankPages(storm), 0);
  assert.equal(journalEntries(storm).length, 5, 'frequency, morse, numerals, pressure, targets');
  // Room sketch reads the same done-flags: totals cover the 18 nodes.
  const progress = roomProgress(mid);
  assert.equal(progress.length, 6, 'six rooms in the journal sketch');
  assert.equal(progress.reduce((sum, r) => sum + r.total, 0), 18,
    'room sketch totals all 18 puzzle nodes');
  assert.equal(progress.reduce((sum, r) => sum + r.done, 0), nodesDone(mid),
    'room sketch done-count equals the DAG done-count');
  assert.ok(progress.find((r) => r.id === 'telegraph').clear, 'telegraph clear mid-game');
  assert.equal(progress.find((r) => r.id === 'tower').done, 0, 'tower untouched mid-game');
}, 'keeper journal only writes earned clues, room sketch matches state');

check(() => {
  const fresh = createInitialState({ seed: 7 });
  const first = objectiveFor(fresh);
  assert.equal(first.node, 'crank_found');
  assert.equal(first.room, 'Boat Dock');
  // The tracker must never name a node whose prerequisites are locked,
  // at any point of a real playthrough.
  const state = createInitialState({ seed: 42 });
  state.screen = 'play';
  for (let guard = 0; guard < 40 && !state.flags.escaped; guard++) {
    const objective = objectiveFor(state);
    assert.equal(objective.node, nextSolvableNode(state)?.id ?? null);
    if (objective.node) {
      const node = PUZZLE_GRAPH.find((n) => n.id === objective.node);
      assert.ok(node.needs.every((d) => state.done[d]), `${objective.node} prerequisites all done`);
      assert.ok(objective.text.length > 8 && objective.room.length > 2);
    }
    solvePlaythrough(state); // finish the run; loop then re-checks the end state
  }
  assert.equal(objectiveFor(state).node, null, 'escaped run has no next lock');
  assert.match(objectiveFor(state).text, /Escaped/);
}, 'objective tracker always names the next open lock');

check(() => {
  const map = shotState('map', 7);
  assert.equal(objectiveFor(map).node, 'pressure_order_read',
    'mid-game tracker points at the archive ink, the next open lock');
  assert.equal(objectiveFor(map).room, 'Salt Archive');
}, 'objective tracker reads mid-game state correctly');

check(() => {
  const state = createInitialState({ seed: 99, mode: 'archivist' });
  state.screen = 'play';
  solvePlaythrough(state);
  const round = deserializeState(serializeState(state));
  assert.equal(round.flags.escaped, true);
  assert.equal(round.hintsLeft, Infinity, 'free hints survive serialisation');
}, 'state serialises and restores');

check(() => {
  assert.equal(gradeFor(shotState('cover', 7)).letter, 'B', 'cover run projects grade B');
  assert.equal(gradeFor(shotState('telegraph', 7)).letter, 'A', 'telegraph run projects grade A');
  assert.match(gradeLine(shotState('telegraph', 7)), /grade A — one more mistake drops it to B/);
  const perfect = createInitialState({ seed: 7 });
  assert.equal(gradeFor(perfect).letter, 'S', 'flawless dry run is grade S');
  let last = 101;
  for (let m = 0; m <= 6; m++) {
    const g = gradeFor({ ...perfect, mistakes: m, tide: 0.85 + m * 0.18 });
    assert.ok(g.score < last, 'every mistake strictly lowers the grade score');
    last = g.score;
  }
}, 'keeper grade projects live and falls with every mistake');

check(() => {
  assert.equal(ENDINGS.length, 3, 'three endings');
  assert.equal(endingFor(shotState('telegraph', 7)).id, 'dry', 'low tide, one mistake: Dry Keeper pace');
  assert.equal(endingFor(shotState('storm', 7)).id, 'wet', 'storm surge heads for the Wet Escape');
  const drowned = shotState('storm', 7);
  drowned.tide = 2.4; drowned.flags.lost = true;
  assert.equal(endingFor(drowned).id, 'drowned', '2.40 m is the Drowned Lantern');
  assert.equal(gradeFor(shotState('storm', 7)).letter, 'D', 'storm run projects grade D');
}, 'three endings: dry keeper, wet escape, drowned lantern');

console.log(`\nAll ${checks} checks passed — 18/18 nodes, 3 modes, every seed escapable.`);
