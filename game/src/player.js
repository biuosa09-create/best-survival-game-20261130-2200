// player.js — the wanderer Wren for Ashen Vale.
// One job: movement, the survival stats (health, hunger, stamina, warmth)
// and the inventory, plus drawing the character.

import { clamp, distance } from './random.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 1,
    moving: false,
    walkCycle: 0,
    hp: 100,
    hunger: 100,
    stamina: 100,
    warmth: 100,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    hasTorch: false,
    hasSpear: false,
    hasShelter: false,
    swing: 0,
    hurtFlash: 0,
    gatherProgress: 0,
  };
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  const speed = input.sprint && p.stamina > 1 ? 235 : 150;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
    p.moving = true;
    p.walkCycle += dt * 11;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  } else {
    p.moving = false;
  }
  p.x += mx * speed * dt;
  p.y += my * speed * dt;
  p.x = clamp(p.x, 30, 2600 - 30);
  p.y = clamp(p.y, 30, 1900 - 30);

  if (input.sprint && p.moving) p.stamina = Math.max(0, p.stamina - 16 * dt);
  else p.stamina = Math.min(100, p.stamina + 11 * dt);

  // Hunger always drains; sprinting costs more.
  p.hunger = Math.max(0, p.hunger - (0.42 + (input.sprint && p.moving ? 0.35 : 0)) * dt);
  if (p.hunger <= 0) p.hp = Math.max(0, p.hp - 2.2 * dt);

  // Cold at night unless near a lit fire, carrying a torch, or by the shelter.
  if (state.time.isNight) {
    const nearFire = state.built.some(
      (b) => b.kind === 'campfire' && b.lit && distance(p.x, p.y, b.x, b.y) < 170,
    );
    const nearShelter = state.built.some(
      (b) => b.kind === 'shelter' && distance(p.x, p.y, b.x, b.y) < 120,
    );
    if (!nearFire && !p.hasTorch && !nearShelter) {
      p.warmth = Math.max(0, p.warmth - 4 * dt);
      if (p.warmth <= 0) p.hp = Math.max(0, p.hp - 1.1 * dt);
    } else {
      p.warmth = Math.min(100, p.warmth + 14 * dt);
      if (nearShelter) p.hp = Math.min(100, p.hp + 2.5 * dt);
    }
  } else {
    p.warmth = Math.min(100, p.warmth + 8 * dt);
  }

  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 4);
  if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt * 3);

  if (p.hp <= 0 && state.phase === 'playing') {
    state.phase = 'dead';
    state.audio.gameOver();
  }
}

export function eatBerry(state) {
  const p = state.player;
  if (p.inv.berry <= 0) {
    state.toast = 'No berries — pick some from a bush';
    state.toastTimer = 2;
    return;
  }
  p.inv.berry -= 1;
  p.hunger = Math.min(100, p.hunger + 20);
  p.hp = Math.min(100, p.hp + 5);
  state.audio.eat();
  addFloater(state, p.x, p.y - 30, '+20 food', '#ffb347');
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.4 });
}

export function drawPlayer(ctx, state) {
  const p = state.player;
  const bob = p.moving ? Math.sin(p.walkCycle) * 2.5 : 0;
  const blink = p.hurtFlash > 0 && Math.floor(p.hurtFlash * 12) % 2 === 0;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak body.
  ctx.fillStyle = blink ? '#d8d8e8' : '#7a5c9e';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 22 + bob);
  ctx.quadraticCurveTo(p.x - 14, p.y + 2, p.x - 11, p.y + 14);
  ctx.lineTo(p.x + 11, p.y + 14);
  ctx.quadraticCurveTo(p.x + 14, p.y + 2, p.x, p.y - 22 + bob);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = blink ? '#e8e8f8' : '#6b4f8f';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 20 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + p.facing * 3, p.y - 19 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(p.x + p.facing * 5, p.y - 20 + bob, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Tool in hand: spear or hatchet.
  const toolX = p.x + p.facing * 14;
  const toolY = p.y - 6 + bob;
  const swingAngle = p.swing > 0 ? Math.sin(p.swing * Math.PI) * -1.4 * p.facing : 0;
  ctx.save();
  ctx.translate(toolX, toolY);
  ctx.rotate(swingAngle);
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -20);
    ctx.stroke();
    ctx.fillStyle = '#c9c9d4';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(-5, -18);
    ctx.lineTo(5, -18);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -12);
    ctx.stroke();
    ctx.fillStyle = '#b8b8c4';
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.lineTo(10, -12);
    ctx.lineTo(10, -6);
    ctx.lineTo(-2, -8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Torch glow in hand.
  if (p.hasTorch) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x - p.facing * 12, p.y - 8 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
