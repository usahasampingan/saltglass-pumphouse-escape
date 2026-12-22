// PuzzleChainEngine — the 18-node puzzle DAG of Saltglass Pumphouse.
//
// Four chains, cross-locked so no chain finishes alone:
//   1. Power & UV optics   crank/fuse -> panel -> lantern + salt lens -> UV
//   2. Tide & telegraph    tide table -> frequency -> morse code -> cabinet
//   3. Salt chemistry      reagent + tidewater -> solution -> archive ink
//   4. Valves & spillway   master key + ring dial -> drain -> counterweight
// Every code is derived from state.seed, so the morse digits, the frequency,
// the etched ring numerals, the pressure order and the counterweight delta
// all change together from run to run — and a clue found upstream rewrites
// the validator downstream automatically.

import { addItem, combineItems, hasItem, removeItem, ITEMS } from '../inventory/InventoryCombiner.js';
import { applyTidePenalty, modeOf } from '../modes/TideStakesAndHints.js';

export const FREQUENCIES = [392, 418, 444, 471, 503, 529];
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
export const RING_NAMES = ['outer', 'middle', 'inner'];

/** The 18 puzzle nodes. `needs` are node ids that must be done first. */
export const PUZZLE_GRAPH = [
  { id: 'crank_found',            chain: 'power',     needs: [],                                    label: 'Iron crank recovered' },
  { id: 'dry_fuse_found',         chain: 'power',     needs: [],                                    label: 'Dry fuse recovered' },
  { id: 'power_restored',         chain: 'power',     needs: ['crank_found', 'dry_fuse_found'],     label: 'Power panel alive' },
  { id: 'lantern_found',          chain: 'power',     needs: [],                                    label: 'Lantern body found' },
  { id: 'tide_table_read',        chain: 'telegraph', needs: [],                                    label: 'Torn tide table read' },
  { id: 'frequency_set',          chain: 'telegraph', needs: ['tide_table_read'],                   label: 'Receiver frequency set' },
  { id: 'morse_code_received',    chain: 'telegraph', needs: ['frequency_set', 'power_restored'],   label: 'Morse code received' },
  { id: 'reagent_cabinet_open',   chain: 'telegraph', needs: ['morse_code_received'],               label: 'Reagent cabinet open' },
  { id: 'uv_lantern_built',       chain: 'power',     needs: ['lantern_found', 'reagent_cabinet_open', 'power_restored'], label: 'UV lantern built' },
  { id: 'uv_numerals_revealed',   chain: 'power',     needs: ['uv_lantern_built'],                  label: 'Etched ring numerals revealed' },
  { id: 'reagent_vial_found',     chain: 'chemistry', needs: [],                                    label: 'Reagent vial found' },
  { id: 'revealing_solution_mixed', chain: 'chemistry', needs: ['reagent_vial_found'],              label: 'Revealing solution mixed' },
  { id: 'pressure_order_read',    chain: 'chemistry', needs: ['revealing_solution_mixed'],          label: 'Pressure order read in archive ink' },
  { id: 'master_key_inserted',    chain: 'valves',    needs: ['reagent_cabinet_open'],              label: 'Master key inserted' },
  { id: 'valve_rings_balanced',   chain: 'valves',    needs: ['master_key_inserted', 'uv_numerals_revealed', 'pressure_order_read'], label: 'Three brass valves balanced' },
  { id: 'tide_drained_hatch_open', chain: 'valves',   needs: ['valve_rings_balanced'],              label: 'Tide drained, tower hatch open' },
  { id: 'counterweight_delta_matched', chain: 'valves', needs: ['tide_drained_hatch_open'],          label: 'Counterweight delta matched' },
  { id: 'spillway_escape',        chain: 'valves',    needs: ['counterweight_delta_matched'],       label: 'Spillway lever pulled — escape' },
];

const NODE = Object.fromEntries(PUZZLE_GRAPH.map((n) => [n.id, n]));

/** Deterministic per-run secrets, all derived from one seed. */
export function deriveCodes(seed) {
  let s = (seed >>> 0) || 1;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const pick = (n) => Math.floor(rnd() * n);
  const freqIndex = pick(FREQUENCIES.length);
  const morseDigits = [1 + pick(9), 1 + pick(9), 1 + pick(9)];
  const pool = [0, 1, 2, 3, 4, 5, 6, 7];
  const etched = [];
  for (let i = 0; i < 3; i++) etched.push(pool.splice(pick(pool.length), 1)[0]);
  const orderPool = [0, 1, 2];
  const pressureOrder = [];
  for (let i = 0; i < 3; i++) pressureOrder.push(orderPool.splice(pick(orderPool.length), 1)[0]);
  // Final per-ring targets: the pressure order says which etched numeral
  // belongs on which ring. Both clues together — never one alone — solve it.
  const ringTargets = pressureOrder.map((src) => etched[src]);
  const deltaKg = 3 + pick(7); // 3..9 kg counterweight delta
  return { freqIndex, frequency: FREQUENCIES[freqIndex], morseDigits, etched, pressureOrder, ringTargets, deltaKg };
}

export function nodesDone(state) {
  return PUZZLE_GRAPH.filter((n) => state.done[n.id]).length;
}

export function nextSolvableNode(state) {
  return PUZZLE_GRAPH.find((n) => !state.done[n.id] && n.needs.every((d) => state.done[d])) || null;
}

/**
 * Objective tracker: the next lock the DAG actually allows, phrased as a
 * job with the room it lives in. Derived from state.done on every frame,
 * so the HUD "NEXT:" line can never point at a puzzle whose prerequisites
 * are still locked — it walks the same graph the hint ladder uses.
 */
const OBJECTIVES = {
  crank_found: ['Take the iron crank from the supply crate', 'Boat Dock'],
  dry_fuse_found: ['Take the dry fuse from the drawer', 'Pump Workshop'],
  power_restored: ['Seat crank + fuse in the power panel', 'Brass Valve Room'],
  lantern_found: ['Take the lantern body off the shelf', 'Pump Workshop'],
  tide_table_read: ['Read the torn tide table', 'Boat Dock'],
  frequency_set: ['Dial the receiver to the tide-table frequency', 'Telegraph Loft'],
  morse_code_received: ['Listen to the telegraph receiver', 'Telegraph Loft'],
  reagent_cabinet_open: ['Enter the morse digits on the cabinet keypad', 'Salt Archive'],
  uv_lantern_built: ['Combine lantern body + salt lens', 'your satchel'],
  uv_numerals_revealed: ['Shine the UV lantern on the valve rings', 'Brass Valve Room'],
  reagent_vial_found: ['Take the reagent vial off the shelf', 'Pump Workshop'],
  revealing_solution_mixed: ['Mix the reagent vial in dock water', 'Boat Dock'],
  pressure_order_read: ['Brush the solution over the archive ledger', 'Salt Archive'],
  master_key_inserted: ['Use the master valve key on the rings', 'Brass Valve Room'],
  valve_rings_balanced: ['Turn the rings to the ledger numerals, then LOCK RINGS', 'Brass Valve Room'],
  tide_drained_hatch_open: ['Turn the drain wheel', 'Brass Valve Room'],
  counterweight_delta_matched: ['Match the counterweight delta', 'Lantern Tower'],
  spillway_escape: ['Pull the spillway lever and escape', 'Lantern Tower'],
};

export function objectiveFor(state) {
  if (state.flags.escaped) return { node: null, text: 'Escaped — the lantern stayed dry', room: 'morning' };
  if (state.flags.lost) return { node: null, text: 'The lantern shorted at 2.40 m', room: 'dark water' };
  const node = nextSolvableNode(state);
  if (!node) return { node: null, text: 'Every lock is open', room: 'Lantern Tower' };
  const [text, room] = OBJECTIVES[node.id];
  return { node: node.id, text, room };
}

/** Topological check: the DAG must be acyclic and every need must exist. */
export function graphIsSound() {
  const seen = new Set();
  let progress = true;
  while (progress && seen.size < PUZZLE_GRAPH.length) {
    progress = false;
    for (const n of PUZZLE_GRAPH) {
      if (seen.has(n.id)) continue;
      if (n.needs.some((d) => !NODE[d])) return false;
      if (n.needs.every((d) => seen.has(d))) { seen.add(n.id); progress = true; }
    }
  }
  return seen.size === PUZZLE_GRAPH.length;
}

const HINTS = {
  crank_found: ['Something iron glints in the Boat Dock crate.', 'Open the crate on the Boat Dock.', 'Take the iron crank from the Boat Dock crate.'],
  dry_fuse_found: ['The workshop keeps one thing dry.', 'Search the Pump Workshop drawer.', 'Take the dry fuse from the Pump Workshop.'],
  power_restored: ['The Valve Room panel wants two things.', 'Use the crank and the fuse on the panel.', 'Select each item, then click the power panel in the Valve Room.'],
  lantern_found: ['A lamp with no lens still counts.', 'The Pump Workshop shelf.', 'Take the lantern body from the Pump Workshop shelf.'],
  tide_table_read: ['Paper survives above the waterline.', 'The notice board on the Boat Dock.', 'Read the torn tide table on the Boat Dock.'],
  frequency_set: ['The tide table names a frequency.', 'Turn the receiver dial in the Telegraph Loft.', 'Dial the receiver to the frequency in your clue ledger.'],
  morse_code_received: ['A receiver needs power and the right frequency.', 'Both live in other rooms.', 'With power on and frequency set, click the telegraph receiver.'],
  reagent_cabinet_open: ['Three digits, heard over the wire.', 'The Salt Archive cabinet has a keypad.', 'Enter the morse digits on the cabinet keypad in the Salt Archive.'],
  uv_lantern_built: ['Lens plus lantern, charged.', 'Combine two carried items by clicking one, then the other.', 'Take the salt lens from the cabinet, then combine it with the lantern body.'],
  uv_numerals_revealed: ['Violet light reads what keepers hid.', 'Shine the UV lantern on the valve rings.', 'Select the UV lantern and click the three valve rings.'],
  reagent_vial_found: ['Dry salts, workshop shelf.', 'Next to the lantern shelf.', 'Take the reagent vial from the Pump Workshop.'],
  revealing_solution_mixed: ['Salts wake in tidewater.', 'The dock water is right there.', 'Select the reagent vial and click the dock water on the Boat Dock.'],
  pressure_order_read: ['Faded ink, archive ledger.', 'Brush the solution over it.', 'Select the revealing solution and click the archive ledger.'],
  master_key_inserted: ['Brass wakes brass.', 'The cabinet held more than a lens.', 'Take the master valve key from the cabinet and use it on the rings.'],
  valve_rings_balanced: ['Numerals from UV, order from ink.', 'Your ledger combines both clues.', 'Click each ring to its ledger numeral, then pull LOCK RINGS.'],
  tide_drained_hatch_open: ['Balanced valves can drain.', 'The drain wheel beside the rings.', 'Turn the drain wheel in the Valve Room.'],
  counterweight_delta_matched: ['The tower hatch wants a weight.', 'The ledger names the delta in kilograms.', 'Add or remove counterweights in the Lantern Tower to match the delta.'],
  spillway_escape: ['One lever left.', 'Beside the counterweights.', 'Pull the spillway lever in the Lantern Tower.'],
};

function done(state, id) { state.done[id] = true; }
function ok(message, sound = 'click') { return { ok: true, message, sound }; }
function no(message, sound = 'thunk') { return { ok: false, message, sound }; }
function mistake(state, reason) {
  return { ok: false, message: applyTidePenalty(state, reason), sound: 'surge' };
}

/**
 * Perform one player action against the state. This is the single rulebook:
 * the browser UI, the headless solver and the verifier all call it, so what
 * the tests prove is exactly what the player plays.
 */
export function perform(state, action) {
  const codes = deriveCodes(state.seed);
  if (state.flags.escaped || state.flags.lost) return no('The pumphouse has decided. Press R to try another tide.');
  switch (action.type) {
    case 'move': {
      if (action.room === 'tower' && !state.flags.hatchOpen) {
        return no('The Lantern Tower hatch is sealed by water pressure. Drain the tide first.');
      }
      state.room = action.room;
      return ok('', 'step');
    }
    case 'pickup': {
      const refusal = addItem(state, action.item);
      if (refusal) return no(refusal);
      if (action.item === 'crank') done(state, 'crank_found');
      if (action.item === 'fuse') done(state, 'dry_fuse_found');
      if (action.item === 'lantern') done(state, 'lantern_found');
      if (action.item === 'reagent') done(state, 'reagent_vial_found');
      return ok(`Taken: ${ITEMS[action.item].name}. ${ITEMS[action.item].blurb}`, 'take');
    }
    case 'readTideTable': {
      done(state, 'tide_table_read');
      state.clues.frequency = codes.frequency;
      return ok(`Torn tide table: "...receiver listens on ${codes.frequency} kHz when the salt wind drops..." Ledger updated.`, 'paper');
    }
    case 'setFreq': {
      state.freqIndex = (state.freqIndex + action.dir + FREQUENCIES.length) % FREQUENCIES.length;
      const hz = FREQUENCIES[state.freqIndex];
      if (state.done.tide_table_read && state.freqIndex === codes.freqIndex) {
        done(state, 'frequency_set');
        return ok(`The receiver locks on ${hz} kHz. A carrier tone, steady as a held breath.`, 'tone');
      }
      return ok(`Receiver dial: ${hz} kHz. ${state.done.tide_table_read ? 'Static. The tide table said otherwise.' : 'Static. You need the torn tide table first.'}`, 'dial');
    }
    case 'receiveMorse': {
      if (!state.flags.power) return no('The receiver is dead. No power, no wire. Restore the panel in the Valve Room.');
      if (!state.done.frequency_set) return no('Only static. Set the receiver to the tide-table frequency first.');
      done(state, 'morse_code_received');
      state.clues.morse = codes.morseDigits.join('');
      return ok(`The telegraph key chatters by itself: three digits, over and over — ${codes.morseDigits.join(' · ')}. Ledger updated.`, 'morse');
    }
    case 'keypadDigit': {
      if (state.keypad.length < 3) state.keypad += String(action.digit);
      return ok(`Keypad: ${state.keypad.padEnd(3, '·')}`, 'beep');
    }
    case 'keypadClear': state.keypad = ''; return ok('Keypad cleared.', 'beep');
    case 'keypadSubmit': {
      if (state.flags.cabinetOpen) return no('The reagent cabinet already stands open.');
      if (!state.done.morse_code_received) return mistake(state, 'You guess at the cabinet keypad blind. The lock buzzes, offended.');
      if (state.keypad === codes.morseDigits.join('')) {
        state.flags.cabinetOpen = true;
        done(state, 'reagent_cabinet_open');
        state.keypad = '';
        return ok('Three soft clicks. The reagent cabinet opens: a salt-etched lens and the master valve key inside. Click the cabinet to take them.', 'unlock');
      }
      state.keypad = '';
      return mistake(state, 'Wrong code. The cabinet lock shrieks and somewhere below, water answers.');
    }
    case 'takeFromCabinet': {
      if (!state.flags.cabinetOpen) return no('Locked. A three-digit keypad guards the reagent cabinet.');
      const next = !hasItem(state, 'lens') && !state.done.uv_lantern_built ? 'lens'
        : !hasItem(state, 'masterKey') && !state.done.master_key_inserted ? 'masterKey' : null;
      if (!next) return no('The cabinet is empty now. Salt dust and a keeper\'s initials.');
      const refusal = addItem(state, next);
      if (refusal) return no(refusal);
      return ok(`Taken: ${ITEMS[next].name}. ${ITEMS[next].blurb}`, 'take');
    }
    case 'combine': {
      const r = combineItems(state, action.a, action.b);
      if (!r.ok) return no(r.message);
      if (r.result === 'uvLantern') done(state, 'uv_lantern_built');
      return ok(r.message, 'unlock');
    }
    case 'use': {
      const { item, target } = action;
      if (!hasItem(state, item)) return no('You are not carrying that.');
      if (target === 'powerPanel' && (item === 'crank' || item === 'fuse')) {
        removeItem(state, item);
        state.panelParts = (state.panelParts || 0) + 1;
        if (state.panelParts >= 2) {
          state.flags.power = true;
          done(state, 'power_restored');
          return ok('Crank turns, fuse seats, and the pumphouse wakes: lamps, receiver, and a deep pump heartbeat.', 'power');
        }
        return ok(item === 'crank' ? 'The crank seats in the panel. It still wants a dry fuse.' : 'The dry fuse seats. The panel still wants its crank.', 'click');
      }
      if (target === 'dockWater' && item === 'reagent') {
        removeItem(state, 'reagent');
        state.inventory.push('solution');
        done(state, 'revealing_solution_mixed');
        return ok('Tidewater hits the salts and blooms teal: a revealing solution, fizzing faintly.', 'fizz');
      }
      if (target === 'archiveLedger' && item === 'solution') {
        removeItem(state, 'solution');
        done(state, 'pressure_order_read');
        state.clues.pressure = codes.pressureOrder.map((i) => RING_NAMES[i]).join(' → ');
        state.clues.deltaKg = codes.deltaKg;
        return ok(`Ink stands up under the solution: "Balance by pressure — ${state.clues.pressure}. Tower counterweight delta: ${codes.deltaKg} kg." Ledger updated.`, 'paper');
      }
      if (target === 'valveRings' && item === 'uvLantern') {
        done(state, 'uv_numerals_revealed');
        state.clues.uv = codes.etched.map((v) => ROMAN[v]).join(' · ');
        return ok(`Violet light crawls over the brass. Etched numerals glow: ${state.clues.uv}. Ledger updated.`, 'uv');
      }
      if (target === 'valveRings' && item === 'masterKey') {
        removeItem(state, 'masterKey');
        state.flags.masterInserted = true;
        done(state, 'master_key_inserted');
        return ok('The master key turns with a sound like a harbour bell. The three rings are awake — click a ring to turn it.', 'unlock');
      }
      return no(`The ${ITEMS[item].name} does nothing there.`);
    }
    case 'rotateRing': {
      if (!state.flags.masterInserted) return no('The rings are locked fast. They want the master valve key.');
      if (state.ringLocked[action.ring]) return no(`The ${RING_NAMES[action.ring]} ring is locked true. Leave it.`);
      state.rings[action.ring] = (state.rings[action.ring] + 1) % 8;
      return ok(`${RING_NAMES[action.ring]} ring → ${ROMAN[state.rings[action.ring]]}.`, 'dial');
    }
    case 'lockRings': {
      if (!state.flags.masterInserted) return no('Nothing to lock: the master key is not inserted.');
      if (!state.done.uv_numerals_revealed || !state.done.pressure_order_read) {
        return mistake(state, 'You haul the locking bar on a guess. The valves scream and spit seawater.');
      }
      const correct = state.rings.map((v, i) => v === codes.ringTargets[i]);
      if (correct.every(Boolean)) {
        state.ringLocked = [true, true, true];
        done(state, 'valve_rings_balanced');
        return ok('All three rings lock true — outer, middle, inner singing one note. The drain wheel is free.', 'unlock');
      }
      state.ringLocked = correct;
      const locked = correct.filter(Boolean).length;
      return mistake(state, `${locked} of 3 rings lock true; the rest shudder back.`);
    }
    case 'drain': {
      if (!state.done.valve_rings_balanced) return no('The drain wheel will not turn until the three valves balance.');
      if (state.done.tide_drained_hatch_open) return no('Already drained. The tower hatch stands open.');
      state.flags.hatchOpen = true;
      state.tide = Math.max(0.35, state.tide - 0.55);
      done(state, 'tide_drained_hatch_open');
      return ok(`The drain wheel spins and the pumphouse exhales: tide falls to ${state.tide.toFixed(2)} m and the Lantern Tower hatch sighs open.`, 'surge');
    }
    case 'adjustWeight': {
      if (!state.flags.hatchOpen) return no('The counterweights are beyond the sealed hatch.');
      state.weights = Math.max(0, Math.min(12, state.weights + action.dir));
      if (state.done.pressure_order_read && state.weights === codes.deltaKg) {
        done(state, 'counterweight_delta_matched');
        return ok(`${state.weights} kg — the counterweight beam floats level. The spillway lever is free.`, 'unlock');
      }
      return ok(`Counterweights: ${state.weights} kg.${state.done.pressure_order_read ? ` The ledger delta is ${codes.deltaKg} kg.` : ' You do not know the delta yet.'}`, 'click');
    }
    case 'pullLever': {
      if (!state.done.counterweight_delta_matched) {
        return mistake(state, 'The spillway lever tears free of its housing and slams back, spraying brine.');
      }
      state.flags.escaped = true;
      done(state, 'spillway_escape');
      return ok('The spillway opens. Salt water rushes out under a clean sky and you climb into morning, lantern dry.', 'win');
    }
    case 'hint': {
      const mode = modeOf(state);
      if (mode.hints === 0) return no('Storm Surge: no hints. The storm does not care what you know.');
      if (state.hintsLeft <= 0) return no('No lantern hints left. Your clue ledger still holds what you found.');
      const node = nextSolvableNode(state);
      if (!node) return no('Nothing left to hint at. Finish it.');
      const tier = Math.min(2, state.hintTier[node.id] || 0);
      state.hintTier[node.id] = tier + 1;
      if (Number.isFinite(state.hintsLeft)) state.hintsLeft -= 1;
      state.hintsUsed += 1;
      return ok(`Hint (${node.label}): ${HINTS[node.id][tier]}`, 'tone');
    }
    default:
      return no('Nothing happens.');
  }
}

/**
 * Headless solver: plays the whole DAG through perform() for a seed/mode,
 * exactly as a perfect player would. Used by the verifier to prove every
 * seed and mode is escapable before a single screenshot is taken.
 */
export function solvePlaythrough(state) {
  const codes = deriveCodes(state.seed);
  const steps = [];
  const doIt = (action) => {
    const r = perform(state, action);
    steps.push({ action: action.type, ok: r.ok, message: r.message });
    return r;
  };
  doIt({ type: 'pickup', item: 'crank' });
  doIt({ type: 'pickup', item: 'fuse' });
  doIt({ type: 'pickup', item: 'lantern' });
  doIt({ type: 'pickup', item: 'reagent' });
  doIt({ type: 'use', item: 'crank', target: 'powerPanel' });
  doIt({ type: 'use', item: 'fuse', target: 'powerPanel' });
  doIt({ type: 'readTideTable' });
  const dialSteps = (codes.freqIndex - state.freqIndex + FREQUENCIES.length) % FREQUENCIES.length;
  for (let i = 0; i < Math.max(1, dialSteps); i++) doIt({ type: 'setFreq', dir: 1 });
  if (!state.done.frequency_set) { // dial was already correct: cycle all the way round
    for (let i = 0; i < FREQUENCIES.length && !state.done.frequency_set; i++) doIt({ type: 'setFreq', dir: 1 });
  }
  doIt({ type: 'receiveMorse' });
  for (const d of codes.morseDigits) doIt({ type: 'keypadDigit', digit: d });
  doIt({ type: 'keypadSubmit' });
  doIt({ type: 'use', item: 'reagent', target: 'dockWater' });
  doIt({ type: 'takeFromCabinet' }); // lens
  doIt({ type: 'combine', a: 'lantern', b: 'lens' });
  doIt({ type: 'takeFromCabinet' }); // master key
  doIt({ type: 'use', item: 'uvLantern', target: 'valveRings' });
  doIt({ type: 'use', item: 'solution', target: 'archiveLedger' });
  doIt({ type: 'use', item: 'masterKey', target: 'valveRings' });
  for (let ring = 0; ring < 3; ring++) {
    while (state.rings[ring] !== codes.ringTargets[ring]) doIt({ type: 'rotateRing', ring });
  }
  doIt({ type: 'lockRings' });
  doIt({ type: 'drain' });
  while (state.weights !== codes.deltaKg) doIt({ type: 'adjustWeight', dir: state.weights < codes.deltaKg ? 1 : -1 });
  doIt({ type: 'pullLever' });
  return { escaped: state.flags.escaped, nodes: nodesDone(state), steps };
}
