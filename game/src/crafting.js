// crafting.js — making things in Ashen Vale.
// One job: the recipes, what they cost, and placing the built structures
// (campfire, lean-to, signal beacon) into the world.

import { distance } from './random.js';

export const RECIPES = [
  { key: 1, name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light and warmth; wolves keep their distance' },
  { key: 2, name: 'Torch', cost: { wood: 2, fiber: 1 }, desc: 'Carry light with you at night' },
  { key: 3, name: 'Spear', cost: { wood: 3, stone: 2 }, desc: 'Longer reach, twice the damage' },
  { key: 4, name: 'Lean-to', cost: { wood: 8, fiber: 4 }, desc: 'Rest beside it to slowly heal' },
  { key: 5, name: 'Signal Beacon', cost: { wood: 10, stone: 6, fiber: 4 }, desc: 'Light it, survive till dawn, and be rescued' },
];

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, n]) => (inv[item] || 0) >= n);
}

export function payCost(inv, cost) {
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
}

export function craft(state, key) {
  const recipe = RECIPES.find((r) => r.key === key);
  if (!recipe) return;
  const p = state.player;
  if (!canAfford(p.inv, recipe.cost)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => (p.inv[item] || 0) < n)
      .map(([item, n]) => `${n - (p.inv[item] || 0)} more ${item}`)
      .join(', ');
    state.toast = `Need ${missing} for ${recipe.name}`;
    state.toastTimer = 2.5;
    return;
  }
  if (recipe.name === 'Torch' && p.hasTorch) {
    state.toast = 'You already carry a torch';
    state.toastTimer = 2;
    return;
  }
  if (recipe.name === 'Spear' && p.hasSpear) {
    state.toast = 'You already carry a spear';
    state.toastTimer = 2;
    return;
  }
  if (recipe.name === 'Signal Beacon' && state.built.some((b) => b.kind === 'beacon')) {
    state.toast = 'The beacon already stands';
    state.toastTimer = 2;
    return;
  }
  if (recipe.name === 'Lean-to' && state.built.some((b) => b.kind === 'shelter')) {
    state.toast = 'The lean-to already stands';
    state.toastTimer = 2;
    return;
  }

  payCost(p.inv, recipe.cost);
  state.audio.craft();
  state.score.built += 1;
  if (recipe.name === 'Torch') {
    p.hasTorch = true;
    state.toast = 'Torch lit — the dark is smaller now';
  } else if (recipe.name === 'Spear') {
    p.hasSpear = true;
    state.toast = 'Spear ready — swing with Space or click';
  } else {
    const spot = { x: p.x + p.facing * 46, y: p.y + 30 };
    const kind = recipe.name === 'Campfire' ? 'campfire' : recipe.name === 'Lean-to' ? 'shelter' : 'beacon';
    state.built.push({ kind, x: spot.x, y: spot.y, lit: kind === 'campfire', progress: 0 });
    if (kind === 'beacon') {
      state.toast = 'Beacon built! Press E beside it to light it, then survive till dawn';
      state.objective = 'Light the beacon (E) and survive the night';
    } else if (kind === 'shelter') {
      state.toast = 'Lean-to built — rest near it to heal';
    } else {
      state.toast = 'Campfire lit — wolves will not cross its light';
    }
  }
  state.toastTimer = 3;
}

// Light the beacon when the player stands beside it and presses E.
export function tryLightBeacon(state) {
  const p = state.player;
  const beacon = state.built.find((b) => b.kind === 'beacon');
  if (!beacon || beacon.lit) return false;
  if (distance(p.x, p.y, beacon.x, beacon.y) > 70) return false;
  beacon.lit = true;
  state.audio.chime();
  state.toast = 'The beacon burns! Hold until dawn!';
  state.toastTimer = 3;
  state.objective = 'Survive until dawn — the rescue comes at first light';
  return true;
}

export function drawBuilt(ctx, state) {
  for (const b of state.built) {
    if (b.kind === 'campfire') {
      // Stone ring.
      ctx.fillStyle = '#8d8d94';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Logs.
      ctx.strokeStyle = '#5a3d28';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x - 12, b.y + 6);
      ctx.lineTo(b.x + 12, b.y - 6);
      ctx.moveTo(b.x - 12, b.y - 6);
      ctx.lineTo(b.x + 12, b.y + 6);
      ctx.stroke();
      // Flame.
      const flick = 1 + Math.sin(state.time.elapsed * 9 + b.x) * 0.18;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 26 * flick);
      ctx.quadraticCurveTo(b.x + 10, b.y - 6, b.x, b.y + 4);
      ctx.quadraticCurveTo(b.x - 10, b.y - 6, b.x, b.y - 26 * flick);
      ctx.fill();
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 16 * flick);
      ctx.quadraticCurveTo(b.x + 6, b.y - 2, b.x, b.y + 4);
      ctx.quadraticCurveTo(b.x - 6, b.y - 2, b.x, b.y - 16 * flick);
      ctx.fill();
    } else if (b.kind === 'shelter') {
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.moveTo(b.x - 34, b.y + 18);
      ctx.lineTo(b.x, b.y - 30);
      ctx.lineTo(b.x + 34, b.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8a6b45';
      ctx.beginPath();
      ctx.moveTo(b.x - 26, b.y + 18);
      ctx.lineTo(b.x, b.y - 20);
      ctx.lineTo(b.x + 26, b.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2c1c';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 18, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === 'beacon') {
      // Stone base + timber tower.
      ctx.fillStyle = '#7d7d84';
      ctx.fillRect(b.x - 26, b.y + 8, 52, 14);
      ctx.strokeStyle = '#5a3d28';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(b.x - 18, b.y + 8);
      ctx.lineTo(b.x - 8, b.y - 44);
      ctx.moveTo(b.x + 18, b.y + 8);
      ctx.lineTo(b.x + 8, b.y - 44);
      ctx.moveTo(b.x - 14, b.y - 20);
      ctx.lineTo(b.x + 14, b.y - 20);
      ctx.stroke();
      // Brazier.
      ctx.fillStyle = '#4a4a52';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 46, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      if (b.lit) {
        const flick = 1 + Math.sin(state.time.elapsed * 11) * 0.2;
        ctx.fillStyle = '#ff9d2e';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - 86 * flick);
        ctx.quadraticCurveTo(b.x + 14, b.y - 56, b.x, b.y - 44);
        ctx.quadraticCurveTo(b.x - 14, b.y - 56, b.x, b.y - 86 * flick);
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - 70 * flick);
        ctx.quadraticCurveTo(b.x + 8, b.y - 52, b.x, b.y - 44);
        ctx.quadraticCurveTo(b.x - 8, b.y - 52, b.x, b.y - 70 * flick);
        ctx.fill();
      } else {
        ctx.fillStyle = '#c9c9d4';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('unlit — press E', b.x, b.y - 58);
      }
    }
  }
}
