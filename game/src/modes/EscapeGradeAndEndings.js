// EscapeGradeAndEndings — the keeper is graded live, and the pumphouse
// remembers how you left it. The grade is a projection, not a trophy
// screen: it sits in the HUD from the first room, falls with every
// mistake (+0.18 m of tide), every lantern hint burned and every metre
// the water has already climbed, and the journal warns when one more
// mistake would drop it a letter. Three endings wait at the spillway:
// leave dry and near-flawless, leave soaked, or let the lantern drown.

import { TIDE_START_M } from './TideStakesAndHints.js';

export const ENDINGS = [
  { id: 'dry', name: 'The Dry Keeper', how: 'escape under 1.40 m, at most one mistake' },
  { id: 'wet', name: 'The Wet Escape', how: 'escape, but the tide took its toll' },
  { id: 'drowned', name: 'The Drowned Lantern', how: 'the water reaches 2.40 m first' },
];

/** Projected keeper grade: S/A/B/C/D from mistakes, hints and tide. */
export function gradeFor(state) {
  const score = 100 - state.mistakes * 9 - state.hintsUsed * 6
    - Math.max(0, state.tide - TIDE_START_M) * 14;
  const letter = score >= 90 ? 'S' : score >= 78 ? 'A' : score >= 62 ? 'B'
    : score >= 45 ? 'C' : 'D';
  return { letter, score: Math.max(0, Math.round(score)) };
}

/** The ending this run is heading for (or has already earned). */
export function endingFor(state) {
  if (state.flags.lost || state.tide >= 2.4) return ENDINGS[2];
  const dry = state.tide < 1.4 && state.mistakes <= 1;
  return dry ? ENDINGS[0] : ENDINGS[1];
}

/** One journal line: current grade, the cost of one more mistake, ending. */
export function gradeLine(state) {
  const now = gradeFor(state).letter;
  const dropped = gradeFor({ ...state, mistakes: state.mistakes + 1,
    tide: Math.min(2.4, state.tide + 0.18) }).letter;
  const warn = dropped !== now ? `one more mistake drops it to ${dropped}` : 'holding steady';
  return `Keeper grade ${now} — ${warn} · on course for ${endingFor(state).name}`;
}
