// run.js — a run: the seeded tower, the deck, the gold, the relics,
// and the branching map of 11 rows that always ends at the boss.
//
// Map shape: rows 0-3 battles/events, row 4 a single rest site, row 5
// battles/elite/event, row 6 a single shop, rows 7-9 battles/elite/event,
// row 10 the single boss. Every node is reachable from the row above,
// and any walk from the top reaches the boss.

import { RNG } from './rng.js';
import { makeCard } from './cards.js';

export const MAX_HP = 70;
export const BOSS_FLOOR = 11;
export const REST_ROW = 4;
export const SHOP_ROW = 6;

export const STARTER_DECK = [
  'ink-slash', 'ink-slash', 'ink-slash',
  'parchment-ward', 'parchment-ward', 'parchment-ward', 'parchment-ward',
];

function rowTypes(rng, row, count) {
  // Returns the node type for each slot in a normal (non-fixed) row.
  const types = [];
  for (let i = 0; i < count; i++) {
    if (row === 5 || row >= 7) {
      types.push(rng.weighted([['battle', 55], ['elite', 20], ['event', 25]]));
    } else {
      types.push(rng.weighted([['battle', 75], ['event', 25]]));
    }
  }
  // Guarantee at least one elite somewhere in the tower.
  if (row === 8 && !types.includes('elite')) types[rng.int(0, count - 1)] = 'elite';
  return types;
}

export function buildMap(rng) {
  const counts = [3, 3, 3, 3, 1, 3, 1, 3, 3, 3, 1];
  const map = [];
  for (let row = 0; row < 11; row++) {
    const count = counts[row];
    let types;
    if (row === REST_ROW) types = ['rest'];
    else if (row === SHOP_ROW) types = ['shop'];
    else if (row === 10) types = ['boss'];
    else types = rowTypes(rng, row, count);
    const nodes = types.map((type, i) => ({
      id: `r${row}n${i}`,
      row, floor: row + 1, type,
      // Map x spreads nodes across the canvas; y is the row position.
      x: 240 + (count === 1 ? 400 : (i * 800) / (count - 1)),
      y: 150 + row * 48,
      next: [],
    }));
    map.push(nodes);
  }
  // Link each node to 1-2 nodes in the next row, preferring neighbours,
  // then repair any node in the next row that has no incoming link.
  for (let row = 0; row < 10; row++) {
    for (const node of map[row]) {
      const below = map[row + 1];
      const near = below.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      const picks = [near[0]];
      if (below.length > 1 && rng.chance(0.6)) picks.push(near[1]);
      node.next = picks.map((n) => n.id);
    }
    for (const node of map[row + 1]) {
      const hasIncoming = map[row].some((n) => n.next.includes(node.id));
      if (!hasIncoming) {
        const nearest = map[row].slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))[0];
        nearest.next.push(node.id);
      }
    }
  }
  return map;
}

export function createRun(seed) {
  const rng = new RNG(seed);
  const run = {
    seed,
    rng,
    hp: MAX_HP,
    maxHp: MAX_HP,
    gold: 40,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [],
    map: buildMap(rng),
    floor: 0,
    currentNodeId: null,
    seenEvents: [],
    battlesWon: 0,
    log: [`The tower burns. Seed ${seed}.`],
  };
  return run;
}

export function findNode(run, id) {
  for (const row of run.map) {
    for (const node of row) if (node.id === id) return node;
  }
  return null;
}

// Ids of the nodes the player may enter next.
export function availableNodes(run) {
  if (run.floor === 0) return run.map[0].map((n) => n.id);
  const cur = findNode(run, run.currentNodeId);
  return cur ? cur.next.slice() : [];
}

export function enterNode(run, nodeId) {
  const node = findNode(run, nodeId);
  if (!node) throw new Error(`no such node ${nodeId}`);
  if (!availableNodes(run).includes(nodeId)) throw new Error(`node ${nodeId} is not reachable`);
  run.currentNodeId = nodeId;
  run.floor = node.floor;
  run.log.push(`Floor ${node.floor}: ${node.type}.`);
  return node;
}

export function heal(run, amount) {
  const healed = Math.min(amount, run.maxHp - run.hp);
  run.hp += healed;
  return healed;
}

export function hasRelic(run, id) {
  return run.relics.includes(id);
}
