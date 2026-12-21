// TideStakesAndHints — the three ways to play Saltglass Pumphouse, the tide
// that punishes every mistake, and the tiered hint ladder.
//
// The stakes are literal: the lantern room shorts out at 2.40 m. Every wrong
// code, wrong ring and wrong lever hauls the tide up one visible step
// (+0.18 m), and the water line in the renderer climbs with it.

export const TIDE_LIMIT_M = 2.4;
export const TIDE_START_M = 0.85;
export const MISTAKE_PENALTY_M = 0.18;

export const MODES = {
  keeper: {
    id: 'keeper',
    name: 'Keeper',
    tagline: 'The tide creeps. Three lantern hints.',
    tideRatePerSecond: 0.0016, // ~0.10 m a minute: pressure without panic
    mistakePenalty: MISTAKE_PENALTY_M,
    hints: 3,
    blackouts: false,
    clueGraph: false,
  },
  storm: {
    id: 'storm',
    name: 'Storm Surge',
    tagline: '2.5x tide, blackouts, no hints. Hold the light.',
    tideRatePerSecond: 0.004,
    mistakePenalty: MISTAKE_PENALTY_M,
    hints: 0,
    blackouts: true,
    clueGraph: false,
  },
  archivist: {
    id: 'archivist',
    name: 'Archivist',
    tagline: 'Tide moves only when you err. Free hints, open clue graph.',
    tideRatePerSecond: 0,
    mistakePenalty: MISTAKE_PENALTY_M,
    hints: Infinity,
    blackouts: false,
    clueGraph: true,
  },
};

export function modeOf(state) {
  return MODES[state.mode] || MODES.keeper;
}

/** Advance the creeping tide. Returns true if the lantern just shorted. */
export function tickTide(state, dtSeconds) {
  if (state.flags.escaped || state.flags.lost || state.screen !== 'play') return false;
  state.elapsed += dtSeconds;
  state.tide = Math.min(TIDE_LIMIT_M, state.tide + modeOf(state).tideRatePerSecond * dtSeconds);
  if (state.tide >= TIDE_LIMIT_M) {
    state.flags.lost = true;
    return true;
  }
  return false;
}

/** One mistake = one step of water. The core punishment of the pumphouse. */
export function applyTidePenalty(state, reason) {
  state.mistakes += 1;
  state.tide = Math.min(TIDE_LIMIT_M, state.tide + modeOf(state).mistakePenalty);
  if (state.tide >= TIDE_LIMIT_M) state.flags.lost = true;
  return `${reason} The tide hauls up a step: ${state.tide.toFixed(2)} m of ${TIDE_LIMIT_M.toFixed(2)} m.`;
}

/** Storm Surge blackout schedule: 3 dark seconds in every 17. */
export function isBlackout(state) {
  if (!modeOf(state).blackouts || state.screen !== 'play') return false;
  return state.elapsed % 17 > 14;
}

export function tideFraction(state) {
  return Math.max(0, Math.min(1, state.tide / TIDE_LIMIT_M));
}

/** Human outcome line for the escape ledger (shot 4) and the end screens. */
export function outcomeSummary(state, nodesDone, nodesTotal) {
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
  return {
    result: state.flags.escaped ? 'ESCAPED — spillway open, lantern dry' : state.flags.lost ? 'LANTERN SHORTED AT 2.40 m' : 'STILL INSIDE',
    mode: modeOf(state).name,
    time: `${mins}:${secs}`,
    tide: `${state.tide.toFixed(2)} m / ${TIDE_LIMIT_M.toFixed(2)} m`,
    mistakes: state.mistakes,
    hintsUsed: state.hintsUsed,
    puzzles: `${nodesDone} / ${nodesTotal}`,
  };
}
