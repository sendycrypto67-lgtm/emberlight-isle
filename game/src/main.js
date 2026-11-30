// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and rescued.
//
// ?seed=N fixes the island. ?shot=night|day|build|rescue (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_DAY, EVENT_EAT, EVENT_HURT, EVENT_OVER, EVENT_PICKUP, EVENT_WIN, EVENT_WOLF } from './world.js';
import { ACTION_CANCEL_BUILD, ACTION_CONFIRM, ACTION_EAT, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.buildKind, scene.mouse, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let buildKind = null;
  let pendingActions = 0;
  const input = createInput(canvas, (kind) => { buildKind = kind; });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset(Math.floor(Math.random() * 4294967296));
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.resume();
    announce('Playing. Gather wood and stone, build a campfire before nightfall.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) sound.win();
    announce(won ? `Rescued! Score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_CANCEL_BUILD) buildKind = null;
    // Eating is a world action, not a screen action: hand it to step() instead
    // of dropping it here.
    pendingActions |= actions & ACTION_EAT;
  }

  function step() {
    const dir = input.direction();
    const mouse = input.mouse();
    const click = input.takeClick();
    let swing = false;
    let swingAngle = world.state.player.face;
    let build = null;
    let buildX = 0;
    let buildY = 0;
    if (click) {
      // The camera sits on the player; the click's world spot is the mouse plus the
      // camera's top-left corner.
      const camX = Math.max(0, Math.min(2400 - 1280, world.state.player.x - 640));
      const camY = Math.max(0, Math.min(1600 - 720, world.state.player.y - 360));
      const wx = click.x + camX;
      const wy = click.y + camY;
      if (buildKind) {
        build = buildKind;
        buildX = wx;
        buildY = wy;
        buildKind = null;
        input.clearBuild();
      } else {
        swing = true;
        swingAngle = Math.atan2(wy - world.state.player.y, wx - world.state.player.x);
      }
    }
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, swing: false, swingAngle: 0, build: null, buildX: 0, buildY: 0, eat: false });
      return;
    }
    const actions = pendingActions;
    pendingActions = 0;
    const events = world.step(STEP, {
      mx: dir.x,
      my: dir.y,
      swing,
      swingAngle,
      build,
      buildX,
      buildY,
      eat: Boolean(actions & ACTION_EAT),
    });
    if (events & EVENT_PICKUP) sound.pickup();
    if (events & EVENT_BUILD) sound.build();
    if (events & EVENT_EAT) sound.eat();
    if (events & EVENT_HURT) sound.hurt();
    if (events & EVENT_WOLF) sound.howl();
    if (events & EVENT_DAY) sound.dawn();
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, buildKind, input.mouse(), now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberlight Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
