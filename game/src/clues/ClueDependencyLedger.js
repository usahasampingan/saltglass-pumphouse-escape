// ClueDependencyLedger — the three master clues and how they depend on
// each other. The ledger is the pumphouse's memory: the morse digits open
// the cabinet, the UV numerals name the etched values, the archive ink
// names the pressure order — and only UV + ink together deduce the final
// per-ring targets, computed live from the seed.

import { deriveCodes, ROMAN, RING_NAMES } from '../puzzles/PuzzleChainEngine.js';

export const MASTER_CLUES = [
  { id: 'morse',    title: 'Morse digits',    source: 'Telegraph receiver', unlocks: 'Reagent cabinet keypad' },
  { id: 'uv',       title: 'Etched numerals', source: 'UV lantern on rings', unlocks: 'Ring values (with pressure order)' },
  { id: 'pressure', title: 'Pressure order',  source: 'Archive ink + solution', unlocks: 'Ring order + counterweight delta' },
];

/** Ledger rows for the right rail: revealed value or a locked placeholder. */
export function ledgerRows(state) {
  const values = {
    morse: state.clues.morse ? state.clues.morse.split('').join(' · ') : null,
    uv: state.clues.uv || null,
    pressure: state.clues.pressure || null,
  };
  return MASTER_CLUES.map((c) => ({ ...c, value: values[c.id], revealed: Boolean(values[c.id]) }));
}

export function cluesRevealed(state) {
  return ledgerRows(state).filter((r) => r.revealed).length;
}

/**
 * The deduction neither clue makes alone: etched numerals (UV) assigned to
 * rings by the pressure order (ink). Null until both are in the ledger.
 */
export function deducedRingTargets(state) {
  if (!state.clues.uv || !state.clues.pressure) return null;
  const codes = deriveCodes(state.seed);
  return codes.ringTargets.map((v, i) => `${RING_NAMES[i]} ${ROMAN[v]}`);
}

export function ledgerFootnote(state) {
  const targets = deducedRingTargets(state);
  if (targets) return `Deduced: ${targets.join(' · ')}`;
  if (state.clues.uv && !state.clues.pressure) return 'Numerals without order are only half a key.';
  if (state.clues.pressure && !state.clues.uv) return 'Order without numerals turns nothing.';
  if (state.clues.frequency && !state.clues.morse) return `Receiver: ${state.clues.frequency} kHz.`;
  return 'Clues you earn are written here.';
}
