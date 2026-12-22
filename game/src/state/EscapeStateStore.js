// EscapeStateStore — one plain-object state for the whole pumphouse, its
// factory, serialisation, and the deterministic screenshot states. The
// ?shot= states are real mid-game positions built through the same fields
// the player mutates, so the cover is a render of the game, not a poster.

import { MODES, TIDE_START_M } from '../modes/TideStakesAndHints.js';
import { deriveCodes } from '../puzzles/PuzzleChainEngine.js';

export function createInitialState({ seed = 1, mode = 'keeper' } = {}) {
  const m = MODES[mode] || MODES.keeper;
  return {
    screen: 'title',
    seed,
    mode: m.id,
    room: 'dock',
    tide: TIDE_START_M,
    elapsed: 0,
    mistakes: 0,
    hintsLeft: m.hints,
    hintsUsed: 0,
    hintTier: {},
    inventory: [],
    selected: null,
    done: {},
    clues: {},
    rings: [0, 2, 5],
    ringLocked: [false, false, false],
    freqIndex: 0,
    keypad: '',
    weights: 0,
    panelParts: 0,
    flags: { power: false, cabinetOpen: false, masterInserted: false, hatchOpen: false, escaped: false, lost: false },
    overlay: null, // null | 'map' | 'keypad' | 'telegraph' | 'outcome'
    message: 'The tide is coming in. Balance the three brass valves and open the spillway before the lantern shorts at 2.40 m.',
  };
}

export function serializeState(state) {
  return JSON.stringify({ ...state, hintsLeft: Number.isFinite(state.hintsLeft) ? state.hintsLeft : 'free' });
}

export function deserializeState(json) {
  const s = JSON.parse(json);
  if (s.hintsLeft === 'free') s.hintsLeft = Infinity;
  return s;
}

/**
 * Deterministic states for screenshots (?shot=cover|telegraph|map|storm).
 * Cover is the genuine start screen every player lands on — pumphouse
 * silhouette, glowing escape hatch, lantern tower, stakes strip, mode
 * cards. The other shots are real mid-solve positions built from the same
 * fields the player mutates, so no screenshot is a pasted poster.
 */
function midGameState(seed) {
  const codes = deriveCodes(seed);
  const s = createInitialState({ seed, mode: 'keeper' });
  s.screen = 'play'; s.room = 'valve'; s.tide = 1.45; s.elapsed = 372; s.mistakes = 2; s.hintsLeft = 2;
  s.inventory = ['uvLantern', 'masterKey', 'solution'];
  s.done = { crank_found: 1, dry_fuse_found: 1, power_restored: 1, lantern_found: 1, tide_table_read: 1, frequency_set: 1, morse_code_received: 1, reagent_cabinet_open: 1, uv_lantern_built: 1, uv_numerals_revealed: 1, reagent_vial_found: 1, revealing_solution_mixed: 1 };
  s.clues = { frequency: codes.frequency, morse: codes.morseDigits.join(''), uv: codes.etched.map((v) => ['I','II','III','IV','V','VI','VII','VIII'][v]).join(' · ') };
  s.flags.power = true; s.flags.cabinetOpen = true; s.flags.masterInserted = true;
  s.done.master_key_inserted = 1;
  s.rings = [codes.ringTargets[0], (codes.ringTargets[1] + 3) % 8, (codes.ringTargets[2] + 5) % 8];
  s.ringLocked = [true, false, false];
  s.message = 'Outer ring locked true. The UV numerals glow — but the pressure order is still locked in archive ink.';
  return s;
}

export function shotState(name, seed = 7) {
  const codes = deriveCodes(seed);
  if (name === 'cover') {
    // Exactly the first screen of a normal load: title hero, tide at start.
    return createInitialState({ seed, mode: 'keeper' });
  }
  if (name === 'telegraph') {
    const s = createInitialState({ seed, mode: 'keeper' });
    s.screen = 'play'; s.room = 'telegraph'; s.tide = 1.12; s.elapsed = 298; s.mistakes = 1; s.hintsLeft = 3;
    s.inventory = ['uvLantern', 'reagent'];
    s.done = { crank_found: 1, dry_fuse_found: 1, power_restored: 1, lantern_found: 1, tide_table_read: 1, frequency_set: 1, morse_code_received: 1, reagent_cabinet_open: 1, uv_lantern_built: 1, uv_numerals_revealed: 1, reagent_vial_found: 1 };
    s.clues = { frequency: codes.frequency, morse: codes.morseDigits.join(''), uv: codes.etched.map((v) => ['I','II','III','IV','V','VI','VII','VIII'][v]).join(' · ') };
    s.flags.power = true; s.flags.cabinetOpen = true;
    s.freqIndex = codes.freqIndex;
    s.overlay = 'telegraph';
    s.message = 'The receiver repeats its three digits. Under UV light, the keeper\'s hidden numerals answer.';
    return s;
  }
  if (name === 'map') {
    const s = midGameState(seed);
    s.overlay = 'map';
    s.message = 'Six rooms, four chains, one tide. Every clue unlocks another room\'s lock.';
    return s;
  }
  if (name === 'storm') {
    const s = createInitialState({ seed, mode: 'storm' });
    s.screen = 'play'; s.room = 'tower'; s.tide = 1.98; s.elapsed = 541; s.mistakes = 4; s.hintsLeft = 0; s.hintsUsed = 0;
    s.inventory = ['uvLantern'];
    s.done = Object.fromEntries(['crank_found','dry_fuse_found','power_restored','lantern_found','tide_table_read','frequency_set','morse_code_received','reagent_cabinet_open','uv_lantern_built','uv_numerals_revealed','reagent_vial_found','revealing_solution_mixed','pressure_order_read','master_key_inserted','valve_rings_balanced','tide_drained_hatch_open','counterweight_delta_matched','spillway_escape'].map((id) => [id, 1]));
    s.clues = { frequency: codes.frequency, morse: codes.morseDigits.join(''), uv: codes.etched.map((v) => ['I','II','III','IV','V','VI','VII','VIII'][v]).join(' · '), pressure: codes.pressureOrder.map((i) => ['outer','middle','inner'][i]).join(' → '), deltaKg: codes.deltaKg };
    s.flags = { power: true, cabinetOpen: true, masterInserted: true, hatchOpen: true, escaped: true, lost: false };
    s.rings = [...codes.ringTargets]; s.ringLocked = [true, true, true]; s.weights = codes.deltaKg;
    s.overlay = 'outcome';
    s.message = 'Storm Surge, no hints, four mistakes — and the lantern stayed dry.';
    return s;
  }
  return createInitialState({ seed });
}
