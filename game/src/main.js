// main.js — the game state machine: title -> map -> room -> combat /
// event / rest / shop -> reward -> map ... -> victory / defeat.
// Owns clicks and keys, drives the render loop, and exposes the live
// game on window.__game so playtests can drive it for real.

import { createRun, enterNode, availableNodes, findNode, heal, hasRelic } from './run.js';
import { createCombat, playCard, endTurn } from './combat.js';
import { cardStats, makeCard, randomRewardCards, cardPrice, CARDS } from './cards.js';
import { randomRelic, RELICS } from './relics.js';
import { EVENTS } from './events.js';
import { render, W, H } from './render.js';
import { attachInput, hitAt } from './input.js';
import { sfx, unlockAudio, toggleMute, isMuted } from './audio.js';
import { buildShotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : ((Math.random() * 900000) | 0) + 1;

const game = {
  screen: 'title',
  seed,
  run: null,
  combat: null,
  event: null,
  eventResult: null,
  reward: null,
  shop: null,
  shopResult: null,
  restResult: null,
  selectedCard: null,
  overlay: null,
  overlayCards: null,
  overlayTitle: null,
  availableIds: [],
  hover: null,
  muted: false,
  ui: { buttons: [], cards: [], enemies: [], nodes: [], choices: [] },
};
window.__game = game;

function newRun() {
  const run = createRun(game.seed);
  game.run = run;
  game.combat = null;
  game.reward = null;
  game.selectedCard = null;
  game.overlay = null;
  goMap();
  sfx.play();
}

function goMap() {
  game.screen = 'map';
  game.availableIds = availableNodes(game.run);
  game.selectedCard = null;
}

function startCombat(nodeType) {
  game.combat = createCombat(game.run, nodeType);
  game.screen = 'combat';
  game.selectedCard = null;
}

function openReward() {
  const combat = game.combat;
  game.reward = {
    gold: combat.goldReward,
    relic: combat.relicReward,
    cards: combat.rewardCards,
    boss: combat.type === 'boss',
  };
  game.screen = 'reward';
  if (combat.type === 'boss') sfx.victory();
  else sfx.coin();
}

function enterRoom(node) {
  enterNode(game.run, node.id);
  game.eventResult = null;
  game.restResult = null;
  game.shopResult = null;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(node.type);
  } else if (node.type === 'event') {
    const pool = Object.keys(EVENTS).filter((e) => !game.run.seenEvents.includes(e));
    const eventId = pool.length ? game.run.rng.pick(pool) : game.run.rng.pick(Object.keys(EVENTS));
    game.run.seenEvents.push(eventId);
    const def = EVENTS[eventId];
    game.event = { id: eventId, name: def.name, art: def.art, choices: def.choices(game.run) };
    game.screen = 'event';
  } else if (node.type === 'rest') {
    game.screen = 'rest';
  } else if (node.type === 'shop') {
    buildShop();
    game.screen = 'shop';
  }
}

function buildShop() {
  const run = game.run;
  const cardIds = randomRewardCards(run.rng, 2);
  const cards = cardIds.map((id) => ({ card: makeCard(id), price: cardPrice(id, run.rng), sold: false }));
  const relicId = randomRelic(run.rng, run.relics);
  game.shop = {
    cards,
    relic: relicId,
    relicName: relicId ? RELICS[relicId].name : 'No relic left',
    relicText: relicId ? RELICS[relicId].text : 'You own every relic in the tower.',
    relicSold: !relicId,
  };
}

function tryPlayCard(uid, targetIdx) {
  const combat = game.combat;
  const res = playCard(combat, uid, targetIdx);
  if (res.ok) {
    sfx.play();
    game.selectedCard = null;
    const target = combat.enemies[targetIdx];
    if (target) target.flash = 1;
    if (combat.phase === 'won') openReward();
    else if (combat.phase === 'lost') game.screen = 'defeat';
  } else {
    sfx.block();
    game.logHint = res.reason;
  }
  return res;
}

function doEndTurn() {
  const combat = game.combat;
  if (!combat || combat.phase !== 'player' || game.screen !== 'combat') return;
  game.selectedCard = null;
  endTurn(combat);
  sfx.hit();
  if (combat.phase === 'lost') game.screen = 'defeat';
  else if (combat.phase === 'won') openReward();
}

function onClick(x, y) {
  unlockAudio();
  const ui = game.ui;
  // Overlay first: a click on a card in remove-mode removes it.
  if (game.overlay === 'remove' && ui.overlayCards) {
    const hit = hitAt(ui.overlayCards, x, y);
    if (hit) {
      const idx = game.run.deck.findIndex((c) => c.uid === hit.uid);
      if (idx !== -1) {
        const removed = game.run.deck.splice(idx, 1)[0];
        game.run.gold -= 75;
        game.shopResult = `Removed ${CARDS[removed.id].name} from your deck.`;
        game.overlay = null;
        sfx.coin();
      }
      return;
    }
  }
  if (game.overlay) {
    // Any click outside the deck grid closes the overlay.
    if (!hitAt(ui.overlayCards || [], x, y)) game.overlay = null;
    return;
  }
  // Buttons.
  const btn = hitAt(ui.buttons || [], x, y);
  if (btn && !btn.disabled) {
    handleButton(btn.id);
    return;
  }
  if (btn && btn.disabled) return;
  // Map nodes (only clickable on the map screen itself).
  if (game.screen === 'map') {
    const node = hitAt(ui.nodes || [], x, y);
    if (node) {
      const def = findNode(game.run, node.id);
      if (def) {
        game.overlay = null;
        enterRoom(def);
        sfx.click();
      }
      return;
    }
  }
  // Combat: cards and enemies.
  if (game.screen === 'combat' && game.combat) {
    const enemy = hitAt(ui.enemies || [], x, y);
    if (enemy && game.selectedCard) {
      tryPlayCard(game.selectedCard, enemy.index);
      return;
    }
    const card = hitAt(ui.cards || [], x, y);
    if (card) {
      const instance = game.combat.player.hand.find((c) => c.uid === card.uid);
      if (!instance) return;
      const stats = cardStats(instance);
      if (stats.def.target === 'enemy') {
        game.selectedCard = game.selectedCard === card.uid ? null : card.uid;
        sfx.click();
      } else {
        tryPlayCard(card.uid, null);
      }
      return;
    }
    return;
  }
  // Reward cards.
  if (game.screen === 'reward' && game.reward) {
    const card = hitAt(ui.cards || [], x, y);
    if (card) {
      const picked = game.reward.cards.find((c) => c.uid === card.uid);
      if (picked) {
        game.run.deck.push({ ...picked });
        sfx.coin();
        game.reward.cards = game.reward.cards.filter((c) => c.uid !== card.uid);
        if (game.reward.boss) game.screen = 'victory';
        else goMap();
      }
      return;
    }
    return;
  }
  // Shop cards.
  if (game.screen === 'shop' && game.shop) {
    const card = hitAt(ui.cards || [], x, y);
    if (card && card.shopIndex !== undefined) {
      const item = game.shop.cards[card.shopIndex];
      if (item && !item.sold && game.run.gold >= item.price) {
        game.run.gold -= item.price;
        game.run.deck.push({ ...item.card });
        item.sold = true;
        game.shopResult = `Bought ${CARDS[item.card.id].name}.`;
        sfx.coin();
      } else if (item && !item.sold) {
        game.shopResult = 'Not enough gold.';
      }
      return;
    }
  }
}

function handleButton(id) {
  const run = game.run;
  switch (id) {
    case 'new-run':
      game.seed = ((Math.random() * 900000) | 0) + 1;
      newRun();
      break;
    case 'again':
      game.seed = ((Math.random() * 900000) | 0) + 1;
      game.screen = 'title';
      game.run = null;
      game.combat = null;
      break;
    case 'mute':
      game.muted = toggleMute();
      break;
    case 'end-turn':
      doEndTurn();
      break;
    case 'pile-draw':
      game.overlay = 'deck';
      game.overlayTitle = 'DRAW PILE';
      game.overlayCards = game.combat.player.drawPile;
      break;
    case 'pile-discard':
      game.overlay = 'deck';
      game.overlayTitle = 'DISCARD PILE';
      game.overlayCards = game.combat.player.discardPile;
      break;
    case 'reward-skip':
      if (game.reward.boss) game.screen = 'victory';
      else goMap();
      break;
    case 'reward-continue':
      if (game.reward.boss) game.screen = 'victory';
      else goMap();
      break;
    case 'event-continue':
      goMap();
      break;
    case 'rest-heal': {
      const healed = heal(run, Math.floor(run.maxHp * 0.3));
      game.restResult = `You rest and heal ${healed} HP.`;
      sfx.heal();
      break;
    }
    case 'rest-upgrade': {
      const idx = run.rng.int(0, run.deck.length - 1);
      const card = run.deck[idx];
      if (card.upgraded) {
        game.restResult = 'The card you picked is already upgraded.';
      } else {
        run.deck[idx] = { ...card, upgraded: true };
        game.restResult = `Your ${CARDS[card.id].name} is upgraded.`;
      }
      sfx.heal();
      break;
    }
    case 'rest-continue':
      goMap();
      break;
    case 'shop-relic': {
      const shop = game.shop;
      if (shop.relic && !shop.relicSold && run.gold >= 150) {
        run.gold -= 150;
        run.relics.push(shop.relic);
        shop.relicSold = true;
        game.shopResult = `Bought ${shop.relicName}.`;
        sfx.coin();
      } else if (shop.relic && !shop.relicSold) {
        game.shopResult = 'Not enough gold.';
      }
      break;
    }
    case 'shop-remove':
      if (run.gold >= 75 && run.deck.length > 7) {
        game.overlay = 'remove';
        game.overlayTitle = 'CHOOSE A CARD TO REMOVE (75 gold)';
        game.overlayCards = run.deck;
      }
      break;
    case 'shop-leave':
      goMap();
      break;
    default:
      if (id.startsWith('event-')) {
        const idx = Number(id.slice('event-'.length));
        const choice = game.event.choices[idx];
        if (choice && choice.can()) {
          game.eventResult = choice.apply();
          sfx.coin();
        }
      }
      break;
  }
}

attachInput(canvas, game, {
  click: onClick,
  endTurn: doEndTurn,
  escape() {
    game.overlay = null;
    game.selectedCard = null;
  },
  toggleDeck() {
    if (game.run && (game.screen === 'combat' || game.screen === 'map')) {
      if (game.overlay === 'deck') game.overlay = null;
      else {
        game.overlay = 'deck';
        game.overlayTitle = 'YOUR DECK';
        game.overlayCards = game.run.deck;
      }
    }
  },
  toggleMap() {
    if (game.run && game.screen === 'combat') {
      game.overlay = game.overlay === 'map' ? null : 'map';
      game.availableIds = availableNodes(game.run);
    }
  },
  playHandIndex(i) {
    if (game.screen !== 'combat' || !game.combat) return;
    const card = game.combat.player.hand[i];
    if (!card) return;
    const stats = cardStats(card);
    if (stats.def.target === 'enemy') {
      game.selectedCard = card.uid;
    } else {
      tryPlayCard(card.uid, null);
    }
  },
});

// ---- boot -------------------------------------------------------------------
if (shotMode) {
  const state = buildShotState(shotMode, seed);
  Object.assign(game, state);
  game.seed = seed;
} else {
  game.run = null;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.combat) {
    for (const f of game.combat.floaters) f.t += dt;
    game.combat.floaters = game.combat.floaters.filter((f) => f.t < 1.2);
    for (const e of game.combat.enemies) {
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 3);
    }
  }
  render(ctx, game);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
