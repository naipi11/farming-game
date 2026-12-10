// Golden Acre — all canvas drawing. The farm fills the left of
// the screen, a panel on the right holds the shop and inventory,
// a toolbar along the bottom holds the tools. Everything is drawn
// in code: soil, crops at four growth stages, the farmer and his
// tools, the HUD and the overlays.

import {
  CANVAS_H,
  CANVAS_W,
  CROPS,
  CROP_ORDER,
  DAYS_PER_SEASON,
  FIELD,
  GOAL_GOLD,
  GOAL_LAST_DAY,
  PANEL,
  SEASON_COLORS,
  TOOLBAR_Y,
  TOOLS,
} from './config.js';
import {
  cropStage,
  dayInSeason,
  goalProgress,
  isRipe,
  plotRect,
  seasonCropId,
  seasonIndex,
  seasonName,
} from './state.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.font = `${weight || 'bold'} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// --- Crop icons ----------------------------------------------------
// Small drawn icons reused in the shop, inventory and on plots.

export function drawCropIcon(ctx, cropId, cx, cy, s) {
  const crop = CROPS[cropId];
  if (cropId === 'wheat') {
    ctx.strokeStyle = '#e8b93c';
    ctx.lineWidth = 2.5 * s;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 6 * s, cy + 10 * s);
      ctx.quadraticCurveTo(cx + i * 8 * s, cy - 2 * s, cx + i * 4 * s, cy - 10 * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8b93c';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 11 * s, 3.5 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (cropId === 'carrot') {
    ctx.fillStyle = '#3f9e33';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10 * s);
    ctx.lineTo(cx - 5 * s, cy - 2 * s);
    ctx.lineTo(cx + 5 * s, cy - 2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e87828';
    ctx.beginPath();
    ctx.moveTo(cx - 5 * s, cy - 2 * s);
    ctx.lineTo(cx + 5 * s, cy - 2 * s);
    ctx.lineTo(cx, cy + 11 * s);
    ctx.closePath();
    ctx.fill();
  } else if (cropId === 'tomato') {
    ctx.fillStyle = '#2f8f2a';
    ctx.beginPath();
    ctx.arc(cx, cy - 4 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9382b';
    ctx.beginPath();
    ctx.arc(cx - 4 * s, cy + 4 * s, 5 * s, 0, Math.PI * 2);
    ctx.arc(cx + 4 * s, cy + 4 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (cropId === 'pumpkin') {
    ctx.fillStyle = '#2f8f2a';
    ctx.fillRect(cx - 1 * s, cy - 12 * s, 2 * s, 6 * s);
    ctx.fillStyle = '#e8862a';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2 * s, 10 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c96a12';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6 * s);
    ctx.quadraticCurveTo(cx - 2 * s, cy + 2 * s, cx, cy + 10 * s);
    ctx.moveTo(cx, cy - 6 * s);
    ctx.quadraticCurveTo(cx + 2 * s, cy + 2 * s, cx, cy + 10 * s);
    ctx.stroke();
  }
}

// A crop plant on a plot, drawn for its growth stage (0 sprout,
// 1 growing, 2 nearly ripe, 3 ripe). Stages must read at a glance.
function drawCrop(ctx, plot, rect) {
  const crop = CROPS[plot.crop];
  const stage = cropStage(plot);
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 16;
  const spots = [
    { dx: -34, dy: -6 }, { dx: 0, dy: 0 }, { dx: 34, dy: -6 },
    { dx: -17, dy: -14 }, { dx: 17, dy: -14 },
  ];
  for (const spot of spots) {
    const x = cx + spot.dx;
    const y = base + spot.dy;
    if (stage === 0) {
      // Sprout: two tiny leaves.
      ctx.strokeStyle = crop.sprout;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 5, y - 8, x - 9, y - 10);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5, y - 8, x + 9, y - 10);
      ctx.stroke();
    } else if (stage === 1) {
      ctx.strokeStyle = crop.mid;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 3, y - 16, x - 2, y - 26);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 3, y - 16, x + 2, y - 26);
      ctx.stroke();
      ctx.fillStyle = crop.mid;
      ctx.beginPath();
      ctx.ellipse(x - 6, y - 18, 7, 3.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(x + 6, y - 18, 7, 3.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (stage === 2) {
      // Nearly ripe: full plant, small fruit.
      ctx.strokeStyle = crop.mid;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 4, y - 22, x - 3, y - 38);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 4, y - 22, x + 3, y - 38);
      ctx.stroke();
      ctx.fillStyle = crop.mid;
      ctx.beginPath();
      ctx.ellipse(x - 9, y - 26, 9, 4.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(x + 9, y - 26, 9, 4.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crop.ripe;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x, y - 34, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Ripe: the full crop, big and unmistakable.
      if (plot.crop === 'wheat') {
        ctx.strokeStyle = '#d9a521';
        ctx.lineWidth = 3.5;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(x + i * 9, y);
          ctx.quadraticCurveTo(x + i * 10, y - 24, x + i * 7, y - 44);
          ctx.stroke();
        }
        ctx.fillStyle = '#f2c94c';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(x + i * 9, y - 46, 4.5, 8, i * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (plot.crop === 'carrot') {
        ctx.fillStyle = '#3f9e33';
        ctx.beginPath();
        ctx.ellipse(x - 7, y - 26, 8, 4, -0.6, 0, Math.PI * 2);
        ctx.ellipse(x + 7, y - 26, 8, 4, 0.6, 0, Math.PI * 2);
        ctx.ellipse(x, y - 32, 8, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e87828';
        ctx.beginPath();
        ctx.moveTo(x - 8, y - 8);
        ctx.lineTo(x + 8, y - 8);
        ctx.lineTo(x, y + 8);
        ctx.closePath();
        ctx.fill();
      } else if (plot.crop === 'tomato') {
        ctx.fillStyle = '#2f8f2a';
        ctx.beginPath();
        ctx.ellipse(x - 10, y - 28, 10, 5, -0.4, 0, Math.PI * 2);
        ctx.ellipse(x + 10, y - 28, 10, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2f8f2a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 34);
        ctx.stroke();
        ctx.fillStyle = '#d9382b';
        ctx.beginPath();
        ctx.arc(x - 9, y - 16, 8, 0, Math.PI * 2);
        ctx.arc(x + 9, y - 16, 8, 0, Math.PI * 2);
        ctx.arc(x, y - 30, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff8a7a';
        ctx.beginPath();
        ctx.arc(x - 11, y - 19, 2.5, 0, Math.PI * 2);
        ctx.arc(x + 7, y - 19, 2.5, 0, Math.PI * 2);
        ctx.arc(x - 2, y - 33, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (plot.crop === 'pumpkin') {
        ctx.fillStyle = '#2f8f2a';
        ctx.beginPath();
        ctx.ellipse(x - 12, y - 14, 14, 6, -0.3, 0, Math.PI * 2);
        ctx.ellipse(x + 12, y - 14, 14, 6, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8862a';
        ctx.beginPath();
        ctx.ellipse(x, y - 2, 20, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c96a12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 16);
        ctx.quadraticCurveTo(x - 3, y - 2, x, y + 12);
        ctx.moveTo(x, y - 16);
        ctx.quadraticCurveTo(x + 3, y - 2, x, y + 12);
        ctx.stroke();
        ctx.fillStyle = '#2f8f2a';
        ctx.fillRect(x - 2, y - 20, 4, 8);
      }
    }
  }
  if (stage === 3) {
    // Ripe glow so ready plots pop from across the screen.
    ctx.strokeStyle = 'rgba(255, 215, 90, 0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    roundRect(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 10);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The farmer, standing on his plot with the selected tool.
function drawFarmer(ctx, state) {
  const rect = plotRect(state.farmer.col, state.farmer.row);
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 14 + state.farmer.bob;
  const swing = state.farmer.swing;
  const tool = state.farmer.swingTool || state.tool;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, base + 2, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (overalls).
  ctx.fillStyle = '#3a6fd8';
  ctx.fillRect(cx - 13, base - 26, 11, 26);
  ctx.fillRect(cx + 2, base - 26, 11, 26);
  // Shirt.
  ctx.fillStyle = '#d84a3a';
  roundRect(ctx, cx - 16, base - 52, 32, 30, 8);
  ctx.fill();
  // Arms: one holds the tool out to the side.
  const armAngle = swing > 0 ? -0.9 + swing * 0.9 : -0.35;
  const hx = cx + 18 + Math.cos(armAngle) * 14;
  const hy = base - 44 + Math.sin(armAngle) * 14;
  ctx.strokeStyle = '#d84a3a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 12, base - 46);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 12, base - 46);
  ctx.lineTo(cx - 20, base - 30);
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f2c48d';
  ctx.beginPath();
  ctx.arc(cx, base - 62, 13, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat.
  ctx.fillStyle = '#e8c33c';
  ctx.beginPath();
  ctx.ellipse(cx, base - 70, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, base - 72, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c9932a';
  ctx.fillRect(cx - 11, base - 74, 22, 3);
  // Eyes.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(cx - 5, base - 62, 1.8, 0, Math.PI * 2);
  ctx.arc(cx + 5, base - 62, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // The tool in hand.
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(swing > 0 ? -0.6 + (1 - swing) * 1.2 : 0.25);
  if (tool === 'hoe') {
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(26, -18);
    ctx.stroke();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.moveTo(26, -18);
    ctx.lineTo(38, -10);
    ctx.lineTo(32, -2);
    ctx.lineTo(24, -8);
    ctx.closePath();
    ctx.fill();
  } else if (tool === 'water') {
    ctx.fillStyle = '#4a90d9';
    roundRect(ctx, 0, -12, 26, 18, 4);
    ctx.fill();
    ctx.strokeStyle = '#4a90d9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(26, -4);
    ctx.lineTo(38, 6);
    ctx.stroke();
    if (swing > 0) {
      ctx.fillStyle = 'rgba(90,160,255,0.8)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(40 + i * 4, 12 + i * 5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (tool === 'harvest') {
    ctx.strokeStyle = '#8a5a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(16, -14);
    ctx.stroke();
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(24, -20, 12, -0.4, 1.9);
    ctx.stroke();
  } else {
    // Seed bag.
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(20, 2);
    ctx.lineTo(24, 18);
    ctx.lineTo(4, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a5a28';
    ctx.beginPath();
    ctx.arc(8, 10, 2, 0, Math.PI * 2);
    ctx.arc(15, 13, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- Panels ----------------------------------------------------------

function drawHUD(ctx, state) {
  ctx.fillStyle = '#2e4a22';
  ctx.fillRect(0, 0, CANVAS_W, 68);
  ctx.fillStyle = '#f7e8b0';
  ctx.fillRect(0, 68, CANVAS_W, 4);

  text(ctx, 'GOLDEN ACRE', 24, 26, 26, '#ffe9a8', '900');
  text(ctx, 'a little farm, a big harvest', 24, 52, 13, '#b8d89a');

  const si = seasonIndex(state);
  text(ctx, `Day ${state.day}`, 330, 26, 24, '#ffffff');
  text(ctx, `${seasonName(state)} · day ${dayInSeason(state)} of ${DAYS_PER_SEASON}`,
    330, 52, 13, SEASON_COLORS[si]);

  // Gold.
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(560, 26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a8760a';
  text(ctx, 'G', 560, 27, 15, '#a8760a', '900', 'center');
  text(ctx, `${state.gold}g`, 580, 26, 24, '#ffe9a8');
  text(ctx, `earned ${state.goldEarned}g / ${GOAL_GOLD}g goal`, 580, 52, 13, '#b8d89a');

  // Goal progress bar.
  const bx = 830, bw = 220;
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, bx, 18, bw, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  roundRect(ctx, bx, 18, bw * goalProgress(state), 16, 8);
  ctx.fill();
  text(ctx, 'HARVEST FESTIVAL GOAL', bx, 50, 12, '#b8d89a');
  text(ctx, `by Day ${GOAL_LAST_DAY}`, bx + bw, 50, 12, '#ffe9a8', 'bold', 'right');

  // Season order chip.
  const o = state.order;
  ctx.fillStyle = state.orderDone ? '#3f7a34' : '#6a4a1a';
  roundRect(ctx, 1080, 12, 176, 44, 10);
  ctx.fill();
  text(ctx, state.orderDone ? 'ORDER DONE ✓' : 'ORDER', 1092, 26, 12,
    state.orderDone ? '#c8f0b8' : '#ffd94a');
  text(ctx, `${o.amount}× ${CROPS[o.crop].name}  +${o.bonus}g`, 1092, 44, 14, '#ffffff');
}

function drawPanel(ctx, state) {
  ctx.fillStyle = '#f3e2b8';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
  ctx.stroke();

  let y = PANEL.y + 16;
  text(ctx, 'YOUR TOOL', PANEL.x + 16, y, 13, '#8a6a2a');
  const tool = TOOLS.find((t) => t.id === state.tool);
  text(ctx, `${tool.name}  [${tool.key}] — ${tool.hint}`, PANEL.x + 16, y + 20, 16, '#3a2a10');
  text(ctx, `Seed: ${CROPS[state.selectedCrop].name}  (Q to change)`,
    PANEL.x + 16, y + 42, 14, '#6a4a1a');
  // Seed picker chips.
  CROP_ORDER.forEach((id, i) => {
    const cx = PANEL.x + 30 + i * 88;
    const cy = y + 74;
    ctx.fillStyle = state.selectedCrop === id ? '#ffd94a' : '#e8d5a0';
    roundRect(ctx, cx - 38, cy - 18, 76, 36, 8);
    ctx.fill();
    drawCropIcon(ctx, id, cx - 20, cy, 0.9);
    text(ctx, `${state.seeds[id]}`, cx + 12, cy, 15, '#3a2a10', 'bold', 'center');
  });

  y = PANEL.y + 168;
  text(ctx, 'SEED SHOP — click a row to buy 1 seed', PANEL.x + 16, y, 13, '#8a6a2a');
  y += 8;
  CROP_ORDER.forEach((id, i) => {
    const crop = CROPS[id];
    const ry = y + i * 44;
    const fav = seasonCropId(state) === id;
    ctx.fillStyle = i % 2 === 0 ? '#efe0b4' : '#e6d49c';
    roundRect(ctx, PANEL.x + 12, ry, PANEL.w - 24, 38, 8);
    ctx.fill();
    drawCropIcon(ctx, id, PANEL.x + 34, ry + 19, 1);
    text(ctx, crop.name, PANEL.x + 52, ry + 13, 15, '#3a2a10');
    text(ctx, `${crop.growDays}d · sells ${crop.sell}g`, PANEL.x + 52, ry + 29, 11, '#8a6a2a');
    if (fav) text(ctx, '★ SEASON +50%', PANEL.x + 190, ry + 19, 12, '#b3541e', '900');
    text(ctx, `${crop.seedCost}g`, PANEL.x + PANEL.w - 24, ry + 19, 16, '#3a2a10', '900', 'right');
  });

  y = PANEL.y + 360;
  text(ctx, 'HARVEST — click a row to sell 1', PANEL.x + 16, y, 13, '#8a6a2a');
  y += 8;
  CROP_ORDER.forEach((id, i) => {
    const crop = CROPS[id];
    const ry = y + i * 30;
    ctx.fillStyle = i % 2 === 0 ? '#efe0b4' : '#e6d49c';
    roundRect(ctx, PANEL.x + 12, ry, PANEL.w - 24, 26, 6);
    ctx.fill();
    drawCropIcon(ctx, id, PANEL.x + 30, ry + 13, 0.85);
    text(ctx, crop.name, PANEL.x + 46, ry + 13, 13, '#3a2a10');
    const price = seasonCropId(state) === id ? Math.round(crop.sell * 1.5) : crop.sell;
    text(ctx, `× ${state.harvest[id]}   sells ${price}g each`,
      PANEL.x + PANEL.w - 24, ry + 13, 13, '#3a2a10', 'bold', 'right');
  });

  // Order box.
  const oy = PANEL.y + 500;
  const o = state.order;
  ctx.fillStyle = state.orderDone ? '#dff0c8' : '#ffe9a8';
  roundRect(ctx, PANEL.x + 12, oy, PANEL.w - 24, 44, 8);
  ctx.fill();
  text(ctx, state.orderDone
    ? `✓ Order done: ${o.amount}× ${CROPS[o.crop].name} — bonus +${o.bonus}g paid`
    : `Season order: sell ${o.amount}× ${CROPS[o.crop].name}  (${state.sold[o.crop]}/${o.amount})  +${o.bonus}g`,
    PANEL.x + 22, oy + 22, 13, '#3a2a10', 'bold');
}

function drawToolbar(ctx, state) {
  TOOLS.forEach((tool, i) => {
    const bx = 28 + i * 132;
    const selected = state.tool === tool.id;
    ctx.fillStyle = selected ? '#ffd94a' : '#f3e2b8';
    roundRect(ctx, bx, TOOLBAR_Y, 120, 56, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#a8760a' : '#c9a86a';
    ctx.lineWidth = 2;
    roundRect(ctx, bx, TOOLBAR_Y, 120, 56, 10);
    ctx.stroke();
    text(ctx, `[${tool.key}] ${tool.name}`, bx + 60, TOOLBAR_Y + 18, 15, '#3a2a10', '900', 'center');
    text(ctx, tool.hint, bx + 60, TOOLBAR_Y + 40, 12, '#8a6a2a', 'bold', 'center');
  });
  // End Day button.
  ctx.fillStyle = '#2e7a34';
  roundRect(ctx, 700, TOOLBAR_Y, 156, 56, 10);
  ctx.fill();
  text(ctx, 'END DAY  [N]', 778, TOOLBAR_Y + 20, 16, '#ffffff', '900', 'center');
  text(ctx, 'crops grow overnight', 778, TOOLBAR_Y + 42, 12, '#c8f0b8', 'bold', 'center');

  text(ctx, 'Move: WASD / arrows / click a plot · Space: use tool · M: mute · R: restart',
    28, 640, 13, '#5a7a3a');
  // Latest event.
  const ev = state.events[0];
  if (ev) {
    text(ctx, ev.label + (ev.gold ? `  ${ev.gold > 0 ? '+' : ''}${ev.gold}g` : ''),
      856, 640, 13, '#3a2a10', 'bold', 'right');
  }
}

function drawField(ctx, state, decor) {
  // Grass base.
  ctx.fillStyle = '#79b34a';
  ctx.fillRect(0, 72, CANVAS_W, CANVAS_H - 72);
  // Decorative tufts and flowers (seeded, same every run).
  for (const t of decor.tufts) {
    if (t.x > FIELD.x - 20 && t.x < FIELD.x + 6 * FIELD.plotW + 5 * FIELD.gapX + 20
      && t.y > FIELD.y - 20 && t.y < FIELD.y + 4 * FIELD.plotH + 3 * FIELD.gapY + 20) {
      continue; // keep the plots clean
    }
    ctx.strokeStyle = '#5d9438';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x - 3 * t.s, t.y - 7 * t.s);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + 3 * t.s, t.y - 7 * t.s);
    ctx.stroke();
    if (t.flower) {
      ctx.fillStyle = '#ff8ab0';
      ctx.beginPath();
      ctx.arc(t.x, t.y - 9 * t.s, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const plot of state.plots) {
    const rect = plotRect(plot.col, plot.row);
    const isFarmerHere = state.farmer.col === plot.col && state.farmer.row === plot.row
      && state.screen === 'play';
    // Soil.
    ctx.fillStyle = plot.tilled ? (plot.watered ? '#5a3a22' : '#7a5230') : '#6aa84f';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    if (plot.tilled) {
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 3;
      for (let i = 1; i <= 3; i++) {
        const fy = rect.y + (rect.h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(rect.x + 10, fy);
        ctx.lineTo(rect.x + rect.w - 10, fy);
        ctx.stroke();
      }
      if (plot.watered) {
        ctx.fillStyle = 'rgba(90,160,255,0.55)';
        ctx.beginPath();
        ctx.arc(rect.x + 20, rect.y + 18, 4, 0, Math.PI * 2);
        ctx.arc(rect.x + rect.w - 24, rect.y + 26, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Untilled grass with a hint.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('untilled', rect.x + rect.w / 2, rect.y + rect.h / 2);
    }
    if (plot.crop) drawCrop(ctx, plot, rect);
    if (isFarmerHere) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 10);
      ctx.stroke();
    }
  }
  if (state.screen === 'play') drawFarmer(ctx, state);
}

function drawMessage(ctx, state) {
  if (!state.message || state.now > state.message.until) return;
  const cx = 448;
  const cy = 300;
  ctx.fillStyle = 'rgba(30,40,20,0.85)';
  const w = Math.max(320, ctx.measureText(state.message.text).width + 60);
  roundRect(ctx, cx - w / 2, cy - 34, w, 68, 12);
  ctx.fill();
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(state.message.text, cx, cy - 8);
  if (state.message.sub) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.message.sub, cx, cy + 18);
  }
}

function drawOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(20,30,12,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Overlay text stays over the field (centred on x=448) so it
  // never collides with the right-hand panel.
  const cx = 448;
  if (state.screen === 'title') {
    text(ctx, 'GOLDEN ACRE', cx, 180, 72, '#ffe9a8', '900', 'center');
    text(ctx, 'Till the soil. Plant the seeds. Water every day.', cx, 240, 24, '#ffffff', 'bold', 'center');
    text(ctx, 'Harvest ripe crops, sell them, and earn 600g before', cx, 280, 18, '#d8e8c0', 'bold', 'center');
    text(ctx, 'the Harvest Festival at the end of Autumn (Day 21).', cx, 306, 18, '#d8e8c0', 'bold', 'center');
    text(ctx, 'Click or press Enter to start', cx, 380, 26, '#ffd94a', '900', 'center');
    text(ctx, 'Move: WASD / arrows / click a plot  ·  Tools: 1 Hoe  2 Seeds  3 Water  4 Sickle',
      cx, 430, 16, '#ffffff', 'bold', 'center');
    text(ctx, 'Q: change seed  ·  N: end day  ·  Watered crops grow twice as fast',
      cx, 458, 16, '#ffffff', 'bold', 'center');
    text(ctx, 'Season favourites sell for +50% — plan around the calendar!',
      cx, 486, 16, '#ffd94a', 'bold', 'center');
  } else if (state.screen === 'win') {
    text(ctx, '🌻 HARVEST FESTIVAL! 🌻', cx, 200, 52, '#ffe9a8', '900', 'center');
    text(ctx, `You earned ${state.goldEarned}g — the festival is yours!`, cx, 270, 24, '#ffffff', 'bold', 'center');
    text(ctx, `Days: ${state.stats.daysPlayed}   Harvested: ${state.stats.harvested}   Sold: ${state.stats.soldCount}`,
      cx, 320, 18, '#d8e8c0', 'bold', 'center');
    text(ctx, 'Press R to play again', cx, 390, 24, '#ffd94a', '900', 'center');
  } else if (state.screen === 'gameover') {
    text(ctx, "SEASON'S END", cx, 200, 56, '#ffe9a8', '900', 'center');
    text(ctx, `You earned ${state.goldEarned}g of the ${GOAL_GOLD}g goal.`, cx, 270, 26, '#ffffff', 'bold', 'center');
    text(ctx, `Days: ${state.stats.daysPlayed}   Harvested: ${state.stats.harvested}   Sold: ${state.stats.soldCount}`,
      cx, 320, 18, '#d8e8c0', 'bold', 'center');
    text(ctx, 'Tip: water every day, and plant the season favourite for +50%.',
      cx, 360, 18, '#ffd94a', 'bold', 'center');
    text(ctx, 'Press R to try again', cx, 410, 24, '#ffd94a', '900', 'center');
  }
}

export function render(ctx, state, decor) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 72);
  sky.addColorStop(0, '#a8d8f0');
  sky.addColorStop(1, '#d8ecf7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, 72);
  // Sun.
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(1210, 34, 22, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift slowly with game time (frozen in shot mode).
  for (const c of decor.clouds) {
    const drift = state.frozen ? 0 : (state.time * 6) % 1400;
    const x = ((c.x + drift) % 1400) - 60;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, c.y, 34 * c.s, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 22 * c.s, c.y + 3, 22 * c.s, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawField(ctx, state, decor);
  drawHUD(ctx, state);
  drawPanel(ctx, state);
  drawToolbar(ctx, state);
  drawMessage(ctx, state);
  if (state.screen !== 'play') drawOverlay(ctx, state);
}
