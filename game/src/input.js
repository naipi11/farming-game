// Golden Acre — keyboard and mouse wiring. The game owns the
// canvas; this file only translates keys and clicks into the
// callbacks main.js provides. Clicking a plot moves the farmer
// there and uses the selected tool; clicking the shop buys seeds;
// clicking a harvest row sells; the End Day button advances a day.

import { FIELD, PANEL, TOOLBAR_Y } from './config.js';
import { plotFromPoint } from './state.js';

export function attachInput(canvas, handlers) {
  const toGame = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    handlers.onPointerDown(p.x, p.y);
  });

  window.addEventListener('keydown', (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
    }
    handlers.onKeyDown(key, e.key);
  });
}

// Hit-test the clickable UI: toolbar tools, shop rows, harvest
// rows, End Day button. Returns a region name or null.
export function hitRegion(x, y) {
  // Toolbar: four tool buttons.
  if (y >= TOOLBAR_Y && y <= TOOLBAR_Y + 56) {
    for (let i = 0; i < 4; i++) {
      const bx = 28 + i * 132;
      if (x >= bx && x < bx + 120) return { kind: 'tool', index: i };
    }
    // End Day button at the right of the toolbar.
    if (x >= 700 && x < 856) return { kind: 'endday' };
  }
  // Shop rows in the right panel: one per crop.
  if (x >= PANEL.x + 12 && x < PANEL.x + PANEL.w - 12) {
    const shopY = 260;
    for (let i = 0; i < 4; i++) {
      const ry = shopY + i * 44;
      if (y >= ry && y < ry + 38) return { kind: 'shop', index: i };
    }
    // Harvest rows: click to sell one of that crop.
    const sellY = 452;
    for (let i = 0; i < 4; i++) {
      const ry = sellY + i * 30;
      if (y >= ry && y < ry + 26) return { kind: 'sell', index: i };
    }
  }
  // The field itself.
  const plot = plotFromPoint(x, y);
  if (plot) return { kind: 'plot', ...plot };
  return null;
}

export { FIELD };
