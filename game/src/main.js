// main.js — Ashen Vale: survive the long night.
// One job: own the game state, run the loop, and wire every system together
// (world, player, wolves, crafting, rendering, audio, input, screenshots).

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, nearestNode, drawWorld, clampToWorld } from './world.js';
import { createPlayer, updatePlayer, eatBerry, addFloater, drawPlayer } from './player.js';
import { spawnNightWolves, updateWolves, playerAttack, drawWolves } from './enemies.js';
import { craft, tryLightBeacon, drawBuilt } from './crafting.js';
import { darknessAt, phaseName, drawHUD, drawLighting, drawWeather } from './render.js';
import { stageShot } from './shots.js';
import { mulberry32, hashSeed, clamp } from './random.js';

const DAY_LENGTH = 150; // seconds per full day/night cycle
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedText = params.get('seed') || 'ashen-vale-1';
const shotName = params.get('shot');

const state = {
  seed: hashSeed(seedText),
  rng: mulberry32(hashSeed(seedText)),
  time: { day: 1, t: 0.18, elapsed: 0, isNight: false, nightSpawned: false },
  world: null,
  player: null,
  built: [],
  wolves: [],
  floaters: [],
  ash: [],
  rain: [],
  weather: { rain: 0, rainTimer: 40 + Math.random() * 40 },
  score: { total: 0, gathered: 0, built: 0, wolvesDriven: 0 },
  phase: 'title',
  paused: false,
  objective: 'Gather wood and stone — build the Signal Beacon',
  toast: '',
  toastTimer: 0,
  nearNode: null,
  shake: 0,
  best: 0,
  audio: null,
  input: null,
  camera: { x: 0, y: 0, w: 0, h: 0 },
};

try {
  state.best = Number(window.localStorage.getItem('ashen-vale-best') || 0) || 0;
} catch {
  state.best = 0;
}

state.world = createWorld(state.seed);
state.player = createPlayer(1300, 950);
state.audio = createAudio();
state.input = createInput(canvas);

// Drifting ash motes across the screen.
for (let i = 0; i < 70; i++) {
  state.ash.push({ x: Math.random() * 2000, y: Math.random() * 1200, s: 0.4 + Math.random() * 1.1 });
}
for (let i = 0; i < 90; i++) {
  state.rain.push({ x: Math.random() * 2000, y: Math.random() * 1200, v: 420 + Math.random() * 200 });
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  state.camera.w = canvas.width;
  state.camera.h = canvas.height;
}
window.addEventListener('resize', resize);
resize();

function advanceTime(dt) {
  const t = state.time;
  t.elapsed += dt;
  const prev = t.t;
  t.t += dt / DAY_LENGTH;
  if (t.t >= 1) {
    t.t -= 1;
    t.day += 1;
    t.nightSpawned = false;
    state.score.total += 100;
    state.audio.dawn();
    state.toast = `Day ${t.day} — you survived the night`;
    state.toastTimer = 3;
    if (state.built.some((b) => b.kind === 'beacon' && b.lit)) {
      winGame();
    }
  }
  t.isNight = t.t >= 0.58 && t.t < 0.92;
  // Nightfall: the hunt begins.
  if (t.isNight && !t.nightSpawned) {
    t.nightSpawned = true;
    spawnNightWolves(state);
    state.audio.growl();
    state.toast = 'Night falls — wolves are hunting';
    state.toastTimer = 3;
  }
  // Berry bushes regrow slowly.
  for (const b of state.world.bushes) {
    if (b.berries < 3) {
      b.regrow += dt;
      if (b.regrow > 45) {
        b.berries = 3;
        b.regrow = 0;
      }
    }
  }
  if (prev < 0.5 && t.t >= 0.5) {
    state.audio.chime();
  }
}

function winGame() {
  if (state.phase !== 'playing') return;
  state.phase = 'won';
  state.audio.dawn();
  state.score.total += 500;
  saveBest();
}

function saveBest() {
  if (state.score.total > state.best) {
    state.best = state.score.total;
    try {
      window.localStorage.setItem('ashen-vale-best', String(state.best));
    } catch {
      // Storage unavailable; the best score simply does not persist.
    }
  }
}

function gather(state, node, dt) {
  const p = state.player;
  p.gatherProgress += dt * 1.6;
  if (p.gatherProgress < 1) return;
  p.gatherProgress = 0;
  const n = node.node;
  if (node.kind === 'tree') {
    n.hits += 1;
    state.audio.chop();
    addFloater(state, n.x, n.y - 40, 'thunk', '#e8d8b0');
    if (n.hits >= 3) {
      p.inv.wood += 2;
      state.score.gathered += 2;
      state.audio.pickup();
      addFloater(state, n.x, n.y - 50, '+2 wood', '#ffd76b');
      state.world.trees = state.world.trees.filter((t) => t !== n);
      // A sapling grows back elsewhere so the vale never runs dry.
      state.world.trees.push({ x: 80 + Math.random() * 2440, y: 80 + Math.random() * 1740, size: 0.85, hits: 0, sway: Math.random() * 6 });
    }
  } else if (node.kind === 'rock') {
    n.hits += 1;
    state.audio.chop();
    if (n.hits >= 3) {
      p.inv.stone += 2;
      state.score.gathered += 2;
      state.audio.pickup();
      addFloater(state, n.x, n.y - 30, '+2 stone', '#c9c9d4');
      state.world.rocks = state.world.rocks.filter((r) => r !== n);
      state.world.rocks.push({ x: 80 + Math.random() * 2440, y: 80 + Math.random() * 1740, size: 0.9, hits: 0 });
    }
  } else if (node.kind === 'bush') {
    n.berries = 0;
    n.regrow = 0;
    p.inv.berry += 3;
    state.score.gathered += 3;
    state.audio.pickup();
    addFloater(state, n.x, n.y - 30, '+3 berries', '#ff8fa8');
  } else if (node.kind === 'tuft') {
    n.cut = true;
    p.inv.fiber += 1;
    state.score.gathered += 1;
    state.audio.pickup();
    addFloater(state, n.x, n.y - 24, '+1 fiber', '#b8e6a0');
  }
}

function update(dt) {
  const input = state.input;
  const p = state.player;

  if (state.toastTimer > 0) state.toastTimer -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

  // Floaters drift up and fade.
  for (const f of state.floaters) {
    f.y -= 22 * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);

  // Ash drifts; rain falls.
  for (const m of state.ash) {
    m.x += 12 * dt;
    m.y += 8 * dt;
    if (m.x > canvas.width + 10) m.x = -10;
    if (m.y > canvas.height + 10) m.y = -10;
  }
  state.weather.rainTimer -= dt;
  if (state.weather.rainTimer <= 0) {
    state.weather.rain = state.weather.rain > 0 ? 0 : 0.7;
    state.weather.rainTimer = 35 + Math.random() * 50;
    if (state.weather.rain > 0) state.toast = 'Rain — the fire burns lower';
    if (state.weather.rain > 0) state.toastTimer = 2;
  }
  for (const r of state.rain) {
    r.y += r.v * dt;
    r.x -= 60 * dt;
    if (r.y > canvas.height + 20) {
      r.y = -20;
      r.x = Math.random() * (canvas.width + 200);
    }
  }

  if (state.phase === 'title') {
    if (input.anyKeyPressed || input.mouseClicked) {
      state.phase = 'playing';
      state.audio.unlock();
      state.audio.chime();
    }
    input.consumeFrame();
    return;
  }
  if (state.phase === 'dead' || state.phase === 'won') {
    if ((input.anyKeyPressed || input.mouseClicked) && state.phaseTimer > 1.2) {
      restart();
    }
    state.phaseTimer += dt;
    input.consumeFrame();
    return;
  }
  if (state.paused) {
    input.consumeFrame();
    return;
  }

  advanceTime(dt);
  updatePlayer(state, input, dt);
  updateWolves(state, dt);

  // Gathering: hold E near a node.
  state.nearNode = nearestNode(state);
  if (input.interactHeld && state.nearNode) {
    gather(state, state.nearNode, dt);
  } else {
    p.gatherProgress = 0;
  }
  if (input.interactPressed) {
    tryLightBeacon(state);
  }
  if (input.attackPressed) playerAttack(state);
  if (input.eatPressed) eatBerry(state);
  if (input.craftPressed > 0) craft(state, input.craftPressed);
  if (input.anyKeyPressed) state.audio.unlock();

  // Fire crackle near a lit campfire.
  const nearFire = state.built.some(
    (b) => b.kind === 'campfire' && b.lit && Math.hypot(p.x - b.x, p.y - b.y) < 200,
  );
  if (nearFire && Math.random() < dt * 6) state.audio.crackle();

  // Score follows the day's work.
  state.score.total = state.time.day * 100 + state.score.gathered * 5 + state.score.built * 20 + state.score.wolvesDriven * 25;

  input.consumeFrame();
}

function restart() {
  const best = state.best;
  state.world = createWorld(state.seed + state.time.day);
  state.player = createPlayer(1300, 950);
  state.built = [];
  state.wolves = [];
  state.floaters = [];
  state.time = { day: 1, t: 0.18, elapsed: 0, isNight: false, nightSpawned: false };
  state.score = { total: 0, gathered: 0, built: 0, wolvesDriven: 0 };
  state.phase = 'playing';
  state.objective = 'Gather wood and stone — build the Signal Beacon';
  state.toast = '';
  state.toastTimer = 0;
  state.best = best;
}

function drawTitle() {
  const w = canvas.width;
  const h = canvas.height;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1c2b1e');
  g.addColorStop(0.6, '#3a5232');
  g.addColorStop(1, '#101a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Ember glow.
  const glow = ctx.createRadialGradient(w / 2, h * 0.62, 20, w / 2, h * 0.62, 320);
  glow.addColorStop(0, 'rgba(255,157,46,0.5)');
  glow.addColorStop(1, 'rgba(255,157,46,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('ASHEN VALE', w / 2, h * 0.3);
  ctx.fillStyle = '#e8f0d8';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Survive the long night. Build the beacon. See the dawn.', w / 2, h * 0.3 + 40);
  ctx.fillStyle = '#fff';
  ctx.font = '16px sans-serif';
  const lines = [
    'WASD / arrows — move    Shift — run    E — gather / light the beacon',
    'Space or click — swing    Q — eat a berry    1–5 — craft and build',
    'Chop wood, mine stone, pick berries, cut fiber.',
    'Build a campfire to hold the wolves back — build the Signal Beacon to win.',
    'Hunger and cold are as deadly as teeth. Do not let the fire go out.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.48 + i * 26));
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(state.best > 0 ? `Best score ${state.best} — press any key to survive` : 'Press any key to survive', w / 2, h * 0.48 + 5 * 26 + 30);
}

function drawEnd() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = state.phase === 'won' ? 'rgba(20,40,24,0.62)' : 'rgba(20,10,10,0.82)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.phase === 'won' ? '#ffd76b' : '#ff8f7a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(state.phase === 'won' ? 'DAWN BREAKS' : 'THE VALE CLAIMS YOU', w / 2, h * 0.38);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(
    state.phase === 'won'
      ? 'The beacon is seen. A boat waits at the shore — you survived.'
      : `You survived ${state.time.day} day${state.time.day === 1 ? '' : 's'} in the vale.`,
    w / 2,
    h * 0.38 + 44,
  );
  ctx.font = '16px sans-serif';
  ctx.fillText(`Score ${state.score.total}   •   Best ${state.best}   •   Gathered ${state.score.gathered}   •   Wolves driven off ${state.score.wolvesDriven}`, w / 2, h * 0.38 + 84);
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press any key to try again', w / 2, h * 0.38 + 130);
}

function draw() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (state.phase === 'title') {
    drawTitle();
    return;
  }

  // Camera follows the player, clamped to the world.
  const p = state.player;
  let camX = clamp(p.x - w / 2, 0, 2600 - w);
  let camY = clamp(p.y - h / 2, 0, 1900 - h);
  if (state.shake > 0) {
    camX += (Math.random() - 0.5) * state.shake * 22;
    camY += (Math.random() - 0.5) * state.shake * 22;
  }
  state.camera.x = camX;
  state.camera.y = camY;

  ctx.save();
  ctx.translate(-camX, -camY);
  drawWorld(ctx, state, state.camera);
  drawBuilt(ctx, state);
  drawWolves(ctx, state);
  drawPlayer(ctx, state);
  // Pickup / damage floaters.
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawLighting(ctx, state, w, h, state.camera);
  drawWeather(ctx, state, w, h);
  drawHUD(ctx, state, w, h);

  if (state.phase === 'dead' || state.phase === 'won') drawEnd();
}

// A read-only handle for the maker's own playtests (driving the game through
// the browser's devtools protocol): it exposes the live state and nothing else.
window.__ashenVale = { state };

// Screenshot poses: stage a fixed scene and render one frame, paused.
if (shotName) {
  state.phase = 'playing';
  stageShot(state, shotName);
  resize();
  draw();
  document.title = `Ashen Vale — shot ${shotName}`;
} else {
  state.phaseTimer = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
