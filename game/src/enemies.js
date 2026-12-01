// enemies.js — the ash-wolves of Ashen Vale.
// One job: wolf spawning at night, the chase-and-circle hunt, attacks, and
// what happens when the player fights one off.

import { distance, clamp } from './random.js';

export function createWolf(x, y) {
  return {
    x,
    y,
    hp: 4,
    state: 'stalk',
    speed: 118,
    attackCooldown: 0,
    growlCooldown: 2 + Math.random() * 3,
    flash: 0,
    phase: Math.random() * Math.PI * 2,
  };
}

export function spawnNightWolves(state) {
  const p = state.player;
  const want = 2 + Math.min(2, state.time.day - 1);
  const alive = state.wolves.filter((w) => w.hp > 0).length;
  for (let i = alive; i < want; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 420 + Math.random() * 220;
    const x = clamp(p.x + Math.cos(angle) * dist, 40, 2560);
    const y = clamp(p.y + Math.sin(angle) * dist, 40, 1860);
    state.wolves.push(createWolf(x, y));
  }
}

function nearLitFire(state, x, y, radius) {
  return state.built.some(
    (b) => b.kind === 'campfire' && b.lit && distance(x, y, b.x, b.y) < radius,
  );
}

export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.hp <= 0) continue;
    if (w.attackCooldown > 0) w.attackCooldown -= dt;
    if (w.growlCooldown > 0) w.growlCooldown -= dt;
    if (w.flash > 0) w.flash -= dt * 4;
    w.phase += dt * 6;

    const d = distance(w.x, w.y, p.x, p.y);
    const fireNear = nearLitFire(state, w.x, w.y, 150);
    const playerByFire = nearLitFire(state, p.x, p.y, 170);

    if (state.time.isNight === false && w.state !== 'flee') {
      // Dawn breaks the hunt: wolves melt back into the treeline.
      w.state = 'flee';
    }

    if (w.state === 'flee') {
      const dx = w.x - p.x;
      const dy = w.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      w.x += (dx / len) * 190 * dt;
      w.y += (dy / len) * 190 * dt;
      if (d > 700) w.hp = 0;
      continue;
    }

    if (fireNear || (playerByFire && d < 170)) {
      // A lit fire holds them at the edge of its light: they circle, snarling.
      w.state = 'circle';
      const dx = w.x - p.x;
      const dy = w.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const tx = p.x + (dx / len) * 165;
      const ty = p.y + (dy / len) * 165;
      const orbit = 0.9;
      w.x += ((tx - w.x) * 0.8 + -((ty - w.y) / len) * orbit * 40) * dt;
      w.y += ((ty - w.y) * 0.8 + ((tx - w.x) / len) * orbit * 40) * dt;
      if (w.growlCooldown <= 0) {
        state.audio.growl();
        w.growlCooldown = 4 + Math.random() * 3;
      }
      continue;
    }

    if (d > 260) {
      w.state = 'stalk';
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const len = Math.hypot(dx, dy) || 1;
      w.x += (dx / len) * w.speed * 0.7 * dt;
      w.y += (dy / len) * w.speed * 0.7 * dt;
    } else if (d > 42) {
      w.state = 'chase';
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const len = Math.hypot(dx, dy) || 1;
      w.x += (dx / len) * w.speed * dt;
      w.y += (dy / len) * w.speed * dt;
      if (w.growlCooldown <= 0) {
        state.audio.growl();
        w.growlCooldown = 5 + Math.random() * 4;
      }
    } else {
      w.state = 'attack';
      if (w.attackCooldown <= 0) {
        w.attackCooldown = 1.1;
        p.hp = Math.max(0, p.hp - 12);
        p.hurtFlash = 1;
        const dx = p.x - w.x;
        const dy = p.y - w.y;
        const len = Math.hypot(dx, dy) || 1;
        p.x = clamp(p.x + (dx / len) * 26, 30, 2570);
        p.y = clamp(p.y + (dy / len) * 26, 30, 1870);
        state.audio.hurt();
        state.shake = 0.35;
      }
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}

// The player's swing: hit every wolf in range in front of the player.
export function playerAttack(state) {
  const p = state.player;
  if (p.swing > 0) return;
  p.swing = 1;
  const dmg = p.hasSpear ? 2 : 1;
  const reach = p.hasSpear ? 78 : 62;
  let hitAny = false;
  for (const w of state.wolves) {
    if (w.hp <= 0) continue;
    const d = distance(p.x, p.y, w.x, w.y);
    if (d > reach) continue;
    const facingOk = (w.x - p.x) * p.facing >= -10;
    if (!facingOk) continue;
    w.hp -= dmg;
    w.flash = 1;
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    w.x = clamp(w.x + (dx / len) * 30, 40, 2560);
    w.y = clamp(w.y + (dy / len) * 30, 40, 1860);
    hitAny = true;
    if (w.hp <= 0) {
      state.score.wolvesDriven += 1;
      state.audio.wolfDie();
      state.floaters.push({ x: w.x, y: w.y - 24, text: 'Wolf driven off!', color: '#ffd76b', life: 1.4 });
    }
  }
  state.audio.chop();
  if (!hitAny) state.audio.pickup();
}

export function drawWolves(ctx, state) {
  for (const w of state.wolves) {
    if (w.hp <= 0) continue;
    const bob = Math.sin(w.phase) * 2;
    const facing = state.player.x >= w.x ? 1 : -1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 12, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = w.flash > 0 ? '#c9c9d6' : '#5a5a66';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + bob, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    ctx.beginPath();
    ctx.arc(w.x + facing * 20, w.y - 6 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(w.x + facing * 14, w.y - 12 + bob);
    ctx.lineTo(w.x + facing * 18, w.y - 22 + bob);
    ctx.lineTo(w.x + facing * 24, w.y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    // Snout.
    ctx.fillStyle = '#43434e';
    ctx.beginPath();
    ctx.ellipse(w.x + facing * 28, w.y - 4 + bob, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#4a4a56';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w.x - facing * 20, w.y + bob);
    ctx.quadraticCurveTo(w.x - facing * 34, w.y - 6 + bob, w.x - facing * 30, w.y - 14 + bob);
    ctx.stroke();
    // Glowing eyes.
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(w.x + facing * 22, w.y - 8 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
    // Health pips.
    if (w.hp < 4) {
      ctx.fillStyle = '#222';
      ctx.fillRect(w.x - 14, w.y - 30 + bob, 28, 4);
      ctx.fillStyle = '#ff5a4e';
      ctx.fillRect(w.x - 14, w.y - 30 + bob, 28 * (w.hp / 4), 4);
    }
  }
}
