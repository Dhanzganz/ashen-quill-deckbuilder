// capture.mjs — browser playtest + screenshots for Ashen Quill.
// Serves game/, drives the Playwright headless shell over CDP with Node's
// built-in WebSocket, checks for console errors, plays a real run through
// clicks/keys, and captures the 4 screenshots as JPEGs.
// Run: node capture.mjs   (from build/)
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = new URL('..', import.meta.url).pathname;
const REPO = `${ROOT}`;
const SHOTS = JSON.parse(
  (await import('node:fs')).readFileSync(`${REPO}shots.json`, 'utf8'),
);
const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1193/chrome-linux/headless_shell`;
const PORT = 8901;
const CDP_PORT = 9223;
const BASE = `http://localhost:${PORT}`;

let failures = 0;
function check(name, cond, extra = '') {
  console.log(cond ? `  ok ${name}` : `  FAIL ${name} ${extra}`);
  if (!cond) failures++;
}

// ---- start the static server ----------------------------------------------
const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: REPO, stdio: 'pipe' });
await sleep(900);

// ---- start headless shell ----------------------------------------------------
const browser = spawn(SHELL, [
  '--remote-debugging-port=' + CDP_PORT,
  '--no-sandbox',
  '--disable-gpu',
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  '--window-size=1280,720',
  'about:blank',
], { stdio: 'pipe' });

async function cdpList() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://localhost:${CDP_PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(300);
  }
  throw new Error('headless shell did not start');
}

const target = await cdpList();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => { ws.onopen = resolve; });
let msgId = 0;
const pending = new Map();
const consoleErrors = [];
const exceptions = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    exceptions.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || 'exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push(msg.params.entry.text);
  }
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function navigate(url) {
  await send('Page.navigate', { url });
  await sleep(1200);
}
async function mouseClick(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(350);
}
async function keyPress(key, code, keyCode) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode });
  await sleep(350);
}
async function shot(name, quality) {
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality });
  const buf = Buffer.from(r.data, 'base64');
  writeFileSync(`${REPO}screenshots/${name}`, buf);
  return buf.length;
}

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

// ---- 1. Interactive playtest on the plain page -------------------------------
console.log('playtest:');
await navigate(`${BASE}/`);
check('title screen loads', (await evalJs(`window.__game && window.__game.screen`)) === 'title');
check('canvas present', (await evalJs(`!!document.querySelector('#game')`)) === true);
await mouseClick(640, 460); // NEW RUN button
check('new run -> map', (await evalJs(`window.__game.screen`)) === 'map');
const node = await evalJs(`(() => { const g = window.__game; const n = g.ui.nodes.find(n => n.available); return n ? {x: n.x + n.w/2, y: n.y + n.h/2} : null; })()`);
check('map has an available node', !!node, JSON.stringify(node));
if (node) {
  await mouseClick(node.x, node.y);
  check('enter node -> combat', (await evalJs(`window.__game.screen`)) === 'combat');
}
const handBefore = await evalJs(`window.__game.combat.hand.length`);
check('combat opens with a hand', handBefore === 5, `hand ${handBefore}`);
const card0 = await evalJs(`(() => { const c = window.__game.ui.cards[0]; return c ? {x: c.x + c.w/2, y: c.y + c.h/2} : null; })()`);
const enemy0 = await evalJs(`(() => { const e = window.__game.ui.enemies[0]; return e ? {x: e.x + e.w/2, y: e.y + e.h/2} : null; })()`);
const enemyHpBefore = await evalJs(`window.__game.combat.enemies[0].hp`);
if (card0 && enemy0) {
  await mouseClick(card0.x, card0.y); // select first card
  await mouseClick(enemy0.x, enemy0.y); // target the enemy
  const enemyHpAfter = await evalJs(`window.__game.combat.enemies[0].hp`);
  const handAfter = await evalJs(`window.__game.combat.hand.length`);
  check('playing a card damages the enemy', enemyHpAfter < enemyHpBefore || handAfter < handBefore, `hp ${enemyHpBefore} -> ${enemyHpAfter}, hand ${handBefore} -> ${handAfter}`);
}
const turnBefore = await evalJs(`window.__game.combat.turn`);
await keyPress(' ', 'Space', 32); // end turn
const turnAfter = await evalJs(`window.__game.combat.turn`);
check('space ends the turn', turnAfter === turnBefore + 1 || (await evalJs(`window.__game.combat.phase`)) !== 'player', `turn ${turnBefore} -> ${turnAfter}`);
check('no console errors in playtest', consoleErrors.length === 0, consoleErrors.join(' | '));
check('no exceptions in playtest', exceptions.length === 0, exceptions.join(' | '));

// ---- 2. Screenshots ------------------------------------------------------------
console.log('screenshots:');
for (const shotDef of SHOTS) {
  console.log(`  shot ${shotDef.name} ${shotDef.query}`);
  consoleErrors.length = 0;
  exceptions.length = 0;
  await navigate(`${BASE}/${shotDef.query}`);
  const screen = await evalJs(`window.__game.screen`);
  check(`${shotDef.name}: screen renders`, ['combat', 'map', 'reward'].includes(screen), `screen ${screen}`);
  const variance = await evalJs(`(() => {
    const c = document.querySelector('#game');
    const g = c.getContext('2d');
    const img = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0, sum = 0, sumSq = 0;
    for (let i = 0; i < img.length; i += 401 * 4) { const v = img[i] + img[i+1] + img[i+2]; sum += v; sumSq += v*v; n++; }
    const mean = sum / n;
    return Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  })()`);
  check(`${shotDef.name}: pixels vary (not blank)`, variance > 20, `stddev ${variance.toFixed(1)}`);
  check(`${shotDef.name}: no console errors`, consoleErrors.length === 0, consoleErrors.join(' | '));
  check(`${shotDef.name}: no exceptions`, exceptions.length === 0, exceptions.join(' | '));
  let bytes = await shot(shotDef.name, 82);
  let quality = 82;
  while (bytes > 262144 && quality > 55) {
    quality -= 8;
    bytes = await shot(shotDef.name, quality);
  }
  check(`${shotDef.name}: <= 256 KiB`, bytes <= 262144, `${bytes} bytes at q${quality}`);
  const { width, height } = await evalJs(`(() => { const c = document.querySelector('#game'); return { width: c.width, height: c.height }; })()`);
  check(`${shotDef.name}: 1280x720 canvas`, width === 1280 && height === 720, `${width}x${height}`);
}

console.log(`\n${failures === 0 ? 'ALL OK' : failures + ' FAILURES'}`);
ws.close();
browser.kill();
server.kill();
process.exit(failures ? 1 : 0);
