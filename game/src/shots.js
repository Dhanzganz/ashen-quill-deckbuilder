// shots.js — deterministic screenshot states.
//
// `?shot=cover|map|reward|boss&seed=N` puts the game into a fixed,
// reachable state built from the real game code (real runs, real
// combats), so every screenshot is a true render of the game and
// reproducible from its seed.

import { createRun, enterNode, availableNodes } from './run.js';
import { createCombat } from './combat.js';
import { makeCard } from './cards.js';
import { makeEnemy } from './enemies.js';
import { RELICS } from './relics.js';

function setHand(combat, ids) {
  combat.player.hand = ids.map((id) => makeCard(id));
  combat.player.energy = 2;
}

export function buildShotState(mode, seed) {
  const run = createRun(seed);
  if (mode === 'cover') {
    // Mid-fight on a two-enemy battle: a hand, an energy orb, intents,
    // Burn and Chill already on the board.
    enterNode(run, availableNodes(run)[0]);
    run.floor = 4;
    const combat = createCombat(run, 'battle');
    while (combat.enemies.filter((e) => e.alive).length < 2) {
      combat.enemies.push(makeEnemy('page-wisp', run.rng, 4));
    }
    combat.enemies[0].burn = 3;
    combat.enemies[1].chill = 2;
    combat.player.block = 5;
    combat.turn = 3;
    setHand(combat, ['ink-slash', 'blot', 'parchment-ward', 'double-stroke', 'quill-dart']);
    return { screen: 'combat', run, combat, availableIds: availableNodes(run) };
  }
  if (mode === 'map') {
    // Two floors in: the branching tower ahead, visited nodes behind.
    enterNode(run, availableNodes(run)[0]);
    enterNode(run, availableNodes(run)[0]);
    return { screen: 'map', run, combat: null, availableIds: availableNodes(run) };
  }
  if (mode === 'reward') {
    // Victory spoils: gold, a relic, and three cards to choose from.
    run.gold = 87;
    run.relics = ['ember-seal'];
    const reward = {
      gold: 25,
      relic: 'ember-seal',
      cards: [makeCard('heavy-tome'), makeCard('fan-flames'), makeCard('margin-note')],
    };
    return { screen: 'reward', run, combat: null, reward, availableIds: [] };
  }
  if (mode === 'boss') {
    // The Arch-Eraser past half HP: transformed, +Strength, one
    // summoned Blot beside it — the fight's second phase.
    run.floor = 11;
    const combat = createCombat(run, 'boss');
    const boss = combat.enemies[0];
    boss.hp = Math.floor(boss.maxHp * 0.4);
    boss.summoned = true;
    boss.str = 2;
    boss.intent = { kind: 'attack', dmg: 14 };
    combat.enemies.push(makeEnemy('ink-blot', run.rng, 11));
    combat.player.block = 8;
    combat.player.hp = 52;
    combat.turn = 4;
    setHand(combat, ['fan-flames', 'shatter', 'freeze-frame', 'heavy-tome', 'deep-breath']);
    return { screen: 'combat', run, combat, availableIds: [] };
  }
  return { screen: 'title', run, combat: null, availableIds: [] };
}

export { RELICS };
