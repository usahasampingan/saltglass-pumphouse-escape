// RoomSceneRenderer — all of Saltglass Pumphouse is drawn here, Canvas 2D,
// no images: wet slate, warm brass and cyan tidewater in three tones.
// The cover frame is mid-solve gameplay, composed to read at thumbnail
// size: the three brass valve rings fill ~40% of the frame with one ring
// locked true, cyan floodwater climbs the floor, the TIDE gauge reads
// 1.45m / 2.40m, and the satchel + clue ledger rail stays legible. The
// start screen (pumphouse silhouette, escape hatch, mode cards) is for
// players choosing a mode. In game, the HUD carries a "NEXT:" objective
// line derived from the puzzle DAG, and the keeper's journal (J) opens
// as a drawer of earned clues over the room.

import { LAYOUT, ROOMS, ROOM_ORDER, ROOM_GRAPH, hotspotsFor } from '../interaction/HotspotController.js';
import { ITEMS, SATCHEL_CAPACITY } from '../inventory/InventoryCombiner.js';
import { ledgerRows, cluesRevealed, ledgerFootnote } from '../clues/ClueDependencyLedger.js';
import { journalEntries, journalBlankPages, roomProgress, ROOM_PUZZLES } from '../clues/KeeperJournal.js';
import { deriveCodes, ROMAN, FREQUENCIES, nodesDone, PUZZLE_GRAPH, objectiveFor } from '../puzzles/PuzzleChainEngine.js';
import { MODES, modeOf, isBlackout, outcomeSummary, TIDE_LIMIT_M } from '../modes/TideStakesAndHints.js';
import { gradeFor, endingFor, gradeLine } from '../modes/EscapeGradeAndEndings.js';

export const PALETTE = {
  slate: '#141e29', slateLight: '#22303f', slatePanel: '#1b2836',
  brass: '#c9973f', brassBright: '#eec25e', brassDark: '#8a6425',
  cyan: '#46c8e6', cream: '#f3e9d2', muted: '#9db2c4', violet: '#c99aff',
  green: '#5fd68a', red: '#e86a5e', ink: '#0c1219',
};

export const UI = {
  prev: { x: 836, y: 14, w: 44, h: 40 },
  next: { x: 888, y: 14, w: 44, h: 40 },
  hint: { x: 492, y: 714, w: 124, h: 40 },
  journal: { x: 624, y: 714, w: 132, h: 40 },
  map: { x: 764, y: 714, w: 132, h: 40 },
  restart: { x: 1028, y: 718, w: 228, h: 44 },
};

export const MODE_CARDS = ['keeper', 'storm', 'archivist'].map((id, i) => ({
  id, x: 150 + i * 340, y: 626, w: 300, h: 120,
}));

export function inventorySlotRect(i) {
  return { x: LAYOUT.rail.x + 16, y: 122 + i * 66, w: LAYOUT.rail.w - 32, h: 58 };
}

export function keypadButtons() {
  const out = [];
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⏎'];
  labels.forEach((label, i) => {
    out.push({ label, x: 520 + (i % 3) * 84, y: 380 + Math.floor(i / 3) * 72, w: 72, h: 60 });
  });
  return out;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = PALETTE.slatePanel, stroke = '#33465c') {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = PALETTE.cream, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = String(str).split(' ');
  let line = ''; let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', '600');
      line = word; yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', '600');
  return yy;
}

/* ---------------- scene backdrop ---------------- */

const ROOM_TINT = { dock: '#182635', valve: '#1c2430', telegraph: '#1a2233', workshop: '#201f28', archive: '#1d2622', tower: '#232030' };

function drawBackdrop(ctx, state, t) {
  const { x, y, w, h } = LAYOUT.scene;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, ROOM_TINT[state.room] || PALETTE.slate);
  grad.addColorStop(1, '#0e151f');
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.save();
  rr(ctx, x, y, w, h, 14); ctx.clip();
  // riveted wall plates
  ctx.strokeStyle = 'rgba(120,150,180,0.14)'; ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + (w / 6) * i, y); ctx.lineTo(x + (w / 6) * i, y + h); ctx.stroke(); }
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x, y + (h / 4) * i); ctx.lineTo(x + w, y + (h / 4) * i); ctx.stroke(); }
  ctx.fillStyle = 'rgba(200,215,230,0.25)';
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    ctx.beginPath(); ctx.arc(x + 18 + (w / 6) * i, y + 18 + (h / 4) * j, 3, 0, 7); ctx.fill();
  }
  // overhead pipe run with valve wheels
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(x, y + 34); ctx.lineTo(x + w, y + 34); ctx.stroke();
  ctx.strokeStyle = 'rgba(238,194,94,0.5)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y + 29); ctx.lineTo(x + w, y + 29); ctx.stroke();
  for (const px of [x + 150, x + 470, x + 760]) {
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(px, y + 34, 17, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - 17, y + 34); ctx.lineTo(px + 17, y + 34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, y + 17); ctx.lineTo(px, y + 51); ctx.stroke();
  }
  // arched window, cold rain against the lantern's warmth
  const wx = x + 34; const wy = y + 66; const ww = 118; const wh = 196;
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + ww / 2);
  ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
  ctx.lineTo(wx + ww, wy + wh); ctx.closePath();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#274b63'); sky.addColorStop(1, '#12242f');
  ctx.fillStyle = sky; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(170,225,250,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const rx = wx + ((i * 41 + Math.floor(t * 130)) % (ww + 30)) - 15;
    const ry = wy + ((i * 67 + Math.floor(t * 260)) % wh);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 15); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,242,255,0.85)';
  ctx.beginPath(); ctx.arc(wx + ww - 30, wy + 42, 13, 0, 7); ctx.fill(); // moon
  ctx.restore();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 6; ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy + 4); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(wx, wy + wh * 0.58); ctx.lineTo(wx + ww, wy + wh * 0.58); ctx.stroke();
  // wet brick courses low on the wall + a riveted riser pipe at the edge
  ctx.strokeStyle = 'rgba(150,175,200,0.10)'; ctx.lineWidth = 2;
  for (let by = y + h - 190; by < y + h; by += 27) {
    ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + w, by); ctx.stroke();
  }
  ctx.fillStyle = '#2c3a49'; ctx.fillRect(x + 6, y + 34, 20, h - 34);
  ctx.fillStyle = 'rgba(238,194,94,0.35)'; ctx.fillRect(x + 10, y + 34, 4, h - 34);
  for (const fy of [y + 150, y + 320, y + 490]) {
    ctx.fillStyle = PALETTE.brassDark; ctx.fillRect(x + 2, fy, 28, 12);
  }
  // vignette: the room falls off into wet dark at the edges
  const vig = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.42, x + w / 2, y + h / 2, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(2,6,10,0.46)');
  ctx.fillStyle = vig; ctx.fillRect(x, y, w, h);
  // warm lantern glow, upper left
  const glow = ctx.createRadialGradient(x + 120, y + 110, 10, x + 120, y + 110, 340);
  glow.addColorStop(0, 'rgba(242,193,78,0.30)');
  glow.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = glow; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PALETTE.brassBright;
  ctx.beginPath(); ctx.arc(x + 120, y + 110, 13 + Math.sin(t * 7) * 1.5, 0, 7); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 4;
  ctx.strokeRect(x + 104, y + 88, 32, 46);
  ctx.restore();
}

function drawWater(ctx, state, t) {
  const { x, y, w, h } = LAYOUT.scene;
  const waterH = (state.tide / TIDE_LIMIT_M) * 250;
  const top = y + h - waterH;
  ctx.save();
  rr(ctx, x, y, w, h, 14); ctx.clip();
  ctx.beginPath();
  ctx.moveTo(x, top);
  for (let px = 0; px <= w; px += 16) ctx.lineTo(x + px, top + Math.sin(px / 55 + t * 2.2) * 4);
  ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  const grad = ctx.createLinearGradient(0, top, 0, y + h);
  grad.addColorStop(0, 'rgba(70,200,230,0.34)');
  grad.addColorStop(1, 'rgba(24,110,160,0.52)');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(160,235,255,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let px = 0; px <= w; px += 16) {
    const wy = top + Math.sin(px / 55 + t * 2.2) * 4;
    if (px === 0) ctx.moveTo(x + px, wy); else ctx.lineTo(x + px, wy);
  }
  ctx.stroke();
  // foam flecks riding the surface + lantern light smeared on the water
  ctx.fillStyle = 'rgba(235,250,255,0.75)';
  for (let i = 0; i < 34; i++) {
    const fx = x + ((i * 89 + Math.floor(t * 26)) % w);
    const fy = top + Math.sin(fx / 55 + t * 2.2) * 4 + 3;
    ctx.beginPath(); ctx.ellipse(fx, fy, 7 + (i % 3) * 4, 2.4, 0, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 16; i++) {
    const rx = x + 40 + ((i * 113) % (w - 90));
    const ry = top + 16 + ((i * 37) % Math.max(24, waterH - 30));
    ctx.fillStyle = i % 3 ? 'rgba(120,225,250,0.28)' : 'rgba(242,193,78,0.30)';
    ctx.fillRect(rx, ry, 26 + (i % 4) * 12, 3);
  }
  // bubbles / salt sparkle under the surface
  ctx.fillStyle = 'rgba(210,245,255,0.5)';
  for (let i = 0; i < 26; i++) {
    const bx = x + ((i * 137) % w);
    const by = top + 18 + ((i * 61 + Math.floor(t * 22)) % Math.max(30, waterH - 24));
    ctx.beginPath(); ctx.arc(bx, by, 2.2, 0, 7); ctx.fill();
  }
  ctx.restore();
  return top;
}

function drawGauge(ctx, state) {
  const g = LAYOUT.gauge;
  panel(ctx, g.x - 8, g.y - 44, g.w + 52, g.h + 118, 'rgba(12,18,25,0.88)', PALETTE.brassDark);
  text(ctx, 'TIDE', g.x + g.w / 2 + 18, g.y - 24, 20, PALETTE.brassBright, 'center');
  ctx.fillStyle = '#0a0f16';
  rr(ctx, g.x, g.y, g.w, g.h, 8); ctx.fill();
  const frac = state.tide / TIDE_LIMIT_M;
  const fillH = g.h * frac;
  const grad = ctx.createLinearGradient(0, g.y + g.h - fillH, 0, g.y + g.h);
  grad.addColorStop(0, PALETTE.cyan); grad.addColorStop(1, '#1a7fae');
  ctx.fillStyle = grad;
  rr(ctx, g.x + 3, g.y + g.h - fillH, g.w - 6, fillH, 6); ctx.fill();
  ctx.strokeStyle = PALETTE.red; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(g.x - 4, g.y + 2); ctx.lineTo(g.x + g.w + 4, g.y + 2); ctx.stroke();
  text(ctx, '2.40', g.x + g.w + 24, g.y + 4, 17, PALETTE.red, 'center');
  ctx.strokeStyle = 'rgba(243,233,210,0.4)'; ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const ty = g.y + (g.h / 8) * i;
    ctx.beginPath(); ctx.moveTo(g.x, ty); ctx.lineTo(g.x + 10, ty); ctx.stroke();
  }
  text(ctx, `${state.tide.toFixed(2)}m`, g.x + g.w / 2 + 18, g.y + g.h + 20, 28, PALETTE.cyan, 'center');
  text(ctx, '/ 2.40m', g.x + g.w / 2 + 18, g.y + g.h + 46, 19, PALETTE.cream, 'center', '600');
}

/* ---------------- props ---------------- */

function labelPlate(ctx, h, active) {
  const w = Math.max(110, h.label.length * 10.5 + 24);
  const x = h.x + h.w / 2 - w / 2;
  const y = h.y + h.h - 16;
  rr(ctx, x, y, w, 30, 8);
  ctx.fillStyle = active ? 'rgba(70,200,230,0.92)' : 'rgba(10,16,24,0.88)';
  ctx.fill();
  ctx.strokeStyle = active ? '#c9f4ff' : PALETTE.brassDark; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, h.label, h.x + h.w / 2, y + 16, 17, active ? '#06222e' : PALETTE.cream, 'center');
}

function crate(ctx, h, taken) {
  ctx.fillStyle = '#5a4630'; rr(ctx, h.x + 12, h.y + 26, h.w - 24, h.h - 44, 8); ctx.fill();
  ctx.strokeStyle = '#3d2f1f'; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(h.x + 12, h.y + 26); ctx.lineTo(h.x + h.w - 12, h.y + h.h - 18);
  ctx.moveTo(h.x + h.w - 12, h.y + 26); ctx.lineTo(h.x + 12, h.y + h.h - 18);
  ctx.stroke();
  if (!taken) text(ctx, '⌁', h.x + h.w / 2, h.y + 52, 44, PALETTE.brassBright, 'center');
}

function paperNotice(ctx, h, state) {
  ctx.fillStyle = '#e9dcbc'; rr(ctx, h.x + 18, h.y + 8, h.w - 36, h.h - 40, 4); ctx.fill();
  ctx.strokeStyle = '#b39b62'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'TIDE TABLE', h.x + h.w / 2, h.y + 34, 20, '#4a3a20', 'center');
  ctx.strokeStyle = 'rgba(74,58,32,0.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(h.x + 38, h.y + 58 + i * 18);
    ctx.lineTo(h.x + h.w - 38 - (i % 2) * 34, h.y + 58 + i * 18); ctx.stroke();
  }
  if (state.clues.frequency) text(ctx, `${state.clues.frequency} kHz`, h.x + h.w / 2, h.y + h.h - 46, 24, '#8a3b2e', 'center');
}

function boat(ctx, h) {
  ctx.fillStyle = '#4c3a26';
  ctx.beginPath();
  ctx.moveTo(h.x + 16, h.y + 84); ctx.lineTo(h.x + h.w - 16, h.y + 84);
  ctx.lineTo(h.x + h.w - 52, h.y + 128); ctx.lineTo(h.x + 52, h.y + 128);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(h.x + h.w / 2, h.y + 84); ctx.lineTo(h.x + h.w / 2, h.y + 14); ctx.stroke();
  ctx.fillStyle = 'rgba(233,220,188,0.9)';
  ctx.beginPath();
  ctx.moveTo(h.x + h.w / 2 + 4, h.y + 18); ctx.lineTo(h.x + h.w / 2 + 62, h.y + 80); ctx.lineTo(h.x + h.w / 2 + 4, h.y + 80);
  ctx.closePath(); ctx.fill();
  text(ctx, '⛓', h.x + h.w / 2, h.y + 108, 26, PALETTE.muted, 'center');
}

function powerPanel(ctx, h, state) {
  panel(ctx, h.x + 8, h.y + 6, h.w - 16, h.h - 34, '#232f3d', state.flags.power ? PALETTE.green : PALETTE.brassDark);
  text(ctx, '⚡', h.x + h.w / 2, h.y + 44, 40, state.flags.power ? PALETTE.green : PALETTE.muted, 'center');
  text(ctx, state.flags.power ? 'POWER ON' : `PARTS ${state.panelParts}/2`, h.x + h.w / 2, h.y + 84, 19, state.flags.power ? PALETTE.green : PALETTE.cream, 'center');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = state.flags.power ? PALETTE.brassBright : '#3a4a5c';
    ctx.beginPath(); ctx.arc(h.x + 42 + i * 34, h.y + 122, 9, 0, 7); ctx.fill();
  }
}

function wheelButton(ctx, h, state) {
  const cx = h.x + h.w / 2; const cy = h.y + 44;
  ctx.strokeStyle = state.done.valve_rings_balanced ? PALETTE.green : PALETTE.brass;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.stroke();
  ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4 + 0.4;
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * 34, cy - Math.sin(a) * 34);
    ctx.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34); ctx.stroke();
  }
}

function receiver(ctx, h, state) {
  const codes = deriveCodes(state.seed);
  panel(ctx, h.x + 10, h.y + 18, h.w - 20, h.h - 52, '#26221c', PALETTE.brass);
  text(ctx, '📻', h.x + h.w / 2 - 84, h.y + 62, 40, PALETTE.cream, 'center');
  text(ctx, `${FREQUENCIES[state.freqIndex]} kHz`, h.x + h.w / 2 + 34, h.y + 62, 34,
    state.done.frequency_set ? PALETTE.green : PALETTE.brassBright, 'center');
  // morse tape
  ctx.fillStyle = '#e9dcbc'; rr(ctx, h.x + 34, h.y + 104, h.w - 68, 44, 6); ctx.fill();
  const digits = state.clues.morse ? state.clues.morse.split('').join('  ·  ') : '·  −  ·  −  ·';
  text(ctx, state.clues.morse ? `CODE  ${digits}` : '— static —', h.x + h.w / 2, h.y + 127, 25, '#4a3a20', 'center');
  if (state.done.frequency_set && !state.clues.morse) {
    text(ctx, 'carrier locked — click to listen', h.x + h.w / 2, h.y + 168, 17, PALETTE.cyan, 'center', '600');
  }
  void codes;
}

function shelfItem(ctx, h, glyph, color, taken, name) {
  ctx.fillStyle = '#3d2f1f'; rr(ctx, h.x + 10, h.y + h.h - 52, h.w - 20, 14, 4); ctx.fill();
  if (!taken) {
    const glow = ctx.createRadialGradient(h.x + h.w / 2, h.y + 62, 6, h.x + h.w / 2, h.y + 62, 76);
    glow.addColorStop(0, 'rgba(242,193,78,0.4)'); glow.addColorStop(1, 'rgba(242,193,78,0)');
    ctx.fillStyle = glow; ctx.fillRect(h.x, h.y, h.w, h.h);
    text(ctx, glyph, h.x + h.w / 2, h.y + 64, 62, color, 'center');
    text(ctx, name, h.x + h.w / 2, h.y + h.h - 66, 18, PALETTE.cream, 'center');
  } else {
    text(ctx, '— taken —', h.x + h.w / 2, h.y + 70, 18, PALETTE.muted, 'center', '600');
  }
}

function cabinet(ctx, h, state) {
  panel(ctx, h.x + 14, h.y + 6, h.w - 28, h.h - 40, '#22302a', state.flags.cabinetOpen ? PALETTE.green : PALETTE.brassDark);
  ctx.strokeStyle = 'rgba(243,233,210,0.25)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(h.x + h.w / 2, h.y + 14); ctx.lineTo(h.x + h.w / 2, h.y + h.h - 42); ctx.stroke();
  if (state.flags.cabinetOpen) {
    text(ctx, '◎', h.x + h.w / 2 - 42, h.y + 110, 52, PALETTE.violet, 'center');
    text(ctx, '⚷', h.x + h.w / 2 + 44, h.y + 110, 52, PALETTE.brassBright, 'center');
    text(ctx, 'OPEN', h.x + h.w / 2, h.y + 176, 24, PALETTE.green, 'center');
    text(ctx, 'click to take', h.x + h.w / 2, h.y + 206, 17, PALETTE.muted, 'center', '600');
  } else {
    text(ctx, '🔒', h.x + h.w / 2, h.y + 110, 54, PALETTE.cream, 'center');
    text(ctx, '3-DIGIT LOCK', h.x + h.w / 2, h.y + 176, 21, PALETTE.brassBright, 'center');
  }
}

function ledgerBook(ctx, h, state) {
  ctx.fillStyle = '#e9dcbc'; rr(ctx, h.x + 16, h.y + 12, h.w - 32, h.h - 52, 6); ctx.fill();
  ctx.strokeStyle = '#b39b62'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(h.x + h.w / 2, h.y + 16); ctx.lineTo(h.x + h.w / 2, h.y + h.h - 44); ctx.stroke();
  if (state.clues.pressure) {
    text(ctx, 'PRESSURE ORDER', h.x + h.w / 2, h.y + 44, 19, '#4a3a20', 'center');
    text(ctx, state.clues.pressure, h.x + h.w / 2, h.y + 78, 24, '#8a3b2e', 'center');
    text(ctx, `delta ${state.clues.deltaKg} kg`, h.x + h.w / 2, h.y + 112, 21, '#4a3a20', 'center');
  } else {
    ctx.strokeStyle = 'rgba(74,58,32,0.35)'; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(h.x + 36, h.y + 46 + i * 22);
      ctx.lineTo(h.x + h.w - 36 - (i % 3) * 26, h.y + 46 + i * 22); ctx.stroke();
    }
    text(ctx, 'ink faded to ghosts', h.x + h.w / 2, h.y + h.h - 62, 17, '#8a7648', 'center', '600');
  }
}

function weightsProp(ctx, h, state) {
  const cx = h.x + h.w / 2;
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(h.x + 30, h.y + 40); ctx.lineTo(h.x + h.w - 30, h.y + 40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, h.y + 40); ctx.lineTo(cx, h.y + 96); ctx.stroke();
  for (let i = 0; i < Math.min(12, state.weights); i++) {
    const wx = h.x + 56 + (i % 6) * 38;
    const wy = h.y + 118 + Math.floor(i / 6) * 40;
    ctx.fillStyle = PALETTE.brassDark; rr(ctx, wx, wy, 32, 34, 5); ctx.fill();
    ctx.strokeStyle = PALETTE.brassBright; ctx.lineWidth = 2; ctx.stroke();
  }
  text(ctx, `${state.weights} kg${state.clues.deltaKg ? `  /  delta ${state.clues.deltaKg} kg` : ''}`,
    cx, h.y + 66, 27, state.done.counterweight_delta_matched ? PALETTE.green : PALETTE.cream, 'center');
}

function leverProp(ctx, h, state) {
  panel(ctx, h.x + 14, h.y + 10, h.w - 28, h.h - 52, '#2a2118', state.flags.escaped ? PALETTE.green : PALETTE.brass);
  const cx = h.x + h.w / 2;
  ctx.strokeStyle = PALETTE.brassBright; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, h.y + 150);
  ctx.lineTo(cx + (state.flags.escaped ? 58 : -58), h.y + 58); ctx.stroke();
  ctx.fillStyle = state.flags.escaped ? PALETTE.green : PALETTE.red;
  ctx.beginPath(); ctx.arc(cx + (state.flags.escaped ? 58 : -58), h.y + 54, 22, 0, 7); ctx.fill();
  text(ctx, state.flags.escaped ? 'OPEN!' : 'PULL TO ESCAPE', cx, h.y + 182, 21,
    state.flags.escaped ? PALETTE.green : PALETTE.cream, 'center');
}

function bigButton(ctx, h, label, color) {
  rr(ctx, h.x + 4, h.y + 4, h.w - 8, h.h - 8, 12);
  ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const size = Math.min(21, Math.floor((h.w - 18) / (label.length * 0.62)));
  text(ctx, label, h.x + h.w / 2, h.y + h.h / 2 + 1, size, '#14100a', 'center');
}

function drawProp(ctx, h, state, hover) {
  const taken = (item) => state.inventory.includes(item) || state.done[{ crank: 'crank_found', fuse: 'dry_fuse_found', lantern: 'lantern_found', reagent: 'reagent_vial_found' }[item]];
  switch (h.id) {
    case 'crate': crate(ctx, h, taken('crank')); break;
    case 'notice': paperNotice(ctx, h, state); break;
    case 'boat': boat(ctx, h); break;
    case 'dockWater':
      text(ctx, '≈ ≈ ≈', h.x + h.w / 2, h.y + 34, 36, PALETTE.cyan, 'center');
      break;
    case 'powerPanel': powerPanel(ctx, h, state); break;
    case 'lockRings': bigButton(ctx, h, 'LOCK RINGS', PALETTE.brassBright); return;
    case 'drain': wheelButton(ctx, h, state); break;
    case 'receiver': receiver(ctx, h, state); break;
    case 'freqDown': bigButton(ctx, h, '◀  DIAL −', '#9db2c4'); return;
    case 'freqUp': bigButton(ctx, h, 'DIAL +  ▶', '#9db2c4'); return;
    case 'window': case 'lanternWindow': {
      panel(ctx, h.x + 10, h.y + 8, h.w - 20, h.h - 48, '#101c2a', PALETTE.brassDark);
      const glow = ctx.createRadialGradient(h.x + h.w / 2, h.y + 70, 8, h.x + h.w / 2, h.y + 70, 110);
      glow.addColorStop(0, 'rgba(242,193,78,0.85)'); glow.addColorStop(1, 'rgba(242,193,78,0)');
      ctx.fillStyle = glow; ctx.fillRect(h.x, h.y, h.w, h.h);
      text(ctx, '☀', h.x + h.w / 2, h.y + 72, 58, PALETTE.brassBright, 'center');
      break;
    }
    case 'drawer':
      panel(ctx, h.x + 12, h.y + 16, h.w - 24, h.h - 52, '#3a2f22', PALETTE.brassDark);
      if (!taken('fuse')) text(ctx, '▭ dry fuse', h.x + h.w / 2, h.y + 56, 26, PALETTE.brassBright, 'center');
      else text(ctx, '— taken —', h.x + h.w / 2, h.y + 56, 18, PALETTE.muted, 'center', '600');
      break;
    case 'shelfLantern': shelfItem(ctx, h, '◍', PALETTE.brassBright, taken('lantern'), 'lantern body'); break;
    case 'shelfVial': shelfItem(ctx, h, '⚗', '#7fd8c9', taken('reagent'), 'reagent vial'); break;
    case 'pump':
      ctx.fillStyle = '#2c3a49'; rr(ctx, h.x + 30, h.y + 30, h.w - 60, h.h - 66, 18); ctx.fill();
      ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 5; ctx.stroke();
      text(ctx, state.flags.power ? '♥ pumping' : '○ silent', h.x + h.w / 2, h.y + 66, 26,
        state.flags.power ? PALETTE.green : PALETTE.muted, 'center');
      break;
    case 'cabinet': cabinet(ctx, h, state); break;
    case 'archiveLedger': ledgerBook(ctx, h, state); break;
    case 'keypadOpen': bigButton(ctx, h, '⌨  ENTER CODE', PALETTE.brassBright); return;
    case 'weights': weightsProp(ctx, h, state); break;
    case 'weightDown': bigButton(ctx, h, '− 1 kg', '#9db2c4'); return;
    case 'weightUp': bigButton(ctx, h, '+ 1 kg', '#9db2c4'); return;
    case 'lever': leverProp(ctx, h, state); break;
    case 'valveRings': return; // drawn separately, huge, no label plate
    default: break;
  }
  labelPlate(ctx, h, hover === h.id);
  if (hover === h.id) {
    ctx.strokeStyle = 'rgba(70,200,230,0.8)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    rr(ctx, h.x + 2, h.y + 2, h.w - 4, h.h - 4, 12); ctx.stroke();
    ctx.setLineDash([]);
  }
}

/* ---------------- the three brass rings (cover hero) ---------------- */

function drawValveRings(ctx, state, t) {
  const { cx, cy, radii } = LAYOUT.rings;
  const codes = deriveCodes(state.seed);
  // brass halo: the rings throw lantern light back into the wet room
  const halo = ctx.createRadialGradient(cx, cy, radii[2], cx, cy, radii[0] + 120);
  halo.addColorStop(0, 'rgba(238,194,94,0.20)'); halo.addColorStop(1, 'rgba(238,194,94,0)');
  ctx.fillStyle = halo; ctx.fillRect(cx - radii[0] - 130, cy - radii[0] - 130, (radii[0] + 130) * 2, (radii[0] + 130) * 2);
  // backplate
  ctx.fillStyle = '#10161f';
  ctx.beginPath(); ctx.arc(cx, cy, radii[0] + 26, 0, 7); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 6; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (radii[0] + 14), cy + Math.sin(a) * (radii[0] + 14), 5, 0, 7);
    ctx.fill();
  }
  const ringColors = ['#d9a84a', '#c9973f', '#b3812f'];
  for (let ring = 0; ring < 3; ring++) {
    const r = radii[ring];
    const locked = state.ringLocked[ring];
    ctx.strokeStyle = '#4c3510'; ctx.lineWidth = (ring === 0 ? 34 : 28) + 7;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); // cast shadow edge
    ctx.strokeStyle = ringColors[ring];
    if (locked) { ctx.save(); ctx.shadowColor = PALETTE.green; ctx.shadowBlur = 22; }
    ctx.lineWidth = ring === 0 ? 34 : 28;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    if (locked) ctx.restore();
    ctx.strokeStyle = 'rgba(255,240,200,0.65)'; ctx.lineWidth = 6; // lantern highlight
    ctx.beginPath(); ctx.arc(cx, cy, r + (ring === 0 ? 11 : 9), Math.PI * 0.95, Math.PI * 1.55); ctx.stroke();
    ctx.strokeStyle = locked ? PALETTE.green : 'rgba(255,230,170,0.55)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, r - (ring === 0 ? 13 : 10), 0, 7); ctx.stroke();
    // spokes rotate with the ring value
    const base = (state.rings[ring] / 8) * Math.PI * 2;
    ctx.strokeStyle = locked ? 'rgba(95,214,138,0.75)' : 'rgba(138,100,37,0.9)';
    ctx.lineWidth = 9;
    for (let s = 0; s < 4; s++) {
      const a = base + (s * Math.PI) / 2 + Math.PI / 4;
      const inner = ring === 2 ? 30 : radii[ring + 1] + 16;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
      ctx.stroke();
    }
    // Roman numerals around the ring; current value at the top marker
    for (let v = 0; v < 8; v++) {
      const a = -Math.PI / 2 + ((v - state.rings[ring]) / 8) * Math.PI * 2;
      const nx = cx + Math.cos(a) * r;
      const ny = cy + Math.sin(a) * r;
      const isCurrent = v === state.rings[ring];
      if (isCurrent) {
        ctx.fillStyle = locked ? PALETTE.green : '#fff3d6';
        ctx.beginPath(); ctx.arc(nx, ny, ring === 0 ? 31 : 25, 0, 7); ctx.fill();
        ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 3; ctx.stroke();
      }
      text(ctx, ROMAN[v], nx, ny + 1, isCurrent ? (ring === 0 ? 31 : 24) : (ring === 0 ? 27 : 20),
        isCurrent ? '#2a1d08' : 'rgba(20,14,6,0.85)', 'center');
    }
    if (locked) text(ctx, '🔒', cx + r * 0.72, cy - r * 0.72, 30, PALETTE.cream, 'center');
  }
  // hub
  ctx.fillStyle = state.flags.masterInserted ? PALETTE.brassBright : '#3a4a5c';
  ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 5; ctx.stroke();
  text(ctx, state.flags.masterInserted ? '⚷' : '🔒', cx, cy + 2, 34, '#2a1d08', 'center');
  // top marker arrow
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - radii[0] - 40); ctx.lineTo(cx + 14, cy - radii[0] - 40); ctx.lineTo(cx, cy - radii[0] - 18);
  ctx.closePath(); ctx.fill();
  void t;
}

/* ---------------- rail: satchel + clue ledger ---------------- */

function drawRail(ctx, state) {
  const r = LAYOUT.rail;
  panel(ctx, r.x, r.y, r.w, r.h, 'rgba(16,24,34,0.96)', '#33465c');
  text(ctx, `SATCHEL  ${state.inventory.length}/${SATCHEL_CAPACITY}`, r.x + 18, r.y + 24, 24, PALETTE.brassBright, 'left');
  text(ctx, 'click item, then target', r.x + r.w - 18, r.y + 24, 14, PALETTE.muted, 'right', '600');
  for (let i = 0; i < SATCHEL_CAPACITY; i++) {
    const rect = inventorySlotRect(i);
    const id = state.inventory[i];
    const selected = id && state.selected === id;
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fillStyle = selected ? 'rgba(70,200,230,0.22)' : 'rgba(255,255,255,0.045)';
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.cyan : 'rgba(157,178,196,0.35)';
    ctx.lineWidth = selected ? 3 : 2;
    if (!id) ctx.setLineDash([6, 6]);
    ctx.stroke(); ctx.setLineDash([]);
    if (id) {
      const item = ITEMS[id];
      ctx.fillStyle = 'rgba(12,18,25,0.85)';
      ctx.beginPath(); ctx.arc(rect.x + 34, rect.y + rect.h / 2, 24, 0, 7); ctx.fill();
      ctx.strokeStyle = item.color; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, item.glyph, rect.x + 34, rect.y + rect.h / 2 + 1, 28, item.color, 'center');
      text(ctx, item.name, rect.x + 70, rect.y + rect.h / 2 + 1, 22, PALETTE.cream, 'left');
      if (selected) text(ctx, '▶', rect.x + rect.w - 20, rect.y + rect.h / 2, 20, PALETTE.cyan, 'center');
    } else {
      text(ctx, 'empty slot', rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 16, 'rgba(157,178,196,0.6)', 'center', '600');
    }
  }
  const ledgerY = 396;
  text(ctx, `CLUE LEDGER  ${cluesRevealed(state)}/3`, r.x + 18, ledgerY, 24, PALETTE.brassBright, 'left');
  ledgerRows(state).forEach((row, i) => {
    const y = ledgerY + 22 + i * 58;
    rr(ctx, r.x + 16, y, r.w - 32, 50, 10);
    ctx.fillStyle = row.revealed ? 'rgba(238,194,94,0.12)' : 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.strokeStyle = row.revealed ? PALETTE.brassDark : 'rgba(157,178,196,0.3)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, row.title.toUpperCase(), r.x + 30, y + 15, 14, PALETTE.muted, 'left');
    text(ctx, row.revealed ? row.value : '— still locked —', r.x + 30, y + 36,
      row.revealed && row.value.length > 14 ? 21 : 24,
      row.revealed ? PALETTE.cream : 'rgba(157,178,196,0.65)', 'left');
    text(ctx, row.revealed ? '✓' : '🔒', r.x + r.w - 38, y + 26, 20,
      row.revealed ? PALETTE.green : PALETTE.muted, 'center');
  });
  wrap(ctx, ledgerFootnote(state), r.x + 18, ledgerY + 22 + 3 * 58 + 14, r.w - 36, 16, PALETTE.cyan, 20);
}

/* ---------------- chrome: top bar + message ---------------- */

function drawTopBar(ctx, state) {
  panel(ctx, 24, 12, 1232, 60, 'rgba(14,21,30,0.96)', PALETTE.brassDark);
  text(ctx, '⚓ SALTGLASS PUMPHOUSE', 44, 43, 27, PALETTE.brassBright, 'left');
  const room = ROOMS[state.room];
  text(ctx, room.name, 650, 34, 24, PALETTE.cream, 'center');
  text(ctx, room.sub, 650, 58, 14, PALETTE.muted, 'center', '600');
  for (const [rect, glyph] of [[UI.prev, '◀'], [UI.next, '▶']]) {
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, glyph, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 20, PALETTE.cream, 'center');
  }
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
  text(ctx, `${modeOf(state).name} · ${mins}:${secs}`, 1236, 34, 20, PALETTE.cream, 'right');
  text(ctx, `puzzles ${nodesDone(state)}/${PUZZLE_GRAPH.length} · mistakes ${state.mistakes} · GRADE ${gradeFor(state).letter}`, 1236, 58, 15, PALETTE.brassBright, 'right', '600');
}

function drawMessage(ctx, state) {
  const m = LAYOUT.message;
  panel(ctx, m.x, m.y, m.w, m.h, 'rgba(14,21,30,0.96)', '#33465c');
  // Objective tracker: the next lock the DAG allows, named with its room.
  const objective = objectiveFor(state);
  rr(ctx, m.x + 14, m.y + 10, 726, 34, 9);
  ctx.fillStyle = 'rgba(70,200,230,0.14)'; ctx.fill();
  ctx.strokeStyle = 'rgba(70,200,230,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, `▶ NEXT: ${objective.text} — ${objective.room}`, m.x + 28, m.y + 28, 19, PALETTE.cyan, 'left');
  text(ctx, `${nodesDone(state)}/${PUZZLE_GRAPH.length}`, m.x + 726, m.y + 28, 17, PALETTE.brassBright, 'right');
  wrap(ctx, state.message, m.x + 20, m.y + 58, 438, 16, PALETTE.cream, 19);
  const hints = Number.isFinite(state.hintsLeft) ? state.hintsLeft : '∞';
  bigButton(ctx, UI.hint, `💡 HINT (${hints})`, modeOf(state).hints === 0 ? '#5c6a78' : PALETTE.brassBright);
  bigButton(ctx, UI.journal, '📖 JOURNAL (J)', '#e9dcbc');
  bigButton(ctx, UI.map, 'MAP (M)', '#9db2c4');
  text(ctx, '6 ROOMS · 18 LOCKS · +0.18m PER MISTAKE · 3 ENDINGS', m.x + 20, m.y + m.h - 9, 15, PALETTE.brassBright, 'left');
  text(ctx, 'A/D rooms · 1-6 jump · J journal · M map · R restart', m.x + m.w - 20, m.y + m.h - 9, 13, PALETTE.muted, 'right', '600');
  const r = LAYOUT.rail;
  panel(ctx, r.x, m.y, r.w, m.h, 'rgba(14,21,30,0.96)', '#33465c');
  text(ctx, state.selected ? `Holding: ${ITEMS[state.selected].name}` : 'Nothing selected', r.x + 18, m.y + 28, 18, PALETTE.cyan, 'left');
  wrap(ctx, state.selected ? ITEMS[state.selected].blurb : 'Click a satchel item, then a hotspot to use it — or a second item to combine.',
    r.x + 18, m.y + 56, r.w - 36, 15, PALETTE.muted, 19);
}

/* ---------------- overlays ---------------- */

function dim(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(6,10,16,${alpha})`;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
}

function drawMap(ctx, state) {
  dim(ctx, 0.78);
  panel(ctx, 70, 56, 1140, 688, '#131e2a', PALETTE.brass);
  text(ctx, 'THE PUMPHOUSE — six rooms, four chains, one tide', 640, 102, 30, PALETTE.brassBright, 'center');
  const pos = (id) => ROOMS[id].map;
  ctx.strokeStyle = 'rgba(70,200,230,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
  for (const [a, b] of ROOM_GRAPH) {
    ctx.beginPath();
    ctx.moveTo(pos(a).x + 110, pos(a).y + 40);
    ctx.lineTo(pos(b).x + 110, pos(b).y + 40);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const roomPuzzles = ROOM_PUZZLES;
  for (const id of ROOM_ORDER) {
    const p = pos(id);
    const here = state.room === id;
    const locked = id === 'tower' && !state.flags.hatchOpen;
    rr(ctx, p.x, p.y, 220, 86, 12);
    ctx.fillStyle = here ? 'rgba(70,200,230,0.25)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = here ? PALETTE.cyan : locked ? PALETTE.red : PALETTE.brassDark;
    ctx.lineWidth = here ? 4 : 2; ctx.stroke();
    text(ctx, `${locked ? '🔒 ' : ''}${ROOMS[id].name}`, p.x + 110, p.y + 28, 20, PALETTE.cream, 'center');
    const doneCount = roomPuzzles[id].filter((n) => state.done[n]).length;
    const roomClear = doneCount === roomPuzzles[id].length;
    text(ctx, here ? 'you are here' : roomClear ? `✓ room clear ${doneCount}/${roomPuzzles[id].length}` : `puzzles ${doneCount}/${roomPuzzles[id].length}`, p.x + 110, p.y + 54, 16,
      here ? PALETTE.cyan : roomClear ? PALETTE.green : PALETTE.muted, 'center', '600');
    // per-room progress bar: how much of this room's chain is already open
    rr(ctx, p.x + 24, p.y + 68, 172, 9, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    if (doneCount > 0) {
      rr(ctx, p.x + 24, p.y + 68, 172 * (doneCount / roomPuzzles[id].length), 9, 5);
      ctx.fillStyle = roomClear ? PALETTE.green : PALETTE.brassBright; ctx.fill();
    }
  }
  text(ctx, 'CLUE WIRES', 960, 196, 20, PALETTE.brassBright, 'center');
  const wires = [
    ['Tide table', 'receiver frequency', state.done.tide_table_read],
    ['Morse digits', 'cabinet keypad', state.done.morse_code_received],
    ['Cabinet', 'salt lens + master key', state.done.reagent_cabinet_open],
    ['UV numerals', 'ring values', state.done.uv_numerals_revealed],
    ['Archive ink', 'pressure order + delta', state.done.pressure_order_read],
    ['Balanced valves', 'drain → tower hatch', state.done.tide_drained_hatch_open],
  ];
  wires.forEach(([a, b, live], i) => {
    const y = 238 + i * 52;
    text(ctx, live ? '✓' : '○', 806, y, 22, live ? PALETTE.green : PALETTE.muted, 'center');
    text(ctx, `${a} → ${b}`, 836, y, 19, live ? PALETTE.cream : PALETTE.muted, 'left', live ? '700' : '600');
  });
  const chains = [
    ['1 POWER & UV', 'crank + fuse → panel → lantern + salt lens → UV numerals'],
    ['2 TIDE & TELEGRAPH', 'tide table → frequency → morse digits → cabinet'],
    ['3 SALT CHEMISTRY', 'reagent + tidewater → solution → archive ink'],
    ['4 VALVES & SPILLWAY', 'master key + ring dial → drain → counterweight → lever'],
  ];
  chains.forEach(([name, flow], i) => {
    const y = 598 + i * 27;
    text(ctx, name, 120, y, 17, PALETTE.brassBright, 'left');
    text(ctx, flow, 380, y, 17, PALETTE.muted, 'left', '600');
  });
  text(ctx, 'Click a room to travel · M or Esc to close', 640, 722, 18, PALETTE.muted, 'center', '600');
}

export function mapRoomAt(x, y) {
  for (const id of ROOM_ORDER) {
    const p = ROOMS[id].map;
    if (x >= p.x && x <= p.x + 220 && y >= p.y && y <= p.y + 86) return id;
  }
  return null;
}

function drawKeypad(ctx, state) {
  dim(ctx, 0.66);
  panel(ctx, 440, 150, 400, 520, '#18222e', PALETTE.brass);
  text(ctx, 'REAGENT CABINET', 640, 196, 27, PALETTE.brassBright, 'center');
  text(ctx, state.clues.morse ? 'the wire gave you three digits' : 'three digits — heard, not guessed', 640, 230, 17, PALETTE.muted, 'center', '600');
  rr(ctx, 520, 262, 240, 72, 12);
  ctx.fillStyle = '#0a0f16'; ctx.fill();
  ctx.strokeStyle = PALETTE.cyan; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, state.keypad.padEnd(3, '·').split('').join('  '), 640, 300, 44, PALETTE.cyan, 'center');
  for (const b of keypadButtons()) {
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = b.label === '⏎' ? PALETTE.brassBright : 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 28, b.label === '⏎' ? '#14100a' : PALETTE.cream, 'center');
  }
  text(ctx, 'type digits · Enter submits · Esc closes', 640, 646, 16, PALETTE.muted, 'center', '600');
}

function drawTelegraphCloseup(ctx, state) {
  dim(ctx, 0.6);
  const codes = deriveCodes(state.seed);
  panel(ctx, 250, 120, 780, 520, '#1a2029', PALETTE.brass);
  text(ctx, 'TELEGRAPH LOFT — CLOSE UP', 640, 168, 28, PALETTE.brassBright, 'center');
  // receiver box + morse tape
  panel(ctx, 310, 206, 660, 182, '#26221c', PALETTE.brassDark);
  text(ctx, `📻  ${codes.frequency} kHz`, 640, 252, 36, PALETTE.green, 'center');
  ctx.fillStyle = '#e9dcbc'; rr(ctx, 360, 292, 560, 56, 8); ctx.fill();
  const morse = { 1: '·−−−−', 2: '··−−−', 3: '···−−', 4: '····−', 5: '·····', 6: '−····', 7: '−−···', 8: '−−−··', 9: '−−−−·' };
  text(ctx, codes.morseDigits.map((d) => morse[d]).join('   '), 640, 321, 34, '#4a3a20', 'center');
  text(ctx, `decoded:  ${codes.morseDigits.join(' · ')}   →   cabinet keypad`, 640, 366, 21, PALETTE.cream, 'center');
  // UV panel
  panel(ctx, 310, 404, 660, 154, '#1d1830', PALETTE.violet);
  text(ctx, '☀ UV LANTERN ON THE RINGS', 640, 438, 22, PALETTE.violet, 'center');
  text(ctx, codes.etched.map((v) => ROMAN[v]).join('    ·    '), 640, 490, 52, '#e3ccff', 'center');
  text(ctx, 'etched numerals — the pressure order assigns them to rings', 640, 532, 17, PALETTE.muted, 'center', '600');
  text(ctx, 'click anywhere to step back', 640, 616, 16, PALETTE.muted, 'center', '600');
}

/**
 * Keeper's journal drawer (J): a paper notebook slid up over the lower
 * room — earned clues on the left page, per-room progress sketch on the
 * right. It covers under a quarter of the frame, so the room, receiver
 * and satchel stay visible; unearned pages are honestly blank.
 */
function drawJournal(ctx, state) {
  const x = 36; const y = 446; const w = 780; const h = 194;
  ctx.fillStyle = 'rgba(6,10,16,0.35)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  panel(ctx, x, y, w, h, '#e9dcbc', PALETTE.brassDark);
  ctx.strokeStyle = 'rgba(139,109,62,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 408, y + 14); ctx.lineTo(x + 408, y + h - 14); ctx.stroke();
  text(ctx, '📖 KEEPER\'S JOURNAL', x + 24, y + 26, 22, '#4a3a20', 'left');
  text(ctx, 'J / Esc closes', x + 392, y + 26, 13, '#8a7648', 'right', '600');
  const entries = journalEntries(state);
  if (entries.length === 0) {
    text(ctx, '— blank pages. Earn a clue and it is written here. —', x + 24, y + 74, 18, '#8a7648', 'left', '600');
  }
  entries.slice(0, 5).forEach((entry, i) => {
    const ey = y + 56 + i * 26;
    text(ctx, '✓', x + 24, ey, 18, '#2e7d4f', 'left');
    text(ctx, `${entry.title}:`, x + 48, ey, 16, '#6b5322', 'left');
    text(ctx, entry.value, x + 202, ey, 18, '#33270f', 'left');
  });
  const blank = journalBlankPages(state);
  if (blank > 0) {
    text(ctx, `— ${blank} master-clue page${blank === 1 ? '' : 's'} still blank —`,
      x + 48, y + 56 + Math.min(entries.length, 5) * 26, 16, '#8a7648', 'left', '600');
  }
  text(ctx, 'ROOM SKETCH', x + 432, y + 26, 20, '#4a3a20', 'left');
  text(ctx, `${nodesDone(state)}/${PUZZLE_GRAPH.length} locks`, x + w - 24, y + 26, 16, '#8a7648', 'right', '600');
  roomProgress(state).forEach((room, i) => {
    const col = i % 2; const row = Math.floor(i / 2);
    const rx = x + 432 + col * 176; const ry = y + 62 + row * 38;
    text(ctx, room.clear ? `✓ ${room.name}` : room.name, rx, ry, 15,
      room.clear ? '#2e7d4f' : '#4a3a20', 'left', room.clear ? '700' : '600');
    rr(ctx, rx, ry + 13, 128, 8, 4);
    ctx.fillStyle = 'rgba(74,58,32,0.22)'; ctx.fill();
    if (room.done > 0) {
      rr(ctx, rx, ry + 13, 128 * (room.done / room.total), 8, 4);
      ctx.fillStyle = room.clear ? '#2e7d4f' : '#b3812f'; ctx.fill();
    }
    text(ctx, `${room.done}/${room.total}`, rx + 136, ry + 16, 14, '#6b5322', 'left', '600');
  });
  // the keeper grades himself on the last line, endings and all
  ctx.strokeStyle = 'rgba(139,109,62,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 24, y + h - 36); ctx.lineTo(x + w - 24, y + h - 36); ctx.stroke();
  text(ctx, `🏅 ${gradeLine(state)}`, x + 24, y + h - 17, 17, '#6b5322', 'left');
}

function drawOutcome(ctx, state) {
  dim(ctx, state.flags.escaped ? 0.45 : 0.7);
  const o = outcomeSummary(state, nodesDone(state), PUZZLE_GRAPH.length);
  panel(ctx, 340, 156, 600, 472, '#141e2a', state.flags.escaped ? PALETTE.green : PALETTE.red);
  text(ctx, state.flags.escaped ? '🌅 ESCAPED' : '⚡ LANTERN SHORTED', 640, 232, 42,
    state.flags.escaped ? PALETTE.green : PALETTE.red, 'center');
  text(ctx, o.result, 640, 276, 19, PALETTE.cream, 'center', '600');
  const rows = [
    ['Mode', o.mode], ['Time inside', o.time], ['Final tide', o.tide],
    ['Mistakes (+0.18 m each)', String(o.mistakes)], ['Hints used', String(o.hintsUsed)],
    ['Puzzles solved', o.puzzles],
    ['Keeper grade', gradeFor(state).letter], ['Ending', endingFor(state).name],
  ];
  rows.forEach(([k, v], i) => {
    const y = 316 + i * 34;
    text(ctx, k, 420, y, 20, PALETTE.muted, 'left', '600');
    text(ctx, v, 860, y, 21, PALETTE.cream, 'right');
  });
  bigButton(ctx, { x: 490, y: 572, w: 300, h: 48 }, 'PLAY AGAIN (R)', PALETTE.brassBright);
}

/**
 * Start screen for choosing a mode: the pumphouse silhouette with its
 * brass valve ring, the lit lantern tower behind the red 2.40 m line,
 * cyan floodwater already at the walls, and the glowing escape hatch.
 * Title and stakes strip sit above the scene; the three mode cards sit
 * in the water below it. Click a card, click anywhere, or press Enter.
 * (The cover screenshot is mid-solve gameplay, not this menu.)
 */
function drawTitle(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#0d1622'); grad.addColorStop(0.62, '#12202f'); grad.addColorStop(1, '#0a1119');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 800);
  // storm rain, kept faint so the silhouettes stay clean
  ctx.strokeStyle = 'rgba(160,200,230,0.13)'; ctx.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const rx = (i * 173 + Math.floor(t * 130)) % 1320 - 20;
    const ry = (i * 97 + Math.floor(t * 260)) % 620;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 26); ctx.stroke();
  }
  const waterY = 598 - (state.tide / TIDE_LIMIT_M) * 150;

  /* --- lantern tower (right): the thing the tide must not reach --- */
  const beam = ctx.createLinearGradient(955, 238, 240, 238);
  beam.addColorStop(0, 'rgba(242,193,78,0.30)'); beam.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(945, 222); ctx.lineTo(230, 150); ctx.lineTo(230, 330); ctx.lineTo(945, 256); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1e3045';
  ctx.beginPath();
  ctx.moveTo(892, 612); ctx.lineTo(904, 300); ctx.lineTo(1006, 300); ctx.lineTo(1018, 612);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(201,151,63,0.65)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#1d2c3d'; ctx.fillRect(888, 286, 134, 16); // gallery deck
  const lampGlow = ctx.createRadialGradient(955, 240, 8, 955, 240, 150);
  lampGlow.addColorStop(0, 'rgba(255,224,150,0.95)');
  lampGlow.addColorStop(0.35, 'rgba(242,193,78,0.55)');
  lampGlow.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = lampGlow; ctx.fillRect(790, 80, 330, 320);
  panel(ctx, 908, 196, 94, 90, 'rgba(255,214,120,0.92)', PALETTE.brassDark);
  ctx.strokeStyle = '#5a431a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(955, 196); ctx.lineTo(955, 286); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(908, 241); ctx.lineTo(1002, 241); ctx.stroke();
  ctx.fillStyle = PALETTE.brassBright;
  ctx.beginPath(); ctx.arc(955, 241, 17 + Math.sin(t * 7) * 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#101a26'; // conical cap
  ctx.beginPath(); ctx.moveTo(896, 198); ctx.lineTo(955, 146); ctx.lineTo(1014, 198); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3; ctx.stroke();
  for (const wy of [368, 448]) { // shaft windows, warm and small
    ctx.fillStyle = 'rgba(238,194,94,0.9)'; rr(ctx, 941, wy, 28, 40, 12); ctx.fill();
  }
  // the red line the water must never cross
  ctx.strokeStyle = PALETTE.red; ctx.lineWidth = 4; ctx.setLineDash([12, 8]);
  ctx.beginPath(); ctx.moveTo(856, 302); ctx.lineTo(1046, 302); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, '2.40m', 1092, 302, 26, PALETTE.red, 'center');

  /* --- pumphouse (centre): walls, roof, chimney, valve ring, hatch --- */
  ctx.fillStyle = '#243650';
  ctx.fillRect(310, 300, 430, 312);
  ctx.strokeStyle = 'rgba(160,190,220,0.55)'; ctx.lineWidth = 3;
  ctx.strokeRect(310, 300, 430, 312);
  ctx.strokeStyle = 'rgba(160,190,220,0.18)'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(310 + i * 108, 300); ctx.lineTo(310 + i * 108, 612); ctx.stroke(); }
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(310, 300 + i * 62); ctx.lineTo(740, 300 + i * 62); ctx.stroke(); }
  ctx.fillStyle = '#0f1926'; // pitched roof
  ctx.beginPath(); ctx.moveTo(282, 306); ctx.lineTo(525, 202); ctx.lineTo(768, 306); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#22303f'; ctx.fillRect(656, 168, 42, 96); // chimney stack
  ctx.fillStyle = PALETTE.brassDark; ctx.fillRect(648, 156, 58, 16);
  ctx.fillStyle = 'rgba(220,232,242,0.13)'; // one low steam puff, clear of the stakes strip
  ctx.beginPath();
  ctx.arc(694 + Math.sin(t * 1.4) * 5, 146, 13, 0, 7);
  ctx.fill();
  const gableGlow = ctx.createRadialGradient(525, 264, 4, 525, 264, 62);
  gableGlow.addColorStop(0, 'rgba(255,224,150,0.95)'); gableGlow.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = gableGlow; ctx.fillRect(455, 194, 140, 140);
  ctx.fillStyle = '#ffe2a0';
  ctx.beginPath(); ctx.arc(525, 264, 21, 0, 7); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 5; ctx.stroke();
  // the three brass valve rings, mounted on the facade
  ctx.save();
  ctx.translate(448, 438); ctx.scale(0.46, 0.46); ctx.translate(-LAYOUT.rings.cx, -LAYOUT.rings.cy);
  drawValveRings(ctx, { ...state, room: 'valve', rings: [0, 3, 6], ringLocked: [true, false, false], flags: { ...state.flags, masterInserted: true } }, t);
  ctx.restore();

  /* --- the escape hatch: brightest thing in the frame --- */
  const doorGlow = ctx.createRadialGradient(655, 470, 20, 655, 470, 240);
  doorGlow.addColorStop(0, 'rgba(190,245,255,0.55)'); doorGlow.addColorStop(1, 'rgba(70,200,230,0)');
  ctx.fillStyle = doorGlow; ctx.fillRect(410, 230, 490, 420);
  const doorGrad = ctx.createLinearGradient(0, 348, 0, 612);
  doorGrad.addColorStop(0, '#fff6da'); doorGrad.addColorStop(0.55, '#bdf0ff'); doorGrad.addColorStop(1, '#46c8e6');
  ctx.beginPath(); // arched hatch, open and pouring light
  ctx.moveTo(605, 612); ctx.lineTo(605, 400);
  ctx.arc(655, 400, 50, Math.PI, 0);
  ctx.lineTo(705, 612); ctx.closePath();
  ctx.fillStyle = doorGrad; ctx.fill();
  ctx.strokeStyle = PALETTE.brassBright; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = 'rgba(90,67,26,0.75)'; ctx.lineWidth = 5; // hatch ribs + wheel
  ctx.beginPath(); ctx.moveTo(655, 352); ctx.lineTo(655, 612); ctx.stroke();
  ctx.beginPath(); ctx.arc(655, 492, 30, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(625, 492); ctx.lineTo(685, 492);
  ctx.moveTo(655, 462); ctx.lineTo(655, 522);
  ctx.stroke();
  rr(ctx, 576, 300, 158, 40, 10); // label plate over the hatch
  ctx.fillStyle = 'rgba(8,14,22,0.92)'; ctx.fill();
  ctx.strokeStyle = PALETTE.brassBright; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '⇧ ESCAPE', 655, 321, 26, PALETTE.brassBright, 'center');

  /* --- keeper's boat, chained at the dock (left) --- */
  ctx.fillStyle = '#2c2115';
  ctx.beginPath();
  ctx.moveTo(66, 522); ctx.lineTo(292, 522); ctx.lineTo(248, 578); ctx.lineTo(108, 578);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.brassDark; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(178, 522); ctx.lineTo(178, 388); ctx.stroke();
  ctx.fillStyle = 'rgba(233,220,188,0.88)';
  ctx.beginPath(); ctx.moveTo(186, 396); ctx.lineTo(262, 512); ctx.lineTo(186, 512); ctx.closePath(); ctx.fill();
  text(ctx, '⛓', 178, 548, 30, PALETTE.muted, 'center');

  /* --- floodwater over everything below the line --- */
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  for (let px = 0; px <= 1280; px += 16) ctx.lineTo(px, waterY + Math.sin(px / 55 + t * 2.2) * 4);
  ctx.lineTo(1280, 800); ctx.lineTo(0, 800); ctx.closePath();
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, 800);
  waterGrad.addColorStop(0, 'rgba(70,200,230,0.42)');
  waterGrad.addColorStop(1, 'rgba(16,84,128,0.78)');
  ctx.fillStyle = waterGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(190,242,255,0.95)'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let px = 0; px <= 1280; px += 16) {
    const wy = waterY + Math.sin(px / 55 + t * 2.2) * 4;
    if (px === 0) ctx.moveTo(px, wy); else ctx.lineTo(px, wy);
  }
  ctx.stroke();
  // light reflections: hatch cyan, lantern gold
  for (const [rx, color] of [[655, 'rgba(190,245,255,0.5)'], [955, 'rgba(242,193,78,0.45)']]) {
    ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const ry = waterY + 22 + i * 26;
      const spread = 26 + i * 20;
      ctx.beginPath();
      ctx.moveTo(rx - spread + Math.sin(t * 3 + i * 1.7) * 8, ry);
      ctx.lineTo(rx + spread + Math.sin(t * 3 + i * 1.7) * 8, ry);
      ctx.stroke();
    }
  }

  /* --- title, stakes strip, mode cards --- */
  text(ctx, 'SALTGLASS PUMPHOUSE', 640, 54, 68, PALETTE.brassBright, 'center');
  rr(ctx, 130, 94, 1020, 48, 24);
  ctx.fillStyle = 'rgba(8,14,22,0.88)'; ctx.fill();
  ctx.strokeStyle = PALETTE.cyan; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'EVERY MISTAKE RAISES THE TIDE · ESCAPE BEFORE 2.40m', 640, 119, 30, '#d9f6ff', 'center');
  text(ctx, '6 rooms · 18 locks · +0.18m per mistake', 640, 164, 20, PALETTE.brassBright, 'center', '600');
  for (const card of MODE_CARDS) {
    const m = MODES[card.id];
    panel(ctx, card.x, card.y, card.w, card.h, 'rgba(16,26,38,0.96)', card.id === 'storm' ? PALETTE.red : PALETTE.brass);
    text(ctx, `${card.id === 'keeper' ? '🕯' : card.id === 'storm' ? '⛈' : '📚'}  ${m.name}`, card.x + card.w / 2, card.y + 34, 30, PALETTE.brassBright, 'center');
    wrap(ctx, m.tagline, card.x + 28, card.y + 72, card.w - 56, 17, PALETTE.cream, 22);
  }
  text(ctx, 'Click a mode to begin — or press Enter for Keeper · mouse + keyboard · H hint · J journal · M map', 640, 772, 18, PALETTE.muted, 'center', '600');
}

/* ---------------- master draw ---------------- */

export function drawGame(ctx, state, hover = null, t = 0) {
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  if (state.screen === 'title') { drawTitle(ctx, state, t); return; }
  drawBackdrop(ctx, state, t);
  for (const h of hotspotsFor(state.room)) drawProp(ctx, h, state, hover);
  if (state.room === 'valve') drawValveRings(ctx, state, t);
  drawWater(ctx, state, t);
  drawGauge(ctx, state);
  drawTopBar(ctx, state);
  drawRail(ctx, state);
  drawMessage(ctx, state);
  if (isBlackout(state)) {
    // Darkness falls on the room only; gauge, rail and HUD stay readable.
    const grad = ctx.createRadialGradient(464, 368, 90, 464, 368, 700);
    grad.addColorStop(0, 'rgba(2,4,8,0.12)');
    grad.addColorStop(1, 'rgba(2,4,8,0.84)');
    ctx.save();
    rr(ctx, LAYOUT.scene.x, LAYOUT.scene.y, LAYOUT.scene.w, LAYOUT.scene.h, 14);
    ctx.clip();
    ctx.fillStyle = grad;
    ctx.fillRect(LAYOUT.scene.x, LAYOUT.scene.y, LAYOUT.scene.w, LAYOUT.scene.h);
    ctx.restore();
    text(ctx, '⛈ BLACKOUT', 464, 148, 26, PALETTE.cyan, 'center');
  }
  if (state.overlay === 'map') drawMap(ctx, state);
  else if (state.overlay === 'journal') drawJournal(ctx, state);
  else if (state.overlay === 'keypad') drawKeypad(ctx, state);
  else if (state.overlay === 'telegraph') drawTelegraphCloseup(ctx, state);
  else if (state.overlay === 'outcome' || state.flags.escaped || state.flags.lost) drawOutcome(ctx, state);
}
