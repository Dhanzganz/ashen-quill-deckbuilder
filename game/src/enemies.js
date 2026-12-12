// enemies.js — the 8 ink-creatures of the tower.
//
// Each enemy has a base HP and a move table: weighted moves, each move a
// function of (rng, enemy, floor) returning an intent. Intents are shown
// to the player before the enemy acts, so every fight is plannable.
// Damage scales gently with floor so later fights stay dangerous.

export const ENEMIES = {
  'ink-blot': {
    name: 'Ink Blot', kind: 'regular', hp: 32, hpPerFloor: 2, color: '#5b4a8a',
    moves: [
      ['attack', 10, 5], ['attack', 12, 3], ['defend', 6, 2],
    ],
    text: 'A spill that learned to bite.',
  },
  'page-wisp': {
    name: 'Page Wisp', kind: 'regular', hp: 23, hpPerFloor: 2, color: '#c9a86a',
    moves: [
      ['attack', 6, 5], ['weaken', 5, 3], ['defend', 5, 2],
    ],
    text: 'It folds the light away from you.',
  },
  'marginal-hound': {
    name: 'Marginal Hound', kind: 'regular', hp: 34, hpPerFloor: 2, color: '#8a5a3b',
    moves: [
      ['attack', 11, 6], ['attack', 13, 2], ['buff', 2, 2],
    ],
    text: 'It hunts in the margins.',
  },
  'dust-mite': {
    name: 'Dust Mite', kind: 'regular', hp: 18, hpPerFloor: 2, color: '#7a7f8a',
    moves: [
      ['attack', 5, 4], ['vuln', 7, 4], ['attack', 7, 2],
    ],
    text: 'Small, dry, and everywhere at once.',
  },
  'eraser-imp': {
    name: 'Eraser Imp', kind: 'regular', hp: 24, hpPerFloor: 2, color: '#a04a5a',
    moves: [
      ['attack', 10, 5], ['buff', 2, 3], ['attack', 12, 2],
    ],
    text: 'It rubs your plans out mid-sentence.',
  },
  'ink-golem': {
    name: 'Ink Golem', kind: 'elite', hp: 75, hpPerFloor: 3, color: '#3d3a5c',
    moves: [
      ['attack', 15, 5], ['defend', 10, 3], ['attack', 17, 2],
    ],
    text: 'A whole chapter, poured into one body.',
  },
  'the-censor': {
    name: 'The Censor', kind: 'elite', hp: 65, hpPerFloor: 3, color: '#4a2a3a',
    moves: [
      ['attack', 12, 5], ['weaken', 10, 3], ['attack', 16, 2],
    ],
    text: 'It decides which of your words may live.',
  },
  'arch-eraser': {
    name: 'The Arch-Eraser', kind: 'boss', hp: 130, hpPerFloor: 0, color: '#1f1a2e',
    moves: [
      ['attack', 16, 5], ['attack', 19, 2], ['buff', 3, 2], ['defend', 12, 1],
    ],
    text: 'The end of every story, holding a rubber.',
  },
};

function moveToIntent(move, enemy, floor) {
  const [kind, val] = move;
  const dmgScale = Math.floor((floor - 1) / 3);
  switch (kind) {
    case 'attack': return { kind: 'attack', dmg: val + dmgScale };
    case 'defend': return { kind: 'defend', block: val };
    case 'buff': return { kind: 'buff', str: val };
    case 'weaken': return { kind: 'debuff', weak: 1, dmg: val + dmgScale };
    case 'vuln': return { kind: 'debuff', vuln: 1, dmg: val + dmgScale };
    default: return { kind: 'attack', dmg: val };
  }
}

export function pickIntent(rng, enemy, floor) {
  const def = ENEMIES[enemy.id];
  const entries = def.moves.map((m) => [m, m[2]]);
  const move = rng.weighted(entries);
  return moveToIntent(move, enemy, floor);
}

export function makeEnemy(id, rng, floor = 1) {
  const def = ENEMIES[id];
  if (!def) throw new Error(`unknown enemy ${id}`);
  const hp = def.hp + def.hpPerFloor * (floor - 1) + (rng ? rng.int(0, 2) : 0);
  const enemy = {
    id, name: def.name, kind: def.kind, color: def.color, text: def.text,
    maxHp: hp, hp, block: 0,
    burn: 0, chill: 0, vuln: 0, weak: 0, str: 0,
    alive: true, summoned: false, intent: null,
  };
  enemy.intent = pickIntent(rng, enemy, floor);
  return enemy;
}

const REGULARS = ['ink-blot', 'page-wisp', 'marginal-hound', 'dust-mite', 'eraser-imp'];
const ELITES = ['ink-golem', 'the-censor'];

// Build the enemy list for a node type at a floor.
// Two-enemy fights start at floor 4, so the opening floors teach the game.
export function makeEncounter(type, rng, floor = 1) {
  if (type === 'boss') return [makeEnemy('arch-eraser', rng, floor)];
  if (type === 'elite') return [makeEnemy(rng.pick(ELITES), rng, floor)];
  const two = floor >= 3 && rng.chance(floor >= 4 ? 0.8 : 0.6);
  const count = two ? 2 : 1;
  const ids = rng.shuffle(REGULARS).slice(0, count);
  return ids.map((id) => makeEnemy(id, rng, floor));
}
