import { jungleSprite } from './art.js';
import { Mode } from '../core/modes.js';
import { session, time } from '../core/state.js';
import { L, W } from '../core/viewport.js';
import { vineY } from '../physics/obstacles.js';
import { C, box, dot, grad, label } from './drawing.js';

function leaf(x, y, angle, scale = 1) {
  C.save();
  C.translate(x, y);
  C.rotate(angle);
  C.scale(scale, scale);
  C.beginPath();
  C.moveTo(0, 0);
  C.quadraticCurveTo(6, -11, 17, -3);
  C.quadraticCurveTo(10, 7, 0, 0);
  C.fillStyle = grad(-6, 10, '#d4fc58', '#7fde3d', '#30a65b');
  C.fill();
  C.lineWidth = 1.4;
  C.strokeStyle = '#125541';
  C.stroke();
  C.beginPath();
  C.moveTo(1, 0);
  C.lineTo(12, -3);
  C.lineWidth = 1;
  C.strokeStyle = '#efffc4';
  C.stroke();
  C.restore();
}

function stem(width) {
  C.lineCap = 'round';
  for (const [extra, color] of [[3, '#124634'], [0, '#5eaf32'], [-3, '#bbec50']]) {
    C.strokeStyle = color;
    C.lineWidth = width + extra;
    C.stroke();
  }
}

export function hangingVines() {
  C.save();
  for (const j of session.items) {
    if (!j.suspended) continue;
    const { x, y } = j.suspended;
    const dx = j.x - x, dy = j.y - y;
    C.beginPath();
    C.moveTo(x, y);
    C.lineTo(j.x, j.y);
    stem(5);
    for (let i = 0; i < 5; i++) {
      const t = 0.1 + i * 0.19;
      leaf(x + dx * t, y + dy * t, i % 2 ? 2.45 : 0.86, 0.86);
    }
    const a = Math.atan2(dy, dx);
    const px = j.x - Math.cos(a) * j.r, py = j.y - Math.sin(a) * j.r;
    leaf(px, py, -0.5, 1.2);
    leaf(px, py, 3.9, 1.2);
  }
  C.restore();
}

function hourglass(e) {
  for (const wedge of e.wedges) {
    C.save();
    C.beginPath();
    for (const p of wedge.vertices) C.lineTo(p.x, p.y);
    C.closePath();
    C.fillStyle = grad(229, 416, '#225844', '#143d39', '#092d32');
    C.fill();
    C.lineJoin = 'round';
    stem(7);
    C.clip();
    const right = wedge.position.x > W / 2;
    if (right) { C.translate(W, 0); C.scale(-1, 1); }
    for (let i = -4; i <= 4; i++) {
      const y = 437 + i * 43;
      const x = 106 - Math.abs(i) * 23;
      leaf(x, y, i > 0 ? 3.7 : 2.7, 1.34);
      leaf(x - 9, y + 3, i > 0 ? 2.9 : 3.5, 0.94);
      dot(x - 6, y, 3.2, '#ffc24a');
    }
    C.restore();
  }
}

function rock(s, pyramid, index) {
  const x = s.x - s.w / 2, y = s.y - s.h / 2;
  C.save();
  C.translate(x, y);
  const w = s.w, h = s.h;
  if (pyramid) {
    // Tile the long tiers so the corners and spiral carvings keep their shape.
    const count = Math.max(1, Math.round(w / 78)), width = w / count;
    for (let i = 0; i < count; i++) {
      if (!jungleSprite('brick', i * width - 2, -1.5, width + 4, h + 3))
        box(i * width, 0, width, h, 7, grad(0, h, '#ced2b5', '#697987'), '#283a52');
    }
    const active = s === session.engine.stones[0];
    const y = h / 2;
    box(w / 2 - 27, y - 11, 54, 23, 8, '#14243be6', active ? '#ffdb69' : '#90bac4');
    label(String(index * 2000), w / 2, y + 1, 14, active ? '#ffe879' : '#ebffff');
    C.restore();
    return;
  }
  if (!jungleSprite('relic', -2, -2, w + 4, h + 4))
    box(0, 0, w, h, 9, grad(0, h, '#baddc8', '#426369'), '#182f39');
  C.strokeStyle = '#465760';
  C.lineWidth = 2.2;
  C.lineJoin = 'round';
  for (let i = 0; i < s.hits; i++) {
    C.beginPath();
    const a = i % 2 ? 0 : w, b = i % 2 ? 1 : -1;
    const q = h * [0.34, 0.57, 0.68, 0.27, 0.87][i];
    C.moveTo(a, q);
    C.lineTo(a + b * 10, q - 5);
    C.lineTo(a + b * 15, q + 2);
    C.lineTo(a + b * (22 + i * 3), q - 9);
    C.lineTo(w / 2, h / 2);
    C.moveTo(a + b * 15, q + 2);
    C.lineTo(a + b * 19, q + 11);
    C.lineWidth = 2 + s.hits * 0.4;
    C.strokeStyle = '#1c3542';
    C.stroke();
    C.lineWidth = 0.9;
    C.strokeStyle = '#e3ffff88';
    C.stroke();
  }
  if (time.now - s.flash < 0.2) box(0, 0, w, h, 8, '#ffffbb5e');
  if (s.hits) {
    box(w / 2 - 22, h - 13, 44, 10, 5, '#153034cf');
    for (let i = 0; i < 5; i++)
      dot(w / 2 + (i - 2) * 8, h - 8, 2.5, i < 5 - s.hits ? '#ffdf64' : '#526678');
  }
  C.restore();
}

function bridge(e) {
  C.save();
  const b = e.bridge;
  if (b) {
    C.beginPath();
    C.moveTo(L, vineY(b.sag, L));
    C.quadraticCurveTo(180, vineY(b.sag, L) + 2 * b.sag, W - L, vineY(b.sag, W - L));
    stem(9);
    for (let x = L + 15, i = 0; x < W - L - 10; x += 32, i++) {
      const y = vineY(b.sag, x);
      leaf(x, y + 2, i % 2 ? 2.36 : 1, 1.2);
      leaf(x + 2, y + 1, 0.64, 0.84);
    }
  } else if (time.now - e.snapTime < 0.5) {
    const t = (time.now - e.snapTime) * 2;
    C.globalAlpha = 1 - t;
    for (const x of [L, W - L]) {
      C.beginPath();
      C.moveTo(x, vineY(0, x));
      C.quadraticCurveTo(x, 452, x + (180 - x) * (1 - t), 438 + t * 143);
      stem(8);
    }
  }
  C.restore();
}

export function jungleObstacles() {
  const e = session.engine;
  if (e.wedges) hourglass(e);
  if (e.stones) e.stones.forEach((s, i) => rock(s, session.mode === Mode.PYRAMID, 5 - e.stones.length + i));
  if (session.mode === Mode.BRIDGE) bridge(e);
}

export { leaf, stem };
