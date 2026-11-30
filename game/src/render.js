// Emberlight Isle — everything the player sees: the island, the day-night sky, the fire
// glow, the wolves, and the HUD. The canvas is a fixed 1280x720 stage scaled to the
// window, so a screenshot is always the same frame.

import { BUILD, BUILD_ORDER, CYCLE, DAY_LENGTH, FONT, PALETTE, VIEW, WORLD } from './config.js';
import { cycleDarkness } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mix(hexA, hexB, t) {
  const pa = [1, 3, 5].map((i) => parseInt(hexA.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(hexB.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    const ox = (canvas.width - VIEW.width * scale) / 2;
    const oy = (canvas.height - VIEW.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function camera(state) {
    const p = state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
    };
  }

  function drawTree(ctx, t, dark, now) {
    const sway = Math.sin(now * 1.1 + t.sway) * 0.03;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(sway);
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.ellipse(0, 6, 22, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.trunk;
    ctx.fillRect(-4, -8, 8, 16);
    if (t.kind === 'pine') {
      ctx.fillStyle = mix(PALETTE.pine, PALETTE.pineNight, dark);
      for (let i = 0; i < 3; i += 1) {
        const w = 46 - i * 12;
        const y = -14 - i * 16;
        ctx.beginPath();
        ctx.moveTo(0, y - 18);
        ctx.lineTo(-w / 2, y + 8);
        ctx.lineTo(w / 2, y + 8);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = mix(PALETTE.oak, PALETTE.oakNight, dark);
      for (const [ox, oy, r] of [[-14, -26, 17], [12, -28, 18], [0, -40, 20]]) {
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawRock(ctx, r, dark) {
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + 8, r.r + 4, 7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = mix(PALETTE.rock, PALETTE.rockNight, dark);
    ctx.beginPath();
    ctx.moveTo(r.x - r.r, r.y + 6);
    ctx.lineTo(r.x - r.r * 0.6, r.y - r.r * 0.7);
    ctx.lineTo(r.x + r.r * 0.4, r.y - r.r * 0.9);
    ctx.lineTo(r.x + r.r, r.y + 2);
    ctx.lineTo(r.x + r.r * 0.6, r.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r * 0.5, r.y - r.r * 0.6);
    ctx.lineTo(r.x, r.y - r.r * 0.8);
    ctx.lineTo(r.x - r.r * 0.2, r.y - r.r * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(ctx, b, dark) {
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 6, 22, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = mix('#3f6b2e', '#16281a', dark);
    for (const [ox, oy, r] of [[-12, -6, 11], [10, -7, 12], [0, -14, 13]]) {
      ctx.beginPath();
      ctx.arc(b.x + ox, b.y + oy, r, 0, TAU);
      ctx.fill();
    }
    if (b.berries > 0) {
      ctx.fillStyle = PALETTE.berry;
      for (const [ox, oy] of [[-10, -12], [4, -18], [12, -8], [-2, -6]]) {
        ctx.beginPath();
        ctx.arc(b.x + ox, b.y + oy, 3.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawGrass(ctx, g, dark) {
    ctx.strokeStyle = mix('#7fae5a', '#2c4426', dark);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [ox, h] of [[-5, 9], [0, 12], [5, 8]]) {
      ctx.moveTo(g.x + ox, g.y);
      ctx.lineTo(g.x + ox + 2, g.y - h);
    }
    ctx.stroke();
  }

  function flame(ctx, x, y, size, now, seed) {
    const f1 = Math.sin(now * 9 + seed) * 0.16 + Math.sin(now * 23 + seed * 2) * 0.08;
    const f2 = Math.cos(now * 7 + seed) * 0.12;
    ctx.fillStyle = PALETTE.fireOuter;
    ctx.beginPath();
    ctx.moveTo(x, y - size * (1.5 + f1));
    ctx.quadraticCurveTo(x + size * (0.7 + f2), y - size * 0.4, x + size * 0.55, y);
    ctx.quadraticCurveTo(x, y + size * 0.25, x - size * 0.55, y);
    ctx.quadraticCurveTo(x - size * (0.7 - f2), y - size * 0.4, x, y - size * (1.5 + f1));
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(x, y - size * (1.05 + f1));
    ctx.quadraticCurveTo(x + size * 0.45, y - size * 0.3, x + size * 0.35, y);
    ctx.quadraticCurveTo(x, y + size * 0.15, x - size * 0.35, y);
    ctx.quadraticCurveTo(x - size * 0.45, y - size * 0.3, x, y - size * (1.05 + f1));
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.35, size * 0.2, size * (0.5 + f1 * 0.5), 0, 0, TAU);
    ctx.fill();
  }

  function drawFire(ctx, f, now) {
    const size = f.kind === 'campfire' ? 15 : 10;
    ctx.fillStyle = '#5a5a60';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 14, 5, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.x - 12, f.y + 4);
    ctx.lineTo(f.x + 12, f.y - 4);
    ctx.moveTo(f.x + 12, f.y + 4);
    ctx.lineTo(f.x - 12, f.y - 4);
    ctx.stroke();
    flame(ctx, f.x, f.y - 2, size, now, f.x * 0.01 + f.y * 0.013);
  }

  function drawWall(ctx, w) {
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 10, 26, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8a6b48';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(w.x + i * 16 - 8, w.y + 10);
      ctx.lineTo(w.x + i * 16, w.y - 26);
      ctx.lineTo(w.x + i * 16 + 8, w.y + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(w.x - 24, w.y + 2, 48, 5);
  }

  function drawPyre(ctx, pyre, now) {
    const { x, y } = pyre;
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 52, 12, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 9;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - 34, y + 8 - i * 8);
      ctx.lineTo(x + 34, y + 2 - i * 8);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8a6b48';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y - 26);
    ctx.lineTo(x, y - 96);
    ctx.stroke();
    ctx.fillStyle = '#e5534b';
    ctx.beginPath();
    ctx.moveTo(x, y - 96);
    ctx.lineTo(x + 30, y - 86);
    ctx.lineTo(x, y - 74);
    ctx.closePath();
    ctx.fill();
    flame(ctx, x, y - 18, 30, now, 3.7);
  }

  function drawWolf(ctx, w, dark, now) {
    const bob = Math.sin(now * 10 + w.x * 0.05) * 2;
    ctx.save();
    ctx.translate(w.x, w.y + bob * 0.4);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 24, 6, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(w.angle);
    // At night the body is a little lighter than the dark, with a faint rim, so
    // the threat still reads in the dark; the eyes glow.
    ctx.fillStyle = mix('#565664', PALETTE.wolfNight, dark * 0.55);
    ctx.beginPath();
    ctx.ellipse(-4, 0, 22, 11, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,63,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, -6);
    ctx.lineTo(26, -12);
    ctx.lineTo(28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, 6);
    ctx.lineTo(26, 12);
    ctx.lineTo(28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.quadraticCurveTo(-36, -10, -34, 4);
    ctx.quadraticCurveTo(-28, 6, -22, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.shadowColor = '#ffd23f';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(18, -4.5, 3, 0, TAU);
    ctx.arc(18, 4.5, 3, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawPlayer(ctx, p, now) {
    const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(now * 2) * 1;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.3);
    if (p.invuln > 0 && Math.floor(now * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 18, 5, 0, 0, TAU);
    ctx.fill();
    // Axe, swung around the facing angle.
    const swing = p.swingT > 0 ? (1 - p.swingT / 0.42) : 0;
    const axeAngle = p.swingT > 0 ? p.face + lerp(-1.3, 1.1, swing) : p.face + 0.5;
    ctx.save();
    ctx.rotate(axeAngle);
    ctx.strokeStyle = '#8a6b48';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.fillStyle = '#c9c9d4';
    ctx.beginPath();
    ctx.moveTo(30, -8);
    ctx.lineTo(40, 0);
    ctx.lineTo(30, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Cloak and hood.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(13, -12, 12, 8);
    ctx.quadraticCurveTo(0, 14, -12, 8);
    ctx.quadraticCurveTo(-13, -12, 0, -20);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(0, -14, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath();
    ctx.arc(Math.cos(p.face) * 3, -14 + Math.sin(p.face) * 3, 5.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBar(ctx, x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0) {
      rr(ctx, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawIcon(ctx, kind, x, y) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'wood') {
      ctx.fillStyle = '#8a6b48';
      ctx.fillRect(-7, -4, 14, 8);
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(-7, -4, 3, 8);
    } else if (kind === 'stone') {
      ctx.fillStyle = '#9a9aa2';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, TAU);
      ctx.fill();
    } else if (kind === 'berry') {
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(-3, 2, 4, 0, TAU);
      ctx.arc(4, -2, 4, 0, TAU);
      ctx.fill();
    } else if (kind === 'fiber') {
      ctx.strokeStyle = '#b9d18a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, 5); ctx.lineTo(-6, -6);
      ctx.moveTo(0, 5); ctx.lineTo(0, -7);
      ctx.moveTo(5, 5); ctx.lineTo(6, -6);
      ctx.stroke();
    } else if (kind === 'meat') {
      ctx.fillStyle = '#b3563f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 5.5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f2ede0';
      ctx.beginPath();
      ctx.arc(8, -3, 2.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(ctx, state, buildKind, now) {
    const p = state.player;
    ctx.fillStyle = PALETTE.hudPanel;
    rr(ctx, 14, 14, 300, 92, 10);
    ctx.fill();
    drawBar(ctx, 26, 26, 200, 18, p.hp / 100, PALETTE.health, `HP ${Math.ceil(p.hp)}`);
    drawBar(ctx, 26, 50, 200, 18, p.hunger / 100, PALETTE.hunger, `FOOD ${Math.ceil(p.hunger)}`);
    // Day and clock.
    const cycle = state.time % CYCLE;
    const clockFrac = cycle / CYCLE;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DAY ${state.day}`, 26, 84);
    ctx.fillStyle = state.isNight ? '#8fa3d9' : '#ffd23f';
    ctx.beginPath();
    ctx.arc(118, 84, 9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,237,224,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(142, 84, 10, -Math.PI / 2, -Math.PI / 2 + clockFrac * TAU);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${state.score}`, 302, 84);
    // Inventory, top right.
    const items = [['wood', 'Wood'], ['stone', 'Stone'], ['berry', 'Berry'], ['fiber', 'Fiber'], ['meat', 'Meat']];
    const iw = 62;
    const ix = VIEW.width - 14 - items.length * (iw + 6);
    items.forEach(([kind], i) => {
      const x = ix + i * (iw + 6);
      ctx.fillStyle = PALETTE.hudPanel;
      rr(ctx, x, 14, iw, 46, 8);
      ctx.fill();
      drawIcon(ctx, kind, x + 14, 37);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(String(state.inv[kind]), x + 26, 38);
    });
    // Objective and message.
    const objective = state.won ? 'Rescued! The isle is behind you.' : state.day === 1 && !state.isNight
      ? 'Gather wood + stone, then build a campfire [1] before nightfall'
      : state.isNight ? 'Night: stay in the firelight. Wolves fear the flame.' : 'Build the signal pyre [4] to call for rescue';
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.hudPanel;
    const ow = ctx.measureText(objective).width + 28;
    rr(ctx, (VIEW.width - ow) / 2, 14, ow, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(objective, VIEW.width / 2, 28);
    if (state.messageT > 0) {
      ctx.globalAlpha = Math.min(1, state.messageT);
      ctx.fillStyle = PALETTE.hudPanel;
      const mw = ctx.measureText(state.message).width + 28;
      rr(ctx, (VIEW.width - mw) / 2, 48, mw, 26, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `13px ${FONT}`;
      ctx.fillText(state.message, VIEW.width / 2, 62);
      ctx.globalAlpha = 1;
    }
    // Build bar, bottom centre.
    const bw = 118;
    const bx = (VIEW.width - BUILD_ORDER.length * (bw + 8)) / 2;
    BUILD_ORDER.forEach((kind, i) => {
      const c = BUILD[kind];
      const x = bx + i * (bw + 8);
      const afford = state.inv.wood >= (c.wood || 0) && state.inv.stone >= (c.stone || 0) && state.inv.fiber >= (c.fiber || 0);
      ctx.fillStyle = buildKind === kind ? 'rgba(46,139,139,0.9)' : PALETTE.hudPanel;
      rr(ctx, x, VIEW.height - 52, bw, 40, 8);
      ctx.fill();
      ctx.fillStyle = afford || buildKind === kind ? PALETTE.text : PALETTE.muted;
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`[${c.key}] ${c.label}`, x + 8, VIEW.height - 38);
      const cost = [`${c.wood || 0}W`, `${c.stone || 0}S`, `${c.fiber || 0}F`].filter((s) => !s.startsWith('0')).join(' ');
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `11px ${FONT}`;
      ctx.fillText(cost, x + 8, VIEW.height - 22);
    });
    // Controls hint, bottom left.
    ctx.fillStyle = 'rgba(12,20,26,0.6)';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · Click swing axe · E eat · 1-4 build · P pause · M mute', 14, VIEW.height - 14);
  }

  function drawScreen(ctx, state, screen, best, now) {
    ctx.fillStyle = 'rgba(6,10,18,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = `bold 64px ${FONT}`;
      ctx.fillText('EMBERLIGHT ISLE', VIEW.width / 2, 190);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `22px ${FONT}`;
      ctx.fillText('Stranded. Gather. Build fire. Survive the night. Light the pyre.', VIEW.width / 2, 240);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText('WASD move  ·  Click to swing the axe  ·  E eat  ·  1 campfire  2 wall  3 torch  4 signal pyre', VIEW.width / 2, 300);
      ctx.fillText('Wolves hunt at night and fear the firelight. A slain wolf drops meat.', VIEW.width / 2, 330);
      if (best > 0) {
        ctx.fillStyle = '#ffd23f';
        ctx.font = `bold 16px ${FONT}`;
        ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 372);
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 20px ${FONT}`;
      const pulse = 0.65 + Math.sin(now * 4) * 0.35;
      ctx.globalAlpha = pulse;
      ctx.fillText('Press SPACE or click to start', VIEW.width / 2, 440);
      ctx.globalAlpha = 1;
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 52px ${FONT}`;
      ctx.fillText('PAUSED', VIEW.width / 2, 320);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText('Press P to keep surviving', VIEW.width / 2, 372);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = '#e5534b';
      ctx.font = `bold 52px ${FONT}`;
      ctx.fillText('THE ISLE CLAIMS ANOTHER', VIEW.width / 2, 250);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `22px ${FONT}`;
      ctx.fillText(`You survived ${state.day - 1} ${state.day - 1 === 1 ? 'day' : 'days'}  ·  Score ${state.score}  ·  Best ${Math.max(best, state.score)}`, VIEW.width / 2, 310);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText('Press SPACE or click to try again', VIEW.width / 2, 430);
    } else if (screen === SCREEN_WIN) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = `bold 60px ${FONT}`;
      ctx.fillText('RESCUED!', VIEW.width / 2, 250);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `22px ${FONT}`;
      ctx.fillText(`The pyre's smoke brought a boat after ${state.day} ${state.day === 1 ? 'day' : 'days'}  ·  Score ${state.score}`, VIEW.width / 2, 310);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText('Press SPACE or click to play again', VIEW.width / 2, 430);
    }
  }

  function draw(state, screen, best, buildKind, mouse, now) {
    canvas.width = canvas.width;
    fit();
    const dark = cycleDarkness(state.time % CYCLE);
    const cam = camera(state);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // Ground.
    ctx.fillStyle = mix(PALETTE.grassDay, PALETTE.grassNight, dark);
    ctx.fillRect(cam.x - 4, cam.y - 4, VIEW.width + 8, VIEW.height + 8);
    // Pond.
    const pond = state.pond;
    ctx.fillStyle = mix(PALETTE.water, PALETTE.waterNight, dark);
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.ellipse(pond.x - pond.rx * 0.25, pond.y - pond.ry * 0.3, pond.rx * 0.45, pond.ry * 0.4, 0, 0, TAU);
    ctx.fill();
    // Ground decor.
    ctx.fillStyle = mix('#6f9a55', '#24382a', dark);
    for (const t of state.decor.tufts) {
      if (t.x < cam.x - 20 || t.x > cam.x + VIEW.width + 20 || t.y < cam.y - 20 || t.y > cam.y + VIEW.height + 20) continue;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y, 5, 2.5, 0, 0, TAU);
      ctx.fill();
    }
    for (const f of state.decor.flowers) {
      if (f.x < cam.x - 20 || f.x > cam.x + VIEW.width + 20 || f.y < cam.y - 20 || f.y > cam.y + VIEW.height + 20) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3, 0, TAU);
      ctx.fill();
    }
    // Nodes, sorted by y so nearer things draw over farther ones.
    const drawables = [];
    for (const t of state.nodes.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, dark, now) });
    for (const r of state.nodes.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, dark) });
    for (const b of state.nodes.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, dark) });
    for (const g of state.nodes.grass) if (g.alive) drawables.push({ y: g.y, fn: () => drawGrass(ctx, g, dark) });
    for (const w of state.walls) drawables.push({ y: w.y, fn: () => drawWall(ctx, w) });
    if (state.pyre) drawables.push({ y: state.pyre.y, fn: () => drawPyre(ctx, state.pyre, now) });
    for (const f of state.fires) drawables.push({ y: f.y, fn: () => drawFire(ctx, f, now) });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, dark, now) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state.player, now) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    // Particles and floaters.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    // Build ghost.
    if (buildKind && mouse && mouse.inside && screen === SCREEN_PLAY) {
      const wx = mouse.x + cam.x;
      const wy = mouse.y + cam.y;
      const d = Math.hypot(wx - state.player.x, wy - state.player.y);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = d <= 170 ? '#ffd23f' : '#e5534b';
      ctx.beginPath();
      ctx.arc(wx, wy, buildKind === 'pyre' ? 34 : 20, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(BUILD[buildKind].label, wx, wy - 28);
    }
    ctx.restore();
    // Night falls over the world; fires glow back through it.
    if (dark > 0.01) {
      ctx.fillStyle = `rgba(7,13,36,${(dark * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glows = [];
      for (const f of state.fires) glows.push({ x: f.x - cam.x, y: f.y - cam.y, r: f.light });
      if (state.pyre) glows.push({ x: state.pyre.x - cam.x, y: state.pyre.y - cam.y, r: BUILD.pyre.light });
      for (const g of glows) {
        const grad = ctx.createRadialGradient(g.x, g.y, 8, g.x, g.y, g.r);
        grad.addColorStop(0, 'rgba(255,190,80,0.5)');
        grad.addColorStop(0.5, 'rgba(255,120,40,0.18)');
        grad.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // Stars.
      ctx.fillStyle = '#f2ede0';
      for (const s of state.decor.stars) {
        ctx.globalAlpha = dark * (0.4 + 0.6 * Math.abs(Math.sin(now * 1.5 + s.x)));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (screen !== SCREEN_TITLE) drawHud(ctx, state, buildKind, now);
    if (screen !== SCREEN_PLAY) drawScreen(ctx, state, screen, best, now);
  }

  return { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_WIN };
}
