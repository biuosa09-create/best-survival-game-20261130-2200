// shots.js — staged scenes for the entry's screenshots.
// One job: given ?shot=<name>&seed=<n>, arrange the game into a fixed,
// readable scene (a real render of the game's own code, paused) so each
// screenshot shows the survival game at its best.

import { createPlayer } from './player.js';

export const SHOT_NAMES = ['cover', 'day', 'night', 'dawn'];

export function stageShot(state, name) {
  const p = state.player;
  const cx = 1300;
  const cy = 950;

  // A well-stocked wanderer for every shot.
  p.inv = { wood: 9, stone: 7, berry: 5, fiber: 6 };
  p.hp = 86;
  p.hunger = 74;
  p.stamina = 90;
  p.warmth = 88;
  p.x = cx;
  p.y = cy;
  p.facing = 1;
  state.phase = 'playing';
  state.paused = true;
  state.wolves = [];
  state.built = [];
  state.floaters = [];
  state.toast = '';
  state.toastTimer = 0;

  if (name === 'cover') {
    // Dusk: campfire lit, lean-to built, two wolves at the fire's edge.
    state.time.day = 2;
    state.time.t = 0.47;
    state.time.isNight = false;
    state.score.total = 640;
    state.score.wolvesDriven = 2;
    state.built.push({ kind: 'campfire', x: cx - 90, y: cy + 40, lit: true });
    state.built.push({ kind: 'shelter', x: cx + 130, y: cy + 60, lit: false });
    p.hasTorch = true;
    p.hasSpear = true;
    p.x = cx - 10;
    p.y = cy + 10;
    state.wolves.push({ x: cx + 240, y: cy - 60, hp: 4, state: 'circle', speed: 118, attackCooldown: 0, growlCooldown: 3, flash: 0, phase: 0.5 });
    state.wolves.push({ x: cx - 260, y: cy + 120, hp: 3, state: 'circle', speed: 118, attackCooldown: 0, growlCooldown: 5, flash: 0, phase: 2.1 });
    state.objective = 'Gather wood and stone — build the Signal Beacon';
    state.toast = 'Campfire lit — wolves will not cross its light';
    state.toastTimer = 99;
  } else if (name === 'day') {
    // Bright morning: chopping a pine beside a berry bush.
    state.time.day = 1;
    state.time.t = 0.2;
    state.time.isNight = false;
    state.score.total = 320;
    const tree = state.world.trees[0];
    if (tree) {
      tree.x = cx + 70;
      tree.y = cy - 20;
      tree.hits = 2;
    }
    const bush = state.world.bushes[0];
    if (bush) {
      bush.x = cx - 120;
      bush.y = cy - 60;
      bush.berries = 3;
    }
    p.hasTorch = false;
    p.hasSpear = false;
    p.swing = 0.6;
    p.gatherProgress = 0.66;
    state.nearNode = { kind: 'tree', node: tree, label: 'Chop pine (E)' };
    state.objective = 'Gather wood and stone — build the Signal Beacon';
  } else if (name === 'night') {
    // Deep night: torch in hand, a wolf closing in, campfire behind.
    state.time.day = 3;
    state.time.t = 0.72;
    state.time.isNight = true;
    state.score.total = 480;
    state.score.wolvesDriven = 1;
    state.built.push({ kind: 'campfire', x: cx - 140, y: cy + 70, lit: true });
    p.hasTorch = true;
    p.hasSpear = true;
    p.x = cx;
    p.y = cy;
    state.wolves.push({ x: cx + 120, y: cy - 30, hp: 4, state: 'chase', speed: 118, attackCooldown: 0, growlCooldown: 3, flash: 0, phase: 1.2 });
    state.wolves.push({ x: cx + 300, y: cy + 90, hp: 4, state: 'stalk', speed: 118, attackCooldown: 0, growlCooldown: 6, flash: 0, phase: 3.4 });
    p.warmth = 64;
    state.objective = 'Survive the night — dawn is coming';
    state.toast = 'Wolves hunt at night — stay near the fire';
    state.toastTimer = 99;
  } else if (name === 'dawn') {
    // Victory dawn: the beacon burns, the sun rises, wolves flee.
    state.time.day = 4;
    state.time.t = 0.96;
    state.time.isNight = false;
    state.built.push({ kind: 'beacon', x: cx + 60, y: cy - 40, lit: true });
    state.built.push({ kind: 'campfire', x: cx - 120, y: cy + 60, lit: true });
    p.hasTorch = false;
    p.hasSpear = true;
    p.x = cx - 30;
    p.y = cy + 30;
    state.score.total = 1240;
    state.score.wolvesDriven = 5;
    state.score.gathered = 42;
    state.objective = 'Dawn breaks — the beacon is seen. You survived!';
    state.phase = 'won';
    state.toast = '';
    state.toastTimer = 0;
  }
  // Recompute derived time fields the renderer reads.
  state.time.elapsed = 12;
}
