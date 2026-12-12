// input.js — mouse + keyboard for Ashen Quill.
//
// The renderer records every clickable rect into `game.ui` (buttons,
// cards, enemies, nodes). Input just hit-tests those rects and calls
// back into the game state machine in main.js. Keys: 1-7 play hand
// cards, Space/E ends the turn, Esc closes overlays, D deck view, M map.

export function attachInput(canvas, game, handlers) {
  function pos(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('click', (ev) => {
    const p = pos(ev);
    handlers.click(p.x, p.y);
  });

  canvas.addEventListener('mousemove', (ev) => {
    const p = pos(ev);
    game.hover = p;
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const key = ev.key;
    if (key === ' ' || key === 'e' || key === 'E') {
      ev.preventDefault();
      handlers.endTurn();
    } else if (key === 'Escape') {
      handlers.escape();
    } else if (key === 'd' || key === 'D') {
      handlers.toggleDeck();
    } else if (key === 'm' || key === 'M') {
      handlers.toggleMap();
    } else if (key >= '1' && key <= '7') {
      handlers.playHandIndex(Number(key) - 1);
    }
  });
}

// Hit-test helper: returns the first rect containing (x, y), or null.
export function hitAt(rects, x, y) {
  for (const r of rects) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}
