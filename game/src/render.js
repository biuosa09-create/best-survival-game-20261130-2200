// render.js — how Ashen Vale looks.
// One job: the camera, the day-night light, rain and drifting ash, and the
// whole HUD (health, hunger, stamina, day dial, inventory, objectives).

import { clamp } from './random.js';

// 0 = high noon, 1 = dead of night.
export function darknessAt(state) {
  const t = state.time.t;
  if (t < 0.42) return 0.04;
  if (t < 0.5) return 0.04 + ((t - 0.42) / 0.08) * 0.4;
  if (t < 0.58) return 0.44 + ((t - 0.5) / 0.08) * 0.38;
  if (t < 0.9) return 0.82;
  if (t < 0.97) return 0.82 - ((t - 0.9) / 0.07) * 0.78;
  return 0.04;
}

export function phaseName(state) {
  const t = state.time.t;
  if (t < 0.42) return 'Day';
  if (t < 0.5) return 'Dusk';
  if (t < 0.58) return 'Nightfall';
  if (t < 0.9) return 'Night';
  if (t < 0.97) return 'Dawn';
  return 'Day';
}

function drawBar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

export function drawHUD(ctx, state, viewW, viewH) {
  const p = state.player;

  // Top-left: survival bars.
  drawBar(ctx, 16, 16, 220, 20, p.hp / 100, p.hp < 30 ? '#e33f2e' : '#d94f6b', 'HEALTH', `${Math.ceil(p.hp)}`);
  drawBar(ctx, 16, 42, 220, 20, p.hunger / 100, p.hunger < 30 ? '#e07b1f' : '#e8a33d', 'HUNGER', `${Math.ceil(p.hunger)}`);
  drawBar(ctx, 16, 68, 220, 14, p.stamina / 100, '#5fae5f', 'STAMINA', '');
  drawBar(ctx, 16, 86, 220, 14, p.warmth / 100, p.warmth < 30 ? '#4fc3e8' : '#7fb8c9', 'WARMTH', '');
  if (state.time.isNight && p.warmth < 30) {
    ctx.fillStyle = '#8fd8ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('You are freezing — get to fire, torch or shelter', 16, 116);
  }

  // Top-center: day dial.
  const cx = viewW / 2;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.beginPath();
  ctx.arc(cx, 34, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd76b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 34, 26, -Math.PI / 2, -Math.PI / 2 + state.time.t * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = state.time.isNight ? '#c9d6ff' : '#ffd76b';
  ctx.beginPath();
  ctx.arc(cx, 34, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.time.isNight ? '☾' : '☀', cx, 38);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`Day ${state.time.day} — ${phaseName(state)}`, cx, 78);

  // Top-right: score.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`Score ${state.score.total}`, viewW - 16, 26);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#d8e8c8';
  ctx.fillText(`Best ${state.best}  •  Wolves driven off ${state.score.wolvesDriven}`, viewW - 16, 46);

  // Objective banner.
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = 'rgba(10,14,10,0.66)';
  const ow = ctx.measureText(state.objective).width + 28;
  ctx.fillRect(cx - ow / 2, 92, ow, 24);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(state.objective, cx, 108);

  // Toast.
  if (state.toastTimer > 0) {
    ctx.globalAlpha = Math.min(1, state.toastTimer);
    ctx.fillStyle = 'rgba(10,14,10,0.78)';
    const tw = ctx.measureText(state.toast).width + 28;
    ctx.fillRect(cx - tw / 2, viewH - 148, tw, 26);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(state.toast, cx, viewH - 130);
    ctx.globalAlpha = 1;
  }

  // Bottom inventory bar (icons are drawn shapes, never emoji, so they
  // render the same on every machine, including headless test browsers).
  const slots = [
    { kind: 'wood', label: 'Wood', n: p.inv.wood },
    { kind: 'stone', label: 'Stone', n: p.inv.stone },
    { kind: 'berry', label: 'Berry', n: p.inv.berry },
    { kind: 'fiber', label: 'Fiber', n: p.inv.fiber },
  ];
  const barW = 64 * slots.length + 20;
  const bx = cx - barW / 2;
  const by = viewH - 64;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(bx, by, barW, 52);
  slots.forEach((s, i) => {
    const sx = bx + 10 + i * 64;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(sx, by + 6, 54, 40);
    const ix = sx + 27;
    const iy = by + 20;
    if (s.kind === 'wood') {
      ctx.fillStyle = '#8a6b45';
      ctx.fillRect(ix - 11, iy - 5, 22, 10);
      ctx.fillStyle = '#c9a86b';
      ctx.beginPath();
      ctx.arc(ix + 11, iy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.kind === 'stone') {
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath();
      ctx.moveTo(ix - 10, iy + 6);
      ctx.lineTo(ix - 5, iy - 7);
      ctx.lineTo(ix + 6, iy - 7);
      ctx.lineTo(ix + 10, iy + 6);
      ctx.closePath();
      ctx.fill();
    } else if (s.kind === 'berry') {
      ctx.fillStyle = '#d94f6b';
      ctx.beginPath();
      ctx.arc(ix - 6, iy + 2, 5, 0, Math.PI * 2);
      ctx.arc(ix + 6, iy + 2, 5, 0, Math.PI * 2);
      ctx.arc(ix, iy - 5, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7dc96b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ix - 9, iy + 7);
      ctx.lineTo(ix - 11, iy - 7);
      ctx.moveTo(ix, iy + 7);
      ctx.lineTo(ix, iy - 9);
      ctx.moveTo(ix + 9, iy + 7);
      ctx.lineTo(ix + 11, iy - 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${s.label} ×${s.n}`, ix, by + 40);
  });
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('1 Campfire  •  2 Torch  •  3 Spear  •  4 Lean-to  •  5 Beacon      Q eat berry      E gather / light', cx, viewH - 8);

  // Crafting quick reference on the right edge.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10,14,10,0.6)';
  ctx.fillRect(viewW - 208, 92, 192, 118);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('CRAFT — press a number', viewW - 24, 108);
  ctx.fillStyle = '#fff';
  ctx.font = '11px sans-serif';
  const lines = [
    '1  Campfire   5 wood 3 stone',
    '2  Torch      2 wood 1 fiber',
    '3  Spear      3 wood 2 stone',
    '4  Lean-to    8 wood 4 fiber',
    '5  Beacon     10 wood 6 stone 4 fiber',
  ];
  lines.forEach((line, i) => ctx.fillText(line, viewW - 24, 126 + i * 15));
  ctx.fillStyle = '#d8e8c8';
  ctx.fillText('WASD move • Shift run • E gather', viewW - 24, 126 + 5 * 15 + 4);

  // Interaction prompt above the player.
  if (state.nearNode) {
    const sx = viewW / 2;
    const sy = viewH / 2 - 52;
    ctx.fillStyle = 'rgba(10,14,10,0.75)';
    const pw = ctx.measureText(state.nearNode.label).width + 24;
    ctx.fillRect(sx - pw / 2, sy - 13, pw, 24);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(state.nearNode.label, sx, sy + 4);
  }

  // Gather progress ring.
  if (p.gatherProgress > 0) {
    ctx.strokeStyle = '#ffd76b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(viewW / 2, viewH / 2 - 34, 18, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

export function drawLighting(ctx, state, viewW, viewH, cam) {
  const dark = darknessAt(state);
  if (dark <= 0.05) return;
  // The dark is painted on an offscreen canvas and its light holes are cut
  // out of that canvas only — cutting on the main canvas would erase the
  // world itself underneath the light.
  if (!drawLighting.off || drawLighting.off.width !== viewW || drawLighting.off.height !== viewH) {
    drawLighting.off = document.createElement('canvas');
    drawLighting.off.width = viewW;
    drawLighting.off.height = viewH;
  }
  const off = drawLighting.off;
  const octx = off.getContext('2d');
  octx.clearRect(0, 0, viewW, viewH);
  octx.fillStyle = `rgba(8,10,28,${dark * 0.92})`;
  octx.fillRect(0, 0, viewW, viewH);
  octx.globalCompositeOperation = 'destination-out';
  // Player sight.
  const px = state.player.x - cam.x;
  const py = state.player.y - cam.y;
  const sight = state.player.hasTorch ? 240 : 150;
  let g = octx.createRadialGradient(px, py, 10, px, py, sight);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = g;
  octx.beginPath();
  octx.arc(px, py, sight, 0, Math.PI * 2);
  octx.fill();
  // Fires and beacon.
  for (const b of state.built) {
    if (b.kind === 'campfire' && !b.lit) continue;
    if (b.kind === 'beacon' && !b.lit) continue;
    const radius = b.kind === 'beacon' ? 320 : b.kind === 'campfire' ? 210 : 120;
    const bx = b.x - cam.x;
    const by = b.y - cam.y;
    g = octx.createRadialGradient(bx, by, 10, bx, by, radius);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(bx, by, radius, 0, Math.PI * 2);
    octx.fill();
  }
  octx.globalCompositeOperation = 'source-over';
  ctx.drawImage(off, 0, 0);
}

export function drawWeather(ctx, state, viewW, viewH) {
  // Drifting ash motes, always.
  ctx.fillStyle = 'rgba(255,240,210,0.5)';
  for (const m of state.ash) {
    ctx.fillRect(m.x, m.y, 2, 2);
  }
  // Rain.
  if (state.weather.rain > 0) {
    ctx.strokeStyle = `rgba(180,200,230,${0.35 * state.weather.rain})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of state.rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 4, r.y + 14);
    }
    ctx.stroke();
  }
  // Cold vignette at night.
  const dark = darknessAt(state);
  if (dark > 0.5) {
    const g = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.32, viewW / 2, viewH / 2, viewH * 0.75);
    g.addColorStop(0, 'rgba(8,10,28,0)');
    g.addColorStop(1, 'rgba(8,10,28,0.4)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
