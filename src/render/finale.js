import { jungleSprite } from './art.js';
import { Mode } from '../core/modes.js';
import { session as s, input } from '../core/state.js';
import { L, W, FLOOR } from '../core/viewport.js';
import { draw } from './blobs.js';
import { teeth, gearScale, flightTicks } from '../physics/finale.js';
import { C, box, dot, grad, label, star } from './drawing.js';

export function finaleHint() {
  switch (s.mode) {
    case Mode.GEARS: return 'Перетаскивай шестерёнки пальцем';
    case Mode.COLLECTOR: return 'Попади в каплю — она заберёт блоб и даст очки';
    case Mode.GOLD: return s.items.some(j => j.gold)
      ? 'Течение сносит вправо · соедини золотой с 512'
      : 'Собери 2048 · течение сносит блобы вправо';
    case Mode.CURSE: return 'Фиолетовые не сливаются · до заражения ' + (5 - s.shots % 5);
  }
}

function gear(g) {
  C.save();
  C.translate(g.x, g.y);
  C.scale(gearScale, gearScale);
  const mint = g.dir < 0;
  if (input.drag?.gear === g) dot(0, 0, 46, '#aaffff66');
  C.save();
  C.rotate(g.angle);
  const loaded = jungleSprite(mint ? 'jade' : 'amber', -43, -43, 86, 86);
  C.restore();
  if (loaded) {
    C.restore();
    return;
  }
  const dark = mint ? '#125572' : '#873a1f';
  const face = mint ? ['#b2ffda', '#2dd5ac', '#098989'] : ['#fff8a0', '#ffbc38', '#ed6814'];
  C.save();
  C.rotate(g.angle);
  for (let i = 0; i < teeth; i++) {
    C.rotate(2 * Math.PI / teeth);
    box(22, -7, 19, 14, 3.5, grad(-7, 14, ...face), dark);
    box(32, -5, 6, 2, 1, '#fff9');
  }
  C.restore();
  dot(0, 1, 28, dark);
  dot(0, 0, 26.5, grad(-26, 52, ...face));
  dot(0, 0, 19, dark);
  dot(0, 1, 17, '#16384a');
  C.rotate(g.angle);
  for (let i = 0; i < 4; i++) {
    C.rotate(Math.PI / 2);
    dot(0, -22.5, 2.2, dark);
    dot(0, -23.2, 1.65, '#fffbc2');
    C.strokeStyle = face[0];
    C.lineWidth = 2.3;
    C.lineCap = 'round';
    C.beginPath();
    C.moveTo(6, -13);
    C.lineTo(10, -10);
    C.lineTo(6, -7);
    C.stroke();
  }
  dot(0, 0, 8, grad(-8, 16, ...face));
  dot(-2, -3, 2.4, '#fff');
  C.restore();
}

function droplet(d) {
  const { x, y } = d.body.position, r = d.body.circleRadius;
  const pulse = Math.sin(d.pulse * Math.PI / 18);
  C.save();
  C.translate(x, FLOOR);
  C.scale(1 + pulse * 0.1, 1 - pulse * 0.09);
  C.translate(-x, -FLOOR);
  draw({ x, y, r, shape: 'circle', rain: 1, gv: 0, sc: 1 }, 1);
  C.restore();
  for (const f of d.flights) {
    const launched = Math.min(f.count, Math.ceil((f.age + 1) * f.count / f.duration));
    for (let i = f.arrived; i < launched; i++) {
      const t = (f.age - Math.floor(i * f.duration / f.count)) / flightTicks;
      const arc = 4 * t * (1 - t);
      const a = i * 2.4, spread = Math.min(68, 23 + f.r);
      const px = f.x + (x - f.x) * t + Math.cos(a) * spread * arc;
      const py = f.y + (y - f.y) * t - (42 + Math.sin(a) * 26) * arc;
      const size = (f.count > 128 ? 2 : 3.2) + arc;
      dot(px, py, size, i % 3 ? '#70efff' : '#ffe07b');
      dot(px - 0.6, py - 0.8, size * 0.55, '#fff');
    }
  }
  if (d.total) {
    C.save();
    C.shadowColor = '#063580';
    C.shadowBlur = 4;
    label(String(d.total), x, y + pulse * r * 0.09, Math.min(34, r * 0.78));
    C.restore();
  }
}

function stream() {
  const t = s.elapsed;
  C.beginPath();
  C.moveTo(L, FLOOR);
  for (let x = L; x <= W - L + 4; x += 4)
    C.lineTo(x, FLOOR - 31 + 3 * Math.sin(x / 14 - t * 3));
  C.lineTo(W - L, FLOOR);
  C.fillStyle = grad(FLOOR - 34, 34, '#80fffec9', '#1bc5edac', '#1071da96');
  C.fill();
  C.strokeStyle = '#c9ffffd9';
  C.lineWidth = 2.5;
  C.lineCap = C.lineJoin = 'round';
  for (let i = -1; i < 9; i++) {
    const x = L + 54 * i + t * 44 % 54, y = FLOOR - 16;
    C.beginPath();
    C.moveTo(x, y);
    C.lineTo(x + 24, y);
    C.moveTo(x + 18, y - 5);
    C.lineTo(x + 24, y);
    C.lineTo(x + 18, y + 5);
    C.stroke();
    dot(x + 35, y - 5, 2, '#baffffbb');
    dot(x + 42, y + 4, 1.3, '#fff');
  }
}

export function drawFinale(w) {
  C.save();
  if (s.mode === Mode.GOLD) stream();
  if (w.gears) w.gears.forEach(gear);
  C.restore();
}

export function finaleOverlay(w) {
  C.save();
  if (w.drop) droplet(w.drop);
  if (s.mode === Mode.GOLD) {
    const j = s.items.find(j => j.gold);
    if (j) {
      const t = Math.sin(s.elapsed * 4);
      star(j.x + 0.65 * j.r, j.y - 0.68 * j.r, 9 + t * 3, '#fffce1');
      star(j.x - 0.83 * j.r, j.y + 0.27 * j.r, 7 - t * 3, '#fff8ae');
    }
  }
  C.restore();
}
