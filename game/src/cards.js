// cards.js — the 24-card catalogue of Ashen Quill.
//
// A card definition is data: name, type, cost, rarity, target and the
// numbers its effect uses. `cardStats` folds the upgrade in, so combat
// code never branches on `upgraded` itself. `up` lists the deltas an
// upgraded copy gains; `cost` there means the upgraded cost.
//
// Statuses: burn (damage over time), chill (enemy attacks 25% weaker),
// vuln (target takes +50%), weak (attacker deals 25% less).

export const RARITY_WEIGHT = { common: 60, uncommon: 30, rare: 10 };

export const CARDS = {
  // ---- Attacks (12) ----
  'ink-slash': {
    name: 'Ink Slash', type: 'attack', cost: 1, rarity: 'common',
    target: 'enemy', dmg: 8, up: { dmg: 3 },
    text: 'Deal 8 damage.',
  },
  'quill-dart': {
    name: 'Quill Dart', type: 'attack', cost: 0, rarity: 'common',
    target: 'enemy', dmg: 4, up: { dmg: 2 },
    text: 'Deal 4 damage.',
  },
  blot: {
    name: 'Blot', type: 'attack', cost: 1, rarity: 'common',
    target: 'enemy', dmg: 5, burn: 3, up: { dmg: 2, burn: 1 },
    text: 'Deal 5 damage. Apply 3 Burn.',
  },
  'double-stroke': {
    name: 'Double Stroke', type: 'attack', cost: 1, rarity: 'common',
    target: 'enemy', dmg: 4, hits: 2, up: { dmg: 1 },
    text: 'Deal 4 damage twice.',
  },
  'heavy-tome': {
    name: 'Heavy Tome', type: 'attack', cost: 2, rarity: 'uncommon',
    target: 'enemy', dmg: 14, up: { dmg: 4 },
    text: 'Deal 14 damage.',
  },
  'paper-cut': {
    name: 'Paper Cut', type: 'attack', cost: 1, rarity: 'common',
    target: 'enemy', dmg: 6, vuln: 1, up: { dmg: 2, vuln: 1 },
    text: 'Deal 6 damage. Apply 1 Vulnerable.',
  },
  'fan-flames': {
    name: 'Fan the Flames', type: 'attack', cost: 1, rarity: 'uncommon',
    target: 'enemy', dmg: 5, fan: true, up: { dmg: 3 },
    text: 'Deal 5 damage, plus damage equal to the target\'s Burn.',
  },
  shatter: {
    name: 'Shatter', type: 'attack', cost: 1, rarity: 'uncommon',
    target: 'enemy', dmg: 7, shatter: 6, up: { dmg: 2, shatter: 2 },
    text: 'Deal 7 damage. +6 damage if the target is Chilled.',
  },
  'ink-bomb': {
    name: 'Ink Bomb', type: 'attack', cost: 2, rarity: 'uncommon',
    target: 'all-enemy', dmg: 10, up: { dmg: 4 },
    text: 'Deal 10 damage to ALL enemies.',
  },
  ambush: {
    name: 'Ambush', type: 'attack', cost: 0, rarity: 'common',
    target: 'enemy', dmg: 5, draw: 1, up: { dmg: 2 },
    text: 'Deal 5 damage. Draw 1 card.',
  },
  rewrite: {
    name: 'Rewrite', type: 'attack', cost: 1, rarity: 'uncommon',
    target: 'enemy', dmg: 10, exhaust: true, up: { dmg: 3 },
    text: 'Deal 10 damage. Exhaust.',
  },
  'unbound-page': {
    name: 'Unbound Page', type: 'attack', cost: 2, rarity: 'rare',
    target: 'all-enemy', burn: 4, up: { burn: 2 },
    text: 'Apply 4 Burn to ALL enemies.',
  },
  // ---- Skills (7) ----
  'parchment-ward': {
    name: 'Parchment Ward', type: 'skill', cost: 1, rarity: 'common',
    target: 'self', block: 7, up: { block: 3 },
    text: 'Gain 7 Block.',
  },
  'margin-note': {
    name: 'Margin Note', type: 'skill', cost: 0, rarity: 'common',
    target: 'self', draw: 2, up: { draw: 1 },
    text: 'Draw 2 cards.',
  },
  'gilded-edge': {
    name: 'Gilded Edge', type: 'skill', cost: 1, rarity: 'uncommon',
    target: 'self', str: 2, up: { str: 1 },
    text: 'Gain 2 Strength.',
  },
  'deep-breath': {
    name: 'Deep Breath', type: 'skill', cost: 0, rarity: 'common',
    target: 'self', block: 4, draw: 1, up: { block: 2 },
    text: 'Gain 4 Block. Draw 1 card.',
  },
  'smoke-ink': {
    name: 'Smoke Ink', type: 'skill', cost: 1, rarity: 'uncommon',
    target: 'enemy', weak: 2, up: { weak: 1 },
    text: 'Apply 2 Weak to an enemy.',
  },
  'freeze-frame': {
    name: 'Freeze Frame', type: 'skill', cost: 1, rarity: 'uncommon',
    target: 'enemy', chill: 3, up: { chill: 1 },
    text: 'Apply 3 Chill to an enemy.',
  },
  calligraphy: {
    name: 'Calligraphy', type: 'skill', cost: 1, rarity: 'rare',
    target: 'self', block: 4, burnAll: 2, up: { block: 2, burnAll: 1 },
    text: 'Gain 4 Block. Apply 2 Burn to ALL enemies.',
  },
  // ---- Powers (5) ----
  'burning-quill': {
    name: 'Burning Quill', type: 'power', cost: 1, rarity: 'uncommon',
    target: 'self', power: 'burningQuill', powerAmt: 2, up: { powerAmt: 1 },
    text: 'Your Attacks apply 2 Burn.',
  },
  'frozen-inkwell': {
    name: 'Frozen Inkwell', type: 'power', cost: 1, rarity: 'uncommon',
    target: 'self', power: 'frozenInkwell', powerAmt: 1, up: { powerAmt: 1 },
    text: 'At the start of your turn, apply 1 Chill to ALL enemies.',
  },
  'echo-chamber': {
    name: 'Echo Chamber', type: 'power', cost: 2, rarity: 'rare',
    target: 'self', power: 'echoChamber', powerAmt: 1, up: { cost: 1 },
    text: 'The first Attack you play each turn plays twice.',
  },
  'iron-nib': {
    name: 'Iron Nib', type: 'power', cost: 1, rarity: 'common',
    target: 'self', power: 'ironNib', powerAmt: 4, up: { powerAmt: 2 },
    text: 'At the start of your turn, gain 4 Block.',
  },
  'deep-well': {
    name: 'Deep Well', type: 'power', cost: 1, rarity: 'uncommon',
    target: 'self', power: 'deepWell', powerAmt: 1, up: { powerAmt: 1 },
    text: 'Draw 1 extra card each turn.',
  },
};

let uidCounter = 1;

export function makeCard(id, upgraded = false) {
  if (!CARDS[id]) throw new Error(`unknown card ${id}`);
  return { uid: uidCounter++, id, upgraded: !!upgraded };
}

// Full computed stats for a card instance (upgrade folded in).
export function cardStats(card) {
  const def = CARDS[card.id];
  if (!def) throw new Error(`unknown card ${card.id}`);
  const s = { ...def, def };
  if (card.upgraded && def.up) {
    for (const [k, v] of Object.entries(def.up)) {
      if (k === 'cost') s.cost = v;
      else s[k] = (s[k] ?? 0) + v;
    }
  }
  return s;
}

export function upgradeCard(card) {
  return { ...card, upgraded: true };
}

// Rarity-weighted pick of n unique reward cards.
export function randomRewardCards(rng, n) {
  const ids = Object.keys(CARDS);
  const picked = [];
  let guard = 0;
  while (picked.length < n && guard++ < 200) {
    const rarity = rng.weighted([
      ['common', RARITY_WEIGHT.common],
      ['uncommon', RARITY_WEIGHT.uncommon],
      ['rare', RARITY_WEIGHT.rare],
    ]);
    const pool = ids.filter((id) => CARDS[id].rarity === rarity && !picked.includes(id));
    if (pool.length === 0) continue;
    picked.push(rng.pick(pool));
  }
  // Fallback: fill from anything left.
  for (const id of rng.shuffle(ids)) {
    if (picked.length >= n) break;
    if (!picked.includes(id)) picked.push(id);
  }
  return picked.slice(0, n);
}

const BASE_PRICE = { common: 45, uncommon: 68, rare: 95 };

export function cardPrice(id, rng) {
  const base = BASE_PRICE[CARDS[id].rarity] ?? 50;
  const jitter = rng ? rng.int(0, 10) : 0;
  return base + jitter;
}
