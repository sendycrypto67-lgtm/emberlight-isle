// The screenshot scenes behind ?shot=night|day|build|rescue. Each one stages a real
// game state through the world's own structures — a fresh island from a fixed seed,
// then the same steps a player would take — and the real renderer paints it, so the
// frame is what the game genuinely looks like at that moment.

import { BUILD, CYCLE, DAY_LENGTH, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

const IDLE = { mx: 0, my: 0, swing: false, swingAngle: 0, build: null, buildX: 0, buildY: 0, eat: false };

function runSteps(world, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i += 1) world.step(STEP, IDLE);
}

function fireAt(world, x, y, kind) {
  world.state.fires.push({ x, y, kind, light: kind === 'campfire' ? 260 : 170 });
}

function wolfAt(world, x, y) {
  world.state.wolves.push({ x, y, hp: 3, angle: 0, biteCd: 0, stuck: 0, chewT: 0, fleeing: false });
}

/**
 * Set `world` to the named scene and return what to draw over it: the screen, the best
 * score to show, and (for the build scene) the build ghost to paint.
 */
export function stageShot(name, world) {
  const s = world.state;
  if (name === 'day') {
    world.reset(3);
    s.time = 30;
    s.inv.wood = 6;
    s.inv.berry = 2;
    // Chop the pine nearest the island's heart, so the tree reads big in frame.
    let tree = s.nodes.trees[0];
    let bestD = Infinity;
    for (const t of s.nodes.trees) {
      if (t.kind !== 'pine') continue;
      const d = (t.x - 1200) * (t.x - 1200) + (t.y - 800) * (t.y - 800);
      if (d < bestD) { bestD = d; tree = t; }
    }
    s.player.x = tree.x - 62;
    s.player.y = tree.y + 10;
    const angle = Math.atan2(tree.y - s.player.y, tree.x - s.player.x);
    // A real chop: one swing at the tree, then a few frames for the chips to fly.
    world.step(STEP, { ...IDLE, swing: true, swingAngle: angle });
    runSteps(world, 0.4);
    return { screen: SCREEN_PLAY, best: 0, buildKind: null, mouse: null };
  }
  if (name === 'build') {
    world.reset(11);
    s.time = 55;
    s.day = 1;
    s.inv.wood = 14;
    s.inv.stone = 9;
    s.inv.fiber = 4;
    s.inv.berry = 5;
    s.player.x = 1200;
    s.player.y = 860;
    fireAt(world, 1150, 780, 'campfire');
    fireAt(world, 1280, 800, 'torch');
    s.walls.push({ x: 1090, y: 830, hp: 3 });
    s.walls.push({ x: 1090, y: 890, hp: 3 });
    runSteps(world, 1.2);
    return {
      screen: SCREEN_PLAY,
      best: 120,
      buildKind: 'wall',
      mouse: { x: 640 + 90, y: 360 + 60, inside: true },
    };
  }
  if (name === 'rescue') {
    world.reset(5);
    s.time = CYCLE * 2 + 20;
    s.day = 3;
    s.inv.wood = 4;
    s.inv.stone = 2;
    // The pyre stands up-left of the survivor, clear of the centred RESCUED text.
    s.player.x = 1150;
    s.player.y = 900;
    s.player.face = Math.atan2(780 - 900, 950 - 1150);
    s.player.hp = 82;
    s.player.hunger = 61;
    s.pyre = { x: 950, y: 780, lit: true, litT: 2.2 };
    s.gathered = 41;
    s.slain = 2;
    s.score = 2 * 100 + 41 * 2 + 2 * 25 + 500;
    runSteps(world, 0.8);
    return { screen: SCREEN_WIN, best: 832, buildKind: null, mouse: null };
  }
  // Default: the night scene, the cover. Day 2, a campfire holding, three wolves
  // pacing the edge of its light.
  world.reset(7);
  s.time = CYCLE + DAY_LENGTH + 12;
  s.day = 2;
  s.isNight = true;
  s.inv.wood = 12;
  s.inv.stone = 8;
  s.inv.berry = 4;
  s.inv.fiber = 3;
  s.player.x = 1200;
  s.player.y = 850;
  s.player.hp = 78;
  s.player.hunger = 54;
  fireAt(world, 1200, 770, 'campfire');
  wolfAt(world, 1200 + Math.cos(3.5) * 225, 770 + Math.sin(3.5) * 225);
  wolfAt(world, 1200 + Math.cos(4.4) * 225, 770 + Math.sin(4.4) * 225);
  wolfAt(world, 1200 + Math.cos(5.6) * 225, 770 + Math.sin(5.6) * 225);
  s.gathered = 23;
  s.score = 100 + 23 * 2;
  s.message = 'Night 2 — the wolves circle the firelight.';
  s.messageT = 6;
  runSteps(world, 1.5);
  return { screen: SCREEN_PLAY, best: 146, buildKind: null, mouse: null };
}
