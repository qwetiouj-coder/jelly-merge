import { diamondIcon, drawSkin, refreshBalance } from './shop.js';
import { showCriteria, duration } from './statistics.js';
import { recordAttempt, levelName } from '../core/attempts.js';
import { prepareArt } from '../render/art.js';
import { createBlob } from '../physics/blobs.js';
import { draw } from '../render/blobs.js';
import { withContext } from '../render/drawing.js';
import { clouds, cloudFirst, lastLevel, kingdom, galaxy, winter, locationFor } from '../core/cloud.js';
import { prizeSound, silenceGame, soundScene } from '../sound/effects.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { jungleFirst, jungleLast, places, targetText } from '../core/rules.js';
import { bindMenu, syncQuickSettings, recordRun, updateHome, startNew } from './menu.js';
import { saveCheckpoint, discardCheckpoint, restoreCheckpoint, checkpoint, boardWidth } from '../play/checkpoint.js';
import { FPS, forestTheme, input, screen, session } from '../core/state.js';
import { recordKey, availableStars, regionOpen, bestThrows, campaignStats, chapterStars, stars, bestFor, chapterCount, cleared, player, testMap, tools, reduced } from '../core/storage.js';
import { $, S, main } from '../core/viewport.js';
import { cancel } from '../play/input.js';
import { releaseWorld, reset } from '../play/session.js';
import { releaseHome } from './home.js';

function unlocked(n) {
  if (!Number.isInteger(n) || n < 1 || n > lastLevel) return false;
  if (testMap) return true;
  const area = locationFor(n);
  if (area) return regionOpen(area) && n <= area.first + player[area.progress];
  if (n < jungleFirst) return n <= player.completed + 1;
  return player.completed === places.length && n <= jungleFirst + player.jungleCompleted;
}
let region = kingdom;
let jungleSelected = jungleFirst, skySelected = cloudFirst;
const onSky = () => main.classList.contains('skyMap');
function criteria(n) {
  const upper = n >= jungleFirst, sky = n >= cloudFirst;
  const el = $(sky ? 'skyStars' : upper ? 'jungleStars' : 'oceanStars');
  const best = bestThrows(n);
  showCriteria(el, n);
  if (bestFor(n) || best) el.append('Рекорд ' + bestFor(n) + (best ? '  ·  Мин. бросков ' + best : ''));
  const counter = $(sky ? 'skyProgress' : upper ? 'jungleProgress' : 'progress');
  const count = chapterStars(sky ? region.first : upper ? jungleFirst : 1);
  const max = sky ? region.levels.length * 3 : 81;
  counter.dataset.stars = count + '/' + max;
  counter.setAttribute('aria-label', counter.textContent + ', звёзд ' + count + ' из ' + max);
}
function mark(node, n) {
  const count = stars(n);
  node.dataset.earned = String(count);
  const area = locationFor(n);
  const next = area ? area.first + player[area.progress] :
    n < jungleFirst ? player.completed + 1 : jungleFirst + player.jungleCompleted;
  // Keep the next step visible even when selecting a replay or a test level.
  if (!node.disabled && !count && n === next) {
    node.setAttribute('aria-current', 'step');
    return ', следующий непройденный уровень';
  }
  node.removeAttribute('aria-current');
  return count ? ', звёзд ' + count + ' из 3' : '';
}
function chooseSky(n) {
  if (!unlocked(n)) return;
  skySelected = n;
  const i = n - region.first;
  criteria(n);
  $('skyGoal').textContent = region.levels[i].title + ' · ' + targetText(n);
  ($('skyStart').firstElementChild || $('skyStart')).textContent = 'Уровень ' + (i + 1);
  [...$('skyNodes').children].forEach((node, k) => {
    const id = region.first + k;
    node.disabled = !unlocked(id);
    node.className = id === n ? 'sel' : cleared(id) ? 'done' : '';
    node.setAttribute('aria-label', 'Уровень ' + (k + 1) + ', ' + region.levels[k].title + mark(node, id));
  });
}
function appendStars(button) {
  const trio = document.createElement('span');
  trio.className = 'trio';
  trio.setAttribute('aria-hidden', 'true');
  trio.innerHTML = '<i></i><i></i><i></i>';
  button.append(trio);
}
const portraits = [];
clouds.forEach(({x, y}, i) => {
  const b = document.createElement('button');
  b.innerHTML = '<span>' + (i + 1) + '</span>';
  appendStars(b);
  b.style.left = x / 3.6 + '%';
  b.style.top = y / 7.1 + '%';
  b.onclick = () => chooseSky(i + region.first);
  // Six tiny portraits use the same expression and number renderer as the board.
  const portrait = document.createElement('canvas');
  portrait.width = portrait.height = 128;
  portrait.setAttribute('aria-hidden', 'true');
  const j = createBlob(64, 64, [8, 32, 2, 4, 16, 64][i]);
  j.r = 57;
  const paint = () => {
    j.outfit = region === winter ? 'candy' : region === galaxy ? 'cosmic' : 'live';
    j.portraitMode = region === kingdom ? cloudFirst + i : null;
    j.asleep = region === kingdom && i === 0;
    const target = portrait.getContext('2d');
    target.clearRect(0, 0, 128, 128);
    withContext(target, () => draw(j));
  };
  portraits.push(paint);
  document.fonts?.ready.then(paint);
  portrait.style.animationDelay = '-' + i * .47 + 's';
  b.append(portrait);
  $('skyNodes').append(b);
});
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
  b.innerHTML = '<span>' + (i + 1) + '</span>';
  b.disabled = !unlocked(i + 1);
  b.style.left = x / 3.6 + '%';
  b.style.top = y / 7.1 + '%';
  b.onclick = () => choose(i + 1);
  $('nodes').append(b);
  const node = b.cloneNode(true);
  if (i === places.length - 1) b.innerHTML = '<img src="assets/key.webp" alt="">' + b.innerHTML;
  const tool = tools.find(t => t.level === i + 1);
  if (tool) b.dataset.tool = tool.icon;
  if (tool) b.innerHTML = '<img class="unlockTool" src="assets/' + tool.icon + '.webp" alt="' + tool.name + '">' + b.innerHTML;
  appendStars(b);
  appendStars(node);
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
function revealLevel(upper, sky) {
  if (!pendingUnlock || (pendingUnlock >= jungleFirst) !== upper || (pendingUnlock >= cloudFirst) !== sky) return;
  if (sky && locationFor(pendingUnlock) !== region) return;
  const id = pendingUnlock;
  pendingUnlock = 0;
  if (reduced.matches || cleared(id)) return;
  const node = $(sky ? 'skyNodes' : upper ? 'jungleNodes' : 'nodes').children[id - (sky ? region.first : upper ? jungleFirst : 1)];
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
function page(name, fromHome = false, requested = null) {
  cancelDrag();
  releaseHome();
  screen.page = name;
  document.body.classList.toggle('home', name === 'home');
  main.classList.remove('cloudGame', 'spaceGame', 'winterGame');
  if (name) main.classList.toggle('forestGame', false);
  cancel();
  closeDialog();
  $('menu').hidden = !name;
  $('home').hidden = name !== 'home';
  $('map').hidden = name !== 'map';
  $('pause').hidden = !!name;
  $('mu').hidden = name === 'home';
  $('skins').hidden = name !== 'home';
  $('balance').hidden = !name;
  if (name) refreshBalance();
  if (name) { releaseWorld(); boardWidth(); soundScene(); }
  if (name === 'home') updateHome();
  if (name === 'map') {
    choose(Math.min(player.completed + 1, places.length));
    jungleSelected = Math.min(jungleFirst + player.jungleCompleted, jungleLast);
    const area = requested || (!fromHome && locationFor(session.mode));
    region = area || kingdom;
    skySelected = Math.min(region.first + player[region.progress], region.last);
    const sky = !!area;
    setChapter(fromHome ? player.completed === places.length : session.mode >= jungleFirst, sky);
  } else main.classList.remove('upper', 'browsing', 'skyMap', 'spaceMap', 'winterMap');
}

function setGameTheme() {
  main.classList.toggle('winterGame', locationFor(session.mode) === winter);
  main.classList.toggle('cloudGame', locationFor(session.mode) === kingdom);
  main.classList.toggle('spaceGame', locationFor(session.mode) === galaxy);
}
function restart(blitz = session.blitz) {
  silenceGame();
  boardWidth();
  reset(blitz);
  discardCheckpoint();
  main.classList.toggle('forestGame', forestTheme());
  setGameTheme();
  soundScene();
  closeDialog();
}
function play(n) {
  if (n !== 0 && !unlocked(n)) return;
  session.mode = n;
  page('');
  restart(false);
}
bindMenu(play, () => {
  const data = checkpoint();
  if (!data || (data.mode && !unlocked(data.mode))) return;
  session.mode = data.mode;
  page('');
  if (restoreCheckpoint()) {
    main.classList.toggle('forestGame', forestTheme());
    setGameTheme();
    input.guardUntil = performance.now() + 200;
    soundScene();
  } else page('home');
}, area => page('map', true, area));
function returnToModes() {
  page('home');
  $('special').onclick();
}
$('levels').onclick = () => page('map', true);
$('infinite').onclick = () => startNew(() => play(0));
$('start').onclick = () => startNew(() => play(screen.selected));
$('back').onclick = () => onSky() ? returnToModes() : main.classList.contains('upper') ? setChapter(false) : page('home');
function exitTarget() {
  if (session.dead && session.blitz) return 'special';
  if (!session.dead || !session.mode) return 'home';
  const last = session.mode === locationFor(session.mode)?.last || session.mode === jungleLast;
  return session.won && last ? 'home' : 'map';
}
$('mainMenu').onclick = () => {
  const target = exitTarget();
  if (target === 'special') returnToModes();
  else page(target);
};
$('advance').onclick = () => {
  if (session.dead && session.won && session.mode) {
    if (session.mode === locationFor(session.mode)?.last) {
      page('map');
    } else if (session.mode === places.length || session.mode === jungleLast) {
      page('map');
      setChapter(true);
    } else play(session.mode + 1);
  }
};

function stats(end) {
  const { mode, shots, mergesMade, peakCombo, bestBlob, rating, score, previousBest } = session;
  $('runName').textContent = session.blitz ? 'Блиц' : mode ? levelName(mode) : 'Бесконечный режим';
  $('quickSettings').hidden = end;
  $('resultBody').hidden = !end;
  $('details').open = false;
  $('runStats').hidden = !end;
  $('toolReveal').hidden = true;
  if (!end) return syncQuickSettings();
  $('medals').hidden = !mode;
  const earned = session.won ? rating : 0;
  $('medals').dataset.count = earned;
  $('medals').setAttribute('aria-label', 'Звёзд за партию ' + earned + ' из 3');
  $('newBest').hidden = score <= previousBest;
  const text = $('runStats');
  const rules = $('resultRules');
  rules.hidden = !mode;
  if (mode) {
    showCriteria(rules, mode);
    text.textContent = 'Броски ' + shots + '  ·  Время ' + duration(session.playTicks / FPS) +
      (session.boostersUsed === 0 ? '  ·  Без бустеров' : '');
    return;
  }
  text.textContent = 'Броски ' + shots + '  ·  Слияния ' + mergesMade +
    '\nМакс. блоб ' + bestBlob + '  ·  Комбо ×' + peakCombo;
}

let countId = 0;
function resultScore(end) {
  const id = ++countId;
  const target = session.score;
  const from = target - (session.ultra?.points || 0);
  $('fs').textContent = target.toLocaleString('ru-RU');
  if (!end || reduced.matches || from === target) return;
  const start = performance.now();
  function count(now) {
    if (id !== countId || !session.dead || screen.page) return;
    const t = Math.max(0, Math.min(1, (now - start) / 550));
    $('fs').textContent = Math.round(target - (target - from) * (1 - t) ** 3).toLocaleString('ru-RU');
    if (t < 1) requestAnimationFrame(count);
  }
  requestAnimationFrame(count);
}
function show(end) {
  if (session.dead || screen.page) return;
  earlyPress = false;
  readyAt = end ? performance.now() + 420 : 0;
  $('unlocked').hidden = true;
  $('unlocked').classList.remove('skinReward');
  $('prize').textContent = '';
  $('prize').removeAttribute('aria-label');
  $('advance').hidden = true;
  $('over').dataset.state = end ? (session.won ? 'win' : 'loss') : 'pause';
  cancel();
  session.dead = end;
  session.paused = !end;
  soundScene();
  stats(end);
  if (end) {
    discardCheckpoint();
    if (!session.mode && !session.blitz) recordRun(session.score);
  } else saveCheckpoint();
  resultScore(end);
  $('record').textContent = bestFor(recordKey()).toLocaleString('ru-RU');
  $('dialog-title').textContent = !end ? 'Пауза' : session.blitz ? 'Блиц завершён!' : !session.mode ? 'Игра окончена' :
    session.outOfMoves ? 'Ходы закончились!' : 'Банка полна!';
  const target = exitTarget();
  const exit = $('mainMenu');
  const label = { special: 'К режимам', home: 'В меню', map: 'Уровни' }[target];
  exit.dataset.home = String(target === 'home');
  exit.setAttribute('aria-label', !end && !session.finishing ? 'Сохранить и выйти в меню' : label);
  (exit.firstElementChild || exit).textContent = label;
  main.inert = true;
  $('over').style.display = 'flex';
  $('over').querySelector('.dialog-frame').scrollTop = 0;
  $('resume').hidden = end;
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
$('over').addEventListener('keydown', e => {
  if (e.key === 'Escape' && session.paused && !session.dead) $('resume').onclick();
});
$('rb').onclick = () => {
  if (!session.dead && !session.finishing) recordAttempt(session, 'restart');
  restart();
};
addEventListener('pagehide', () => {
  if (!screen.page && !session.paused && !session.dead) show(false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !session.paused && !session.dead && !screen.page) show(false);
});

function finish(result) {
  if (session.dead || screen.page) return;
  session.won = result === 'win';
  recordAttempt(session, result);
  show(true);
  if (!session.won) return;
  if (session.ultra.diamonds) {
    const badge = document.createElement('span');
    badge.append(diamondIcon(), '+' + session.ultra.diamonds);
    $('prize').append(badge);
  }
  if (session.ultra.gifts || session.ultra.diamonds) $('prize').setAttribute('aria-label', 'Награда за уровень');
  for (const {icon, name} of tools) {
    const amount = session.ultra.gifts?.[icon];
    if (!amount) continue;
    const badge = document.createElement('span');
    const image = document.createElement('img');
    image.src = 'assets/' + icon + '.webp';
    image.alt = name;
    badge.append(image);
    badge.append('+' + amount);
    $('prize').append(badge);
  }
  if (session.ultra.next) {
    const next = pendingUnlock = session.ultra.next;
    const tool = tools.find(t => t.level === next);
    const title = next === jungleFirst ? 'Открыты Джунгли!' :
      'Открыт уровень ' + (next >= cloudFirst ? next - locationFor(next).first + 1 : next >= jungleFirst ? next - jungleFirst + 1 : next);
    $('unlocked').textContent = title + (tool ? ' · ' + tool.name : '');
    $('unlocked').hidden = false;
  }
  prizeSound();
  $('advance').hidden = false;
  ($('advance').firstElementChild || $('advance')).textContent =
    session.mode === locationFor(session.mode)?.last || session.mode === jungleLast ? 'К карте' : session.mode === places.length ? 'Джунгли' : 'Дальше';
  // A new booster becomes usable on entering its level. Announce it on
  // the preceding win instead of hiding the next level behind a late reveal.
  const gift = session.ultra.next && tools.find(t => t.level === session.ultra.next);
  if (gift) {
    $('unlocked').hidden = true;
    $('giftIcon').src = 'assets/' + gift.icon + '.webp';
    $('giftName').textContent = '«' + gift.name + '»';
    $('giftLevel').textContent = 'Уровень ' + gift.level;
    $('toolReveal').hidden = false;
  }
  if (session.ultra.cloudUnlocked || session.ultra.spaceUnlocked || session.ultra.skinUnlocked) {
    $('unlocked').hidden = false;
    const messages = [];
    if (session.ultra.skinUnlocked) messages.push('Скин «' + session.ultra.skinUnlocked + '» открыт!');
    if (session.ultra.cloudUnlocked) messages.push('Открыто Облачное королевство!');
    if (session.ultra.spaceUnlocked) messages.push('Открыт Звёздный архипелаг!');
    const notice = $('unlocked');
    notice.textContent = messages.join(' ');
    if (session.ultra.skinUnlocked) {
      const icon = document.createElement('canvas');
      icon.width = icon.height = 144;
      icon.setAttribute('aria-hidden', 'true');
      drawSkin(icon, locationFor(session.mode) === winter ? 'candy' : locationFor(session.mode) === galaxy ? 'cosmic' : 'live');
      notice.classList.add('skinReward');
      notice.append(icon);
    }
  }
  const c = campaignStats();
  $('dialog-title').textContent = session.ultra.firstWin && c.levels === lastLevel ?
    (c.next ? 'Игра пройдена!' : 'Все ' + c.total + ' звёзд!') :
    session.mode === winter.last ? 'Сладкая зима пройдена!' :
    session.mode === galaxy.last ? 'Архипелаг пройден!' :
    session.mode === kingdom.last ? 'Королевство пройдено!' :
    session.mode === jungleLast ? 'Джунгли пройдены!' : 'Уровень пройден!';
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
function setChapter(upper, sky = false) {
  upper ||= sky;
  prepareArt(sky ? (region === winter ? 'winter' : region === galaxy ? 'galaxy' : 'palace')
    : upper ? 'rainforest' : 'reef');
  main.classList.toggle('skyMap', sky);
  main.classList.toggle('winterMap', sky && region === winter);
  main.classList.toggle('spaceMap', sky && region === galaxy);
  const open = regionOpen(region);
  const total = availableStars(region);
  $('skyTitle').textContent = region.name;
  $('gateTitle').textContent = 'Собери ' + region.gate + ' звёзд';
  $('gateHint').textContent = region === galaxy ? 'В основных главах и королевстве' : 'В «Океане» и «Джунглях»';
  $('gateBar').max = region.gate;
  if (sky) portraits.forEach(paint => paint());
  $('sky').inert = !sky;
  $('sky').setAttribute('aria-hidden', String(!sky));
  $('sky').classList.toggle('locked', !open);
  $('skyTrail').inert = !open;
  $('skyLock').hidden = open;
  $('skyGoal').hidden = $('skyStart').hidden = !open;
  $('skyProgress').textContent = open ? 'Пройдено ' + chapterCount(region.first) + ' из ' + region.levels.length : 'Скин «' + region.skin + '»';
  $('skyStars').hidden = !open;
  $('skyProgress').dataset.stars = '';
  if (open) chooseSky(skySelected);
  else {
    for (const node of $('skyNodes').children) {
      node.disabled = true;
      node.className = '';
      node.dataset.earned = '0';
      node.removeAttribute('aria-current');
    }
    $('gateBar').value = total;
    $('gateCount').textContent = total + ' / ' + region.gate;
  }
  cancelDrag();
  const locked = !unlocked(jungleFirst);
  main.classList.add('browsing');
  main.classList.toggle('upper', upper);
  $('chapterUp').inert = upper;
  $('chapterDown').inert = !upper || sky;
  $('water').inert = upper;
  $('jungle').inert = !upper || sky;
  $('jungle').setAttribute('aria-hidden', String(!upper || sky));
  $('jungle').classList.toggle('locked', locked);
  $('back').setAttribute('aria-label', sky ? 'К особым режимам' : upper ? 'К первой главе' : 'Назад в меню');
  $('jungleStart').hidden = locked;
  $('trail').inert = locked;
  $('jungleProgress').textContent = locked
    ? 'Глава 2'
    : 'Пройдено ' + chapterCount(jungleFirst) + ' из ' + (jungleLast - jungleFirst + 1);
  if (locked) $('chapterStatus').textContent = 'Пройди уровень с ключом';
  else chooseJungle(jungleSelected);
  revealLevel(upper, sky);
}
$('skyStart').onclick = () => startNew(() => play(skySelected));
$('jungleStart').onclick = () => startNew(() => play(jungleSelected));
const lock = $('chapterLock');
let shake;
lock.onclick = () => {
  shake?.cancel();
  const subtle = reduced.matches;
  shake = lock.animate(
    subtle ? [{ opacity: 0.65 }, { opacity: 1 }] :
      [0, -9, 8, -6, 4, -2, 0].map((deg) => ({ transform: 'rotate(' + deg + 'deg)' })),
    { duration: subtle ? 140 : 360, easing: 'ease-out' },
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
  if (screen.page !== 'map' || $('replaceRun').open || onSky() || !e.isPrimary || e.button !== 0) return;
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
  const down = d.upper;
  const progress = (down ? 1 : 0) + dy / main.clientHeight;
  const distance = Math.max(0, down ? -dy : dy) / S;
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
    if (d.handle && (d.handle === $('chapterUp')) !== (dy > 0)) return;
    moveChapter(dy > 0);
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
function moveChapter(up) {
  if (!onSky() && main.classList.contains('upper') !== up) setChapter(up);
}
let wheelAt = 0;
addEventListener('wheel', (e) => {
  if (screen.page === 'map' && !$('replaceRun').open && Math.abs(e.deltaY) > 3 && performance.now() >= wheelAt) {
    wheelAt = performance.now() + 390;
    moveChapter(e.deltaY < 0);
  }
});
addEventListener('keydown', (e) => {
  if (screen.page !== 'map' || $('replaceRun').open) return;
  if (onSky() && e.key === 'Escape') return returnToModes();
  if (['ArrowUp', 'PageUp'].includes(e.key)) moveChapter(true);
  if (['ArrowDown', 'PageDown', 'Escape'].includes(e.key)) moveChapter(false);
});

export function openStartPage() {
  if (testMap && location.hash === '#winter') page('map', true, winter);
  else if (testMap && location.hash === '#clouds') {
    page('map', true, kingdom);
  } else page('home');
}
export { finish, page, play, show };

