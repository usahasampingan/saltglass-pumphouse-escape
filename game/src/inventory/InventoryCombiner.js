// InventoryCombiner — the keeper's 4-slot satchel, the item catalogue and
// the combine recipes. Four slots is a deliberate constraint: you cannot
// hoard the whole pumphouse, so combining (lantern + salt lens) and using
// (crank and fuse into the panel) are how you make room.

export const SATCHEL_CAPACITY = 4;

export const ITEMS = {
  crank:     { id: 'crank',     name: 'Iron crank',        glyph: '⌁', color: '#c8ccd4', blurb: 'Fits the dead power panel in the Valve Room.' },
  fuse:      { id: 'fuse',      name: 'Dry fuse',          glyph: '▭', color: '#e8b34b', blurb: 'Kept dry in the workshop drawer. The panel wants one.' },
  lantern:   { id: 'lantern',   name: 'Lantern body',      glyph: '◍', color: '#f2c14e', blurb: 'A good lamp with no lens. Something etched would focus it.' },
  lens:      { id: 'lens',      name: 'Salt-etched lens',  glyph: '◎', color: '#b48ce8', blurb: 'Etched with salt crystals. It drinks ordinary light and returns violet.' },
  uvLantern: { id: 'uvLantern', name: 'UV lantern',        glyph: '☀', color: '#c99aff', blurb: 'Violet light. Old keepers hid numerals where only this can read them.' },
  masterKey: { id: 'masterKey', name: 'Master valve key',  glyph: '⚷', color: '#e8b34b', blurb: 'Heavy brass. It wakes the three valve rings.' },
  reagent:   { id: 'reagent',   name: 'Reagent vial',      glyph: '⚗', color: '#7fd8c9', blurb: 'Dry salts. Mixed with tidewater it becomes a revealing solution.' },
  solution:  { id: 'solution',  name: 'Revealing solution', glyph: '⚗', color: '#4fe0c0', blurb: 'Brush it over faded archive ink and the writing stands up.' },
};

/** Combine recipes: [itemA, itemB] -> result. Order does not matter. */
export const RECIPES = [
  { a: 'lantern', b: 'lens', result: 'uvLantern', needsPower: true,
    message: 'The salt lens seats into the lantern and the charged cell wakes it: a UV lantern, humming violet.' },
];

export function hasItem(state, id) {
  return state.inventory.includes(id);
}

export function satchelFull(state) {
  return state.inventory.length >= SATCHEL_CAPACITY;
}

/** Add an item if there is room. Returns a refusal message or null. */
export function addItem(state, id) {
  if (hasItem(state, id)) return `You already carry the ${ITEMS[id].name}.`;
  if (satchelFull(state)) return `Satchel full (${SATCHEL_CAPACITY}/${SATCHEL_CAPACITY}). Combine or use something first.`;
  state.inventory.push(id);
  return null;
}

export function removeItem(state, id) {
  const i = state.inventory.indexOf(id);
  if (i >= 0) state.inventory.splice(i, 1);
  if (state.selected === id) state.selected = null;
}

export function recipeFor(a, b) {
  return RECIPES.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)) || null;
}

/**
 * Try to combine two carried items. The UV lantern also needs the panel
 * live (its cell charges there), which is what locks chain 1 (power) into
 * chain 2 (the cabinet that held the lens).
 */
export function combineItems(state, a, b) {
  const recipe = recipeFor(a, b);
  if (!recipe) return { ok: false, message: `The ${ITEMS[a].name} and the ${ITEMS[b].name} do not combine.` };
  if (recipe.needsPower && !state.flags.power) {
    return { ok: false, message: 'The lens seats, but the lantern cell is dead. Restore power at the panel first, then combine.' };
  }
  removeItem(state, recipe.a);
  removeItem(state, recipe.b);
  state.inventory.push(recipe.result);
  return { ok: true, result: recipe.result, message: recipe.message };
}
