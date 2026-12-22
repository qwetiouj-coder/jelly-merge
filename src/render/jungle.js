import { session, time } from '../core/state.js';
import { FLOOR, L, W } from '../core/viewport.js';
import { WATER_Y } from '../physics/water.js';
import { C, dot, grad, star } from './drawing.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const surface = (x, t) => WATER_Y + 2.6 * Math.sin(x * 0.045 + t * 1.8)
  + 1.4 * Math.sin(x * 0.092 - t * 2.3);

export function lagoon() {
  const t = calm.matches ? 0 : time.now;
  const left = L - 4, right = W - L + 4;
  C.save();
  C.beginPath();
  C.moveTo(left, surface(left, t));
  for (let x = left + 5; x < right; x += 5) C.lineTo(x, surface(x, t));
  C.lineTo(right, surface(right, t));
  C.lineTo(right, FLOOR + 6);
  C.lineTo(left, FLOOR + 6);
  C.closePath();
  C.fillStyle = grad(WATER_Y, FLOOR - WATER_Y, '#1de6d6ba', '#079ec7cc', '#1665abd9', '#103a85e3');
  C.fill();
  C.strokeStyle = '#baffff';
  C.lineWidth = 2.5;
  C.stroke();
  C.clip();
  C.fillStyle = grad(WATER_Y, 236, '#cefff933', '#b4faff00');
  for (let i = 0; i < 6; i++) {
    const x = i * 87 + 11 * Math.sin(t * 0.7 + i);
    C.beginPath();
    C.moveTo(x, WATER_Y - 5);
    C.lineTo(x + 13 + 7 * (i % 3), WATER_Y - 5);
    C.lineTo(x - 60, FLOOR);
    C.lineTo(x - 116, FLOOR);
    C.fill();
  }
  for (let i = 0; i < 23; i++) {
    const x = left + 9 + ((i * 137) % (right - left - 18)) + 4 * Math.sin(i + t);
    const y = FLOOR - ((i * 69 + t * (11 + i % 9)) % (FLOOR - WATER_Y));
    const r = 1.6 + (i % 5) * 0.8;
    dot(x, y, r, '#adffff17');
    C.strokeStyle = '#baffff65';
    C.lineWidth = 0.9;
    C.stroke();
    dot(x - r * 0.33, y - r * 0.44, 0.25 * r, '#eeffffbf');
  }
  C.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const x = left + 11 + i * 46 + 9 * Math.sin(i + t);
    C.beginPath();
    C.moveTo(x, surface(x, t) + 4);
    C.lineTo(x + 13, surface(x + 13, t) + 4);
    C.strokeStyle = '#ccffff93';
    C.lineWidth = 1.8;
    C.stroke();
  }
  C.restore();
}

// Animated details stay outside the cached pile. Their motion never changes
// the collider or the aim point of a suspended two.
export function hoverLeaves() {
  const t = calm.matches ? 0 : time.now;
  for (const j of session.items) {
    if (!j.suspended) continue;
    const flap = Math.sin(t * 5 + j.id);
    C.save();
    C.translate(j.x, j.y);
    dot(0, 0, j.r + 6 + flap, '#aeffbf29');
    for (const side of [-1, 1]) {
      C.save();
      C.scale(side, 1);
      C.translate(j.r * 0.76, 1);
      C.rotate(flap * 0.16);
      C.beginPath();
      C.moveTo(-2, 0);
      C.bezierCurveTo(2, -15, 17, -10, 25, -19);
      C.bezierCurveTo(24, -1, 15, 8, -2, 0);
      C.fillStyle = grad(-17, 21, '#fcff90', '#a7f64a', '#42c985');
      C.fill();
      C.lineWidth = 1.7;
      C.strokeStyle = '#11615d';
      C.stroke();
      C.beginPath();
      C.moveTo(1, 0);
      C.quadraticCurveTo(11, -2, 19, -11);
      C.strokeStyle = '#efffa7';
      C.stroke();
      C.restore();
    }
    star(24, 16, 3.2 + flap, '#fffba7');
    star(-19, -22, 3.3 - flap, '#fffecb');
    C.restore();
  }
}

// A faint foreground wash and short arcs mark where the jelly meets water.
// Keep the middle of each number unobstructed.
export function reflections() {
  const t = calm.matches ? 0 : time.now;
  C.save();
  C.fillStyle = grad(WATER_Y, FLOOR - WATER_Y, '#70fffa0d', '#36bcff21');
  C.fillRect(L - 1, WATER_Y, W - 2 * L + 2, FLOOR - WATER_Y);
  C.lineCap = 'round';
  for (const j of session.items) {
    const y = surface(j.x, t), dy = (y - j.y) / j.r;
    if (Math.abs(dy) >= 1) continue;
    const w = j.r * Math.sqrt(1 - dy * dy);
    C.globalAlpha = Math.min(1, w / 12);
    C.strokeStyle = '#dfffffcc';
    C.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      C.beginPath();
      C.moveTo(j.x + side * w * 0.64, y + 3);
      C.quadraticCurveTo(j.x + side * (w + 10), y + 3, j.x + side * (w + 6), y - 2);
      C.stroke();
    }
  }
  C.restore();
}
