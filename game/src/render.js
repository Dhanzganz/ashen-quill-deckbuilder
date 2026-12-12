// render.js — every pixel of Ashen Quill, drawn on one 1280x720 canvas.
// Flat original art, all shapes in code, no external assets. The renderer
// also records every clickable rect into `game.ui`, so input.js can
// hit-test clicks without knowing the layout.

import { cardStats } from './cards.js';
import { RELICS } from './relics.js';

export const W = 1280;
export const H = 720;

const INK = '#2a2438';
const PAPER = '#f2e8d5';
const PAPER2 = '#e6d5b3';
const TEAL = '#2e7d6b';
const EMBER = '#c65a2e';
const GOLD = '#b98a1d';
const PURPLE = '#6a4a8a';
const RED = '#a83a3a';
const MUTED = '#7a6f5d';

const TYPE_COLOR = { attack: RED, skill: TEAL, power: PURPLE };

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function fitText(ctx, text, maxWidth, startSize) {
  let size = startSize;
  ctx.font = `bold ${size}px Georgia, serif`;
  while (size > 10 && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = `bold ${size}px Georgia, serif`;
  }
  return size;
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function bg(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f5ecd7');
  g.addColorStop(1, '#e2cf9f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Faint tower silhouette on the left edge.
  ctx.fillStyle = 'rgba(42,36,56,0.05)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, 220);
  ctx.lineTo(60, 180);
  ctx.lineTo(60, H);
  ctx.closePath();
  ctx.fill();
}

function button(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const hovered = ui.hover && ui.hover.x >= x && ui.hover.x <= x + w && ui.hover.y >= y && ui.hover.y <= y + h;
  ctx.fillStyle = opts.disabled ? '#b8ab90' : hovered ? '#3d6b5e' : (opts.color || TEAL);
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitText(ctx, label, w - 20, opts.fontSize || 20);
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ui.buttons.push({ id, x, y, w, h, disabled: !!opts.disabled });
}

function hpBar(ctx, x, y, w, h, hp, maxHp, color = RED) {
  ctx.fillStyle = '#3a3348';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x + 2, y + 2, (w - 4) * frac, h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${hp} / ${maxHp}`, x + w / 2, y + h / 2 + 1);
}

function statusBadges(ctx, x, y, statuses) {
  // statuses: [{label, n, color}]
  let cx = x;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const s of statuses) {
    if (!s.n) continue;
    const label = `${s.label} ${s.n}`;
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = s.color;
    rr(ctx, cx, y, w, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, cx + w / 2, y + 11);
    cx += w + 4;
  }
  return cx;
}

export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const stats = cardStats(card);
  const def = stats.def;
  const color = TYPE_COLOR[def.type] || TEAL;
  const hovered = opts.hover && opts.hover.x >= x && opts.hover.x <= x + w && opts.hover.y >= y && opts.hover.y <= y + h;
  const lift = opts.selected ? -18 : hovered ? -8 : 0;
  y += lift;
  ctx.save();
  ctx.shadowColor = 'rgba(42,36,56,0.35)';
  ctx.shadowBlur = opts.selected || hovered ? 14 : 6;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fdf6e3';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = opts.selected ? EMBER : INK;
  ctx.lineWidth = opts.selected ? 4 : 2;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();
  // Type band.
  ctx.fillStyle = color;
  rr(ctx, x + 2, y + 2, w - 4, 26, 10);
  ctx.fill();
  ctx.fillRect(x + 2, y + 20, w - 4, 8);
  // Name.
  ctx.fillStyle = '#fff8ea';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  fitText(ctx, def.name, w - 44, 15);
  ctx.fillText(def.name, x + 34, y + 16);
  // Cost orb.
  ctx.fillStyle = '#2a2438';
  ctx.beginPath();
  ctx.arc(x + 18, y + 16, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(stats.cost), x + 18, y + 17);
  // Art medallion: a simple emblem per card type.
  const cx = x + w / 2;
  const cy = y + 78;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  const glyph = def.type === 'attack' ? '✦' : def.type === 'skill' ? '◆' : '▲';
  ctx.fillText(glyph, cx, cy + 2);
  // Upgraded star.
  if (card.upgraded) {
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('★', x + w - 8, y + 52);
  }
  // Text.
  ctx.fillStyle = INK;
  ctx.font = '14px Georgia, serif';
  ctx.textAlign = 'center';
  const lines = wrapText(ctx, def.text, w - 20);
  let ty = y + 128;
  for (const line of lines.slice(0, 4)) {
    ctx.fillText(line, cx, ty);
    ty += 17;
  }
  // Rarity + type footer.
  ctx.fillStyle = MUTED;
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${def.type.toUpperCase()} · ${def.rarity.toUpperCase()}`, cx, y + h - 10);
  return { x, y, w, h, lift };
}

function topBar(ctx, game) {
  const run = game.run;
  const inCombat = game.screen === 'combat' && game.combat;
  const hp = inCombat ? game.combat.player.hp : run.hp;
  const maxHp = inCombat ? game.combat.player.maxHp : run.maxHp;
  ctx.fillStyle = 'rgba(42,36,56,0.92)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('INKA · THE LAST SCRIBE', 16, 24);
  // HP.
  hpBar(ctx, 240, 13, 170, 20, hp, maxHp);
  // Gold.
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(440, 23, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2438';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('$', 440, 24);
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(run.gold), 456, 24);
  // Floor.
  ctx.fillText(`FLOOR ${Math.max(1, run.floor)} / 11`, 540, 24);
  // Relics.
  let rx = 680;
  ctx.font = 'bold 12px Georgia, serif';
  for (const id of run.relics) {
    const relic = RELICS[id];
    ctx.fillStyle = '#c9a227';
    rr(ctx, rx, 12, 22, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#2a2438';
    ctx.textAlign = 'center';
    ctx.fillText(relic.name[0], rx + 11, 24);
    rx += 28;
  }
  // Deck count + mute hint.
  ctx.fillStyle = '#fff8ea';
  ctx.textAlign = 'right';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`Deck ${run.deck.length}  ·  D deck  ·  M map`, W - 16, 24);
}

function drawEnemy(ctx, game, enemy, x, y, w, h) {
  const ui = game.ui;
  const flash = enemy.flash > 0;
  // Shadow + body.
  ctx.fillStyle = 'rgba(42,36,56,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h - 6, w / 2, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : enemy.color;
  rr(ctx, x, y + 30, w, h - 50, 26);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  rr(ctx, x, y + 30, w, h - 50, 26);
  ctx.stroke();
  // Eyes.
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath();
  ctx.arc(x + w / 2 - 22, y + 78, 12, 0, Math.PI * 2);
  ctx.arc(x + w / 2 + 22, y + 78, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + w / 2 - 20, y + 80, 5, 0, Math.PI * 2);
  ctx.arc(x + w / 2 + 20, y + 80, 5, 0, Math.PI * 2);
  ctx.fill();
  // Boss crown.
  if (enemy.id === 'arch-eraser') {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 34, y + 34);
    ctx.lineTo(x + w / 2 - 20, y + 8);
    ctx.lineTo(x + w / 2, y + 28);
    ctx.lineTo(x + w / 2 + 20, y + 8);
    ctx.lineTo(x + w / 2 + 34, y + 34);
    ctx.closePath();
    ctx.fill();
  }
  // Name above the intent chip.
  ctx.fillStyle = INK;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(enemy.name, x + w / 2, y - 26);
  // Intent chip.
  const intent = enemy.intent;
  let intentText = '';
  if (intent) {
    if (intent.kind === 'attack') intentText = `ATK ${intent.dmg}`;
    else if (intent.kind === 'defend') intentText = `DEF ${intent.block}`;
    else if (intent.kind === 'buff') intentText = `STR +${intent.str}`;
    else if (intent.kind === 'debuff') intentText = intent.dmg ? `ATK ${intent.dmg} + CURSE` : 'CURSE';
    else if (intent.kind === 'summon') intentText = 'SUMMON';
  }
  ctx.font = 'bold 13px Georgia, serif';
  const iw = ctx.measureText(intentText).width + 20;
  ctx.fillStyle = intent && intent.kind === 'attack' ? RED : '#3d6b5e';
  rr(ctx, x + w / 2 - iw / 2, y - 12, iw, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(intentText, x + w / 2, y + 0);
  // HP bar.
  hpBar(ctx, x, y + h - 34, w, 18, enemy.hp, enemy.maxHp);
  // Block pips + statuses.
  let by = y + h - 8;
  if (enemy.block > 0) {
    ctx.fillStyle = '#4a7a9a';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`Block ${enemy.block}`, x + w / 2, by + 8);
    by += 16;
  }
  statusBadges(ctx, x, by + 4, [
    { label: 'BURN', n: enemy.burn, color: EMBER },
    { label: 'CHILL', n: enemy.chill, color: '#4a7a9a' },
    { label: 'VULN', n: enemy.vuln, color: '#8a4a6a' },
    { label: 'WEAK', n: enemy.weak, color: '#6a6a4a' },
  ]);
  ui.enemies.push({ id: enemy.id, x, y, w, h, index: game.combat.enemies.indexOf(enemy) });
}

function drawCombat(ctx, game) {
  const combat = game.combat;
  const p = combat.player;
  // Enemies row.
  const n = combat.enemies.length;
  const ew = 190;
  const totalW = n * ew + (n - 1) * 60;
  let ex = (W - totalW) / 2;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    drawEnemy(ctx, game, enemy, ex, 120, ew, 190);
    ex += ew + 60;
  }
  if (combat.enemies.every((e) => !e.alive)) {
    ctx.fillStyle = INK;
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('All enemies erased!', W / 2, 220);
  }
  // Player row: energy orb, hand, piles, End Turn.
  ctx.fillStyle = '#2a2438';
  ctx.beginPath();
  ctx.arc(72, 620, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${p.energy}`, 72, 622);
  ctx.fillStyle = INK;
  ctx.font = '13px Georgia, serif';
  ctx.fillText('ENERGY', 72, 668);
  // Player HP + block + statuses.
  hpBar(ctx, 130, 596, 180, 20, p.hp, p.maxHp);
  ctx.fillStyle = INK;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'left';
  let py = 632;
  if (p.block > 0) { ctx.fillText(`Block ${p.block}`, 130, py); py += 18; }
  statusBadges(ctx, 130, py, [
    { label: 'STR', n: p.str, color: EMBER },
    { label: 'WEAK', n: p.weak, color: '#6a6a4a' },
    { label: 'VULN', n: p.vuln, color: '#8a4a6a' },
  ]);
  ctx.fillStyle = MUTED;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Turn ${combat.turn}`, 130, 690);
  // Hand.
  const cw = 150;
  const ch = 196;
  const hand = p.hand;
  const handW = hand.length * (cw + 8) - 8;
  let hx = (W - handW) / 2 + 40;
  const hy = 470;
  game.ui.cards = [];
  for (const card of hand) {
    const rect = drawCard(ctx, card, hx, hy, cw, ch, {
      hover: game.hover,
      selected: game.selectedCard === card.uid,
    });
    game.ui.cards.push({ uid: card.uid, ...rect });
    hx += cw + 8;
  }
  // Piles.
  pileButton(ctx, game, 'draw', 1060, 600, `DRAW ${p.drawPile.length}`);
  pileButton(ctx, game, 'discard', 1060, 640, `DISCARD ${p.discardPile.length}`);
  // End Turn.
  button(ctx, game.ui, 'end-turn', 1150, 596, 110, 52, 'END TURN', { color: EMBER });
  // Selected card hint.
  if (game.selectedCard) {
    ctx.fillStyle = EMBER;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Choose a target — click an enemy', W / 2, 452);
  }
  // Floaters.
  drawFloaters(ctx, game);
  // Log.
  ctx.fillStyle = MUTED;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  const recent = combat.log.slice(-2);
  recent.forEach((line, i) => ctx.fillText(line, 16, 690 - (recent.length - 1 - i) * 15));
}

function pileButton(ctx, game, id, x, y, label) {
  ctx.fillStyle = '#3a3348';
  rr(ctx, x, y, 84, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 42, y + 16);
  game.ui.buttons.push({ id: `pile-${id}`, x, y, w: 84, h: 30 });
}

function drawFloaters(ctx, game) {
  const combat = game.combat;
  if (!combat) return;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of combat.floaters) {
    const rise = f.t * 40;
    let x = W / 2;
    let y = 300 - rise;
    if (f.target === 'player') { x = 220; y = 580 - rise; }
    else {
      const e = combat.enemies.find((en) => en.id === f.target);
      if (e) {
        const idx = combat.enemies.indexOf(e);
        const n = combat.enemies.length;
        const ew = 190;
        const totalW = n * ew + (n - 1) * 60;
        x = (W - totalW) / 2 + idx * (ew + 60) + ew / 2;
        y = 200 - rise;
      }
    }
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
    ctx.fillStyle = f.kind === 'damage' ? RED : f.kind === 'burn' ? EMBER : TEAL;
    ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
}

function drawMap(ctx, game) {
  const run = game.run;
  ctx.fillStyle = INK;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('THE TOWER OF UNWRITTEN PAGES', W / 2, 84);
  ctx.fillStyle = MUTED;
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Choose your next room — the road ahead is always visible.', W / 2, 112);
  const avail = new Set(game.availableIds || []);
  // Links.
  ctx.strokeStyle = 'rgba(42,36,56,0.35)';
  ctx.lineWidth = 2;
  for (const row of run.map) {
    for (const node of row) {
      for (const nextId of node.next) {
        const target = run.map.flat().find((n) => n.id === nextId);
        if (!target) continue;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y + 16);
        ctx.lineTo(target.x, target.y - 16);
        ctx.stroke();
      }
    }
  }
  // Nodes.
  game.ui.nodes = [];
  const icons = { battle: '⚔', elite: '♛', event: '?', rest: '▲', shop: '$', boss: '♛' };
  const colors = { battle: RED, elite: PURPLE, event: GOLD, rest: TEAL, shop: GOLD, boss: INK };
  for (const row of run.map) {
    for (const node of row) {
      const isAvail = avail.has(node.id);
      const isCurrent = run.currentNodeId === node.id;
      const visited = node.floor <= run.floor && !isAvail;
      ctx.fillStyle = colors[node.type];
      ctx.globalAlpha = visited ? 0.45 : 1;
      ctx.beginPath();
      ctx.arc(node.x, node.y, isAvail ? 22 : 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = isAvail ? EMBER : INK;
      ctx.lineWidth = isAvail ? 4 : 2;
      ctx.beginPath();
      ctx.arc(node.x, node.y, isAvail ? 22 : 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff8ea';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(icons[node.type] || '?', node.x, node.y + 1);
      if (isCurrent) {
        ctx.fillStyle = EMBER;
        ctx.font = 'bold 12px Georgia, serif';
        ctx.fillText('YOU', node.x, node.y + 34);
      }
      if (isAvail) {
        game.ui.nodes.push({ id: node.id, x: node.x - 24, y: node.y - 24, w: 48, h: 48, available: true });
      }
    }
  }
  // Legend.
  ctx.fillStyle = MUTED;
  ctx.font = '14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚔ battle    ♛ elite / boss    ? event    ▲ rest    $ shop', W / 2, 692);
}

function drawReward(ctx, game) {
  const reward = game.reward;
  ctx.fillStyle = INK;
  ctx.font = 'bold 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VICTORY', W / 2, 96);
  ctx.fillStyle = MUTED;
  ctx.font = '17px Georgia, serif';
  ctx.fillText(`+${reward.gold} gold${reward.relic ? `  ·  Relic found: ${RELICS[reward.relic].name}` : ''}`, W / 2, 128);
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Choose a card — or skip', W / 2, 168);
  const cw = 170;
  const ch = 224;
  const totalW = 3 * cw + 2 * 30;
  let x = (W - totalW) / 2;
  game.ui.cards = [];
  for (const card of reward.cards) {
    const rect = drawCard(ctx, card, x, 220, cw, ch, { hover: game.hover });
    game.ui.cards.push({ uid: card.uid, ...rect });
    x += cw + 30;
  }
  button(ctx, game.ui, 'reward-skip', W / 2 - 90, 500, 180, 48, 'SKIP', { color: MUTED });
  button(ctx, game.ui, 'reward-continue', W / 2 - 90, 560, 180, 48, 'CONTINUE', {});
}

function drawEvent(ctx, game) {
  const ev = game.event;
  ctx.fillStyle = INK;
  ctx.font = 'bold 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ev.name, W / 2, 100);
  ctx.fillStyle = MUTED;
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText(ev.art, W / 2, 136);
  let y = 220;
  game.ui.choices = [];
  for (const choice of ev.choices) {
    const can = choice.can();
    button(ctx, game.ui, `event-${ev.choices.indexOf(choice)}`, 340, y, 600, 56, choice.label, { disabled: !can });
    ctx.fillStyle = MUTED;
    ctx.font = '14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(choice.sub, W / 2, y + 76);
    game.ui.choices.push({ index: ev.choices.indexOf(choice), y });
    y += 104;
  }
  if (game.eventResult) {
    ctx.fillStyle = TEAL;
    ctx.font = 'italic 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.eventResult, W / 2, y + 10);
    button(ctx, game.ui, 'event-continue', W / 2 - 90, y + 40, 180, 48, 'CONTINUE', {});
  }
}

function drawRest(ctx, game) {
  ctx.fillStyle = INK;
  ctx.font = 'bold 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('REST SITE', W / 2, 110);
  ctx.fillStyle = MUTED;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('A quiet landing. The tower lets you breathe — once.', W / 2, 146);
  const healAmt = Math.floor(game.run.maxHp * 0.3);
  button(ctx, game.ui, 'rest-heal', W / 2 - 260, 260, 520, 60, `Heal ${healAmt} HP`, {});
  button(ctx, game.ui, 'rest-upgrade', W / 2 - 260, 340, 520, 60, 'Upgrade a random card', {});
  if (game.restResult) {
    ctx.fillStyle = TEAL;
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillText(game.restResult, W / 2, 450);
    button(ctx, game.ui, 'rest-continue', W / 2 - 90, 490, 180, 48, 'CONTINUE', {});
  }
}

function drawShop(ctx, game) {
  const shop = game.shop;
  ctx.fillStyle = INK;
  ctx.font = 'bold 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('INK SHOP', W / 2, 96);
  ctx.fillStyle = MUTED;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`Your gold: ${game.run.gold}`, W / 2, 128);
  const cw = 170;
  const ch = 224;
  let x = 240;
  game.ui.cards = [];
  game.ui.shopCards = [];
  for (const item of shop.cards) {
    const rect = drawCard(ctx, item.card, x, 190, cw, ch, { hover: game.hover });
    game.ui.cards.push({ uid: item.card.uid, ...rect, shopIndex: shop.cards.indexOf(item) });
    ctx.fillStyle = item.sold ? MUTED : GOLD;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.sold ? 'SOLD' : `${item.price} gold`, x + cw / 2, 440);
    x += cw + 40;
  }
  // Relic for sale.
  const rx = x + 20;
  ctx.fillStyle = '#fdf6e3';
  rr(ctx, rx, 190, 200, 224, 12);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  rr(ctx, rx, 190, 200, 224, 12);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('◆', rx + 100, 250);
  ctx.fillStyle = INK;
  ctx.font = 'bold 17px Georgia, serif';
  fitText(ctx, shop.relicName, 180, 17);
  ctx.fillText(shop.relicName, rx + 100, 300);
  ctx.font = '14px Georgia, serif';
  const lines = wrapText(ctx, shop.relicText, 180);
  let ty = 330;
  for (const line of lines.slice(0, 4)) { ctx.fillText(line, rx + 100, ty); ty += 17; }
  ctx.fillStyle = shop.relicSold ? MUTED : GOLD;
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(shop.relicSold ? 'SOLD' : '150 gold', rx + 100, 440);
  game.ui.buttons.push({ id: 'shop-relic', x: rx, y: 190, w: 200, h: 224 });
  // Removal service.
  button(ctx, game.ui, 'shop-remove', W / 2 - 260, 500, 520, 52, 'Remove a card from your deck — 75 gold', { disabled: game.run.gold < 75 || game.run.deck.length <= 7 });
  button(ctx, game.ui, 'shop-leave', W / 2 - 90, 580, 180, 48, 'LEAVE', { color: MUTED });
  if (game.shopResult) {
    ctx.fillStyle = TEAL;
    ctx.font = 'italic 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.shopResult, W / 2, 660);
  }
}

function drawEndScreen(ctx, game, won) {
  const run = game.run;
  ctx.fillStyle = won ? TEAL : RED;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(won ? 'THE ENDING IS REWRITTEN' : 'THE INK TAKES YOU', W / 2, 150);
  ctx.fillStyle = INK;
  ctx.font = '19px Georgia, serif';
  ctx.fillText(
    won
      ? 'Inka defeats the Arch-Eraser. The tower stops burning — every unwritten page is hers to finish.'
      : 'Inka falls, but the tower keeps a copy of her story. Try another seed.',
    W / 2, 200,
  );
  const rows = [
    `Floors climbed: ${run.floor} / 11`,
    `Battles won: ${run.battlesWon}`,
    `Cards in deck: ${run.deck.length}`,
    `Relics: ${run.relics.map((id) => RELICS[id].name).join(', ') || 'none'}`,
    `Gold left: ${run.gold}`,
    `Seed: ${run.seed}`,
  ];
  ctx.font = '17px Georgia, serif';
  rows.forEach((row, i) => ctx.fillText(row, W / 2, 270 + i * 30));
  button(ctx, game.ui, 'again', W / 2 - 110, 480, 220, 54, 'NEW RUN', {});
}

function drawTitle(ctx, game) {
  ctx.fillStyle = INK;
  ctx.font = 'bold 72px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ASHEN QUILL', W / 2, 180);
  ctx.fillStyle = EMBER;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('A deckbuilder in the Tower of Unwritten Pages', W / 2, 232);
  // Quill emblem.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 60, 320);
  ctx.quadraticCurveTo(W / 2, 280, W / 2 + 60, 320);
  ctx.stroke();
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.arc(W / 2, 300, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MUTED;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('You are Inka, the Last Scribe. Climb 11 floors and defeat', W / 2, 370);
  ctx.fillText('the Arch-Eraser to rewrite the ending.', W / 2, 394);
  button(ctx, game.ui, 'new-run', W / 2 - 130, 430, 260, 60, 'NEW RUN', { color: EMBER, fontSize: 24 });
  ctx.fillStyle = MUTED;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`Seed ${game.seed} — click NEW RUN, or press any key`, W / 2, 520);
  ctx.fillText('Click a card, click an enemy. 1-7 play cards · Space ends turn · D deck · M map', W / 2, 548);
  ctx.fillText('Burn, Chill, Echo and relics — cards combine into plans.', W / 2, 576);
  button(ctx, game.ui, 'mute', W - 130, H - 56, 110, 36, game.muted ? 'SOUND OFF' : 'SOUND ON', { fontSize: 13, color: MUTED });
}

function drawDeckOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(42,36,56,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.overlayTitle || 'YOUR DECK', W / 2, 60);
  const cards = game.overlayCards || [];
  const cw = 150;
  const ch = 196;
  const perRow = 7;
  const totalW = Math.min(cards.length, perRow) * (cw + 10) - 10;
  let x = (W - totalW) / 2;
  let y = 100;
  game.ui.overlayCards = [];
  cards.forEach((card, i) => {
    const col = i % perRow;
    if (col === 0 && i > 0) { y += ch + 14; x = (W - Math.min(cards.length - i, perRow) * (cw + 10) + 10) / 2; }
    const rect = drawCard(ctx, card, x, y, cw, ch, {});
    game.ui.overlayCards.push({ uid: card.uid, ...rect });
    x += cw + 10;
  });
  ctx.fillStyle = '#fff8ea';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Esc / D to close', W / 2, H - 30);
}

export function render(ctx, game) {
  game.ui = { buttons: [], cards: [], enemies: [], nodes: [], choices: [], shopCards: [], overlayCards: [] };
  game.hover = game.hover || null;
  bg(ctx);
  if (game.screen !== 'title') topBar(ctx, game);
  switch (game.screen) {
    case 'title': drawTitle(ctx, game); break;
    case 'map': drawMap(ctx, game); break;
    case 'combat': drawCombat(ctx, game); break;
    case 'reward': drawReward(ctx, game); break;
    case 'event': drawEvent(ctx, game); break;
    case 'rest': drawRest(ctx, game); break;
    case 'shop': drawShop(ctx, game); break;
    case 'victory': drawEndScreen(ctx, game, true); break;
    case 'defeat': drawEndScreen(ctx, game, false); break;
    default: drawTitle(ctx, game);
  }
  if (game.overlay === 'map' && game.screen !== 'map') drawMap(ctx, game);
  if (game.overlay === 'deck' || game.overlay === 'remove') drawDeckOverlay(ctx, game);
}
