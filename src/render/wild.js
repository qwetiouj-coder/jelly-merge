import { jungleSprite, sproutStem } from './art.js';
import { finaleHint, drawFinale, finaleOverlay } from './finale.js';
import { hazardHint, weather, weatherOverlay } from './hazards.js';
import { Mode } from '../core/modes.js';
import { session as s } from '../core/state.js';
import { FLOOR, W, L } from '../core/viewport.js';
import { sides, magnets, ropeTop, pipeReach, arc } from '../physics/wild.js';
import { leaf, stem } from './obstacles.js';
import { C, box, dot, grad, label, star } from './drawing.js';

export function jungleHint() {
  if (s.mode >= Mode.GEARS) return finaleHint(s.engine.wild);
  if (s.mode >= Mode.QUAKE) return hazardHint(s.engine.wild);
  const w = s.engine.wild;
  switch (s.mode) {
    case Mode.GEYSER: return 'Ходов до гейзеров · ' + (4 - s.shots % 4);
    case Mode.MAGNET: return 'Магниты удерживают двойки и четвёрки';
    case Mode.BUTTON: return w.burst ? 'Осталось выстрелов · ' + w.burst : 'Нажми на кнопку блобом от 256';
    case Mode.DARK: return 'Светящиеся блобы освещают поле';
    case Mode.MARK: return w.grace ? 'Последний бросок для метки' : 'Соедини отмеченный блоб за 5 ходов';
    case Mode.SWAP: return w.swap ? 'Обмен · пара ' + (w.swap.pair + 1) + ' из 2' : 'До обмена местами · ' + Math.max(0, w.threshold - s.score);
    case Mode.RESIN: return 'Качай лианы ударами блобов';
    case Mode.PIPES: return 'В трубах · ' + w.waiting.length + '     Ходов до выброса · ' + (5 - s.shots % 5);
    case Mode.SPROUT: return 'Росток растёт с каждым очком и пружинит';
    case Mode.BOWL: return 'Скользкие стенки · направляй бросок по дуге';
  }
}

function pipe(x, y, angle, length) {
  C.save();
  C.translate(x, y);
  C.rotate(angle);
  const lip = length * 0.13;
  if (!jungleSprite('pipe', -26, -lip, 52, length)) {
    box(-18, 0, 36, length, 5, '#199d87', '#132e48');
    box(-24, -lip, 48, 16, 5, '#ffc535', '#854826');
    box(-18, -3, 36, 7, 3, '#093647');
  }
  C.restore();
}

function geyser(x, t) {
  const y = FLOOR - 23;
  if (!jungleSprite('spring', x - 39, FLOOR - 55, 78, 57)) {
    for (let i = -2; i <= 2; i++) dot(x + i * 12, FLOOR - 8, 11, '#86544b');
    dot(x, y, 13, '#60eaff');
  }
  for (let i = 0; i < 6; i++) {
    const phase = (s.elapsed * 0.85 + i / 6) % 1;
    const px = x + Math.sin(i * 42 + phase) * 17;
    const py = y - phase * 54;
    dot(px, py, 4 * (1 - phase), '#73faffcd');
    dot(px - 1, py - 1, 1.8 * (1 - phase), '#fff');
  }
  if (!t) return;
  const h = Math.min(1, t / 6, (30 - t) / 5) * 210;
  C.save();
  C.translate(x, y);
  C.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const side = i * 24 + Math.sin(t * 0.4) * 5, top = h * (1 - Math.abs(i) * 0.24);
    C.beginPath();
    C.moveTo(i * 5, 0);
    C.quadraticCurveTo(i * 4, -top * 0.63, side, -top);
    C.lineWidth = i ? 14 : 22;
    C.strokeStyle = grad(-top, top, '#cfffffc2', '#18dffff0', '#0d9eda91');
    C.stroke();
    C.lineWidth = 4;
    C.strokeStyle = '#eaffffae';
    C.stroke();
    for (let n = 0; n < 7; n++) {
      const k = ((30 - t + n * 4) % 28) / 28;
      dot(side + (n - 3) * 5 * k, -top + k * k * 47 - 21 * k, 5 - 3 * k, '#bfffffee');
    }
  }
  C.restore();
}

function magnet(m) {
  const { x, y, v, radius } = m;
  const c = v === 2 ? '#ff7554' : '#ffda45';
  dot(x, y, radius, c + '13');
  C.save();
  C.strokeStyle = c + 'a8';
  C.setLineDash([5, 7]);
  C.lineDashOffset = -s.elapsed * 16;
  C.lineWidth = 1.6;
  C.stroke();
  C.restore();
  C.save();
  C.translate(x, y);
  C.rotate(v === 2 ? Math.sign(180 - x) * 0.52 : 0);
  if (!jungleSprite('magnet', -30, -25, 60, 60)) {
    C.beginPath();
    C.moveTo(-20, -18);
    C.lineTo(-20, 6);
    C.arc(0, 6, 20, Math.PI, 0, true);
    C.lineTo(20, -18);
    C.lineWidth = 16;
    C.strokeStyle = '#ef3455';
    C.stroke();
  }
  C.restore();
  dot(x, y - 2, 11.5, '#232349');
  dot(x, y - 2, 10, c);
  label(v, x, y - 1, 16, '#30204e');

}

function basin() {
  C.beginPath();
  for (const p of arc) C.lineTo(p.x, p.y);
  C.lineTo(W - L + 1, arc[0].y);
  C.lineTo(W - L + 1, FLOOR + 1);
  C.lineTo(L - 1, FLOOR + 1);
  C.lineTo(L - 1, arc[0].y);
  C.fillStyle = '#102c32';
  C.fill();
  C.beginPath();
  for (const p of arc) C.lineTo(p.x, p.y);
  for (const [width, color] of [[13, '#522f28'], [9, '#f69019'], [3, '#fff1a1']]) {
    C.lineWidth = width;
    C.strokeStyle = color;
    C.stroke();
  }
  for (let i = 1; i < arc.length; i += 5) star(arc[i].x, arc[i].y, 5, '#fff');
}

export function drawWild() {
  if (s.mode >= Mode.GEARS) return drawFinale(s.engine.wild);
  if (s.mode >= Mode.QUAKE) return weather(s.engine.wild);
  const w = s.engine.wild;
  C.save();
  switch (s.mode) {
    case Mode.GEYSER:
      for (const x of sides) geyser(x, w.jet);
      break;
    case Mode.MAGNET:
      magnets.forEach(magnet);
      break;
    case Mode.BUTTON: {
      pipe(L + 30, 402, Math.PI / 2, 46);
      pipe(W - L - 30, 402, -Math.PI / 2, 46);
      const y = FLOOR - (w.latched ? 16 : 27);
      if (!jungleSprite('plate', 129, y, 102, 32))
        box(134, y, 92, 27, 8, grad(y, 22, '#ffca47', '#d46916', '#536279'), '#361832');
      label('256+', 180, y + 11, 12, '#5e2e10');
      break;
    }
    case Mode.RESIN:
      for (const { x, angle } of w.ropes) {
        C.save();
        C.translate(x, ropeTop);
        C.rotate(-angle);
        C.translate(-x, -ropeTop);
        C.beginPath();
        C.moveTo(x, ropeTop);
        C.lineTo(x, 548);
        stem(9);
        for (let i = 0; i < 10; i++) leaf(x, 141 + i * 42, i % 2 ? 2.85 : 0.64);
        box(x - 6, 255, 12, 297, 6, '#e58a12e0', '#ffc52d');
        for (let i = 0; i < 5; i++) {
          const y = 266 + (i * 56 + s.elapsed * 17) % 280;
          dot(x, y, 7, '#ffb422');
          dot(x - 2, y - 2, 2, '#fff6af');
        }
        C.restore();
      }
      break;
    case Mode.PIPES:
      for (const x of sides) {
        const dir = x < 180 ? 1 : -1;
        pipe(x, 286, dir * Math.PI / 2, 79);
        pipe(x, FLOOR - 29, 0, 52);
        for (let i = 0; i < 4; i++) {
          const t = (s.elapsed * 1.4 + i / 4) % 1;
          dot(x + dir * (pipeReach * (1 - t) + 5), 286 + Math.sin(i * 5) * 25 * (1 - t), 3, '#affff9aa');
        }
      }
      break;
    case Mode.SPROUT: {
      const { x, y } = w.tip.position;
      if (w.growth > 0 && !sproutStem(x, y + 6, FLOOR - y - 6)) {
        C.beginPath();
        C.moveTo(x, FLOOR + 14);
        C.lineTo(x, y + 11);
        C.lineWidth = 24;
        C.strokeStyle = '#14543c';
        C.stroke();
        const green = C.createLinearGradient(x - 11, 0, x + 11, 0);
        for (const [t, c] of [[0, '#408d24'], [0.26, '#c5f956'], [0.57, '#8ad522'], [1, '#318732']])
          green.addColorStop(t, c);
        C.lineWidth = 21;
        C.strokeStyle = green;
        C.stroke();
        for (let i = 0; y + 32 + i * 36 < FLOOR; i++)
          leaf(x, y + 32 + i * 36, i % 2 ? 3.9 : -0.5, 1.65);
      }
      const pulse = Math.sin((20 - w.pulse) * 0.41) * w.pulse / 20;
      C.translate(x, y + 10);
      C.scale(1 + pulse * 0.16, 1 - pulse * 0.3);
      if (!jungleSprite('bud', -33, -27, 66, 29)) {
        leaf(0, -6, -0.25, 1.55);
        leaf(0, -6, 3.75, 1.55);
        dot(0, -10, 5, '#fff791');
      }
      break;
    }
    case Mode.BOWL:
      basin();
      break;
  }
  C.restore();
}

// Composite the holes on a small mask, never erase pixels from the game.
let shade;
function darkness() {
  shade ??= document.createElement('canvas');
  const width = Math.ceil(W - 2 * L);
  if (shade.width !== width) {
    shade.width = width;
    shade.height = FLOOR - 216;
  }
  const g = shade.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#061329';
  g.fillRect(0, 0, width, shade.height);
  g.globalCompositeOperation = 'destination-out';
  for (const j of s.items) {
    if (!j.lit) continue;
    const x = j.x - L, y = j.y - 216, r = 76 + j.r;
    const glow = g.createRadialGradient(x, y, j.r, x, y, r);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(0.35, '#fffffff5');
    glow.addColorStop(1, '#fff0');
    g.fillStyle = glow;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  C.drawImage(shade, L, 216);
  for (const j of s.items) if (j.lit)
    star(j.x + j.r * 0.65, j.y - j.r * 0.72, 6 + Math.sin(s.elapsed * 4) * 2, '#fff5a8');
}

export function wildOverlay() {
  if (s.mode >= Mode.GEARS) return finaleOverlay(s.engine.wild);
  if (s.mode >= Mode.QUAKE) return weatherOverlay(s.engine.wild);
  if (s.mode === Mode.DARK) darkness();
  const w = s.engine.wild, j = w.mark;
  if (!j || j.gone) return;
  const left = Math.max(0, w.deadline - s.shots);
  const c = left <= 1 ? '#ff646f' : '#ffdf46';
  C.save();
  C.lineWidth = 3;
  C.strokeStyle = c;
  C.beginPath();
  C.arc(j.x, j.y, j.r + 5, 0, Math.PI * 2);
  C.stroke();
  dot(j.x, j.y - j.r - 5, 12, c);
  label(left, j.x, j.y - j.r - 5, 15, '#311f49');
  C.restore();
}
