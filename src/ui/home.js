import { screen, time } from '../core/state.js';
import { cv, pos } from '../core/viewport.js';
import { createBlob } from '../physics/blobs.js';
import { draw, poke } from '../render/blobs.js';
import { C, dot, star } from '../render/drawing.js';
import { pal } from '../render/palette.js';
import { audioInit, fxSound, layer } from '../sound/audio.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const toys = [
  [121, 334, 2, 1.44],
  [238, 331, 4, 1.23],
  [180, 307, 8, 1.24],
  [54, 554, 16, 0.67],
  [295, 584, 32, 0.65],
].map(([x, y, value, scale]) => {
  const j = createBlob(x, y, value);
  j.r *= scale;
  j.baseY = y;
  return j;
});
let held = null;

function drawHome() {
  const now = performance.now();
  for (const j of toys) {
    j.y = j.baseY + 5 * Math.sin(time.now * 2 + j.x);
    if (j.pop) {
      const age = (now - j.pop.start) / 1000;
      if (age < 5) {
        if (age < 0.5) splash(j, age * 2);
        continue;
      }
      const t = age - 5;
      if (t < 0.5 && !reduced.matches) {
        j.sc = 1 - Math.exp(-10 * t) * Math.cos(15 * t);
        if (j.sc < 0.04) continue;
      } else {
        j.sc = 1;
        j.pop = null;
      }
    }
    if (held?.j !== j) draw(j);
  }
  if (held) draw(held.j);
}

function splash(j, p) {
  const { base, lo } = pal(j.v);
  C.save();
  C.translate(j.x, j.pop.y);
  C.globalAlpha = 1 - p;
  C.strokeStyle = lo;
  C.lineWidth = 4 * (1 - p);
  C.beginPath();
  C.arc(0, 0, j.r * (1 + p), 0, 7);
  C.stroke();
  if (!reduced.matches) {
    for (let i = 0; i < 13; i++) {
      const d = j.r * (0.65 + p * (1.3 + i % 3));
      const x = Math.cos(i * 2.4) * d, y = Math.sin(i * 2.4) * d + 45 * p * p - 16 * p;
      if (i % 3) {
        dot(x, y, 5 * (1 - p), base);
        dot(x - 1, y - 1, 2 * (1 - p), '#fff');
      } else star(x, y, 9 * (1 - p), '#fffed1');
    }
  }
  C.restore();
}
function releaseHome(e) {
  if (!held || (e && e.pointerId !== held.id)) return;
  const { j } = held;
  held = null;
  if (j.pull) {
    j.pull.end = time.now;
    if (e) layer('wobble', 2);
  }
}
function bindHome() {
  cv.addEventListener('pointerdown', (e) => {
    if (screen.page !== 'home' || held || e.button !== 0) return;
    const [x, y] = pos(e);
    const now = performance.now();
    const j = toys.findLast(
      (b) => (!b.pop || now - b.pop.start >= 5000) && Math.hypot(b.x - x, b.y - y) < b.r + 4,
    );
    if (!j) return;
    audioInit();
    if (j.v >= 16) {
      j.pop = { start: now, y: j.y };
      layer('bubble_pop', 3);
      return;
    }
    held = { j, id: e.pointerId, x, y };
    j.pull = null;
    poke(j, x, y);
    layer('squish', 4);
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (held?.id !== e.pointerId) return;
    const [x, y] = pos(e);
    const dx = x - held.x, dy = y - held.y, d = Math.hypot(dx, dy);
    if (!held.j.pull && d < 5) return;
    if (!held.j.pull) fxSound('stretch_1', 0.55);
    const limit = reduced.matches ? 30 : 83;
    const k = limit * Math.tanh(d / limit) / Math.max(1, d);
    held.j.pull = { dx: dx * k, dy: dy * k };
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    cv.addEventListener(event, releaseHome);
}
export { bindHome, drawHome, releaseHome };
