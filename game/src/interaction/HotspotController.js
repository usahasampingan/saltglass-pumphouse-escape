// HotspotController — the six rooms of the pumphouse, how they connect,
// and every clickable thing in them. Hotspot rectangles live in canvas
// coordinates; the renderer draws each prop inside its own rectangle, so
// what you see is exactly what you can click.

export const LAYOUT = {
  width: 1280, height: 800,
  scene: { x: 24, y: 84, w: 880, h: 556 },
  rail: { x: 928, y: 84, w: 328, h: 556 },
  message: { x: 24, y: 656, w: 880, h: 120 },
  gauge: { x: 838, y: 120, w: 44, h: 430 },
  rings: { cx: 400, cy: 368, radii: [256, 185, 116] }, // outer ring = 512px ≈ 40% of frame
};

export const ROOMS = {
  dock:      { id: 'dock',      name: 'Boat Dock',       sub: 'salt wind, torn paper, rising water', map: { x: 90, y: 470 } },
  valve:     { id: 'valve',     name: 'Brass Valve Room', sub: 'three rings, one locking bar',       map: { x: 330, y: 470 } },
  telegraph: { id: 'telegraph', name: 'Telegraph Loft',  sub: 'a receiver listening to the tide',   map: { x: 570, y: 300 } },
  workshop:  { id: 'workshop',  name: 'Pump Workshop',   sub: 'dry drawers, spare lamps',           map: { x: 330, y: 300 } },
  archive:   { id: 'archive',   name: 'Salt Archive',    sub: 'faded ink and a locked cabinet',     map: { x: 90, y: 300 } },
  tower:     { id: 'tower',     name: 'Lantern Tower',   sub: 'counterweights and the spillway',    map: { x: 570, y: 130 } },
};

export const ROOM_ORDER = ['dock', 'valve', 'workshop', 'telegraph', 'archive', 'tower'];

/** RoomGraph edges (also the wires drawn on the denah / map overlay). */
export const ROOM_GRAPH = [
  ['dock', 'valve'], ['valve', 'workshop'], ['workshop', 'telegraph'],
  ['workshop', 'archive'], ['archive', 'dock'], ['valve', 'tower'],
];

const H = (id, label, x, y, w, h, hint) => ({ id, label, x, y, w, h, hint });

export const HOTSPOTS = {
  dock: [
    H('crate', 'Supply crate', 110, 430, 190, 140, 'Something iron inside'),
    H('notice', 'Tide table', 360, 210, 180, 150, 'Torn, but legible'),
    H('dockWater', 'Dock water', 590, 470, 250, 110, 'Tidewater for mixing'),
    H('boat', 'Keeper\'s boat', 590, 250, 240, 150, 'Chained until the spillway opens'),
  ],
  valve: [
    H('valveRings', 'Valve rings', 144, 112, 512, 512, 'Click a ring to turn it'),
    H('powerPanel', 'Power panel', 690, 170, 132, 190, 'Wants crank + dry fuse'),
    H('lockRings', 'LOCK RINGS', 690, 392, 132, 56, 'Haul the locking bar'),
    H('drain', 'Drain wheel', 690, 472, 132, 110, 'Free once valves balance'),
  ],
  telegraph: [
    H('receiver', 'Telegraph receiver', 300, 240, 300, 220, 'Click to listen'),
    H('freqDown', 'Dial −', 300, 490, 140, 60, 'Lower frequency'),
    H('freqUp', 'Dial +', 460, 490, 140, 60, 'Raise frequency'),
    H('window', 'Salt window', 660, 170, 170, 200, 'The storm, framed'),
  ],
  workshop: [
    H('drawer', 'Dry drawer', 110, 440, 200, 120, 'Kept dry on purpose'),
    H('shelfLantern', 'Lantern shelf', 370, 230, 190, 150, 'A lamp with no lens'),
    H('shelfVial', 'Reagent shelf', 620, 230, 190, 150, 'Dry salts in a vial'),
    H('pump', 'Great pump', 400, 440, 260, 130, 'The pumphouse heart'),
  ],
  archive: [
    H('cabinet', 'Reagent cabinet', 120, 210, 230, 330, 'Keypad lock, three digits'),
    H('archiveLedger', 'Archive ledger', 440, 300, 260, 190, 'Ink faded to ghosts'),
    H('keypadOpen', 'Cabinet keypad', 440, 520, 260, 60, 'Enter the morse digits'),
  ],
  tower: [
    H('weights', 'Counterweights', 170, 300, 320, 220, 'Match the ledger delta'),
    H('weightDown', '− 1 kg', 170, 540, 150, 56, 'Remove a weight'),
    H('weightUp', '+ 1 kg', 340, 540, 150, 56, 'Add a weight'),
    H('lever', 'SPILLWAY LEVER', 580, 300, 240, 220, 'The way out'),
    H('lanternWindow', 'Great lantern', 580, 130, 240, 130, 'Dry above 2.40 m — barely'),
  ],
};

export function hotspotsFor(room) {
  return HOTSPOTS[room] || [];
}

export function hotspotAt(room, x, y) {
  // Later hotspots win, so small controls beat big scenery.
  const list = hotspotsFor(room);
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

/** Which valve ring a click belongs to, by distance from the hub. */
export function ringAt(x, y) {
  const { cx, cy, radii } = LAYOUT.rings;
  const d = Math.hypot(x - cx, y - cy);
  if (d <= radii[2]) return 2;
  if (d <= radii[1]) return 1;
  if (d <= radii[0]) return 0;
  return -1;
}

export function neighbours(room) {
  const out = [];
  for (const [a, b] of ROOM_GRAPH) {
    if (a === room) out.push(b);
    if (b === room) out.push(a);
  }
  return out;
}
