// KeeperJournal — the keeper's own notebook (key J). It only ever writes
// down clues the player has actually earned: a frequency heard, digits
// decoded, numerals revealed, ink read. Unearned pages stay blank, so
// the journal can never leak a code the run has not produced yet. The
// second page is a per-room progress sketch read straight from the same
// done-flags the map and the objective tracker use.

import { ROOMS, ROOM_ORDER } from '../interaction/HotspotController.js';
import { deducedRingTargets } from './ClueDependencyLedger.js';

/** Which puzzle nodes belong to which room (map + journal share this). */
export const ROOM_PUZZLES = {
  dock: ['crank_found', 'tide_table_read', 'revealing_solution_mixed'],
  valve: ['power_restored', 'uv_numerals_revealed', 'master_key_inserted', 'valve_rings_balanced', 'tide_drained_hatch_open'],
  workshop: ['dry_fuse_found', 'lantern_found', 'reagent_vial_found', 'uv_lantern_built'],
  telegraph: ['frequency_set', 'morse_code_received'],
  archive: ['reagent_cabinet_open', 'pressure_order_read'],
  tower: ['counterweight_delta_matched', 'spillway_escape'],
};

/**
 * Earned-clue entries, in the order a keeper would have written them.
 * Every value comes from state.clues — fields the rulebook only fills
 * when the matching puzzle is solved — never from the seed directly.
 */
export function journalEntries(state) {
  const entries = [];
  if (state.clues.frequency) {
    entries.push({ title: 'Receiver frequency', value: `${state.clues.frequency} kHz`, note: 'from the torn tide table' });
  }
  if (state.clues.morse) {
    entries.push({ title: 'Morse digits', value: state.clues.morse.split('').join(' · '), note: 'opens the reagent cabinet' });
  }
  if (state.clues.uv) {
    entries.push({ title: 'Etched numerals', value: state.clues.uv, note: 'UV lantern on the brass rings' });
  }
  if (state.clues.pressure) {
    entries.push({ title: 'Pressure order', value: state.clues.pressure, note: `archive ink · counterweight delta ${state.clues.deltaKg} kg` });
  }
  const targets = deducedRingTargets(state);
  if (targets) {
    entries.push({ title: 'Ring targets', value: targets.join(' · '), note: 'numerals + order, together at last' });
  }
  return entries;
}

/** Master-clue pages still blank (morse / numerals / pressure order). */
export function journalBlankPages(state) {
  return ['morse', 'uv', 'pressure'].filter((id) => !state.clues[id]).length;
}

/** Per-room progress sketch: solved/total for each of the six rooms. */
export function roomProgress(state) {
  return ROOM_ORDER.map((id) => {
    const nodes = ROOM_PUZZLES[id];
    const done = nodes.filter((n) => state.done[n]).length;
    return { id, name: ROOMS[id].name, done, total: nodes.length, clear: done === nodes.length };
  });
}
