// combat.js — turn-based combat: energy, draws, card effects, enemy
// intents, and the status clock (Burn ticks, Vulnerable/Weak/Chill fade,
// Block resets). Pure logic, no rendering: the browser UI and the
// headless tests drive the same functions.

import { cardStats, makeCard, randomRewardCards } from './cards.js';
import { makeEncounter, makeEnemy, pickIntent } from './enemies.js';
import { randomRelic, applyCombatStartRelics, applyBattleEndRelics } from './relics.js';

export const HAND_SIZE = 5;
export const BASE_ENERGY = 3;

export function createCombat(run, nodeType) {
  const enemies = makeEncounter(nodeType, run.rng, Math.max(1, run.floor));
  const combat = {
    run,
    rng: run.rng,
    type: nodeType,
    enemies,
    player: {
      hp: run.hp,
      maxHp: run.maxHp,
      block: 0,
      energy: BASE_ENERGY,
      weak: 0,
      vuln: 0,
      str: 0,
      powers: {},
      hand: [],
      drawPile: [],
      discardPile: [],
      exhaustPile: [],
      firstTurnDrawBonus: 0,
      emberSealReady: false,
      whetstoneReady: false,
      echoUsed: false,
    },
    phase: 'player',
    turn: 1,
    goldReward: 0,
    cardReward: null,
    relicReward: null,
    log: [],
    floaters: [],
  };
  applyCombatStartRelics(run, combat);
  combat.player.drawPile = run.rng.shuffle(run.deck.map((c) => ({ ...c })));
  drawCards(combat, HAND_SIZE + combat.player.firstTurnDrawBonus);
  // Top-level aliases so callers can read/write the piles on the combat
  // itself (combat.hand, combat.drawPile, ...); they always stay in sync
  // with the player object.
  for (const pile of ['hand', 'drawPile', 'discardPile', 'exhaustPile']) {
    Object.defineProperty(combat, pile, {
      get() { return combat.player[pile]; },
      set(v) { combat.player[pile] = v; },
      enumerable: true,
      configurable: true,
    });
  }
  return combat;
}

export function drawCards(combat, n) {
  const p = combat.player;
  for (let i = 0; i < n; i++) {
    if (p.drawPile.length === 0) {
      if (p.discardPile.length === 0) return;
      p.drawPile = combat.rng.shuffle(p.discardPile);
      p.discardPile = [];
    }
    p.hand.push(p.drawPile.pop());
  }
}

// Attack damage the player deals before the target's Vulnerable.
export function playerAttackDamage(combat, base) {
  let dmg = base + combat.player.str;
  if (combat.player.weak > 0) dmg = Math.floor(dmg * 0.75);
  return Math.max(0, dmg);
}

// Damage an enemy attack deals before the player's Block.
export function enemyAttackDamage(combat, enemy, base) {
  let dmg = base + enemy.str;
  if (enemy.chill > 0) dmg = Math.floor(dmg * 0.75);
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (combat.player.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function floater(combat, text, kind, target) {
  combat.floaters.push({ text, kind, target: target ?? 'player', t: 0 });
}

function dealDamageToEnemy(combat, enemy, raw) {
  if (!enemy.alive) return 0;
  let dmg = raw;
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const absorbed = Math.min(enemy.block, dmg);
  enemy.block -= absorbed;
  dmg -= absorbed;
  if (dmg > 0) {
    enemy.hp -= dmg;
    floater(combat, `-${dmg}`, 'damage', enemy.id);
  } else {
    floater(combat, 'Blocked', 'block', enemy.id);
  }
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.alive = false;
    combat.log.push(`${enemy.name} is erased.`);
    return dmg;
  }
  // The boss transforms at half HP: +2 Strength, and it summons next.
  if (enemy.id === 'arch-eraser' && !enemy.summoned && enemy.hp <= enemy.maxHp / 2) {
    enemy.summoned = true;
    enemy.str += 2;
    enemy.intent = { kind: 'summon' };
    combat.log.push('The Arch-Eraser splits! It calls for a Blot.');
  }
  return dmg;
}

function applyAttack(combat, stats, targetIdx) {
  const p = combat.player;
  const targets = stats.target === 'all-enemy'
    ? combat.enemies.map((e, i) => i).filter((i) => combat.enemies[i].alive)
    : [targetIdx];
  for (const i of targets) {
    const enemy = combat.enemies[i];
    if (!enemy || !enemy.alive) continue;
    let dmg = playerAttackDamage(combat, stats.dmg ?? 0);
    if (stats.fan) dmg += enemy.burn;
    if (stats.shatter && enemy.chill > 0) dmg += stats.shatter;
    if (p.whetstoneReady) {
      dmg += 2;
      p.whetstoneReady = false;
    }
    const hits = stats.hits ?? 1;
    for (let h = 0; h < hits; h++) {
      dealDamageToEnemy(combat, enemy, dmg);
      if (!enemy.alive) break;
    }
    if (enemy.alive) {
      if (stats.burn) enemy.burn += stats.burn;
      if (p.powers.burningQuill) enemy.burn += p.powers.burningQuill;
      if (p.emberSealReady) {
        enemy.burn += 3;
        p.emberSealReady = false;
      }
      if (stats.vuln) enemy.vuln += stats.vuln;
      if (stats.weak) enemy.weak += stats.weak;
      if (stats.chill) enemy.chill += stats.chill;
    }
  }
}

function applyCardEffect(combat, card, stats, targetIdx) {
  const p = combat.player;
  if (stats.def.type === 'attack') {
    applyAttack(combat, stats, targetIdx);
    // Echo Chamber: the first Attack each turn plays twice.
    if (p.powers.echoChamber && !p.echoUsed) {
      p.echoUsed = true;
      applyAttack(combat, stats, targetIdx);
    }
    if (stats.draw) drawCards(combat, stats.draw);
  } else if (stats.def.type === 'skill') {
    if (stats.block) {
      p.block += stats.block;
      floater(combat, `+${stats.block} Block`, 'block');
    }
    if (stats.burnAll) {
      for (const e of combat.enemies) if (e.alive) e.burn += stats.burnAll;
    }
    if (stats.str) p.str += stats.str;
    if (stats.draw) drawCards(combat, stats.draw);
    if (targetIdx !== null && targetIdx !== undefined) {
      const enemy = combat.enemies[targetIdx];
      if (enemy && enemy.alive) {
        if (stats.weak) enemy.weak += stats.weak;
        if (stats.chill) enemy.chill += stats.chill;
        if (stats.vuln) enemy.vuln += stats.vuln;
        if (stats.burn) enemy.burn += stats.burn;
      }
    }
    if (stats.heal) {
      p.hp = Math.min(p.maxHp, p.hp + stats.heal);
    }
  } else if (stats.def.type === 'power') {
    const key = stats.power;
    p.powers[key] = (p.powers[key] ?? 0) + (stats.powerAmt ?? 1);
    combat.log.push(`${stats.name} takes hold.`);
  }
  if (stats.gold) combat.run.gold += stats.gold;
}

export function playCard(combat, uid, targetIdx = null) {
  const p = combat.player;
  if (combat.phase !== 'player') return { ok: false, reason: 'not your turn' };
  const idx = p.hand.findIndex((c) => c.uid === uid);
  if (idx === -1) return { ok: false, reason: 'card not in hand' };
  const card = p.hand[idx];
  const stats = cardStats(card);
  if (stats.cost > p.energy) return { ok: false, reason: 'not enough energy' };
  if (stats.def.target === 'enemy') {
    const enemy = combat.enemies[targetIdx];
    if (!enemy || !enemy.alive) return { ok: false, reason: 'no target' };
  }
  p.energy -= stats.cost;
  p.hand.splice(idx, 1);
  applyCardEffect(combat, card, stats, targetIdx);
  // Powers take hold for the rest of the combat: they exhaust on play
  // and can never be drawn again this fight, so no power can stack
  // with itself turn after turn.
  if (stats.def.type === 'power' || stats.exhaust) p.exhaustPile.push(card);
  else p.discardPile.push(card);
  combat.log.push(`Played ${stats.name}.`);
  if (combat.enemies.every((e) => !e.alive)) {
    winCombat(combat);
  }
  return { ok: true };
}

function enemyAct(combat, enemy) {
  const p = combat.player;
  // Block from last turn fades as the enemy starts to act.
  enemy.block = 0;
  const intent = enemy.intent;
  if (!intent) return;
  if (intent.kind === 'attack') {
    const dmg = enemyAttackDamage(combat, enemy, intent.dmg);
    const absorbed = Math.min(p.block, dmg);
    p.block -= absorbed;
    const dealt = dmg - absorbed;
    if (dealt > 0) {
      p.hp -= dealt;
      floater(combat, `-${dealt}`, 'damage', 'player');
    } else {
      floater(combat, 'Blocked', 'block', 'player');
    }
    combat.log.push(`${enemy.name} hits for ${dmg}.`);
  } else if (intent.kind === 'defend') {
    enemy.block += intent.block;
    combat.log.push(`${enemy.name} hardens its ink (+${intent.block} Block).`);
  } else if (intent.kind === 'buff') {
    enemy.str += intent.str;
    combat.log.push(`${enemy.name} grows stronger (+${intent.str} Strength).`);
  } else if (intent.kind === 'debuff') {
    if (intent.weak) p.weak += intent.weak;
    if (intent.vuln) p.vuln += intent.vuln;
    combat.log.push(`${enemy.name} smudges you.`);
    if (intent.dmg) {
      const dmg = enemyAttackDamage(combat, enemy, intent.dmg);
      const absorbed = Math.min(p.block, dmg);
      p.block -= absorbed;
      p.hp -= Math.max(0, dmg - absorbed);
    }
  } else if (intent.kind === 'summon') {
    if (combat.enemies.length < 3) {
      const blot = makeEnemy('ink-blot', combat.rng, Math.max(1, combat.run.floor));
      combat.enemies.push(blot);
      combat.log.push('The Arch-Eraser summons an Ink Blot!');
    }
  }
}

function startPlayerTurn(combat) {
  const p = combat.player;
  combat.turn += 1;
  combat.phase = 'player';
  p.block = 0;
  p.energy = BASE_ENERGY;
  p.echoUsed = false;
  if (combat.run.relics.includes('whetstone')) p.whetstoneReady = true;
  if (p.powers.frozenInkwell) {
    for (const e of combat.enemies) if (e.alive) e.chill += p.powers.frozenInkwell;
  }
  if (p.powers.ironNib) p.block += p.powers.ironNib;
  if (p.weak > 0) p.weak -= 1;
  if (p.vuln > 0) p.vuln -= 1;
  const draw = HAND_SIZE + (p.powers.deepWell ?? 0);
  drawCards(combat, draw);
}

export function endTurn(combat) {
  if (combat.phase !== 'player') return combat;
  const p = combat.player;
  combat.phase = 'enemy';
  // Burn ticks at the start of the enemy phase, then fades one stack.
  for (const enemy of combat.enemies) {
    if (!enemy.alive || enemy.burn <= 0) continue;
    enemy.hp -= enemy.burn;
    floater(combat, `-${enemy.burn} Burn`, 'burn', enemy.id);
    enemy.burn = Math.max(0, enemy.burn - 1);
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.alive = false;
      combat.log.push(`${enemy.name} burns out.`);
    }
  }
  if (combat.enemies.every((e) => !e.alive)) {
    winCombat(combat);
    return combat;
  }
  // Enemies act in order.
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    enemyAct(combat, enemy);
    if (p.hp <= 0) {
      p.hp = 0;
      loseCombat(combat);
      return combat;
    }
  }
  // Statuses fade; enemies choose their next intent.
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.chill > 0) enemy.chill -= 1;
    enemy.intent = pickIntent(combat.rng, enemy, Math.max(1, combat.run.floor));
  }
  startPlayerTurn(combat);
  return combat;
}

function winCombat(combat) {
  combat.phase = 'won';
  const run = combat.run;
  const gold = combat.type === 'elite'
    ? combat.rng.int(30, 45)
    : combat.type === 'boss'
      ? 50
      : combat.rng.int(12, 25);
  combat.goldReward = gold;
  run.gold += gold;
  run.hp = combat.player.hp;
  run.battlesWon += 1;
  combat.cardReward = randomRewardCards(combat.rng, 3);
  if (combat.type === 'elite' || combat.type === 'boss') {
    combat.relicReward = randomRelic(combat.rng, run.relics);
    if (combat.relicReward) run.relics.push(combat.relicReward);
  }
  applyBattleEndRelics(run, combat);
  combat.log.push(`Victory! +${gold} gold.`);
  // Keep the reward card objects handy for the UI.
  combat.rewardCards = combat.cardReward.map((id) => makeCard(id));
}

function loseCombat(combat) {
  combat.phase = 'lost';
  combat.run.hp = 0;
  combat.log.push('The ink takes you.');
}
