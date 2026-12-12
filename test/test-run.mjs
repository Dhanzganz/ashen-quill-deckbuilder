// test-run.mjs — full-run end-to-end simulation for Ashen Quill (Node).
// Walks the map floor by floor with a scripted player (greedy attacks,
// first usable event choice, heal at rest, buy first affordable shop card,
// take first reward card) until victory or defeat. Proves the whole loop
// terminates without exceptions and that the game is winnable.
// Run: node test-run.mjs
import { createRun, enterNode, availableNodes, findNode, heal, hasRelic } from '../game/src/run.js';
import { createCombat, playCard, endTurn } from '../game/src/combat.js';
import { cardStats, makeCard, randomRewardCards, cardPrice } from '../game/src/cards.js';
import { randomRelic } from '../game/src/relics.js';
import { EVENTS } from '../game/src/events.js';

function playCombat(combat) {
  let guard = 0;
  while (combat.phase === 'player' && guard < 300) {
    guard++;
    let played = true;
    while (played && combat.phase === 'player') {
      played = false;
      for (const card of [...combat.hand]) {
        const stats = cardStats(card);
        if (stats.cost > combat.player.energy) continue;
        const target = stats.def.target === 'enemy'
          ? combat.enemies.findIndex((e) => e.alive)
          : null;
        if (stats.def.target === 'enemy' && target === -1) continue;
        if (playCard(combat, card.uid, target).ok) { played = true; break; }
      }
    }
    if (combat.phase === 'player') endTurn(combat);
  }
  return combat.phase;
}

function simulateRun(seed) {
  const run = createRun(seed);
  const log = [];
  while (run.floor < 11 && run.hp > 0) {
    const avail = availableNodes(run);
    if (avail.length === 0) return { outcome: 'stuck', run, log };
    const node = findNode(run, avail[0]);
    enterNode(run, node.id);
    log.push(`f${node.floor} ${node.type}`);
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      const combat = createCombat(run, node.type);
      const phase = playCombat(combat);
      if (phase !== 'won') return { outcome: 'defeat', run, log, at: node.type };
      if (combat.cardReward) {
        run.deck.push(makeCard(combat.cardReward[0]));
      }
      if (node.type === 'boss') return { outcome: 'victory', run, log };
    } else if (node.type === 'event') {
      const pool = Object.keys(EVENTS).filter((e) => !run.seenEvents.includes(e));
      const eventId = pool.length ? run.rng.pick(pool) : run.rng.pick(Object.keys(EVENTS));
      run.seenEvents.push(eventId);
      const choice = EVENTS[eventId].choices(run).find((c) => c.can());
      if (choice) choice.apply();
    } else if (node.type === 'rest') {
      heal(run, Math.floor(run.maxHp * 0.3));
    } else if (node.type === 'shop') {
      const cardId = randomRewardCards(run.rng, 1)[0];
      if (cardId && run.gold >= cardPrice(cardId, run.rng)) {
        run.gold -= cardPrice(cardId, run.rng);
        run.deck.push(makeCard(cardId));
      }
      const relic = randomRelic(run.rng, run.relics);
      if (relic && run.gold >= 150) { run.gold -= 150; run.relics.push(relic); }
    }
  }
  return { outcome: run.hp > 0 ? 'victory' : 'defeat', run, log };
}

let wins = 0;
let losses = 0;
let failures = 0;
for (const seed of [1, 2, 3, 5, 7, 11, 42, 99]) {
  try {
    const { outcome, run, log } = simulateRun(seed);
    const path = log.join(' > ');
    console.log(`seed ${seed}: ${outcome} (hp ${run.hp}/${run.maxHp}, gold ${run.gold}, deck ${run.deck.length}, relics ${run.relics.length}, battles ${run.battlesWon})`);
    console.log(`  path: ${path}`);
    if (outcome === 'victory') wins++;
    else if (outcome === 'defeat') losses++;
    else { failures++; console.log(`  FAIL: run ended ${outcome}`); }
  } catch (err) {
    failures++;
    console.log(`seed ${seed}: EXCEPTION ${err.stack.split('\n')[0]}`);
  }
}
console.log(`\n${wins} wins, ${losses} defeats, ${failures} failures across 8 seeds`);
if (wins === 0) { console.log('FAIL: game is unwinnable for the scripted player'); failures++; }
process.exit(failures ? 1 : 0);
