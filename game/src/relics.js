// relics.js — the 8 relics. Each one bends a rule a little: a free
// Chill, a little Block, extra gold, a deeper draw. Relics drop from
// elites and the boss, and one is for sale in the shop.

export const RELICS = {
  'ember-seal': {
    name: 'Ember Seal',
    text: 'Your first Attack each combat applies +3 Burn.',
  },
  'cold-inkstone': {
    name: 'Cold Inkstone',
    text: 'Enemies start each combat Chilled 2.',
  },
  'lucky-quill': {
    name: 'Lucky Quill',
    text: 'Gain 12 extra gold after every battle.',
  },
  'brass-bookmark': {
    name: 'Brass Bookmark',
    text: 'Heal 4 HP after every battle.',
  },
  'inkwell-plenty': {
    name: 'Inkwell of Plenty',
    text: 'Start the first turn of each combat with +1 Energy.',
  },
  whetstone: {
    name: 'Whetstone',
    text: 'Your first Attack each turn deals +2 damage.',
  },
  'pocket-atlas': {
    name: 'Pocket Atlas',
    text: 'Draw 1 extra card on the first turn of each combat.',
  },
  'candle-focus': {
    name: 'Candle of Focus',
    text: 'Start each combat with 4 Block.',
  },
};

export function randomRelic(rng, owned) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id));
  if (pool.length === 0) return null;
  return rng.pick(pool);
}

export function hasRelic(run, id) {
  return run.relics.includes(id);
}

// Apply start-of-combat relic effects. Called once per combat, before
// the first draw, so Chill/Block/Energy are visible from turn one.
export function applyCombatStartRelics(run, combat) {
  const relics = run.relics;
  if (relics.includes('cold-inkstone')) {
    for (const e of combat.enemies) e.chill += 2;
  }
  if (relics.includes('candle-focus')) combat.player.block += 4;
  if (relics.includes('inkwell-plenty')) combat.player.energy += 1;
  if (relics.includes('pocket-atlas')) combat.player.firstTurnDrawBonus = 1;
  if (relics.includes('ember-seal')) combat.player.emberSealReady = true;
  if (relics.includes('whetstone')) combat.player.whetstoneReady = true;
}

// Apply end-of-battle relic effects after a win.
export function applyBattleEndRelics(run, combat) {
  if (run.relics.includes('lucky-quill')) {
    run.gold += 12;
    combat.log.push('Lucky Quill: +12 gold.');
  }
  if (run.relics.includes('brass-bookmark')) {
    const healed = Math.min(4, run.maxHp - run.hp);
    if (healed > 0) {
      run.hp += healed;
      combat.log.push(`Brass Bookmark: healed ${healed} HP.`);
    }
  }
}
