import { ruleFor, dangerRule, toolRules, unlockTool } from '../core/guide.js';
import { prizeSound, silenceGame, soundScene } from '../sound/effects.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { inJungle, jungleFirst, jungleLast, places, targetText } from '../core/rules.js';
import { bindMenu, recordRun, updateHome, startNew } from './menu.js';
import { saveCheckpoint, discardCheckpoint, restoreCheckpoint, checkpoint, boardWidth } from '../play/checkpoint.js';
import { input, screen, session } from '../core/state.js';
import { starLimits } from '../core/stars.js';
import { bestThrows, campaignStats, chapterStars, stars, bestFor, chapterCount, cleared, player, testMap, tools } from '../core/storage.js';
import { $, S, main } from '../core/viewport.js';
import { cancel } from '../play/input.js';
import { reset } from '../play/session.js';
import { releaseHome } from './home.js';

function unlocked(n) {
  if (!Number.isInteger(n) || n < 1 || n > jungleLast) return false;
  if (testMap) return true;
  if (n < jungleFirst) return n <= player.completed + 1;
  return player.completed === places.length && n <= jungleFirst + player.jungleCompleted;
}
let jungleSelected = jungleFirst;
function criteria(n) {
  const upper = n >= jungleFirst;
  const [two, three] = starLimits(n);
  const el = $(upper ? 'jungleStars' : 'oceanStars');
  el.textContent = 'Броски   ★★ ≤ ' + two + '    ★★★ ≤ ' + three;
  const best = bestThrows(n);
  el.dataset.best = 'Рекорд ' + bestFor(n) + (best ? '  ·  Мин. бросков ' + best : '');
  const counter = $(upper ? 'jungleProgress' : 'progress');
  const count = chapterStars(upper ? jungleFirst : 1);
  counter.dataset.stars = '★ ' + count + '/81';
  counter.setAttribute('aria-label', counter.textContent + ', звёзд ' + count + ' из 81');
}
function mark(node, n) {
  const count = stars(n);
  node.dataset.stars = count ? '★'.repeat(count) : '';
  return count ? ', звёзд ' + count + ' из 3' : '';
}
function chooseJungle(n) {
  if (!unlocked(n)) return;
  jungleSelected = n;
  criteria(n);
  ($('jungleStart').firstElementChild || $('jungleStart')).textContent = 'Уровень ' + (n - jungleFirst + 1);
  const target = n === Mode.TARGET ? '2048 за ' + MOVE_LIMIT + ' ходов' : n === Mode.GOLD ? '2048' : targetText(n);
  $('chapterStatus').textContent = target;
  $('chapterStatus').setAttribute('aria-label', n === Mode.TARGET || n === Mode.GOLD ? 'Собери ' + target : 'Цель ' + target + ' очков');
  [...$('jungleNodes').children].forEach((node, i) => {
    const id = jungleFirst + i;
    const done = cleared(id);
    node.disabled = !unlocked(id);
    node.className = id === n ? 'sel' : done ? 'done' : '';
    node.setAttribute('aria-label', 'Джунгли, уровень ' + (i + 1) +
      (node.disabled ? ', закрыт' : done ? ', пройден' : '') + mark(node, id));
  });
}
function choose(n) {
  if (!unlocked(n)) return;
  screen.selected = n;
  $('goal').textContent = targetText(n);
  $('goal').setAttribute('aria-label', 'Цель ' + targetText(n) + ' очков');
  ($('start').firstElementChild || $('start')).textContent = 'Уровень ' + n;
  $('progress').textContent = 'Пройдено ' + chapterCount(1) + ' из ' + places.length;
  criteria(n);
  [...$('nodes').children].forEach((b, i) => {
    const tool = tools.find(t => t.level === i + 1);
    const done = cleared(i + 1);
    b.disabled = !unlocked(i + 1);
    b.className = i + 1 === n ? 'sel' : done ? 'done' : '';
    b.setAttribute(
      'aria-label',
      'Уровень ' + (i + 1) + (tool ? ', ' + tool.name : '') + (b.disabled ? ', закрыт' : done ? ', пройден' : '') + mark(b, i + 1),
    );
  });
}
places.forEach(([x, y], i) => {
  const b = document.createElement('button');
  if (i === places.length - 1) b.innerHTML = '<img src="assets/key.webp" alt="">';
  else b.innerHTML = '<span>' + (i + 1) + '</span>';
  b.disabled = !unlocked(i + 1);
  b.style.left = (x - 21.6) / 3.6 + '%';
  b.style.top = (y - 21.6) / 7.1 + '%';
  b.onclick = () => choose(i + 1);
  $('nodes').append(b);
  const node = b.cloneNode(true);
  if (i === places.length - 1) node.innerHTML = '<span>27</span>';
  const tool = tools.find(t => t.level === i + 1);
  if (tool) b.innerHTML = '<img class="unlockTool" src="assets/' + tool.icon + '.webp" alt="' + tool.name + '">';
  node.disabled = !unlocked(jungleFirst + i);
  node.onclick = () => chooseJungle(jungleFirst + i);
  $('jungleNodes').append(node);
});
// Guard the dialog against the last gameplay tap, including a press
// that starts during the guard but ends after it. Keep keyboard activation.
let readyAt = 0, earlyPress = false;
$('over').addEventListener('pointerdown', e => {
  earlyPress = e.isPrimary === false || performance.now() < readyAt;
}, true);
$('over').addEventListener('click', e => {
  if (!session.dead || !e.detail) return;
  if (earlyPress || performance.now() < readyAt) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  input.guardUntil = performance.now() + 260;
}, true);

let pendingUnlock = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function revealLevel(upper) {
  if (!pendingUnlock || (pendingUnlock >= jungleFirst) !== upper) return;
  const id = pendingUnlock;
  pendingUnlock = 0;
  if (reduced.matches || cleared(id)) return;
  const node = $(upper ? 'jungleNodes' : 'nodes').children[id - (upper ? jungleFirst : 1)];
  node.animate([
    { transform: 'scale(.65)', opacity: .4 },
    { transform: 'scale(1.2)', filter: 'brightness(1.5)', offset: .55 },
    { transform: 'scale(1)', opacity: 1 },
  ], { duration: 540, delay: upper ? 360 : 0, easing: 'ease-out' });
  if (id === jungleFirst) {
    const chains = $('jungle');
    chains.classList.add('breaking');
    chains.addEventListener('animationend', e => {
      if (e.animationName === 'breakChain') chains.classList.remove('breaking');
    });
  }
  if (id === jungleFirst) $('jungleProgress').animate(
    [{ opacity: 0, transform: 'translateY(-40%)' }, { opacity: 1, transform: 'translateY(0)' }],
    { duration: 520, delay: 350, fill: 'backwards' });
}

function closeDialog() {
  main.inert = false;
  $('over').style.display = 'none';
}
function page(name, fromHome = false) {
  cancelDrag();
  releaseHome();
  screen.page = name;
  document.body.classList.toggle('home', name === 'home');
  main.classList.toggle('forestGame', inJungle());
  cancel();
  closeDialog();
  $('menu').hidden = !name;
  $('home').hidden = name !== 'home';
  $('map').hidden = name !== 'map';
  $('pause').hidden = !!name;
  if (name) { boardWidth(); soundScene(); }
  if (name === 'home') updateHome();
  if (name === 'map') {
    choose(Math.min(player.completed + 1, places.length));
    jungleSelected = Math.min(jungleFirst + player.jungleCompleted, jungleLast);
    setChapter(fromHome ? player.completed === places.length : session.mode >= jungleFirst);
  } else main.classList.remove('upper', 'browsing');
}

function restart() {
  silenceGame();
  discardCheckpoint();
  boardWidth();
  reset();
  soundScene();
  closeDialog();
}
function play(n) {
  if (n !== 0 && !unlocked(n)) return;
  session.mode = n;
  page('');
  restart();
}
bindMenu(play, () => {
  const data = checkpoint();
  if (!data || (data.mode && !unlocked(data.mode))) return;
  session.mode = data.mode;
  page('');
  if (restoreCheckpoint()) {
    input.guardUntil = performance.now() + 200;
    soundScene();
  } else page('home');
});
$('levels').onclick = () => page('map', true);
$('infinite').onclick = () => startNew(() => play(0));
$('start').onclick = () => startNew(() => play(screen.selected));
$('back').onclick = () => (main.classList.contains('upper') ? setChapter(false) : page('home'));
$('mainMenu').onclick = () => page(session.dead && session.mode ? 'map' : 'home');
$('advance').onclick = () => {
  if (session.dead && session.won && session.mode) {
    if (session.mode === places.length || session.mode === jungleLast) {
      page('map');
      setChapter(true);
    } else play(session.mode + 1);
  }
};

function stats(end) {
  const { mode, shots, mergesMade, peakCombo, bestBlob, rating, score, previousBest } = session;
  const win = end && session.won;
  $('medals').hidden = !win;
  $('medals').dataset.count = rating;
  $('medals').setAttribute('aria-label', 'Звёзд за партию ' + rating + ' из 3');
  $('newBest').hidden = !end || score <= previousBest;
  $('summary').hidden = true;
  $('collect').hidden = true;
  const text = $('runStats');
  if (!mode) {
    text.textContent = 'Броски ' + shots + '  ·  Слияния ' + mergesMade +
      '\nМакс. блоб ' + bestBlob + '  ·  Комбо ×' + peakCombo;
    return;
  }
  const [two, three] = starLimits(mode);
  text.textContent = 'Броски ' + shots + '  ·  ★★ ≤ ' + two + '  ·  ★★★ ≤ ' + three;
  if (!win) return;
  const c = campaignStats();
  if (c.levels !== jungleLast) return;
  $('summary').hidden = false;
  $('summary').textContent = '54 из 54 уровней  ·  ★ ' + c.total + '/162' +
    '\nНа три звезды ' + c.perfect + '  ·  Сумма рекордов ' + c.score;
  if (c.next) {
    $('collect').hidden = false;
    $('collect').onclick = () => {
      page('map');
      setChapter(c.next >= jungleFirst);
      if (c.next >= jungleFirst) chooseJungle(c.next);
      else choose(c.next);
    };
  }
}

let countId = 0;
function resultScore(end) {
  const id = ++countId;
  const target = session.score;
  const from = target - (session.ultra?.points || 0);
  $('fs').textContent = target;
  if (!end || reduced.matches || from === target) return;
  const start = performance.now();
  function count(now) {
    if (id !== countId || !session.dead || screen.page) return;
    const t = Math.max(0, Math.min(1, (now - start) / 550));
    $('fs').textContent = Math.round(target - (target - from) * (1 - t) ** 3);
    if (t < 1) requestAnimationFrame(count);
  }
  requestAnimationFrame(count);
}
function show(end) {
  if (session.dead || screen.page) return;
  earlyPress = false;
  readyAt = end ? performance.now() + 420 : 0;
  $('unlocked').hidden = true;
  $('lesson').hidden = end;
  if (!end) {
    const id = unlockTool(session.mode);
    const lines = [...ruleFor(session.mode)];
    if (id >= 0) lines.push(...toolRules[id]);
    if (session.mode === Mode.ENDLESS) lines.push('После слияний блобы лопаются по одному', 'Множитель растёт от ×2 до конца серии');
    if (session.mode === Mode.TUTORIAL) lines.push('Внизу поля для сильного броска тяни вверх');
    if (session.mode !== Mode.TARGET) lines.push(dangerRule[1]);
    $('lesson').textContent = lines.join('\n');
  }
  $('prize').textContent = '';
  $('advance').hidden = true;
  $('over').dataset.state = end ? (session.won ? 'win' : 'loss') : 'pause';
  cancel();
  session.dead = end;
  session.paused = !end;
  soundScene();
  stats(end);
  if (end) {
    discardCheckpoint();
    if (!session.mode) recordRun(session.score);
  } else saveCheckpoint();
  resultScore(end);
  $('record').textContent = bestFor(session.mode);
  $('dialog-title').textContent = !end ? 'Пауза' : !session.mode ? 'Игра окончена' :
    session.outOfMoves ? 'Ходы закончились!' : 'Банка полна!';
  const exit = $('mainMenu').firstElementChild || $('mainMenu');
  exit.textContent = !end && !session.finishing ? 'Сохранить и выйти' : end && session.mode ? 'К уровням' : 'В меню';
  main.inert = true;
  $('over').style.display = 'flex';
  $('resume').style.display = end ? 'none' : 'grid';
  $('rb').classList.toggle('primary', end && !session.won);
  $(end ? 'rb' : 'resume').focus({ preventScroll: true });
}
$('pause').onclick = () => {
  show(false);
};
$('resume').onclick = () => {
  session.paused = false;
  soundScene();
  closeDialog();
};
$('rb').onclick = () => {
  restart();
};
addEventListener('pagehide', () => {
  if (!screen.page && !session.paused && !session.dead) show(false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !session.dead && !screen.page) show(false);
});

function finish(result) {
  if (session.dead || screen.page) return;
  session.won = result === 'win';
  show(true);
  if (!session.won) return;
  $('prize').textContent = session.ultra.prize;
  if (session.ultra.next) {
    const next = pendingUnlock = session.ultra.next;
    const tool = tools.find(t => t.level === next);
    const title = next === jungleFirst ? 'Открыты Джунгли!' :
      'Открыт уровень ' + (next >= jungleFirst ? next - jungleFirst + 1 : next);
    $('unlocked').textContent = title + (tool ? ' · ' + tool.name : '');
    $('unlocked').hidden = false;
  }
  prizeSound();
  $('rb').before($('advance'));
  $('advance').hidden = false;
  ($('advance').firstElementChild || $('advance')).textContent =
    session.mode === jungleLast ? 'К карте' : session.mode === places.length ? 'Джунгли' : 'Дальше';
  $('dialog-title').textContent = $('summary').hidden ? 'Уровень пройден!' :
    $('collect').hidden ? 'Все 162 звезды!' : 'Игра пройдена!';
  $('advance').focus({ preventScroll: true });
}

const route = $('route').getContext('2d');
route.scale(2, 2);
route.strokeStyle = '#e3ffbfa8';
route.lineWidth = 4;
route.setLineDash([3, 7]);
route.beginPath();
for (const point of places) route.lineTo(...point);
route.stroke();
function setChapter(upper) {
  cancelDrag();
  const locked = !unlocked(jungleFirst);
  main.classList.add('browsing');
  main.classList.toggle('upper', upper);
  $('chapterUp').inert = upper;
  $('chapterDown').inert = !upper;
  $('water').inert = upper;
  $('jungle').inert = !upper;
  $('jungle').setAttribute('aria-hidden', String(!upper));
  $('jungle').classList.toggle('locked', locked);
  $('back').setAttribute('aria-label', upper ? 'К первой главе' : 'Назад в меню');
  $('jungleStart').hidden = locked;
  $('trail').inert = locked;
  $('jungleProgress').textContent = locked
    ? 'Глава 2'
    : 'Пройдено ' + chapterCount(jungleFirst) + ' из ' + (jungleLast - jungleFirst + 1);
  if (locked) $('chapterStatus').textContent = 'Пройди уровень с ключом';
  else chooseJungle(jungleSelected);
  revealLevel(upper);
}
$('jungleStart').onclick = () => startNew(() => play(jungleSelected));
const lock = $('chapterLock');
let shake;
lock.onclick = () => {
  shake?.cancel();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  shake = lock.animate(
    reduced ? [{ opacity: 0.65 }, { opacity: 1 }] :
      [0, -9, 8, -6, 4, -2, 0].map((deg) => ({ transform: 'rotate(' + deg + 'deg)' })),
    { duration: reduced ? 140 : 360, easing: 'ease-out' },
  );
};
$('chapterUp').onclick = () => setChapter(true);
$('chapterDown').onclick = () => setChapter(false);
let chapterDrag = null,
  suppressTap = false;
function cancelDrag() {
  if (!chapterDrag) return;
  chapterDrag = null;
  main.classList.remove('pulling');
}
addEventListener('pointerdown', (e) => {
  if (screen.page !== 'map' || $('replaceRun').open || !e.isPrimary || e.button !== 0) return;
  suppressTap = false;
  const handle = e.target.closest('.chapterHandle');
  handle?.setPointerCapture(e.pointerId);
  chapterDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, handle, upper: main.classList.contains('upper') };
});
addEventListener('pointermove', (e) => {
  const d = chapterDrag;
  if (!d?.handle || d.id !== e.pointerId) return;
  const dy = e.clientY - d.y;
  if (Math.hypot(e.clientX - d.x, dy) > 7 * S) suppressTap = true;
  if (!suppressTap) return;
  const progress = (d.upper ? 1 : 0) + dy / main.clientHeight;
  const distance = Math.max(0, d.upper ? -dy : dy) / S;
  main.style.setProperty('--stretch', 1 + 0.19 * (1 - Math.exp(-distance / 65)));
  main.style.setProperty('--pull', Math.max(0, Math.min(1, progress)) * 100 + '%');
  main.classList.add('pulling');
});
addEventListener('pointercancel', (e) => {
  if (chapterDrag?.id === e.pointerId) cancelDrag();
});
addEventListener('blur', () => {
  cancelDrag();
  if (!screen.page && !session.paused && !session.dead) show(false);
});
addEventListener(
  'pointerup',
  (e) => {
    const d = chapterDrag;
    if (!d || d.id !== e.pointerId) return;
    cancelDrag();
    const dy = e.clientY - d.y;
    const dx = e.clientX - d.x;
    if (d.handle && Math.hypot(dx, dy) > 7 * S) suppressTap = true;
    if (Math.abs(dy) < 40 * S || Math.abs(dy) < Math.abs(dx)) return;
    suppressTap = true;
    if (!d.handle || (d.upper ? dy < 0 : dy > 0)) setChapter(!d.upper);
  },
  true,
);
addEventListener(
  'click',
  (e) => {
    if (e.detail && (suppressTap || performance.now() < input.guardUntil)) {
      suppressTap = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
addEventListener('wheel', (e) => {
  if (screen.page === 'map' && !$('replaceRun').open && Math.abs(e.deltaY) > 3) setChapter(e.deltaY < 0);
});
addEventListener('keydown', (e) => {
  if (screen.page !== 'map' || $('replaceRun').open) return;
  if (['ArrowUp', 'PageUp'].includes(e.key)) setChapter(true);
  if (['ArrowDown', 'PageDown', 'Escape'].includes(e.key)) setChapter(false);
});

export { finish, page, play, show };

