// Emberlight Isle — the world: one stranded forager, an island of things to gather,
// a fire to build before dark, and wolves that hunt at night.
//
// The loop: chop trees and crack rocks by day, pick berries, build a campfire so the night
// has a lit circle the wolves will not enter, and raise a signal pyre (20 wood, 10 stone)
// to be rescued. Hunger drains all the time; an empty belly drains health. A slain wolf
// drops meat, the best food there is.

import { BUILD, BUILD_ORDER, CYCLE, COUNTS, DAY_LENGTH, NIGHT_LENGTH, NODE, PLAYER, SCORE, STEP, VITALS, WOLF, WORLD } from './config.js';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const EVENT_HIT = 4;
export const EVENT_PICKUP = 8;
export const EVENT_BUILD = 16;
export const EVENT_HURT = 32;
export const EVENT_EAT = 64;
export const EVENT_WOLF = 128;
export const EVENT_DAY = 256;

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** How dark the sky is, 0 (noon) to 1 (midnight), from the seconds into the cycle. */
export function cycleDarkness(t) {
  if (t < DAY_LENGTH - 10) return 0;
  if (t < DAY_LENGTH) return 0.55 * ((t - (DAY_LENGTH - 10)) / 10);
  if (t < DAY_LENGTH + 5) return 0.55 + 0.45 * ((t - DAY_LENGTH) / 5);
  if (t < CYCLE - 10) return 1;
  return 1 - (t - (CYCLE - 10)) / 10;
}

export function createWorld(random) {
  const state = {
    time: 0,
    day: 1,
    isNight: false,
    seed: 1,
    player: { x: 1200, y: 800, hp: 100, hunger: 100, face: -Math.PI / 2, swingT: 0, swingAngle: 0, invuln: 0, moving: false, walkPhase: 0 },
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    gathered: 0,
    slain: 0,
    nodes: { trees: [], rocks: [], bushes: [], grass: [] },
    wolves: [],
    fires: [],
    walls: [],
    pyre: null,
    particles: [],
    floaters: [],
    pond: { x: 0, y: 0, rx: 0, ry: 0 },
    decor: { tufts: [], flowers: [], stars: [] },
    score: 0,
    rescueT: 0,
    message: '',
    messageT: 0,
    over: false,
    won: false,
  };

  function scatter(count, minR, margin) {
    const pts = [];
    let guard = 0;
    while (pts.length < count && guard < count * 40) {
      guard += 1;
      const x = random.range(margin, WORLD.width - margin);
      const y = random.range(margin, WORLD.height - margin);
      if (dist2(x, y, 1200, 800) < minR * minR) continue;
      if (dist2(x, y, state.pond.x, state.pond.y) < (state.pond.rx + 90) * (state.pond.rx + 90)) continue;
      let ok = true;
      for (const p of pts) {
        if (dist2(x, y, p.x, p.y) < 95 * 95) { ok = false; break; }
      }
      if (ok) pts.push({ x, y });
    }
    return pts;
  }

  function reset(seed) {
    state.seed = seed;
    state.time = 0;
    state.day = 1;
    state.isNight = false;
    state.player = { x: 1200, y: 800, hp: 100, hunger: 100, face: -Math.PI / 2, swingT: 0, swingAngle: 0, invuln: 0, moving: false, walkPhase: 0 };
    state.inv = { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 };
    state.gathered = 0;
    state.slain = 0;
    state.wolves = [];
    state.fires = [];
    state.walls = [];
    state.pyre = null;
    state.particles = [];
    state.floaters = [];
    state.score = 0;
    state.rescueT = 0;
    state.message = 'Gather wood and stone. Build a campfire before nightfall.';
    state.messageT = 6;
    state.over = false;
    state.won = false;
    // A fresh island for this seed: the pond first, so nothing spawns in it.
    state.pond = { x: random.range(420, 1980), y: random.range(320, 1280), rx: random.range(150, 210), ry: random.range(95, 130) };
    if (dist2(state.pond.x, state.pond.y, 1200, 800) < 420 * 420) {
      state.pond.x = 480;
      state.pond.y = 380;
    }
    state.nodes.trees = scatter(COUNTS.trees, 170, 90).map((p) => ({ ...p, hp: NODE.tree.hits, maxHp: NODE.tree.hits, kind: random.pick(['pine', 'pine', 'oak']), sway: random.range(0, TAU) }));
    state.nodes.rocks = scatter(COUNTS.rocks, 170, 90).map((p) => ({ ...p, hp: NODE.rock.hits, maxHp: NODE.rock.hits, r: random.range(20, 30) }));
    state.nodes.bushes = scatter(COUNTS.bushes, 150, 90).map((p) => ({ ...p, berries: 3, regrow: 0 }));
    state.nodes.grass = scatter(COUNTS.grass, 130, 70).map((p) => ({ ...p, alive: true }));
    state.decor.tufts = scatter(160, 0, 40).map((p) => ({ ...p, h: random.range(6, 13) }));
    state.decor.flowers = scatter(46, 0, 40).map((p) => ({ ...p, color: random.pick(['#e8e06a', '#e89ac0', '#f2f2f2', '#c98ae8']) }));
    state.decor.stars = [];
    for (let i = 0; i < 90; i += 1) state.decor.stars.push({ x: random.range(0, 1280), y: random.range(0, 420), r: random.range(0.6, 1.8) });
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random.range(0, TAU);
      const s = random.range(speed * 0.4, speed);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: random.range(0.35, 0.7), maxLife: 0.7, size: random.range(2, 4.5), color, grav: 260 });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, life: 1.1, color });
  }

  function say(text, seconds) {
    state.message = text;
    state.messageT = seconds;
  }

  function nearestFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const f of state.fires) {
      const d = dist2(x, y, f.x, f.y);
      if (d < bestD) { bestD = d; best = f; }
    }
    if (state.pyre) {
      const d = dist2(x, y, state.pyre.x, state.pyre.y);
      if (d < bestD) { bestD = d; best = { x: state.pyre.x, y: state.pyre.y, light: BUILD.pyre.light, keepOut: 0 }; }
    }
    return best === null ? null : { fire: best, d: Math.sqrt(bestD) };
  }

  function pushOutCircle(x, y, radius, cx, cy, cr) {
    const d2 = dist2(x, y, cx, cy);
    const min = radius + cr;
    if (d2 < min * min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      const push = (min - d) / d;
      return { x: x + (x - cx) * push, y: y + (y - cy) * push, hit: true };
    }
    return { x, y, hit: false };
  }

  function canAfford(kind) {
    const c = BUILD[kind];
    return (state.inv.wood >= (c.wood || 0)) && (state.inv.stone >= (c.stone || 0)) && (state.inv.fiber >= (c.fiber || 0));
  }

  function tryBuild(kind, x, y) {
    if (!canAfford(kind)) { say(`Not enough for a ${BUILD[kind].label}.`, 2); return 0; }
    const d = Math.sqrt(dist2(x, y, state.player.x, state.player.y));
    if (d > 170) { say('Too far away to build there.', 2); return 0; }
    if (x < 60 || x > WORLD.width - 60 || y < 60 || y > WORLD.height - 60) return 0;
    for (const t of state.nodes.trees) if (dist2(x, y, t.x, t.y) < 70 * 70) return 0;
    for (const r of state.nodes.rocks) if (dist2(x, y, r.x, r.y) < 60 * 60) return 0;
    for (const f of state.fires) if (dist2(x, y, f.x, f.y) < 80 * 80) return 0;
    for (const w of state.walls) if (dist2(x, y, w.x, w.y) < 56 * 56) return 0;
    if (state.pyre && dist2(x, y, state.pyre.x, state.pyre.y) < 110 * 110) return 0;
    const c = BUILD[kind];
    state.inv.wood -= c.wood || 0;
    state.inv.stone -= c.stone || 0;
    state.inv.fiber -= c.fiber || 0;
    if (kind === 'campfire') state.fires.push({ x, y, kind: 'campfire', light: BUILD.campfire.light });
    else if (kind === 'torch') state.fires.push({ x, y, kind: 'torch', light: BUILD.torch.light });
    else if (kind === 'wall') state.walls.push({ x, y, hp: 3 });
    else if (kind === 'pyre') {
      state.pyre = { x, y, lit: true, litT: 0 };
      state.rescueT = 0;
      say('The signal pyre is lit! Hold on until rescue comes.', 4);
      return EVENT_BUILD;
    }
    burst(x, y, '#d8c49a', 10, 70);
    floater(x, y - 24, BUILD[kind].label, '#f2ede0');
    say(kind === 'campfire' ? 'Campfire lit. Its light keeps the wolves out.' : `${BUILD[kind].label} built.`, 2.5);
    return EVENT_BUILD;
  }

  function swingAt(angle) {
    const p = state.player;
    p.swingT = PLAYER.swingCooldown;
    p.swingAngle = angle;
    let events = 0;
    // Wolves first: the closest wolf inside the arc takes the hit.
    let bestWolf = null;
    let bestWolfD = Infinity;
    for (const w of state.wolves) {
      const d = Math.sqrt(dist2(p.x, p.y, w.x, w.y));
      if (d < PLAYER.swingRange + WOLF.radius && Math.abs(angleDiff(Math.atan2(w.y - p.y, w.x - p.x), angle)) < PLAYER.swingArc / 2 && d < bestWolfD) {
        bestWolf = w;
        bestWolfD = d;
      }
    }
    if (bestWolf) {
      bestWolf.hp -= 1;
      const a = Math.atan2(bestWolf.y - p.y, bestWolf.x - p.x);
      bestWolf.x += Math.cos(a) * 26;
      bestWolf.y += Math.sin(a) * 26;
      burst(bestWolf.x, bestWolf.y, '#c9c9d4', 8, 90);
      events |= EVENT_HIT;
      if (bestWolf.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(bestWolf), 1);
        state.slain += 1;
        state.inv.meat += WOLF.meat;
        floater(bestWolf.x, bestWolf.y - 20, `+${WOLF.meat} Meat`, '#f2a33c');
        say('Wolf down. It dropped meat — good food.', 2.5);
      }
      return events;
    }
    // Then the nearest harvestable node inside the arc.
    const targets = [];
    for (const t of state.nodes.trees) targets.push({ x: t.x, y: t.y, r: 26, node: t, kind: 'tree' });
    for (const r of state.nodes.rocks) targets.push({ x: r.x, y: r.y, r: r.r + 6, node: r, kind: 'rock' });
    for (const b of state.nodes.bushes) if (b.berries > 0) targets.push({ x: b.x, y: b.y, r: 24, node: b, kind: 'bush' });
    for (const g of state.nodes.grass) if (g.alive) targets.push({ x: g.x, y: g.y, r: 18, node: g, kind: 'grass' });
    let best = null;
    let bestD = Infinity;
    for (const t of targets) {
      const d = Math.sqrt(dist2(p.x, p.y, t.x, t.y));
      if (d < PLAYER.gatherRange + t.r && Math.abs(angleDiff(Math.atan2(t.y - p.y, t.x - p.x), angle)) < PLAYER.swingArc / 2 && d < bestD) {
        best = t;
        bestD = d;
      }
    }
    if (!best) return events;
    const spec = NODE[best.kind];
    if (best.kind === 'bush') {
      state.inv.berry += spec.perHit;
      best.node.berries = 0;
      best.node.regrow = CYCLE;
      state.gathered += spec.perHit;
      burst(best.x, best.y, '#d84a5a', 8, 60);
      floater(best.x, best.y - 22, `+${spec.perHit} Berries`, '#e87a8a');
      events |= EVENT_PICKUP;
      return events;
    }
    if (best.kind === 'grass') {
      state.inv.fiber += spec.perHit;
      best.node.alive = false;
      state.gathered += spec.perHit;
      burst(best.x, best.y, '#b9d18a', 6, 60);
      floater(best.x, best.y - 20, '+1 Fiber', '#b9d18a');
      events |= EVENT_PICKUP;
      return events;
    }
    best.node.hp -= 1;
    state.inv[spec.kind] += spec.perHit;
    state.gathered += spec.perHit;
    burst(best.x, best.y, best.kind === 'tree' ? '#7a9a55' : '#9a9aa2', 9, 80);
    floater(best.x, best.y - 26, `+${spec.perHit} ${spec.kind === 'wood' ? 'Wood' : 'Stone'}`, '#f2ede0');
    events |= EVENT_PICKUP;
    if (best.node.hp <= 0) {
      state.inv[spec.kind] += spec.fellBonus;
      if (best.kind === 'tree') state.nodes.trees.splice(state.nodes.trees.indexOf(best.node), 1);
      else state.nodes.rocks.splice(state.nodes.rocks.indexOf(best.node), 1);
      floater(best.x, best.y - 44, `+${spec.fellBonus} bonus`, '#ffd23f');
    }
    return events;
  }

  function spawnWolves() {
    const count = Math.min(2 + state.day, 6);
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, TAU);
      const d = random.range(620, 780);
      const x = Math.max(40, Math.min(WORLD.width - 40, state.player.x + Math.cos(a) * d));
      const y = Math.max(40, Math.min(WORLD.height - 40, state.player.y + Math.sin(a) * d));
      state.wolves.push({ x, y, hp: WOLF.hp, angle: 0, biteCd: 0, stuck: 0, chewT: 0, fleeing: false });
    }
  }

  function step(dt, input) {
    let events = 0;
    const p = state.player;
    if (state.over || state.won) {
      updateAmbient(dt);
      return events;
    }
    const prevCycle = state.time % CYCLE;
    state.time += dt;
    const cycle = state.time % CYCLE;
    // Nightfall and dawn, detected by crossing the boundary.
    if (prevCycle < DAY_LENGTH && cycle >= DAY_LENGTH) {
      state.isNight = true;
      spawnWolves();
      say(`Night ${state.day} falls — wolves are coming! Stay near the fire.`, 4);
      events |= EVENT_WOLF;
    }
    if (prevCycle > cycle) {
      state.isNight = false;
      state.day += 1;
      for (const w of state.wolves) w.fleeing = true;
      for (const b of state.nodes.bushes) if (b.berries === 0) { b.berries = 3; b.regrow = 0; }
      for (const g of state.nodes.grass) g.alive = true;
      say(`Day ${state.day}. The wolves fled at dawn.`, 3.5);
      events |= EVENT_DAY;
    }
    if (state.messageT > 0) state.messageT -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.swingT > 0) p.swingT -= dt;

    // Movement.
    const mx = input.mx || 0;
    const my = input.my || 0;
    const len = Math.hypot(mx, my);
    p.moving = len > 0.01;
    if (p.moving) {
      const nx = p.x + (mx / len) * PLAYER.speed * dt;
      const ny = p.y + (my / len) * PLAYER.speed * dt;
      p.face = Math.atan2(my, mx);
      p.walkPhase += dt * 11;
      p.x = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, nx));
      p.y = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, ny));
      for (const t of state.nodes.trees) {
        const r = pushOutCircle(p.x, p.y, PLAYER.radius, t.x, t.y, 20);
        p.x = r.x; p.y = r.y;
      }
      for (const r of state.nodes.rocks) {
        const o = pushOutCircle(p.x, p.y, PLAYER.radius, r.x, r.y, r.r);
        p.x = o.x; p.y = o.y;
      }
      for (const w of state.walls) {
        const o = pushOutCircle(p.x, p.y, PLAYER.radius, w.x, w.y, 24);
        p.x = o.x; p.y = o.y;
      }
    }

    // Hunger, then health when starving.
    p.hunger = Math.max(0, p.hunger - VITALS.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.hp -= VITALS.starveDrain * dt;
      if (random.chance(dt * 0.5)) say('You are starving! Eat berries or meat (E).', 2);
    }

    // Actions.
    if (input.swing && p.swingT <= 0) events |= swingAt(input.swingAngle);
    if (input.build) events |= tryBuild(input.build, input.buildX, input.buildY);
    if (input.eat) {
      if (state.inv.meat > 0) {
        state.inv.meat -= 1;
        p.hunger = Math.min(VITALS.hungerMax, p.hunger + VITALS.meatFood);
        floater(p.x, p.y - 30, `+${VITALS.meatFood} food`, '#f2a33c');
        events |= EVENT_EAT;
      } else if (state.inv.berry > 0) {
        state.inv.berry -= 1;
        p.hunger = Math.min(VITALS.hungerMax, p.hunger + VITALS.berryFood);
        floater(p.x, p.y - 30, `+${VITALS.berryFood} food`, '#e87a8a');
        events |= EVENT_EAT;
      } else {
        say('Nothing to eat. Pick berries from bushes.', 2);
      }
    }

    // Wolves.
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const w = state.wolves[i];
      if (w.biteCd > 0) w.biteCd -= dt;
      const dPlayer = Math.sqrt(dist2(w.x, w.y, p.x, p.y));
      if (w.fleeing) {
        const a = Math.atan2(w.y - p.y, w.x - p.x);
        w.x += Math.cos(a) * WOLF.speed * 1.15 * dt;
        w.y += Math.sin(a) * WOLF.speed * 1.15 * dt;
        w.angle = a;
        if (w.x < -60 || w.x > WORLD.width + 60 || w.y < -60 || w.y > WORLD.height + 60) state.wolves.splice(i, 1);
        continue;
      }
      // A wolf will not step into a campfire's lit circle; it paces the edge instead.
      const near = nearestFire(w.x, w.y);
      let tx = p.x;
      let ty = p.y;
      let speed = WOLF.speed;
      if (near && near.d < BUILD.campfire.keepOut) {
        const a = Math.atan2(w.y - near.fire.y, w.x - near.fire.x);
        const orbit = a + dt * 0.55;
        tx = near.fire.x + Math.cos(orbit) * BUILD.campfire.keepOut;
        ty = near.fire.y + Math.sin(orbit) * BUILD.campfire.keepOut;
        speed = WOLF.speed * 0.8;
      }
      const a = Math.atan2(ty - w.y, tx - w.x);
      w.angle = a;
      let nx = w.x + Math.cos(a) * speed * dt;
      let ny = w.y + Math.sin(a) * speed * dt;
      let blocked = false;
      for (const wall of state.walls) {
        const o = pushOutCircle(nx, ny, WOLF.radius, wall.x, wall.y, 24);
        if (o.hit) { nx = o.x; ny = o.y; blocked = true; w.chewTarget = wall; }
      }
      if (blocked && w.chewTarget) {
        w.stuck += dt;
        if (w.stuck > 0.9) {
          w.stuck = 0;
          w.chewTarget.hp -= 1;
          burst(w.chewTarget.x, w.chewTarget.y, '#d8c49a', 5, 60);
          if (w.chewTarget.hp <= 0) {
            state.walls.splice(state.walls.indexOf(w.chewTarget), 1);
            w.chewTarget = null;
          }
        }
      } else {
        w.stuck = 0;
        w.chewTarget = null;
      }
      w.x = Math.max(20, Math.min(WORLD.width - 20, nx));
      w.y = Math.max(20, Math.min(WORLD.height - 20, ny));
      if (dPlayer < PLAYER.radius + WOLF.radius + 6 && w.biteCd <= 0 && p.invuln <= 0) {
        p.hp -= VITALS.wolfBite;
        p.invuln = PLAYER.invulnerable;
        w.biteCd = WOLF.biteCooldown;
        burst(p.x, p.y, '#e5534b', 10, 110);
        say('A wolf bit you!', 1.5);
        events |= EVENT_HURT;
      }
    }

    // Fire embers and pyre smoke.
    for (const f of state.fires) {
      if (random.chance(dt * 14)) {
        state.particles.push({ x: f.x + random.range(-8, 8), y: f.y - 6, vx: random.range(-8, 8), vy: random.range(-70, -40), life: random.range(0.5, 1), maxLife: 1, size: random.range(1.5, 3), color: random.pick(['#ffd23f', '#ff7b24', '#ff3d00']), grav: -40 });
      }
    }
    if (state.pyre) {
      state.pyre.litT += dt;
      if (random.chance(dt * 22)) {
        state.particles.push({ x: state.pyre.x + random.range(-16, 16), y: state.pyre.y - 20, vx: random.range(-10, 10), vy: random.range(-90, -50), life: random.range(0.6, 1.2), maxLife: 1.2, size: random.range(2, 4), color: random.pick(['#ffd23f', '#ff7b24']), grav: -30 });
      }
      state.rescueT += dt;
      if (state.rescueT > 3.2 && !state.won) {
        state.won = true;
        events |= EVENT_WIN;
      }
    }

    updateAmbient(dt);

    // Score and death.
    state.score = (state.day - 1) * SCORE.day + state.gathered * SCORE.gather + state.slain * SCORE.wolf + (state.won ? SCORE.rescue : 0);
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  function updateAmbient(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.grav || 0) * dt;
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
  }

  reset(1);
  return { state, reset, step };
}
