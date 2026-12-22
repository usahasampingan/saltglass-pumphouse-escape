// Saltglass Pumphouse — entry point. Wires the canvas to the rulebook:
// clicks become actions for PuzzleChainEngine.perform(), the tide ticks in
// TideStakesAndHints, and RoomSceneRenderer draws whatever state results.
// ?shot=cover|telegraph|map|storm renders deterministic states for
// screenshots (cover = Brass Valve Room mid-solve); ?seed=N fixes the
// derived codes; ?mode= picks a mode. The start screen is dismissed by
// clicking a mode card, clicking anywhere else, or pressing Enter.
// J (or the JOURNAL button) opens the keeper's journal drawer.

import { createInitialState, shotState } from './state/EscapeStateStore.js';
import { perform } from './puzzles/PuzzleChainEngine.js';
import { drawGame, UI, MODE_CARDS, inventorySlotRect, keypadButtons, mapRoomAt } from './atmosphere/RoomSceneRenderer.js';
import { hotspotAt, ringAt, ROOM_ORDER } from './interaction/HotspotController.js';
import { tickTide } from './modes/TideStakesAndHints.js';
import { playSound } from './feedback/FoleyAudioSynth.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 800;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Math.floor(Math.random() * 90000) + 1000);
const shot = params.get('shot');
let state = shot ? shotState(shot, seed) : createInitialState({ seed, mode: params.get('mode') || 'keeper' });
if (params.get('play') === '1') state.screen = 'play';
let hover = null;
let lastTime = performance.now();

function announce() {
  if (statusEl) statusEl.textContent = state.message;
}

function act(action) {
  const result = perform(state, action);
  if (result.message) state.message = result.message;
  if (result.sound) playSound(result.sound);
  if (state.flags.escaped || state.flags.lost) state.overlay = 'outcome';
  announce();
  return result;
}

function say(message, sound = 'click') {
  state.message = message;
  playSound(sound);
  announce();
}

function startMode(mode) {
  state = createInitialState({ seed, mode });
  state.screen = 'play';
  say(`Mode: ${mode}. The tide is at ${state.tide.toFixed(2)} m and climbing. Find the crank, the fuse, and the torn tide table.`, 'power');
}

function restart() {
  const mode = state.mode;
  state = createInitialState({ seed: Math.floor(Math.random() * 90000) + 1000, mode });
  state.screen = 'play';
  say('A new tide, new codes. The pumphouse resets its locks.', 'surge');
}

function travel(room) {
  const result = act({ type: 'move', room });
  if (result.ok) {
    state.overlay = null;
    state.selected = null;
    const names = { dock: 'Boat Dock', valve: 'Brass Valve Room', workshop: 'Pump Workshop', telegraph: 'Telegraph Loft', archive: 'Salt Archive', tower: 'Lantern Tower' };
    say(names[room] + '.', 'step');
  }
}

function cycleRoom(dir) {
  const i = ROOM_ORDER.indexOf(state.room);
  travel(ROOM_ORDER[(i + dir + ROOM_ORDER.length) % ROOM_ORDER.length]);
}

const INSPECT = {
  boat: 'Chained fast. The spillway lever in the Lantern Tower is the only way this boat — or you — leaves.',
  window: 'Salt-streaked glass. The storm is patient; the tide is not.',
  lanternWindow: 'The great lantern, dry while the tide stays under 2.40 m. Keep it that way.',
  pump: 'The great pump. With power restored it breathes like a sleeping animal.',
  weights: 'Iron counterweights on a beam. The archive ledger names the exact delta.',
};

function clickHotspot(h, x, y) {
  const selected = state.selected;
  // Using a held item on a hotspot beats the hotspot's own action.
  const useTargets = { powerPanel: 'powerPanel', dockWater: 'dockWater', archiveLedger: 'archiveLedger', valveRings: 'valveRings' };
  if (selected && useTargets[h.id]) {
    const r = act({ type: 'use', item: selected, target: useTargets[h.id] });
    if (r.ok) state.selected = null;
    return;
  }
  switch (h.id) {
    case 'crate': act({ type: 'pickup', item: 'crank' }); break;
    case 'drawer': act({ type: 'pickup', item: 'fuse' }); break;
    case 'shelfLantern': act({ type: 'pickup', item: 'lantern' }); break;
    case 'shelfVial': act({ type: 'pickup', item: 'reagent' }); break;
    case 'notice': act({ type: 'readTideTable' }); break;
    case 'dockWater': say('Tidewater, cold and salt-heavy. Dry reagent salts would bloom in this.'); break;
    case 'powerPanel':
      say(state.flags.power ? 'The panel hums. Lamps, receiver and pump all live.'
        : `Dead panel. It wants an iron crank and a dry fuse (${state.panelParts}/2 seated). Select an item, then click here.`);
      break;
    case 'valveRings': {
      const ring = ringAt(x, y);
      if (ring >= 0) act({ type: 'rotateRing', ring });
      else say('Three brass rings, numerals I–VIII. The master key wakes them; UV light and archive ink aim them.');
      break;
    }
    case 'lockRings': act({ type: 'lockRings' }); break;
    case 'drain': act({ type: 'drain' }); break;
    case 'receiver':
      if (state.done.morse_code_received) { state.overlay = 'telegraph'; playSound('morse'); }
      else act({ type: 'receiveMorse' });
      break;
    case 'freqDown': act({ type: 'setFreq', dir: -1 }); break;
    case 'freqUp': act({ type: 'setFreq', dir: 1 }); break;
    case 'cabinet':
      if (state.flags.cabinetOpen) act({ type: 'takeFromCabinet' });
      else state.overlay = 'keypad';
      break;
    case 'keypadOpen':
      if (state.flags.cabinetOpen) say('The cabinet stands open. Click it to take what is inside.');
      else state.overlay = 'keypad';
      break;
    case 'archiveLedger':
      say(state.clues.pressure
        ? `Pressure order: ${state.clues.pressure}. Counterweight delta: ${state.clues.deltaKg} kg.`
        : 'Faded ink, ghost writing. A revealing solution would raise it. Select the solution, then click here.');
      break;
    case 'weightDown': act({ type: 'adjustWeight', dir: -1 }); break;
    case 'weightUp': act({ type: 'adjustWeight', dir: 1 }); break;
    case 'lever': act({ type: 'pullLever' }); break;
    default: say(INSPECT[h.id] || h.hint || h.label);
  }
}

function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

function onClick(x, y) {
  if (state.screen === 'title') {
    for (const card of MODE_CARDS) if (inRect(x, y, card)) { startMode(card.id); return; }
    startMode('keeper'); // click anywhere else: straight in, default mode
    return;
  }
  if (state.overlay === 'outcome' || state.flags.escaped || state.flags.lost) {
    if (inRect(x, y, { x: 490, y: 540, w: 300, h: 52 })) restart();
    return;
  }
  if (state.overlay === 'map') {
    const room = mapRoomAt(x, y);
    if (room) travel(room);
    else state.overlay = null;
    return;
  }
  if (state.overlay === 'telegraph') { state.overlay = null; return; }
  if (state.overlay === 'journal') { state.overlay = null; return; }
  if (state.overlay === 'keypad') {
    for (const b of keypadButtons()) {
      if (!inRect(x, y, b)) continue;
      if (b.label === 'C') act({ type: 'keypadClear' });
      else if (b.label === '⏎') {
        const r = act({ type: 'keypadSubmit' });
        if (r.ok) state.overlay = null;
      } else act({ type: 'keypadDigit', digit: Number(b.label) });
      return;
    }
    return;
  }
  if (inRect(x, y, UI.prev)) { cycleRoom(-1); return; }
  if (inRect(x, y, UI.next)) { cycleRoom(1); return; }
  if (inRect(x, y, UI.hint)) { act({ type: 'hint' }); return; }
  if (inRect(x, y, UI.map)) { state.overlay = 'map'; playSound('paper'); return; }
  if (inRect(x, y, UI.journal)) { state.overlay = 'journal'; playSound('paper'); return; }
  // satchel: select, or combine with the already-selected item
  for (let i = 0; i < state.inventory.length; i++) {
    if (!inRect(x, y, inventorySlotRect(i))) continue;
    const item = state.inventory[i];
    if (state.selected && state.selected !== item) {
      const r = act({ type: 'combine', a: state.selected, b: item });
      if (r.ok) state.selected = null;
    } else {
      state.selected = state.selected === item ? null : item;
      playSound('click');
      announce();
    }
    return;
  }
  const h = hotspotAt(state.room, x, y);
  if (h) clickHotspot(h, x, y);
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 800,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = canvasPos(event);
  onClick(x, y);
});
canvas.addEventListener('pointermove', (event) => {
  const { x, y } = canvasPos(event);
  const h = state.screen === 'play' && !state.overlay ? hotspotAt(state.room, x, y) : null;
  hover = h ? h.id : null;
  canvas.style.cursor = h ? 'pointer' : 'default';
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (state.screen === 'title') {
    if (key === 'enter' || key === ' ') startMode('keeper');
    if (key === '1') startMode('keeper');
    if (key === '2') startMode('storm');
    if (key === '3') startMode('archivist');
    return;
  }
  if (state.overlay === 'keypad') {
    if (/^[0-9]$/.test(key)) act({ type: 'keypadDigit', digit: Number(key) });
    else if (key === 'enter') { const r = act({ type: 'keypadSubmit' }); if (r.ok) state.overlay = null; }
    else if (key === 'backspace') act({ type: 'keypadClear' });
    else if (key === 'escape') state.overlay = null;
    return;
  }
  if (key === 'escape') { state.overlay = null; state.selected = null; return; }
  if (key === 'm') { state.overlay = state.overlay === 'map' ? null : 'map'; return; }
  if (key === 'j') { state.overlay = state.overlay === 'journal' ? null : 'journal'; playSound('paper'); return; }
  if (key === 'h') { act({ type: 'hint' }); return; }
  if (key === 'r') { restart(); return; }
  if (key === 'a' || key === 'arrowleft') { cycleRoom(-1); return; }
  if (key === 'd' || key === 'arrowright') { cycleRoom(1); return; }
  const idx = ['1', '2', '3', '4', '5', '6'].indexOf(key);
  if (idx >= 0) travel(ROOM_ORDER[idx]);
});

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (!shot && tickTide(state, dt)) {
    state.message = 'The tide reaches 2.40 m. The lantern shorts in a white flash and the pumphouse goes dark.';
    state.overlay = 'outcome';
    playSound('surge');
    announce();
  }
  drawGame(ctx, state, hover, now / 1000);
  requestAnimationFrame(frame);
}

announce();
requestAnimationFrame(frame);

// Exposed for the headless playtest: proves the live page state machine.
window.__saltglass = { get state() { return state; }, act, startMode };
