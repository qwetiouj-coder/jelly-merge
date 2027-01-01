import { hole } from '../physics/space.js';
import { guideHand, ruleFor, comboRule, dangerRule, toolRules, unlockTool } from '../core/guide.js';
import { LINE, extra, toolCenter } from '../core/viewport.js';
import { ONES_BONUS } from '../core/balance.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { progressValue, activeGoal, fanLevel, formatPoints, nextOnesStage, targetText } from '../core/rules.js';
import { STEP, input, session, time } from '../core/state.js';
import { bestFor, player, toolCount, recordKey, reduced } from '../core/storage.js';
import { lossBoundary } from '../physics/challenges.js';
import { bubbleTool, cup, jellyBar, jellyImage } from './art.js';
import { draw } from './blobs.js';
import { C, box, dot, grad, label, star } from './drawing.js';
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
  if (session.finishing || session.puzzle) return;
  for (let i = 0, count = toolCount(); i < count; i++) {
    const x = toolCenter(i),
      y = 108;
    C.save();
    C.translate(x, y);
    if (session.learning && !session.shots && i === unlockTool(session.mode) && input.tool < 0) {
      const offset = reduced.matches ? 0 : 2 * Math.sin(time.now * 5);
      box(-25, -25, 50, 50, 11, '#ffeb78', '#fffcdc');
      C.beginPath();
      C.moveTo(-8, 39 + offset);
      C.lineTo(0, 28 + offset);
      C.lineTo(8, 39 + offset);
      C.fillStyle = '#ffed79';
      C.fill();
    }
    if (!player.stock[i]) C.globalAlpha = 0.5;
    bubbleTool(i, input.tool === i);
    C.restore();
    if (!jellyImage('badge', x + 6, y + 5, 20, 20)) dot(x + 16, y + 15, 9, '#152c65');
    stockCount(player.stock[i], x + 16, y + 15);
  }
  if (input.cut && input.tool === 1 && !input.cut.moved) {
    const { u, v } = input.cut;
    dot(u, v, 52, '#ffaf422f');
    C.save();
    C.beginPath();
    C.arc(u, v, 52, 0, 2 * Math.PI);
    C.lineWidth = 2;
    C.strokeStyle = '#ffdb72';
    C.stroke();
    C.restore();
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

function tip([title, detail], y = 229) {
  box(24, y, 312, 60, 17, '#102b63f2', '#87dfff');
  C.textAlign = 'center';
  C.textBaseline = 'middle';
  C.font = '700 15px Oswald,system-ui';
  C.fillStyle = '#fff3b1';
  C.fillText(title, 180, y + 19, 292);
  C.font = '700 13px Oswald,system-ui';
  C.fillStyle = '#e4faff';
  C.fillText(detail, 180, y + 41, 292);
}

function tutorial() {
  const { mode, learning, shots, current } = session;
  if (!learning || input.aim || !current || session.danger || session.sweep || session.magnet) return;
  if (mode !== Mode.TUTORIAL) {
    if (!shots) {
      const tool = unlockTool(mode);
      if (session.vessels) return;
      if (tool < 0) tip(ruleFor(mode));
      else {
        const [title, detail] = toolRules[tool];
        tip([title, 'Нажми на значок. ' + detail]);
      }
    }
    return;
  }
  if (shots === 2) {
    tip(comboRule);
    return;
  }
  if (shots === 3) {
    tip(dangerRule);
    C.save();
    C.lineWidth = 3;
    C.strokeStyle = '#ffae8b';
    C.beginPath();
    C.moveTo(55, LINE);
    C.lineTo(305, LINE);
    C.stroke();
    C.restore();
    return;
  }
  const drag = shots === 1;
  const match = session.items.find(j => !j.gone && j.v === current.v);
  const u = reduced.matches ? 0.6 : Math.min(1, (time.now % 2.1) / 1.35);
  const x = Math.max(25, Math.min(325, match?.x ?? 180));
  const y = 365 + (drag ? u * 95 : 0);
  if (!shots) tip(['Коснись поля над двойкой', 'Одинаковые числа сливаются · 2 + 2 = 4']);
  else tip([session.triedDrag ? 'Направь пунктир на четвёрку' : 'Потяни вниз и отпусти',
    'Чем дальше тянешь, тем сильнее бросок']);
  if (drag) {
    C.save();
    C.setLineDash([4, 6]);
    C.strokeStyle = '#ffe77e';
    C.lineWidth = 3;
    C.beginPath();
    C.moveTo(x, 355);
    C.lineTo(x, 460);
    C.stroke();
    C.setLineDash([]);
    C.beginPath();
    C.moveTo(x - 9, 450);
    C.lineTo(x, 462);
    C.lineTo(x + 9, 450);
    C.stroke();
    C.restore();
  }
  if (match) {
    C.save();
    C.beginPath();
    C.arc(match.x, match.y, match.r + 4 + 3 * u, 0, 2 * Math.PI);
    C.lineWidth = 2.5;
    C.strokeStyle = '#ffeb76';
    C.stroke();
    C.restore();
  }
  if (!drag && !match) return;
  guidePointer(x,y,u);
}

export function guidePointer(x,y,u,scale=1,mirror=x>280) {
  C.save();
  C.translate(x,y);
  C.scale(scale,scale);
  C.globalAlpha *= .85;
  dot(0, 0, 20 + 10 * u, '#bbffff55');
  dot(0, 0, 14, '#dcffff99');
  if (mirror) C.scale(-1, 1);
  C.rotate(-0.43);
  C.shadowColor = '#04428588';
  C.shadowBlur = 8;
  C.shadowOffsetY = 6;
  const hand = new Path2D(guideHand);
  C.fillStyle = grad(-9, 78, 'white', '#fff', '#9fcff0');
  C.fill(hand);
  C.shadowBlur = 0;
  C.shadowOffsetY = 0;
  box(0, 62, 38, 15, 7, '#ebffff', '#bfe6ff');
  box(6, 68, 26, 6, 3, '#9cc9e2');
  C.restore();
}

function recordCup(age) {
  C.save();
  C.translate(130, 31);
  if (age >= 0 && age < 2) {
    const strength = Math.min(1, age*7, (2-age)*3);
    C.save();
    C.globalAlpha = strength;
    const glow = C.createRadialGradient(0,0,2,0,0,24);
    glow.addColorStop(0,'#ffb300');
    glow.addColorStop(1,'#ffdd3100');
    dot(0,0,24,glow);
    if (!reduced.matches) {
      for (let i=0; i<7; i++) {
        const a = i*2.4 + age*.7, d = 16 + 4*Math.sin(i+age*6);
        star(Math.cos(a)*d, Math.sin(a)*d, 3.4+1.6*Math.cos(age*9+i), '#fff9a6');
      }
    }
    C.restore();
    if (!reduced.matches) {
      const k = 1+.28*Math.sin(Math.min(1,age/.55)*Math.PI);
      C.rotate(.22*Math.sin(16*age)*Math.exp(-2*age));
      C.scale(k,k);
    }
  }
  if (!jellyImage('cup', -16, -16, 32, 32)) cup(0, 0);
  C.restore();
}

// Reserve the right end of the footer so a sweep never covers the payout.
function gemNotice() {
  const age = 3 - (session.gemNoticeUntil - time.now);
  const k = reduced.matches ? 1 : 1 - .5*Math.exp(-8*age)*Math.cos(16*age);
  C.save();
  C.translate(308,686);
  C.scale(k,k);
  box(-39,-15,78,30,15,grad(-15,30,'#465bd8','#31207c'),'#85eeff');
  if (!jellyImage('diamond',-42,-18,36,36)) dot(-24,0,9,'#41e9ff');
  label('+' + session.gemGain, 12, 0, 17, '#e1ffff', 'center', 700, 42);
  if (!reduced.matches && age < .9) {
    for (let i=0; i<5; i++) {
      const t = Math.max(0, Math.min(1, (age-i*.06)/.6));
      const a = i * Math.PI/2.5;
      star(-24 + 19*Math.cos(a), 16*Math.sin(a), 5*Math.sin(Math.PI*t), '#fffb98');
    }
  }
  C.restore();
}

function sweepIcon(x, y) {
  C.save();
  C.translate(x, y);
  star(-6, -5, 3.6, '#fff9aa');
  star(7, 4, 2.6, '#fff');
  C.rotate(.73);
  C.lineCap = 'round';
  C.beginPath();
  C.moveTo(0, -10);
  C.lineTo(0, 0);
  C.lineWidth = 4;
  C.strokeStyle = '#993c20';
  C.stroke();
  C.lineWidth = 2.5;
  C.strokeStyle = '#ffad4a';
  C.stroke();
  C.beginPath();
  C.moveTo(-3, -1);
  C.quadraticCurveTo(-4, 4, -8, 7);
  C.quadraticCurveTo(-2, 11, 6, 8);
  C.lineTo(3, -1);
  C.closePath();
  C.fillStyle = grad(0, 9, '#fff798', '#ffac14');
  C.fill();
  C.lineWidth = 1;
  C.strokeStyle = '#cf6920';
  C.stroke();
  C.beginPath();
  C.moveTo(-3, 8);
  C.lineTo(-1, 4);
  C.moveTo(2, 9);
  C.lineTo(2, 5);
  C.stroke();
  box(-3.6, -2, 7.2, 3.5, 1.5, '#5eeaff', '#2276ac');
  C.restore();
}

function endlessCounters(left, gems) {
  const remaining = String(left), earned = '+' + gems;
  C.font = '700 14px Oswald,system-ui';
  const width = C.measureText(remaining).width;
  const start = 180 - (16 + width + (gems ? 44 + C.measureText(earned).width : 0)) / 2;
  sweepIcon(start + 6, 686);
  label(remaining, start + 19, 686, 14, '#fff', 'left');
  if (gems) {
    const x = start + 37 + width;
    if (!jellyImage('diamond', x, 675, 22, 22)) dot(x + 11, 686, 6, '#41e9ff');
    label(earned, x + 24, 686, 14, '#fff', 'left');
  }
}

function panel() {
  if (!jellyImage('scoreBlob', 9, 15, 32, 32)) dot(25, 31, 14, '#ff81ad');
  const limited = session.mode === Mode.TARGET;
  const collecting = limited || session.mode === Mode.GOLD;
  const chain=session.puzzle?.kind==='chain';
  label(session.puzzle?.targets || session.puzzle?.kind==='tower' ? 'НА МЕСТЕ' : 'СЧЁТ', 46, 20, 10, '#abe3ff', 'left');
  scoreLabel(session.score);
  const age = session.recordAt == null || session.finishing ? Infinity : time.now - session.recordAt;
  recordCup(age);
  label(chain ? 'В ЦЕПОЧКЕ' : session.vessels ? 'СОСУДЫ' : collecting ? 'СОБЕРИ' : session.mode ? 'ЦЕЛЬ' : age < 2 ? 'НОВЫЙ РЕКОРД!' : 'РЕКОРД',
    152, 20, 10, age < 2 ? '#ffeb73' : '#abe3ff', 'left', 700, 88);
  label(
    chain ? session.puzzle.cells.length : session.vessels ? progressValue()+' / '+activeGoal() : session.daily ? session.daily.target : collecting ? 2048 : session.mode ? formatPoints(activeGoal()) : bestFor(recordKey()),
    151,
    40,
    !session.mode && bestFor(recordKey()) > 99999 ? 16 : 21,
    'white',
    'left', 700, 94,
  );
  if (!session.mode) {
    const progress = session.blitz ? (MOVE_LIMIT - session.shots) / MOVE_LIMIT : session.sweep ? 1 : 1 - (session.nextClear + session.sweepPoints - session.score) / session.clearStep;
    jellyBar(20, 54, 320, 18, progress);
  }
  if (session.finishing || session.puzzle) return;
  if (session.wind) {
    C.save();
    C.translate(0, 55);
    box(25, 75, 97, 28, 14, '#112d646e');
    label('ВЕТЕР', 51, 89, 10, '#c1f3ff');
    label(!session.wind ? '–' : session.wind > 0 ? '→' : '←', 85, 88, 19, '#fff');
    label(Math.abs(session.wind), 108, 89, 15);
    C.restore();
  }
  const limit = session.daily?.limit ?? MOVE_LIMIT;
  if (limited || session.daily) label('Ходы: ' + (limit - session.shots), 286, 138, 15, '#fff3ab');
  if (session.blitz) {
    label('БЛИЦ', 24, 106, 16, '#ffeb88', 'left');
    label('Бросков  ' + (MOVE_LIMIT - session.shots) + ' / ' + MOVE_LIMIT, 134, 106, 15);
  }
  if ((!limited && !session.blitz && !session.daily) || session.shots < limit - 1) {
    C.save();
    C.translate(10 + extra, 0);
    if (!jellyImage('next', 234, 90, 104, 33)) box(238, 92, 97, 28, 14, '#112d646e');
    const paired = session.mode === Mode.DIVIDER || session.winter?.sticky;
    label(
      'ДАЛЕЕ',
      paired ? 261 : 269,
      106,
      paired ? 8 : 10,
      '#c1f3ff',
    );
    draw(session.preview, 12 / session.preview.r);
    if (paired) draw(session.previewB, 11 / session.previewB.r);
    C.restore();
  }
  if (input.tool >= 0) {
    const [title, detail] = toolRules[input.tool];
    label(time.now < session.toolHintUntil ? session.toolHint : title, 180, 678, 13, '#ffefab');
    label(detail + ' · Для отмены нажми значок', 180, 696, 12, '#fff', 'center', 700, 330);
  } else if (input.aim) {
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
  else if (time.now < session.toolHintUntil)
    label(session.toolHint, 180, 686, 14, '#ffefab');
  else if (session.daily)
    label(session.shots >= limit ? 'Завершаем последний бросок…' :
      session.daily.infection ? 'Ходов до заражения · ' + (5 - session.shots % 5) :
      session.daily.rules.join(' · '),180,686,14,'#fff','center',700,330);
  else if (session.blitz)
    label(session.shots === MOVE_LIMIT ? 'Завершаем последний бросок…' : 'Собирай цепочки слияний и побей рекорд', 180, 686, 13);
  else if (session.sweep?.index) {
    const { points, award, lastPop } = session.sweep;
    const total = points - award + countUp(award, time.now - lastPop, Math.min(.36, (session.sweep.duration ?? .8) * .55));
    const gems = session.gemGain && time.now < session.gemNoticeUntil;
    label('За серию  +' + total, gems ? 146 : 180, 686, 18, '#89ffde', 'center', 700, 209);
    if (gems) gemNotice();
  } else if (!session.mode && session.gemGain && time.now < session.gemNoticeUntil) {
    label('Алмазов за партию · ' + session.runGems, 144, 686, 15, '#89ffde', 'center', 700, 219);
    gemNotice();
  } else if (!session.mode && time.now < session.noticeUntil)
    label(session.notice, 180, 686, session.sweep ? 18 : 15, '#89ffde');
  else if (!session.mode && session.shots && session.shots <= 3 && session.nextClear === STEP)
    label('Бонусная серия · ×1,5, ×2, ×2,5…', 180, 686, 13, '#89ffde');
  else if (!session.mode && session.shots >= 4 && session.shots <= 9 && session.nextClear === STEP)
    label('С ×6 попадай сразу в пару · ×8 → ×10 → ×12', 180, 686, 13, '#89ffde', 'center', 700, 330);
  else if (!session.mode && session.shots) {
    const left = Math.max(0, session.nextClear + session.sweepPoints - session.score);
    endlessCounters(left, session.runGems);
  }
  else if (session.vessels) {
    if (session.shots) label('Бросков  '+session.shots,180,686,14,'#ffefbf');
    else {
      const [title,detail]=ruleFor(session.mode);
      label(title,180,676,14,'#ffefbf');
      label(detail,180,694,12,'#cff6ff','center',600,320);
    }
  }
  else if (session.learning && !session.shots && unlockTool(session.mode) >= 0)
    label(ruleFor(session.mode)[0], 180, 686, 13, '#ffed90');
  else if (session.mode === Mode.TUTORIAL && session.learning)
    label('Шаг ' + (session.shots + 1) + ' из 4  ·  ' +
      (session.shots === 2 ? 'Комбо ×2, ×3 за быстрые слияния' :
        session.shots === 3 ? 'Не оставляй блобы над линией' : 'Набери ' + targetText(session.mode) + ' очков'),
      180, 686, 13, '#ccedff');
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
  else if (session.winter?.wind && session.shots)
    label(session.winter.gust ? 'Метель!' : 'Бросков до метели · ' + (3 - session.shots % 3), 180, 686, 13, '#d7fbff');
  else if (session.mode === Mode.BLACK_HOLE && session.shots) {
    const left = hole.period - session.shots % hole.period;
    label(session.vortex ? 'Блобы на орбите!' : 'Бросков до чёрной дыры · ' + left, 180, 686, 13,
      left === 1 ? '#ffb781' : '#ffefbf');
  }
  else if (session.mode >= Mode.SLEEPY) label(ruleFor(session.mode)[0], 180, 686, 13, '#ffefbf', 'center', 700, 330);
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
      session.shots ? 'Попади в пару первым касанием · +50% очков' : 'Тяни в сторону броска и отпусти',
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
  // Most guide samples are well above the highest occupied point.
  let ceiling = Infinity;
  for (const j of session.items) ceiling = Math.min(ceiling, j.y - j.r);
  const firstPossibleHit = ceiling - pj.r;
  let lastX = pj.x, lastY = pj.y, dist = 0, visible = false;
  // Dots are 13 units apart. Keep the impact marker on its own path.
  const radius = input.aim ? 2.45 : 1.9;
  C.beginPath();
  for (const [x, y] of guide) {
    if (y >= firstPossibleHit && hitsPile(x, y, pj.r)) break;
    const step = Math.hypot(x - lastX, y - lastY);
    while (dist + step >= 13) {
      const k = (13 - dist) / step;
      const px = lastX + (x - lastX) * k, py = lastY + (y - lastY) * k;
      C.moveTo(px + radius, py);
      C.arc(px, py, radius, 0, 2 * Math.PI);
      dist -= 13;
    }
    dist += step;
    lastX = x;
    lastY = y;
    visible = true;
  }
  if (visible) {
    C.fillStyle = input.aim ? '#ffffffea' : '#e2ffff8c';
    C.fill();
    dot(lastX, lastY, 6, '#ffffff30');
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

