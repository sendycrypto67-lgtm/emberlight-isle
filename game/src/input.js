// Keyboard and mouse: WASD or arrows to walk, mouse click (or Space) to swing the axe,
// E to eat, 1-4 to pick something to build and click the ground to place it, P to pause,
// M to mute. The build ghost follows the mouse until it is placed or cancelled.

import { BUILD_ORDER } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_MUTE = 8;
export const ACTION_CANCEL_BUILD = 16;

export function createInput(canvas, onBuildPick) {
  const keys = new Set();
  let mouse = { x: 0, y: 0, inside: false };
  let click = null;
  let actions = 0;
  let buildKind = null;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'enter') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') {
      if (buildKind) {
        buildKind = null;
        actions |= ACTION_CANCEL_BUILD;
        if (onBuildPick) onBuildPick(null);
      } else {
        actions |= ACTION_PAUSE;
      }
    }
    if (k === 'e') actions |= ACTION_EAT;
    if (k === 'm') actions |= ACTION_MUTE;
    const idx = ['1', '2', '3', '4'].indexOf(k);
    if (idx >= 0) {
      const kind = BUILD_ORDER[idx];
      buildKind = buildKind === kind ? null : kind;
      if (onBuildPick) onBuildPick(buildKind);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));

  function track(e) {
    const r = canvas.getBoundingClientRect();
    // The canvas is a fixed 1280x720 stage scaled by CSS: map the pointer back
    // into stage pixels.
    const sx = canvas.width / r.width;
    const sy = canvas.height / r.height;
    mouse = { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy, inside: true };
  }
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => {
    track(e);
    click = { x: mouse.x, y: mouse.y };
  });

  return {
    /** The walk vector this frame, from the keys held down. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      return { x, y };
    },
    /** Mouse position in canvas pixels, and the build kind picked, if any. */
    mouse() {
      return { ...mouse, buildKind };
    },
    /** Take and clear the click since the last frame, if any. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** Take and clear the one-shot actions since the last frame. */
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    clearBuild() {
      buildKind = null;
      if (onBuildPick) onBuildPick(null);
    },
  };
}
