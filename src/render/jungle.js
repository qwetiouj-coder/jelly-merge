import { session, time } from '../core/state.js';
import { FLOOR, L, W } from '../core/viewport.js';
import { WATER_Y } from '../physics/water.js';
import { C, dot, grad } from './drawing.js';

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
