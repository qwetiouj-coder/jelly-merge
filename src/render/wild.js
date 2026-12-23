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

function metal(x, y, angle, hot = false) {
  C.save();
  C.translate(x, y);
  C.rotate(angle);
  const fill = hot ? ['#fff999', '#ffb330', '#a24119'] : ['#cbfff2', '#4adfc9', '#11638e'];
  box(-17, -10, 34, 48, 6, grad(-10, 48, ...fill), '#132e48');
  box(-23, -15, 46, 16, 5, grad(-15, 16, ...fill), '#163354');
  box(-19, -15, 38, 6, 3, '#093647', '#f7ffff');
  box(-12, 4, 5, 23, 2, '#fff8');
  dot(16, -4, 2, '#fff7b2');
  dot(-16, -4, 2, '#fff7b2');
  C.restore();
}

function jet(x, t) {
  const h = Math.min(1, t / 6, (31 - t) / 5) * 218;
  const g = grad(FLOOR - h, h, '#afffff25', '#66eeffb0', '#18a8ffdb');
  box(x - 20, FLOOR - h, 40, h, 19, g);
  for (let i = 0; i < 13; i++) {
    const k = ((i * 13 + 30 - t) % 17) / 17;
    dot(x + Math.sin(i * 42) * (10 + 20 * k), FLOOR - k * h, 2 + i % 4, '#deffffcc');
  }
  box(x - 11, FLOOR - h * 0.9, 6, h, 3, '#dfffffa0');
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
  C.rotate(v === 2 ? 0.65 : -0.35);
  C.beginPath();
  C.moveTo(-22, -18);
  C.lineTo(-22, 3);
  C.arc(0, 3, 22, Math.PI, 0, true);
  C.lineTo(22, -18);
  for (const [width, color] of [[17, '#152841'], [13, c], [5, '#fff6']]) {
    C.lineWidth = width;
    C.strokeStyle = color;
    C.stroke();
  }
  for (const a of [-22, 22])
    box(a - 7, -25, 14, 14, 3, grad(-25, 14, '#fff', '#88bded'), '#18486e');
  C.restore();
  label(v, x, y - 2, 19, c);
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
      for (const x of sides) {
        if (w.jet) jet(x, w.jet);
        for (let i = 0; i < 5; i++)
          dot(x + Math.sin(i * 7) * 16, FLOOR - 14 - (s.elapsed * 22 + i * 7) % 35, 3, '#aaffff90');
        metal(x, FLOOR - 1, 0);
      }
      break;
    case Mode.MAGNET:
      magnets.forEach(magnet);
      break;
    case Mode.BUTTON:
      metal(L + 15, 402, Math.PI / 2, true);
      metal(W - L - 15, 402, -Math.PI / 2, true);
      box(134, FLOOR - (w.latched ? 9 : 18), 92, 22, 8, grad(645, 18, '#ffaa7d', '#fb2947', '#891939'), '#361832');
      box(127, FLOOR - 6, 106, 12, 5, '#f9c039', '#63341a');
      label('256+', 180, FLOOR - 12, 11);
      break;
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
        box(dir > 0 ? L : x, 269, x < 180 ? x - L : W - L - x, 34, 6, '#277d8e', '#97ecdc');
        metal(x - dir * 12, 286, dir * Math.PI / 2);
        metal(x, FLOOR - 3, 0);
        for (let i = 0; i < 4; i++) {
          const t = (s.elapsed * 1.4 + i / 4) % 1;
          dot(x + dir * (pipeReach * (1 - t) + 5), 286 + Math.sin(i * 5) * 25 * (1 - t), 3, '#affff9aa');
        }
      }
      break;
    case Mode.SPROUT: {
      const { x, y } = w.tip.position;
      if (w.growth > 0) {
        C.beginPath();
        C.moveTo(x, FLOOR + 14);
        C.lineTo(x, y + 11);
        stem(22);
        for (let i = 0; y + 32 + i * 36 < FLOOR; i++)
          leaf(x, y + 32 + i * 36, i % 2 ? 3.9 : -0.5, 1.65);
      }
      const pulse = Math.sin((20 - w.pulse) * 0.41) * w.pulse / 20;
      C.translate(x, y + 10);
      C.scale(1 + pulse * 0.16, 1 - pulse * 0.3);
      box(-29, -20, 58, 20, 10, grad(-20, 20, '#edff7a', '#8dda30', '#269b54'), '#125541');
      leaf(0, -6, -0.25, 1.55);
      leaf(0, -6, 3.75, 1.55);
      dot(0, -10, 5, '#fff791');
      dot(-1, -12, 2, '#fff');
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
