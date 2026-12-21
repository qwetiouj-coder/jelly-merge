import { goal, inJungle, places } from '../core/rules.js';
import { input, screen, session, time } from '../core/state.js';
import { player } from '../core/storage.js';
import { L, W, beginFrame, ctx } from '../core/viewport.js';
import { createBlob } from '../physics/blobs.js';
import { ice, jellyBar } from './art.js';
import { draw } from './blobs.js';
import { C, label } from './drawing.js';
import { decor, lossClock, motionArt, sea, terrain } from './field.js';
import { buttons, panel, trajectory, tutorial } from './hud.js';
import { rewards } from './rewards.js';

function scenery() {
  beginFrame();
  sea();
  if (screen.page === 'map') {
    C.strokeStyle = '#99e7ff99';
    C.lineWidth = 4;
    C.setLineDash([3, 7]);
    C.beginPath();
    for (const p of places) C.lineTo(...p);
    C.stroke();
    C.setLineDash([]);
  } else {
    for (const [x, y, v, k] of [
      [121, 334, 2, 1.44],
      [238, 331, 4, 1.23],
      [180, 307, 8, 1.24],
      [54, 554, 16, 0.67],
      [295, 584, 32, 0.65],
    ]) {
      const a = createBlob(x, y + 5 * Math.sin(time.now * 2 + x), v);
      draw(a, k);
    }
    label('Рекорд  ' + player.best, 180, 591, 16, '#fff');
  }
}

function render() {
  beginFrame();
  sea();
  panel();
  if (session.mode) {
    label(inJungle() ? 'Ур. ' + (session.mode - places.length) : 'Ур. ' + session.mode, 180, 106, 13);
    jellyBar(20, 54, 320, 18, session.score / goal(session.mode));
  }
  if (session.current && !session.dead && input.tool < 0) {
    trajectory(session.current, session.guide);
    draw(session.current);
    if (session.twin) {
      trajectory(session.twin, session.secondGuide);
      draw(session.twin);
    }
  }
  C.save();
  C.beginPath();
  C.roundRect(L - 1, 82, W - 2 * L + 2, 582, 26);
  C.clip();

  terrain();
  motionArt();
  decor();
  rewards.field();
  for (const j of session.items) {
    draw(j);
    if (j.ice) ice(j);
  }
  C.restore();
  if (input.tool < 0 && !session.finishing && !rewards.active()) tutorial();
  buttons();
  lossClock();
  // капли и очки
  for (const p of session.effects) {
    ctx.globalAlpha = Math.max(0, p.l);
    if (p.k === 1) {
      ctx.fillStyle = p.c || '#fff';
      ctx.font = '700 ' + 18 * (p.s || 1) + 'px Fredoka,Nunito,system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(p.txt, p.x, p.y);
    } else if (p.k === 2) {
      ctx.strokeStyle = p.c;
      ctx.lineWidth = 4 * p.l;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 + (1 - p.l) * 1.2), 0, 7);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * p.l + 0.5, 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  rewards.overlay();
}

export { render, scenery };
