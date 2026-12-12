// events.js — the 4 tower events. Each offers at least two choices;
// every choice states its cost and its reward up front, and applies
// immediately. `choices(run)` returns [{ label, sub, can(), apply() }].

import { CARDS, makeCard, randomRewardCards } from './cards.js';
import { randomRelic, RELICS } from './relics.js';

function removeRandomCard(run) {
  if (run.deck.length <= 1) return null;
  const idx = run.rng.int(0, run.deck.length - 1);
  return run.deck.splice(idx, 1)[0];
}

export const EVENTS = {
  'ink-merchant': {
    name: 'The Ink Merchant',
    art: 'A peddler with a cart of bottled inks, all of them still wet.',
    choices(run) {
      const relic = randomRelic(run.rng, run.relics);
      return [
        {
          label: 'Buy a relic — 75 gold',
          sub: relic ? RELICS[relic].name : 'None left to buy',
          can: () => run.gold >= 75 && !!relic,
          apply() {
            run.gold -= 75;
            run.relics.push(relic);
            return `You buy the ${RELICS[relic].name}. ${RELICS[relic].text}`;
          },
        },
        {
          label: 'Sell a card — gain 30 gold',
          sub: 'A random card leaves your deck',
          can: () => run.deck.length > 8,
          apply() {
            const card = removeRandomCard(run);
            run.gold += 30;
            return `You sell ${CARDS[card.id].name} for 30 gold.`;
          },
        },
        {
          label: 'Walk on',
          sub: 'Keep your gold and your cards',
          can: () => true,
          apply() { return 'You leave the merchant to his inks.'; },
        },
      ];
    },
  },
  'torn-page': {
    name: 'A Torn Page',
    art: 'A page torn from the tower itself, still warm, still writing.',
    choices(run) {
      return [
        {
          label: 'Read it — gain 20 gold',
          sub: 'The page pays for its own rescue',
          can: () => true,
          apply() {
            run.gold += 20;
            return 'The page thanks you with 20 gold.';
          },
        },
        {
          label: 'Bleed on it — lose 6 HP, gain a card',
          sub: 'Ink answers ink',
          can: () => run.hp > 6,
          apply() {
            run.hp -= 6;
            const id = randomRewardCards(run.rng, 1)[0];
            run.deck.push(makeCard(id));
            return `Your blood wakes the page. You gain ${CARDS[id].name}.`;
          },
        },
        {
          label: 'Sell it — lose 10 HP, gain 40 gold',
          sub: 'A collector pays well for tower pages',
          can: () => run.hp > 10,
          apply() {
            run.hp -= 10;
            run.gold += 40;
            return 'You sell the page for 40 gold. It hurts to watch it go.';
          },
        },
      ];
    },
  },
  'quiet-librarian': {
    name: 'The Quiet Librarian',
    art: 'She has shelved every story but her own.',
    choices(run) {
      return [
        {
          label: 'Ask her to mend a card',
          sub: 'Upgrade a random card, free',
          can: () => run.deck.length > 0,
          apply() {
            const idx = run.rng.int(0, run.deck.length - 1);
            const card = run.deck[idx];
            if (card.upgraded) return 'She shakes her head: that card is already mended.';
            run.deck[idx] = { ...card, upgraded: true };
            return `She mends your ${CARDS[card.id].name}. It is upgraded.`;
          },
        },
        {
          label: 'Rest in the quiet — heal 10 HP',
          sub: 'The shelves hum softly',
          can: () => run.hp < run.maxHp,
          apply() {
            const healed = Math.min(10, run.maxHp - run.hp);
            run.hp += healed;
            return `You rest among the shelves and heal ${healed} HP.`;
          },
        },
        {
          label: 'Take her spare ink — gain 15 gold',
          sub: 'She pretends not to notice',
          can: () => true,
          apply() {
            run.gold += 15;
            return 'You pocket 15 gold of spare ink.';
          },
        },
      ];
    },
  },
  'smudged-mirror': {
    name: 'A Smudged Mirror',
    art: 'Your reflection is holding a different quill.',
    choices(run) {
      const relic = randomRelic(run.rng, run.relics);
      return [
        {
          label: 'Trade reflections — lose 8 HP, gain a relic',
          sub: relic ? RELICS[relic].name : 'No relic left to trade for',
          can: () => run.hp > 8 && !!relic,
          apply() {
            run.hp -= 8;
            run.relics.push(relic);
            return `The mirror keeps your blood and gives you the ${RELICS[relic].name}.`;
          },
        },
        {
          label: 'Shatter it — lose a card, gain 50 gold',
          sub: 'Seven years of luck, sold at once',
          can: () => run.deck.length > 8,
          apply() {
            const card = removeRandomCard(run);
            run.gold += 50;
            return `You shatter the mirror and sell the shards — and your ${CARDS[card.id].name} — for 50 gold.`;
          },
        },
        {
          label: 'Walk away',
          sub: 'Some reflections are best left alone',
          can: () => true,
          apply() { return 'You leave the mirror smudged and unanswered.'; },
        },
      ];
    },
  },
};
