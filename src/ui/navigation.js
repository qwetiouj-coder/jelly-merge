import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { inJungle, jungleFirst, jungleLast, places, targetText } from '../core/rules.js';
import { screen, session } from '../core/state.js';
import { completeLevel, grantTool, player } from '../core/storage.js';
import { $, S, main } from '../core/viewport.js';
import { cancel } from '../play/input.js';
import { reset } from '../play/session.js';
import { releaseHome } from './home.js';
import { audioInit, fxSound, sfxOver, soundScene } from '../sound/audio.js';

const testMap = document.documentElement.dataset?.openLevels === 'all' ||
  new URLSearchParams(location.search).get('unlock') === 'all';

function unlocked(n) {
  if (!Number.isInteger(n) || n < 1 || n > jungleLast) return false;
  if (testMap) return true;
  if (n < jungleFirst) return n <= player.completed + 1;
  return player.completed === places.length && n <= jungleFirst + player.jungleCompleted;
}
let jungleSelected = jungleFirst;
function chooseJungle(n) {
  if (!unlocked(n)) return;
  jungleSelected = n;
  $('jungleStart').textContent = 'Уровень ' + (n - jungleFirst + 1);
  const target = n === Mode.TARGET ? '2048 за ' + MOVE_LIMIT + ' ходов' : targetText(n);
  $('chapterStatus').textContent = target;
  $('chapterStatus').setAttribute('aria-label', n === Mode.TARGET ? 'Собери ' + target : 'Цель ' + target + ' очков');
  [...$('jungleNodes').children].forEach((node, i) => {
    const id = jungleFirst + i;
    const done = i < player.jungleCompleted;
    node.disabled = !unlocked(id);
    node.className = id === n ? 'sel' : done ? 'done' : '';
    node.setAttribute('aria-label', 'Джунгли, уровень ' + (i + 1) +
      (node.disabled ? ', закрыт' : done ? ', пройден' : ''));
  });
}
function choose(n) {
  if (!unlocked(n)) return;
  screen.selected = n;
  $('goal').textContent = targetText(n);
  $('goal').setAttribute('aria-label', 'Цель ' + targetText(n) + ' очков');
  $('start').textContent = 'Уровень ' + n;
  $('progress').textContent = 'Пройдено ' + player.completed + ' из ' + places.length;
  [...$('nodes').children].forEach((b, i) => {
    b.disabled = !unlocked(i + 1);
    b.className = i + 1 === n ? 'sel' : i < player.completed ? 'done' : '';
    b.setAttribute(
      'aria-label',
      'Уровень ' + (i + 1) + (b.disabled ? ', закрыт' : i < player.completed ? ', пройден' : ''),
    );
  });
}
places.forEach(([x, y], i) => {
  const b = document.createElement('button');
  if (i === places.length - 1) b.innerHTML = '<img src="assets/key.webp" alt="">';
  else b.textContent = i + 1;
  b.disabled = !unlocked(i + 1);
  b.style.left = (x - 21.6) / 3.6 + '%';
  b.style.top = (y - 21.6) / 7.1 + '%';
  b.onclick = () => choose(i + 1);
  $('nodes').append(b);
  const node = b.cloneNode(true);
  node.disabled = !unlocked(jungleFirst + i);
  node.onclick = () => chooseJungle(jungleFirst + i);
  $('jungleNodes').append(node);
});
function closeDialog() {
  main.inert = false;
  $('over').style.display = 'none';
}
function page(name) {
  cancelDrag();
  releaseHome();
  screen.page = name;
  main.classList.toggle('forestGame', inJungle());
  cancel();
  closeDialog();
  $('menu').hidden = !name;
  $('home').hidden = name !== 'home';
  $('map').hidden = name !== 'map';
  $('pause').hidden = !!name;
  soundScene();
  if (name === 'map') {
    choose(Math.min(player.completed + 1, places.length));
    jungleSelected = Math.min(jungleFirst + player.jungleCompleted, jungleLast);
    setChapter(session.mode >= jungleFirst);
  } else main.classList.remove('upper', 'browsing');
}

function restart() {
  reset();
  closeDialog();
}
function play(n) {
  if (n !== 0 && !unlocked(n)) return;
  audioInit();
  session.mode = n;
  page('');
  restart();
}
$('levels').onclick = () => {
  audioInit();
  page('map');
};
$('infinite').onclick = () => play(0);
$('start').onclick = () => play(screen.selected);
$('back').onclick = () => (main.classList.contains('upper') ? setChapter(false) : page('home'));
$('mainMenu').onclick = () => page(session.mode ? 'map' : 'home');
$('advance').onclick = () => {
  if (session.won && session.mode) {
    if (session.mode === places.length || session.mode === jungleLast) {
      page('map');
      setChapter(true);
    } else play(session.mode + 1);
  }
};

function show(end) {
  if (session.dead || screen.page) return;
  $('prize').textContent = '';
  $('advance').hidden = true;
  $('over').dataset.state = end ? (session.won ? 'win' : 'loss') : 'pause';
  cancel();
  session.dead = end;
  session.paused = !end;
  soundScene();
  $('fs').textContent = session.score;
  $('record').textContent = player.best;
  document.querySelector('h2').textContent = !end ? 'Пауза' : session.outOfMoves ? 'Ходы закончились!' : 'Банка полна!';
  main.inert = true;
  $('over').style.display = 'flex';
  $('resume').style.display = end ? 'none' : 'grid';
  $('rb').classList.toggle('primary', end);
  $(end ? 'rb' : 'resume').focus({ preventScroll: true });
  if (end) {
    if (session.won) fxSound('new_best');
    else sfxOver();
  }
}
$('pause').onclick = () => {
  audioInit();
  fxSound('ui_pause');
  show(false);
};
$('resume').onclick = () => {
  audioInit();
  fxSound('ui_resume');
  session.paused = false;
  soundScene();
  closeDialog();
};
$('rb').onclick = () => {
  audioInit();
  fxSound('ui_restart');
  restart();
};
document.addEventListener('click', (e) => {
  if (e.target.closest('button')) fxSound('ui_click', 0.22);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !session.dead && !screen.page) show(false);
});

function finish(result) {
  if (session.dead || screen.page) return;
  session.won = result === 'win';
  if (session.won) completeLevel(session.mode);
  show(true);
  if (!session.won) return;
  $('prize').textContent = grantTool();
  $('rb').before($('advance'));
  $('advance').hidden = false;
  $('advance').textContent =
    session.mode === jungleLast ? 'К карте' : session.mode === places.length ? 'Джунгли' : 'Дальше';
  document.querySelector('h2').textContent = 'Уровень пройден!';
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
  $('water').inert = upper;
  $('jungle').inert = !upper;
  $('jungle').setAttribute('aria-hidden', String(!upper));
  $('jungle').classList.toggle('locked', locked);
  $('back').setAttribute('aria-label', upper ? 'К первой главе' : 'Назад в меню');
  $('jungleStart').hidden = locked;
  $('trail').inert = locked;
  $('jungleProgress').textContent = locked
    ? 'Глава 2'
    : 'Пройдено ' + player.jungleCompleted + ' из ' + (jungleLast - jungleFirst + 1);
  if (locked) $('chapterStatus').textContent = 'Пройди уровень с ключом';
  else chooseJungle(jungleSelected);
}
$('jungleStart').onclick = () => play(jungleSelected);
const lock = $('chapterLock');
let shake;
lock.onclick = () => {
  audioInit();
  shake?.cancel();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  shake = lock.animate(
    reduced ? [{ opacity: 0.65 }, { opacity: 1 }] :
      [0, -9, 8, -6, 4, -2, 0].map((deg) => ({ transform: 'rotate(' + deg + 'deg)' })),
    { duration: reduced ? 140 : 360, easing: 'ease-out' },
  );
  fxSound('ui_pause', 0.45, false, 1.5);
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
  if (screen.page !== 'map' || !e.isPrimary || e.button !== 0) return;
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
  main.style.setProperty('--pull', Math.max(0, Math.min(1, progress)) * 100 + '%');
  main.classList.add('pulling');
});
addEventListener('pointercancel', (e) => {
  if (chapterDrag?.id === e.pointerId) cancelDrag();
});
addEventListener('blur', cancelDrag);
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
    if (suppressTap && e.detail) {
      suppressTap = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
addEventListener('wheel', (e) => {
  if (screen.page === 'map' && Math.abs(e.deltaY) > 3) setChapter(e.deltaY < 0);
});
addEventListener('keydown', (e) => {
  if (screen.page !== 'map') return;
  if (['ArrowUp', 'PageUp'].includes(e.key)) setChapter(true);
  if (['ArrowDown', 'PageDown', 'Escape'].includes(e.key)) setChapter(false);
});

export { finish, page, play, show };
