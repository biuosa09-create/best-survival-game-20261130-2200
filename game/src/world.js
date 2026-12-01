// world.js — the vale itself for Ashen Vale.
// One job: grow a seeded world (trees, rocks, berry bushes, grass, pond, ruins)
// and draw its ground, plus hold the gatherable nodes and their hit points.

import { mulberry32, range, clamp, distance } from './random.js';

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1900;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    flowers: [],
    pond: { x: 1980, y: 420, r: 150 },
    ruins: { x: 1300, y: 950, r: 120 },
  };

  function clearOf(x, y, margin) {
    if (distance(x, y, world.pond.x, world.pond.y) < world.pond.r + margin) return false;
    if (distance(x, y, world.ruins.x, world.ruins.y) < world.ruins.r + margin) return false;
    if (distance(x, y, WORLD_WIDTH / 2, WORLD_HEIGHT / 2) < 190 + margin) return false;
    return true;
  }

  for (let i = 0; i < 90; i++) {
    const x = range(rng, 80, WORLD_WIDTH - 80);
    const y = range(rng, 80, WORLD_HEIGHT - 80);
    if (!clearOf(x, y, 70)) continue;
    world.trees.push({ x, y, size: range(rng, 0.85, 1.3), hits: 0, sway: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 46; i++) {
    const x = range(rng, 80, WORLD_WIDTH - 80);
    const y = range(rng, 80, WORLD_HEIGHT - 80);
    if (!clearOf(x, y, 60)) continue;
    world.rocks.push({ x, y, size: range(rng, 0.8, 1.4), hits: 0 });
  }
  for (let i = 0; i < 34; i++) {
    const x = range(rng, 80, WORLD_WIDTH - 80);
    const y = range(rng, 80, WORLD_HEIGHT - 80);
    if (!clearOf(x, y, 60)) continue;
    world.bushes.push({ x, y, size: range(rng, 0.9, 1.25), berries: 3, regrow: 0 });
  }
  for (let i = 0; i < 130; i++) {
    const x = range(rng, 40, WORLD_WIDTH - 40);
    const y = range(rng, 40, WORLD_HEIGHT - 40);
    if (!clearOf(x, y, 50)) continue;
    world.tufts.push({ x, y, size: range(rng, 0.7, 1.3), cut: false });
  }
  for (let i = 0; i < 60; i++) {
    const x = range(rng, 40, WORLD_WIDTH - 40);
    const y = range(rng, 40, WORLD_HEIGHT - 40);
    if (!clearOf(x, y, 50)) continue;
    world.flowers.push({ x, y, color: ['#e8a2c0', '#f2d06b', '#c9a7e8'][Math.floor(rng() * 3)] });
  }
  return world;
}

// The node the player can gather from right now, or null.
export function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestD = 64;
  for (const t of state.world.trees) {
    const d = distance(p.x, p.y, t.x, t.y);
    if (d < bestD) { bestD = d; best = { kind: 'tree', node: t, label: 'Chop pine (E)' }; }
  }
  for (const r of state.world.rocks) {
    const d = distance(p.x, p.y, r.x, r.y);
    if (d < bestD) { bestD = d; best = { kind: 'rock', node: r, label: 'Mine stone (E)' }; }
  }
  for (const b of state.world.bushes) {
    if (b.berries <= 0) continue;
    const d = distance(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = { kind: 'bush', node: b, label: 'Pick berries (E)' }; }
  }
  for (const g of state.world.tufts) {
    if (g.cut) continue;
    const d = distance(p.x, p.y, g.x, g.y);
    if (d < bestD) { bestD = d; best = { kind: 'tuft', node: g, label: 'Cut fiber grass (E)' }; }
  }
  return best;
}

export function drawWorld(ctx, state, cam) {
  const w = state.world;
  const view = { x0: cam.x - 40, y0: cam.y - 40, x1: cam.x + cam.w + 40, y1: cam.y + cam.h + 40 };

  // Meadow ground with soft patches.
  ctx.fillStyle = '#5d7d43';
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  ctx.fillStyle = '#54743d';
  for (let i = 0; i < 40; i++) {
    const px = ((i * 613) % WORLD_WIDTH);
    const py = ((i * 977) % WORLD_HEIGHT);
    if (px < view.x0 || px > view.x1 || py < view.y0 || py > view.y1) continue;
    ctx.beginPath();
    ctx.ellipse(px, py, 120, 70, (i % 5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6b8a4c';
  for (let i = 0; i < 26; i++) {
    const px = ((i * 431 + 200) % WORLD_WIDTH);
    const py = ((i * 719 + 90) % WORLD_HEIGHT);
    if (px < view.x0 || px > view.x1 || py < view.y0 || py > view.y1) continue;
    ctx.beginPath();
    ctx.ellipse(px, py, 90, 55, (i % 3) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dirt clearing at the camp.
  ctx.fillStyle = '#8a6f4d';
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 170, 130, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d6444';
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 120, 88, 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Pond.
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath();
  ctx.ellipse(w.pond.x, w.pond.y, w.pond.r, w.pond.r * 0.72, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a9db8';
  ctx.beginPath();
  ctx.ellipse(w.pond.x - 18, w.pond.y - 12, w.pond.r * 0.7, w.pond.r * 0.48, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(w.pond.x, w.pond.y, w.pond.r * 0.55, w.pond.r * 0.36, 0.2, 0.4, 2.2);
  ctx.stroke();

  // Ruined stone circle.
  ctx.fillStyle = '#6f6a63';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const sx = w.ruins.x + Math.cos(a) * w.ruins.r * 0.8;
    const sy = w.ruins.y + Math.sin(a) * w.ruins.r * 0.8;
    ctx.fillRect(sx - 9, sy - 22, 18, 44);
  }
  ctx.fillStyle = '#8a8478';
  ctx.beginPath();
  ctx.ellipse(w.ruins.x, w.ruins.y, 46, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowers and grass tufts.
  for (const f of w.flowers) {
    if (f.x < view.x0 || f.x > view.x1 || f.y < view.y0 || f.y > view.y1) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#4c6e35';
  ctx.lineWidth = 2;
  for (const g of w.tufts) {
    if (g.cut || g.x < view.x0 || g.x > view.x1 || g.y < view.y0 || g.y > view.y1) continue;
    const s = g.size;
    ctx.beginPath();
    ctx.moveTo(g.x - 8 * s, g.y);
    ctx.lineTo(g.x - 10 * s, g.y - 14 * s);
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x, g.y - 17 * s);
    ctx.moveTo(g.x + 8 * s, g.y);
    ctx.lineTo(g.x + 10 * s, g.y - 13 * s);
    ctx.stroke();
  }

  // Berry bushes.
  for (const b of w.bushes) {
    if (b.x < view.x0 || b.x > view.x1 || b.y < view.y0 || b.y > view.y1) continue;
    const s = b.size;
    ctx.fillStyle = '#3e6b2f';
    ctx.beginPath();
    ctx.arc(b.x - 10 * s, b.y, 13 * s, 0, Math.PI * 2);
    ctx.arc(b.x + 10 * s, b.y, 13 * s, 0, Math.PI * 2);
    ctx.arc(b.x, b.y - 9 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#d94f6b';
      for (let i = 0; i < b.berries; i++) {
        ctx.beginPath();
        ctx.arc(b.x - 12 * s + i * 11 * s, b.y - 6 * s + (i % 2) * 8 * s, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Rocks.
  for (const r of w.rocks) {
    if (r.x < view.x0 || r.x > view.x1 || r.y < view.y0 || r.y > view.y1) continue;
    const s = r.size;
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(r.x - 18 * s, r.y + 8 * s);
    ctx.lineTo(r.x - 10 * s, r.y - 14 * s);
    ctx.lineTo(r.x + 8 * s, r.y - 16 * s);
    ctx.lineTo(r.x + 18 * s, r.y + 6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9a9b0';
    ctx.beginPath();
    ctx.moveTo(r.x - 10 * s, r.y - 14 * s);
    ctx.lineTo(r.x + 8 * s, r.y - 16 * s);
    ctx.lineTo(r.x + 2 * s, r.y - 4 * s);
    ctx.closePath();
    ctx.fill();
    if (r.hits > 0) {
      ctx.strokeStyle = '#5c5c63';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.x - 6 * s, r.y - 10 * s);
      ctx.lineTo(r.x + 4 * s, r.y + 2 * s);
      ctx.stroke();
    }
  }

  // Pine trees (trunk, then canopy with a sway).
  for (const t of w.trees) {
    if (t.x < view.x0 || t.x > view.x1 || t.y < view.y0 || t.y > view.y1) continue;
    const s = t.size;
    const sway = Math.sin(state.time.elapsed * 0.9 + t.sway) * 2;
    ctx.fillStyle = '#5a3d28';
    ctx.fillRect(t.x - 4 * s, t.y - 6 * s, 8 * s, 16 * s);
    ctx.fillStyle = '#2f5d33';
    ctx.beginPath();
    ctx.moveTo(t.x + sway - 26 * s, t.y - 2 * s);
    ctx.lineTo(t.x + sway, t.y - 46 * s);
    ctx.lineTo(t.x + sway + 26 * s, t.y - 2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a7040';
    ctx.beginPath();
    ctx.moveTo(t.x + sway - 20 * s, t.y - 16 * s);
    ctx.lineTo(t.x + sway, t.y - 52 * s);
    ctx.lineTo(t.x + sway + 20 * s, t.y - 16 * s);
    ctx.closePath();
    ctx.fill();
    if (t.hits > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t.x - 8 * s, t.y - 20 * s);
      ctx.lineTo(t.x + 6 * s, t.y - 30 * s);
      ctx.stroke();
    }
  }
}

export function clampToWorld(x, y) {
  return { x: clamp(x, 30, WORLD_WIDTH - 30), y: clamp(y, 30, WORLD_HEIGHT - 30) };
}
