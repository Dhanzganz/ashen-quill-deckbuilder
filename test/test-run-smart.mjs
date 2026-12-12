// test-run-smart.mjs — same full-run sim as test-run.mjs, but the scripted
// player plays like a human: powers first, block when an enemy is about to
// hit, draw early, attack the lowest-HP enemy, save nothing. If this bot
// wins, the game is winnable and only the greedy bot was weak.
// Run: node test-run-smart.mjs
import { createRun, enterNode, availableNodes, findNode, heal } from '../game/src/run.js';
import { createCombat, playCard, endTurn, enemyAttackDamage } from '../game/src/combat.js';
import { cardStats, makeCard, randomRewardCards, cardPrice } from '../game/src/cards.js';
import { randomRelic } from '../game/src/relics.js';
import { EVENTS } from '../game/src/events.js';

function playCombatSmart(combat) {
  let guard = 0;
  while (combat.phase === 'player' && guard < 300) {
    guard++;
    let played = true;
    let playsThisTurn = 0;
    while (played && combat.phase === 'player' && playsThisTurn < 40) {
      played = false;
      playsThisTurn++;
      const hand = [...combat.hand];
      const playable = (c) => cardStats(c).cost <= combat.player.energy;
      const incoming = combat.enemies
        .filter((e) => e.alive && e.intent?.kind === 'attack')
        .reduce((s, e) => s + enemyAttackDamage(combat, e, e.intent.dmg), 0);
      // 1. Powers first.
      let card = hand.find((c) => playable(c) && cardStats(c).def.type === 'power');
      // 2. Block if an attack is coming and block is short.
      if (!card && incoming > combat.player.block) {
        card = hand.find((c) => playable(c) && cardStats(c).def.type === 'skill' && /block/i.test(cardStats(c).text));
      }
      // 3. Draw early.
      if (!card) {
        card = hand.find((c) => playable(c) && /draw/i.test(cardStats(c).text));
      }
      // 4. Attacks on the lowest-HP alive enemy.
      if (!card) {
        card = hand.find((c) => playable(c) && cardStats(c).def.type === 'attack');
      }
      // 5. Anything else playable.
      if (!card) card = hand.find(playable);
      if (!card) break;
      const stats = cardStats(card);
      let target = null;
      if (stats.def.target === 'enemy') {
        const alive = combat.enemies.map((e, i) => ({ e, i })).filter(({ e }) => e.alive);
        alive.sort((a, b) => a.e.hp - b.e.hp);
        target = alive[0].i;
      }
      if (playCard(combat, card.uid, target).ok) played = true;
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
      const phase = playCombatSmart(combat);
      if (phase !== 'won') return { outcome: 'defeat', run, log, at: node.type };
      if (combat.cardReward) run.deck.push(makeCard(combat.cardReward[0]));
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
for (const seed of Array.from({length: 30}, (_, i) => i + 1)) {
  const { outcome, run, log } = simulateRun(seed);
  console.log(`seed ${seed}: ${outcome} (hp ${run.hp}/${run.maxHp}, gold ${run.gold}, deck ${run.deck.length}, relics ${run.relics.length}, battles ${run.battlesWon})`);
  if (outcome === 'victory') wins++;
  else losses++;
}
console.log(`\nsmart bot: ${wins} wins / ${wins + losses} runs`);
process.exit(wins === 0 ? 1 : 0);
