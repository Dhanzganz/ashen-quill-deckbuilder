// test-logic.mjs — headless logic tests for Ashen Quill (Node, no browser).
// Simulates full runs with a scripted player and asserts the rules hold:
// turns end, cards play, statuses tick, rewards arrive, the map ends at the
// boss, events/rest/shop apply. Run: node test-logic.mjs
import { createRun, enterNode, availableNodes, findNode, heal } from '../game/src/run.js';
import { createCombat, playCard, endTurn, enemyAttackDamage, playerAttackDamage } from '../game/src/combat.js';
import { CARDS, cardStats, makeCard, randomRewardCards } from '../game/src/cards.js';
import { makeEncounter, makeEnemy } from '../game/src/enemies.js';
import { randomRelic, RELICS } from '../game/src/relics.js';import { EVENTS } from '../game/src/events.js';

let passed = 0;
let failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  ok ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
}

// ---- 1. Card catalogue sanity --------------------------------------------
console.log('cards:');
check('24 cards defined', Object.keys(CARDS).length === 24, `got ${Object.keys(CARDS).length}`);
for (const [id, def] of Object.entries(CARDS)) {
  check(`${id} has text`, typeof def.text === 'string' && def.text.length > 0);
  check(`${id} cost 0..2`, def.cost >= 0 && def.cost <= 2);
  check(`${id} valid type`, ['attack', 'skill', 'power'].includes(def.type));
}
const upgraded = cardStats(makeCard('ink-slash', true));
check('upgrade raises damage', upgraded.dmg === 11, `got ${upgraded.dmg}`);
check('cardStats cost', cardStats(makeCard('quill-dart')).cost === 0);

// ---- 2. Map generation ------------------------------------------------------
console.log('map:');
for (const seed of [1, 7, 42, 12345]) {
  const run = createRun(seed);
  check(`seed ${seed}: 11 rows`, run.map.length === 11, `got ${run.map.length}`);
  check(`seed ${seed}: boss row single`, run.map[10].length === 1 && run.map[10][0].type === 'boss');
  check(`seed ${seed}: rest row single`, run.map[4].length === 1 && run.map[4][0].type === 'rest');
  check(`seed ${seed}: shop row single`, run.map[6].length === 1 && run.map[6][0].type === 'shop');
  // Every node reachable from the row above.
  let reachable = true;
  for (let r = 1; r < run.map.length; r++) {
    for (const node of run.map[r]) {
      if (!run.map[r - 1].some((n) => n.next.includes(node.id))) reachable = false;
    }
  }
  check(`seed ${seed}: all nodes reachable`, reachable);
  // Walk the map to the boss: always a path exists.
  let cur = null;
  let steps = 0;
  while (steps < 11) {
    const avail = cur ? findNode(run, cur).next : run.map[0].map((n) => n.id);
    if (avail.length === 0) break;
    cur = avail[0];
    enterNode(run, cur);
    steps++;
  }
  check(`seed ${seed}: walk reaches boss`, run.floor === 11 && findNode(run, cur).type === 'boss', `floor ${run.floor}`);
}

// ---- 3. Combat: scripted full fights ----------------------------------------
console.log('combat:');
function scriptedFight(seed, nodeType, floor) {
  const run = createRun(seed);
  run.floor = floor;
  // The boss is tuned for a real run's deck (~15 cards, a couple of
  // relics), not the 7-card starter deck: beef the deck up first so the
  // fight tests boss mechanics and rewards instead of the starter deck.
  if (nodeType === 'boss') {
    for (const id of randomRewardCards(run.rng, 8)) run.deck.push(makeCard(id));
    for (let i = 0; i < 2; i++) {
      const r = randomRelic(run.rng, run.relics);
      if (r) run.relics.push(r);
    }
  }
  const combat = createCombat(run, nodeType);
  let guard = 0;
  while (combat.phase === 'player' && guard < 200) {
    guard++;
    // Play every playable attack on the first alive enemy, then skills.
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
        const res = playCard(combat, card.uid, target);
        if (res.ok) { played = true; break; }
      }
    }
    if (combat.phase === 'player') endTurn(combat);
  }
  return { combat, run, guard };
}
for (const [seed, type, floor] of [[7, 'battle', 1], [7, 'battle', 5], [11, 'elite', 4], [3, 'battle', 8], [3, 'boss', 11]]) {
  const { combat, guard } = scriptedFight(seed, type, floor);
  check(`${type} f${floor} seed ${seed}: fight ends`, combat.phase === 'won' || combat.phase === 'lost', `phase ${combat.phase} guard ${guard}`);
  check(`${type} f${floor}: turns < 200`, guard < 200, `guard ${guard}`);
  if (combat.phase === 'won') {
    check(`${type} f${floor}: gold reward > 0`, combat.goldReward > 0, `gold ${combat.goldReward}`);
    if (type !== 'boss') check(`${type} f${floor}: 3 card rewards`, combat.cardReward?.length === 3);
    if (type === 'elite' || type === 'boss') check(`${type} f${floor}: relic reward`, !!combat.relicReward, `relic ${combat.relicReward}`);
  }
}

// ---- 4. Status mechanics ------------------------------------------------------
console.log('statuses:');
// Burn ticks at turn start and loses a stack.
{
  const run = createRun(7);
  run.floor = 1;
  const combat = createCombat(run, 'battle');
  const enemy = combat.enemies[0];
  enemy.burn = 5;
  const hpBefore = enemy.hp;
  endTurn(combat); // enemies act; burn ticks at start of enemy action
  check('burn deals damage', enemy.hp < hpBefore || !enemy.alive, `hp ${hpBefore} -> ${enemy.hp}`);
}
// Chill reduces enemy attack damage.
{
  const run = createRun(7);
  run.floor = 1;
  const combat = createCombat(run, 'battle');
  const enemy = combat.enemies[0];
  enemy.intent = { kind: 'attack', dmg: 10 };
  enemy.str = 0;
  const plain = enemyAttackDamage(combat, enemy, 10);
  enemy.chill = 3;
  const chilled = enemyAttackDamage(combat, enemy, 10);
  check('chill reduces attack', chilled < plain, `${plain} -> ${chilled}`);
}
// Vulnerable target takes more damage.
{
  const run = createRun(7);
  run.floor = 1;
  const combat = createCombat(run, 'battle');
  const enemy = combat.enemies[0];
  enemy.vuln = 2;
  enemy.block = 0;
  const hpBefore = enemy.hp;
  const card = makeCard('ink-slash');
  combat.hand = [card];
  combat.player.energy = 3;
  const res = playCard(combat, card.uid, 0);
  check('vuln amplifies damage', res.ok && enemy.hp <= hpBefore - 9, `hp ${hpBefore} -> ${enemy.hp}`);
}
// Weak player deals less.
{
  const run = createRun(7);
  run.floor = 1;
  const combat = createCombat(run, 'battle');
  combat.player.weak = 1;
  const weak = playerAttackDamage(combat, 8);
  combat.player.weak = 0;
  const plain = playerAttackDamage(combat, 8);
  check('weak reduces player damage', weak < plain, `${plain} -> ${weak}`);
}
// Block absorbs damage.
{
  const run = createRun(7);
  run.floor = 1;
  const combat = createCombat(run, 'battle');
  combat.player.block = 10;
  const hpBefore = combat.player.hp;
  combat.enemies[0].intent = { kind: 'attack', dmg: 6 };
  combat.enemies[0].str = 0;
  combat.enemies[0].chill = 0;
  combat.enemies[0].weak = 0;
  // Force the enemy to act now via endTurn, with a hand that cannot kill.
  combat.hand = [];
  endTurn(combat);
  check('block absorbs hit', combat.player.hp === hpBefore || combat.phase === 'won', `hp ${hpBefore} -> ${combat.player.hp}`);
}
// Echo Chamber replays the first attack.
{
  const run = createRun(7);
  run.floor = 1;
  const combat = createCombat(run, 'battle');
  const enemy = combat.enemies[0];
  enemy.block = 0;
  enemy.vuln = 0;
  combat.player.powers.echoChamber = 1;
  combat.player.energy = 3;
  const hpBefore = enemy.hp;
  combat.hand = [makeCard('ink-slash')];
  const res = playCard(combat, combat.hand[0].uid, 0);
  check('echo chamber doubles attack', res.ok && enemy.hp <= hpBefore - 12, `hp ${hpBefore} -> ${enemy.hp}`);
}
// Fan the Flames deals bonus equal to Burn.
{
  const run = createRun(7);
  run.floor = 1;
  const combat = createCombat(run, 'battle');
  const enemy = combat.enemies[0];
  enemy.block = 0;
  enemy.vuln = 0;
  enemy.burn = 6;
  combat.player.energy = 3;
  const hpBefore = enemy.hp;
  combat.hand = [makeCard('fan-flames')];
  const res = playCard(combat, combat.hand[0].uid, 0);
  check('fan the flames adds burn damage', res.ok && enemy.hp <= hpBefore - 11, `hp ${hpBefore} -> ${enemy.hp}`);
}
// Boss summons at half HP.
{
  const run = createRun(7);
  run.floor = 11;
  const combat = createCombat(run, 'boss');
  const boss = combat.enemies[0];
  boss.hp = Math.floor(boss.maxHp / 2);
  boss.intent = { kind: 'summon' };
  const before = combat.enemies.length;
  combat.hand = [];
  endTurn(combat);
  check('boss summons 1 blot', combat.enemies.length === before + 1, `enemies ${before} -> ${combat.enemies.length}`);
}

// ---- 5. Rewards, relics, events, rest, shop ----------------------------------
console.log('rewards/events:');
{
  const run = createRun(7);
  const ids = randomRewardCards(run.rng, 3);
  check('reward cards: 3 unique', ids.length === 3 && new Set(ids).size === 3, ids.join(','));
  const relic = randomRelic(run.rng, []);
  check('random relic exists', !!relic && !!RELICS[relic], relic);
  const none = randomRelic(run.rng, Object.keys(RELICS));
  check('all owned -> no relic', none === null);
}
for (const [id, ev] of Object.entries(EVENTS)) {
  const run = createRun(9);
  run.hp = 50;
  run.gold = 100;
  const choices = ev.choices(run);
  check(`event ${id}: has choices`, choices.length >= 2);
  const usable = choices.find((c) => c.can());
  check(`event ${id}: a choice is usable`, !!usable);
  const before = { hp: run.hp, gold: run.gold, deck: run.deck.length };
  const result = usable.apply();
  check(`event ${id}: choice applies + returns text`, typeof result === 'string' && result.length > 0, result);
  void before;
}
{
  const run = createRun(7);
  run.hp = 40;
  const healed = heal(run, 21);
  check('heal caps at max HP', run.hp === 61 && healed === 21, `hp ${run.hp} healed ${healed}`);
  const healed2 = heal(run, 100);
  check('heal never exceeds max', run.hp === 70 && healed2 === 9, `hp ${run.hp}`);
}
{
  // Elite encounter is one elite; boss is the Arch-Eraser.
  const run = createRun(7);
  const elite = makeEncounter('elite', run.rng, 4);
  check('elite encounter: 1 elite', elite.length === 1 && elite[0].kind === 'elite');
  const boss = makeEncounter('boss', run.rng, 11);
  check('boss encounter: arch-eraser', boss.length === 1 && boss[0].id === 'arch-eraser');
  const e = makeEnemy('ink-blot', run.rng, 1);
  check('enemy has an intent', !!e.intent && typeof e.intent.kind === 'string', e.intent?.kind);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
