import { Mode } from '../core/modes.js';
import { FPS, session as s, clamp } from '../core/state.js';
import { FLOOR, L, W } from '../core/viewport.js';
import { quakePeriod, stormPeriod } from '../physics/hazards.js';
import { C, dot, grad, star } from './drawing.js';
import { draw } from './blobs.js';
import { leaf, stem } from './obstacles.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function hazardHint(w) {
  const left = period => Math.ceil((period - (w.tick || 0) % period) / FPS);
  switch (s.mode) {
    case Mode.QUAKE: return w.shake ? 'Землетрясение!' : 'До землетрясения · ' + left(quakePeriod) + ' с';
    case Mode.LIGHTNING: return w.bolt ? 'Молния делит блобы пополам!' : 'До молнии · ' + left(stormPeriod) + ' с';
    case Mode.DROUGHT: return 'Засуха · старые блобы уменьшаются до 1';
    case Mode.MONKEY: return w.visit ? 'Обезьянка забирает самый большой блоб!' : 'Ходов до кражи · ' + (5 - s.shots % 5);
  }
}

export function shakeField(w) {
  if (!w?.shake || reduced.matches) return;
  C.translate(Math.sin(w.tick * 1.18) * 4.3 * w.shake, Math.cos(w.tick * 1.36) * 3 * w.shake);
}

export function weather(w) {
  if (s.mode === Mode.DROUGHT) {
    C.fillStyle = grad(128, 532, '#ffb23427', '#ff91251c', '#f684125c');
    C.fillRect(L, 82, W - 2 * L, FLOOR - 82);
    const t = reduced.matches ? 0 : s.elapsed;
    for (let i = 0; i < 21; i++) {
      const y = 247 + ((i * 197 + t * 38) % 416);
      const x = L + ((i * 109 + t * 24) % (W - L * 2));
      dot(x, y, 1 + i % 3, '#ffe8946b');
    }
    C.save();
    C.translate(W - L - 45, 277);
    C.rotate(0.23 * t);
    for (let i = 0; i < 10; i++) {
      C.rotate(Math.PI / 5);
      C.fillStyle = '#ffcb63';
      C.fillRect(-1.6, 21, 3.2, 8);
    }
    dot(0, 0, 16, '#ffbc3d');
    dot(-2, -2, 13, '#fff3a1');
    C.restore();
  } else if (w.shake) {
    C.fillStyle = grad(430, 233, '#ff8b1500', '#ffb73a80');
    C.fillRect(L, 430, W - 2 * L, 233);
    for (let i = 0; i < 30; i++) {
      const x = L + i * (W - 2 * L) / 30;
      const y = FLOOR - Math.abs(Math.sin(i * 35 + w.tick * 0.09)) * 128 * w.shake;
      dot(x, y, 2 + i % 4, '#ffd67ab3');
    }
  }
}

function lightning(w) {
  const t = w.tick % stormPeriod;
  const warning = t > stormPeriod / 2;
  const x = w.bolt[0].x;
  C.save();
  C.lineJoin = 'round';
  C.lineCap = 'round';
  const calm = reduced.matches;
  const age = warning ? 0 : t / 23;
  const energy = calm ? 0.65 : 1 + 0.45 * Math.exp(-(((t - 8) / 2) ** 2));
  if (warning) {
    C.setLineDash([5, 7]);
    C.lineDashOffset = calm ? 0 : -t * 0.8;
    C.globalAlpha = calm ? 0.7 : 0.55 + 0.4 * (1 - (stormPeriod - t) / FPS);
  } else C.globalAlpha = (1 - age) * energy / 1.45;
  // Keep the bright core on the exact polyline used for hit detection.
  const path = new Path2D();
  for (const p of w.bolt) path.lineTo(p.x, p.y);
  if (!warning && !calm) {
    const forks = new Path2D();
    for (let i = 3; i < 22; i += 4) {
      const p = w.bolt[i], d = i % 8 === 3 ? 1 : -1;
      const phase = i + t * 0.55;
      const reach = d * (42 + 13 * Math.sin(phase)) * (1 - age * 0.6);
      forks.moveTo(p.x, p.y);
      forks.lineTo(p.x + reach * 0.66, p.y + 9);
      forks.lineTo(p.x + reach * 0.43, p.y + 17);
      forks.lineTo(p.x + reach, p.y + 34 + 9 * Math.cos(phase));
    }
    C.strokeStyle = '#935aff88';
    C.lineWidth = 6;
    C.stroke(forks);
    C.strokeStyle = '#c9ffff';
    C.lineWidth = 1.6;
    C.stroke(forks);
  }
  for (const [width, color] of [[25, '#a98bff48'], [12, '#a375ffba'], [6, '#67eeff'], [2.7, '#fff']]) {
    if (warning && width > 3) continue;
    C.lineWidth = warning ? width : width * energy;
    C.strokeStyle = color;
    C.stroke(path);
  }
  if (!warning && !calm) {
    const end = w.bolt.at(-1);
    C.globalAlpha = 1 - age;
    star(end.x, FLOOR - 7, 35 * energy * (1 - age), '#fff');
    for (let i = 0; i < 14; i++) {
      const angle = Math.PI * (i + 1) / 15;
      const r = (24 + (i * 37) % 66) * Math.sqrt(age);
      star(end.x + r * Math.cos(angle), FLOOR - 5 - r * Math.sin(angle) + 24 * age * age,
        (3 + i % 4) * (1 - age), i % 2 ? '#fff59c' : '#9dffff');
    }
  }
  C.setLineDash([]);
  C.globalAlpha = 1;
  for (const [dx, dy, r] of [[-13, 1, 12], [13, 0, 13], [0, -6, 16]])
    dot(x + dx, 153 + dy, r, grad(130, 35, '#aecfff', '#7954bf'));
  C.fillStyle = '#fff681';
  C.beginPath();
  for (const [a, b] of [[1,-8],[-8,6],[-1,6],[-4,17],[9,0],[3,0],[7,-8]]) C.lineTo(x+a, 153+b);
  C.fill();
  C.restore();
}

function monkey(v) {
  if (v.x == null) return;
  C.save();
  C.translate(v.x, v.y);
  const sway = reduced.matches ? 0 : Math.sin(v.frame * 0.14);
  C.lineCap = 'round';
  C.beginPath();
  C.moveTo(0, -v.y);
  C.quadraticCurveTo(sway * 18, -v.y * 0.45, 0, -12);
  stem(7);
  for (let i = 65; i < v.y - 85; i += 70)
    leaf(sway * 8, -i, i % 140 === 65 ? 0.76 : 2.45, 1.12);
  if (v.loot) {
    const j = v.loot;
    j.x = clamp(j.x, L + j.r, W - L - j.r);
    j.y = v.y + 29 + j.r;
    C.save();
    C.translate(-v.x, -v.y);
    draw(j);
    C.restore();
  }
  C.rotate(sway * 0.095);
  const fur = grad(-31, 54, '#d77b35', '#8e4123', '#50211e');
  const cream = grad(-17, 38, '#fff0bd', '#ffbd7c');
  C.beginPath();
  C.moveTo(10, 18);
  C.bezierCurveTo(51, 34, 43, -21, 31, -8);
  C.bezierCurveTo(24, 0, 32, 3, 35, -1);
  C.strokeStyle = '#8d4728';
  C.lineWidth = 6;
  C.stroke();
  dot(0, 14, 17, fur);
  dot(0, 17, 11, cream);
  for (const d of [-1, 1]) {
    dot(24*d, -7, 11, '#632c21');
    dot(24*d, -7, 7.7, '#ffad84');
    C.beginPath();
    C.moveTo(11*d, 12);
    C.quadraticCurveTo(29*d, 18, 19*d, 32);
    C.strokeStyle = '#864225';
    C.lineWidth = 9;
    C.stroke();
    dot(19*d, 32, 5.7, '#ffcc91');
  }
  dot(0, -6, 27, '#492124');
  dot(0, -7, 25.5, fur);
  dot(-5, -29, 6, '#bd6026');
  dot(2, -30, 5, '#cb702c');
  for (const d of [-1, 1]) dot(d * 9, -8, 12.5, cream);
  dot(0, 3, 15, cream);
  for (const d of [-1, 1]) {
    dot(d * 9, -7, 4.7, '#331b2a');
    dot(d * 9 - 1, -8.7, 1.5, 'white');
    dot(d * 15, 1, 3, '#ff9881');
  }
  dot(0, 0, 2.8, '#5b2b21');
  C.beginPath();
  C.arc(0, 2, 8, 0.45, Math.PI - 0.45);
  C.strokeStyle = '#692e27';
  C.lineWidth = 2.4;
  C.stroke();
  C.restore();
}

export function weatherOverlay(w) {
  if (w.bolt) lightning(w);
  if (w.visit) monkey(w.visit);
}
