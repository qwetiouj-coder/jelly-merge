import { ONES_BONUS } from '../core/balance.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { fanLevel, formatPoints, nextOnesStage, targetText } from '../core/rules.js';
import { STEP, input, session, time } from '../core/state.js';
import { bestFor, player, toolCount } from '../core/storage.js';
import { lossBoundary } from '../physics/challenges.js';
import { bubbleTool, cup, goldStar, jellyBar, jellyImage } from './art.js';
import { draw } from './blobs.js';
import { C, box, dot, grad, label } from './drawing.js';
import { countUp, scoreLabel } from './sparkles.js';
import { jungleHint } from './wild.js';

// Center the visible ink, including asymmetric side bearings and Oswald's
// extra space below the baseline. Re-measure once the webfont is ready.
const stockMetrics = new Map();
document.fonts?.addEventListener('loadingdone', () => stockMetrics.clear());
function stockCount(value, x, y) {
  const text = String(value);
  C.save();
  C.font = '700 11px Oswald,system-ui';
  C.textBaseline = 'alphabetic';
  C.textAlign = 'left';
  let m = stockMetrics.get(text);
  if (!m) {
    m = C.measureText(text);
    stockMetrics.set(text, m);
  }
  const left = m.actualBoundingBoxLeft || 0, right = m.actualBoundingBoxRight || m.width;
  const scale = Math.min(1, 13.5 / (left + right));
  C.translate(x, y);
  C.scale(scale, scale);
  C.fillStyle = '#fff';
  C.fillText(text, (left - right) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  C.restore();
}

function buttons() {
  if (session.finishing) return;
  for (let i = 0, count = toolCount(); i < count; i++) {
    const x = 47 + i * 51,
      y = 108;
    C.save();
    C.translate(x, y);
    if (!player.stock[i]) C.globalAlpha = 0.5;
    bubbleTool(i, input.tool === i);
    C.restore();
    if (!jellyImage('badge', x + 6, y + 5, 20, 20)) dot(x + 16, y + 15, 9, '#152c65');
    stockCount(player.stock[i], x + 16, y + 15);
  }
  if (input.cut && input.tool === 0) {
    C.save();
    C.setLineDash([6, 5]);
    C.strokeStyle = '#fff9ae';
    C.lineWidth = 3;
    C.beginPath();
    C.moveTo(input.cut.x, input.cut.y);
    C.lineTo(input.cut.u, input.cut.v);
    C.stroke();
    C.restore();
  }
}

function tutorial() {
  if (session.mode !== Mode.TUTORIAL || input.aim || session.shots >= 3 || !session.current) return;
  const u = Math.min(1, (time.now % 2.1) / 1.35),
    x = session.shots ? 155 + u * 50 : 97,
    y = 330 + (session.shots ? u * 95 : 0);
  box(26, 224, 308, 67, 20, '#102b63de', '#87dfff');
  label(
    ['Коснись поля над двойкой', 'Потяни в сторону броска', 'Соединяй одинаковые числа'][session.shots],
    180,
    247,
    16,
  );
  label(
    ['Две двойки дадут четвёрку', 'Чем дальше, тем сильнее бросок', 'Набери ' + targetText(session.mode) + ' очков'][
      session.shots
    ],
    180,
    271,
    12,
    '#adeeff',
  );
  C.save();
  C.translate(x, y);
  C.globalAlpha = 0.85;
  dot(0, 0, 20 + 10 * u, '#bbffff55');
  dot(0, 0, 14, '#dcffff99');
  C.rotate(-0.43);
  C.shadowColor = '#04428588';
  C.shadowBlur = 8;
  C.shadowOffsetY = 6;
  const hand = new Path2D(
    'M-8 34 L-8 2 Q-8 -11 1 -10 Q9 -10 9 2 L9 20 Q17 14 23 23 Q32 19 36 29 Q47 26 47 41 Q47 60 32 68 L4 68 Q-4 58 -24 51 Q-35 45 -29 38 Q-24 32 -8 40Z',
  );
  C.fillStyle = grad(-9, 78, 'white', '#fff', '#9fcff0');
  C.fill(hand);
  C.shadowBlur = 0;
  C.shadowOffsetY = 0;
  box(0, 62, 38, 15, 7, '#ebffff', '#bfe6ff');
  box(6, 68, 26, 6, 3, '#9cc9e2');
  C.restore();
}

function panel() {
  if (!jellyImage('star', 9, 15, 32, 32)) goldStar(25, 31, 15);
  const limited = session.mode === Mode.TARGET;
  const collecting = limited || session.mode === Mode.GOLD;
  label('СЧЁТ', 46, 20, 10, '#abe3ff', 'left');
  scoreLabel(session.score);
  if (!jellyImage('cup', 113, 13, 35, 35)) cup(130, 31);
  label(collecting ? 'СОБЕРИ' : session.mode ? 'ЦЕЛЬ' : 'РЕКОРД', 152, 20, 10, '#abe3ff', 'left');
  label(
    collecting ? 2048 : session.mode ? targetText(session.mode) : bestFor(Mode.ENDLESS),
    151,
    40,
    !session.mode && bestFor(Mode.ENDLESS) > 99999 ? 16 : 21,
    'white',
    'left',
  );
  if (!session.mode) {
    const progress = session.sweep ? 1 : 1 - (session.nextClear - session.score) / STEP;
    jellyBar(20, 54, 320, 18, progress);
  }
  if (session.finishing) return;
  if (session.wind) {
    C.save();
    C.translate(0, 55);
    box(25, 75, 97, 28, 14, '#112d646e');
    label('ВЕТЕР', 51, 89, 10, '#c1f3ff');
    label(!session.wind ? '–' : session.wind > 0 ? '→' : '←', 85, 88, 19, '#fff');
    label(Math.abs(session.wind), 108, 89, 15);
    C.restore();
  }
  if (limited) label('Ходы: ' + (MOVE_LIMIT - session.shots), 286, 138, 15, '#fff3ab');
  if (!limited || session.shots < MOVE_LIMIT - 1) {
    if (!jellyImage('next', 234, 90, 104, 33)) box(238, 92, 97, 28, 14, '#112d646e');
    label(
      'ДАЛЕЕ',
      session.mode === Mode.DIVIDER ? 261 : 269,
      106,
      session.mode === Mode.DIVIDER ? 8 : 10,
      '#c1f3ff',
    );
    draw(session.preview, 12 / session.preview.r);
    if (session.mode === Mode.DIVIDER) draw(session.previewB, 11 / session.previewB.r);
  }
  if (input.tool >= 0)
    label(input.tool === 2 ? 'Выбери блоб для притяжения' : input.tool ? 'Удар по области · выбери точку' : 'Проведи линию через блобы', 180, 686, 14);
  else if (input.aim) {
    jellyBar(61, 678, 188, 15, input.power, 'power');
    label(Math.round(input.power * 100) + '%', 278, 686, 14);
  } else if (session.danger)
    label(
      lossBoundary().dir ? 'Освободи место за линией!' : 'Освободи место над линией!',
      180,
      686,
      13,
      '#ffafb8',
    );
  else if (session.sweep?.index) {
    const { points, award, lastPop } = session.sweep;
    const total = points - award + countUp(award, time.now - lastPop);
    label('За серию  +' + total, 180, 686, 18, '#89ffde');
  } else if (!session.mode && time.now < session.noticeUntil)
    label(session.notice, 180, 686, session.sweep ? 18 : 15, '#89ffde');
  else if (!session.mode && session.shots)
    label('До бонуса · ' + Math.max(0, session.nextClear - session.score), 180, 686, 13);
  else if (session.mode === Mode.WATER)
    label('Маленькие всплывают, большие тонут', 180, 686, 13);
  else if (session.mode === Mode.HOVER && session.items.some((j) => j.suspended))
    label('Собери 32, чтобы сорвать блоб с лианы', 180, 686, 13);
  else if (session.mode === Mode.HOURGLASS)
    label('Направляй блобы в горлышко', 180, 686, 13);
  else if (limited)
    label(session.shots === MOVE_LIMIT ? 'Завершаем последний бросок…' : 'Собери 2048 за 20 ходов', 180, 686, 13);
  else if (session.mode === Mode.RUINS && session.engine.stones.length)
    label('5 слияний рядом разбивают камень', 180, 686, 13);
  else if (session.mode === Mode.PYRAMID && session.engine.stones.length)
    label('До разрушения яруса · ' + ((5 - session.engine.stones.length) * 2000 - session.score), 180, 686, 13);
  else if (session.mode === Mode.BRIDGE && session.engine.bridge)
    label('Собери 256 на лиане, чтобы порвать её', 180, 686, 13);
  else if (session.mode === Mode.RAIN)
    label('Ходов до капли · ' + (5 - session.shots % 5) + '     Капли без очков', 180, 686, 13);
  else if (session.mode >= Mode.GEYSER) label(jungleHint(), 180, 686, 13);
  else if (session.mode === Mode.ONES) {
    const next = nextOnesStage();
    const hint = next
      ? 'С ' + formatPoints(next.from) + ' очков — только ' + next.name
      : 'До конца уровня — только восьмёрки';
    label('+' + ONES_BONUS + ' за слияние · ' + hint, 180, 686, 12);
  } else if (session.mode === Mode.DIVIDER) label('Один жест — два броска', 180, 686, 13);
  else if (session.mode === Mode.GRAVITY) {
    const arrow = (n) => ['↓', '←', '→'][Math.floor(n / 5) % 3];
    label(
      'Гравитация ' +
        arrow(session.shots) +
        '   ·   Через ' +
        (5 - (session.shots % 5)) +
        ' броск' +
        ['', '', 'а', 'а', 'а', 'ов'][5 - (session.shots % 5)] +
        ' ' +
        arrow(session.shots + 5),
      180,
      686,
      13,
    );
  } else if (session.mode === Mode.TRAMPOLINE)
    label('До подброса · ' + Math.max(0, session.fanAt - session.score), 180, 686, 13);
  else if (fanLevel()) label('До порыва · ' + Math.max(0, session.fanAt - session.score), 180, 687, 13);
  else
    label(
      session.shots ? 'Коснись пустого места или потяни' : 'Тяни в сторону броска и отпусти',
      180,
      686,
      13,
      '#ccedff',
      'center',
      700,
    );
}
function hitsPile(x, y, radius) {
  for (const j of session.items) {
    const dx = x - j.x, dy = y - j.y, r = j.r + radius - 1;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}
function trajectory(pj, guide) {
  let last = pj,
    dist = 0,
    end = last;
  for (const [x, y] of guide) {
    if (hitsPile(x, y, pj.r)) break;
    const step = Math.hypot(x - last.x, y - last.y);
    if (dist + step >= 13) {
      const k = (13 - dist) / step;
      dot(
        last.x + (x - last.x) * k,
        last.y + (y - last.y) * k,
        input.aim ? 2.45 : 1.9,
        input.aim ? '#ffffffea' : '#e2ffff8c',
      );
      dist -= 13;
    }
    dist += step;
    last = end = { x, y };
  }
  if (end !== pj) {
    dot(end.x, end.y, 6, '#ffffff30');
    C.strokeStyle = '#ffffffaa';
    C.lineWidth = 1.5;
    C.stroke();
  }
  if (input.aim && input.power > 0) {
    C.save();
    C.translate(pj.x, pj.y);
    C.rotate(Math.atan2(input.dy, input.dx));
    const len = pj.r + 25 + input.power * 72;
    C.beginPath();
    C.moveTo(0, -4);
    for (const [x, y] of [
      [len - 16, -4],
      [len - 16, -11],
      [len, 0],
      [len - 16, 11],
      [len - 16, 4],
      [0, 4],
    ])
      C.lineTo(x, y);
    C.closePath();
    C.lineJoin = 'round';
    C.lineWidth = 4;
    C.strokeStyle = '#124c82';
    C.stroke();
    C.fillStyle = input.power > 0.95 ? '#ffde72' : '#8dffeb';
    C.fill();
    C.restore();
  }
}

export { buttons, panel, trajectory, tutorial };

