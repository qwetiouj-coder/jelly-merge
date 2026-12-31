import { isPuzzle } from '../core/puzzles.js';
import { levelTool } from '../core/profile/inventory.js';
import { showCriteria } from './statistics.js';
import { bindGestures, cancelDrag, onSky } from './chapter-gestures.js';
import { startNew } from './menu.js';
import { chapterFor, maxStars } from '../core/chapters.js';
import {
  readValue, saveValue, unlocked, nextLevel, availableStars, regionOpen, bestMoves, bestThrows, chapterStars, stars,
  bestFor, chapterCount, cleared, player, reduced,
} from '../core/storage.js';
import { $, main } from '../core/viewport.js';
import { screen, session } from '../core/state.js';
import { prepareArt } from '../render/art.js';
import { createBlob } from '../physics/blobs.js';
import { draw } from '../render/blobs.js';
import { withContext } from '../render/drawing.js';
import { clouds, cloudFirst, kingdom, galaxy, winter, locationFor } from '../core/cloud.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { jungleFirst, jungleLast, places, targetText } from '../core/rules.js';

let region = kingdom;
let jungleSelected = jungleFirst, skySelected = cloudFirst;
function criteria(n) {
  const upper = n >= jungleFirst, sky = n >= cloudFirst;
  const el = $(sky ? 'skyStars' : upper ? 'jungleStars' : 'oceanStars');
  const best = isPuzzle(n) ? bestMoves(n) : bestThrows(n);
  showCriteria(el, n);
  if (isPuzzle(n)) {
    const record = bestFor('puzzle.'+n);
    if (record) el.append('Рекорд ' + record + (best ? '  ·  Мин. ходов ' + best : ''));
  } else if (bestFor(n) || best) el.append('Рекорд ' + bestFor(n) + (best ? '  ·  Мин. бросков ' + best : ''));
  const counter = $(sky ? 'skyProgress' : upper ? 'jungleProgress' : 'progress');
  const chapter = chapterFor(n);
  const count = chapterStars(chapter.first);
  const max = maxStars(chapter);
  counter.dataset.stars = count + '/' + max;
  counter.setAttribute('aria-label', counter.textContent + ', звёзд ' + count + ' из ' + max);
}

// All maps use the same selection, completion and accessibility rules.
function updateNodes(container, selected, title) {
  const chapter = chapterFor(selected);
  const next = nextLevel(chapter);
  Array.from($(container).children).forEach((node, i) => {
    const id = chapter.first + i;
    const done = cleared(id);
    const count = stars(id);
    node.disabled = !unlocked(id);
    node.className = id === selected ? 'sel' : done ? 'done' : '';
    node.dataset.earned = String(count);
    const current = !node.disabled && !done && id === next;
    if (current) node.setAttribute('aria-current', 'step');
    else node.removeAttribute('aria-current');
    const status = node.disabled ? ', закрыт' : done ? ', пройден' : '';
    const hint = current ? ', следующий непройденный уровень' : count ? ', звёзд ' + count + ' из 3' : '';
    const reward = !done && !chapter.region && levelTool(i + 1);
    node.setAttribute('aria-label', title(i) + (reward ? ', награда — ' + reward.name : '') + status + hint);
  });
}

function chooseSky(n) {
  if (!unlocked(n)) return;
  skySelected = n;
  const i = n - region.first;
  criteria(n);
  $('skyGoal').textContent = region.levels[i].title + ' · ' + targetText(n);
  ($('skyStart').firstElementChild || $('skyStart')).textContent = 'Уровень ' + (i + 1);
  updateNodes('skyNodes', n, k => 'Уровень ' + (k + 1) + ', ' + region.levels[k].title);
}
function appendStars(button) {
  const trio = document.createElement('span');
  trio.className = 'trio';
  trio.setAttribute('aria-hidden', 'true');
  trio.innerHTML = '<i></i><i></i><i></i>';
  button.append(trio);
}
const portraits = [];

function createPortrait({x, y}, i) {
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
    j.outfit = region.outfit;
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
}

function chooseJungle(n) {
  if (!unlocked(n)) return;
  jungleSelected = n;
  criteria(n);
  ($('jungleStart').firstElementChild || $('jungleStart')).textContent = 'Уровень ' + (n - jungleFirst + 1);
  const task = n===Mode.MARK ? 'Очисти тропу' : n===Mode.LIGHTNING ? 'Перенеси башню' : null;
  const target = task ?? (n === Mode.TARGET ? '2048 за ' + MOVE_LIMIT + ' ходов' : n === Mode.GOLD ? '2048' : targetText(n));
  $('chapterStatus').textContent = target;
  $('chapterStatus').setAttribute('aria-label', task ?? (n === Mode.TARGET || n === Mode.GOLD ? 'Собери ' + target : 'Цель ' + target + ' очков'));
  updateNodes('jungleNodes', n, i => 'Джунгли, уровень ' + (i + 1));
}

function choose(n) {
  if (!unlocked(n)) return;
  screen.selected = n;
  const task = n === Mode.ICE ? 'Порядок 1–8' : n === Mode.BUBBLE ? 'Три цвета' :
    n === Mode.CROSS ? '1 024 очка' : n === Mode.VESSELS ? 'Закрой 5 сосудов' : null;
  $('goal').textContent = task ?? targetText(n);
  $('goal').setAttribute('aria-label', 'Цель ' + (task ?? targetText(n) + ' очков'));
  ($('start').firstElementChild || $('start')).textContent = 'Уровень ' + n;
  $('progress').textContent = 'Пройдено ' + chapterCount(1) + ' из ' + places.length;
  criteria(n);
  updateNodes('nodes', n, i => 'Уровень ' + (i + 1));
}

function createLevelPair([x, y], i) {
  const b = document.createElement('button');
  b.innerHTML = '<span>' + (i + 1) + '</span>';
  b.disabled = !unlocked(i + 1);
  b.style.left = x / 3.6 + '%';
  b.style.top = y / 7.1 + '%';
  b.onclick = () => choose(i + 1);
  $('nodes').append(b);
  const node = b.cloneNode(true);
  if (i === places.length - 1) b.innerHTML = '<img src="assets/key.webp" alt="">' + b.innerHTML;
  const tool = levelTool(i + 1);
  if (tool) {
    for (const tile of [b, node]) {
      tile.dataset.tool = tool.icon;
      const image = document.createElement('img');
      image.src = 'assets/' + tool.icon + '.webp';
      image.alt = tool.name;
      tile.prepend(image);
    }
  }
  appendStars(b);
  appendStars(node);
  node.disabled = !unlocked(jungleFirst + i);
  node.onclick = () => chooseJungle(jungleFirst + i);
  $('jungleNodes').append(node);
}

let pendingUnlock = 0;
export function queueReveal(id) {
  pendingUnlock = id;
}
const openingAnimations = [];
function stopOpening() {
  $('chapterReveal').classList.remove('opening');
  for (const effect of openingAnimations) effect.cancel();
  openingAnimations.length = 0;
}
function revealLevel(upper, sky) {
  const first = sky ? region.first : upper ? jungleFirst : 1;
  const key = 'jelly.reveal.' + first;
  const saved = upper && unlocked(first) && readValue(key, false) === true;
  if (saved) saveValue(key, false);
  const opening = saved || (upper && first === pendingUnlock);
  const id = opening ? first : pendingUnlock;
  if (!id || chapterFor(id).first !== first) return;
  if (id === pendingUnlock) pendingUnlock = 0;
  if (reduced.matches || cleared(id)) return;
  const nodes = $(sky ? 'skyNodes' : upper ? 'jungleNodes' : 'nodes').children;
  if (opening) {
    $('gateName').textContent = chapterFor(id).name;
    $('chapterReveal').classList.add('opening');
    openingAnimations.push($(sky ? 'skyProgress' : 'jungleProgress').animate(
      [{ opacity: 0, transform: 'translateY(-40%)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 380, delay: 1310, fill: 'backwards' }));
    // A brief wave follows the route from the key to the next few stops.
    for (let i=1; i<Math.min(nodes.length,7); i++) {
      openingAnimations.push(nodes[i].animate(
        [{scale:'1'}, {scale:'1.1', offset:.42}, {scale:'1'}],
        {duration:280, delay:2150+i*48, easing:'ease-out'}));
    }
  }
  openingAnimations.push(nodes[id-first].animate([
    { transform: 'scale(.65)', opacity: .4 },
    { transform: 'scale(1.2)', filter: 'brightness(1.5)', offset: .55 },
    { transform: 'scale(1)', opacity: 1 },
  ], { duration: 540, delay: opening ? 1980 : upper ? 360 : 0, easing: 'ease-out' }));
}

export function openMap(fromHome, requested) {
  choose(Math.min(player.completed + 1, places.length));
  jungleSelected = Math.min(jungleFirst + player.jungleCompleted, jungleLast);
  const area = requested || (!fromHome && locationFor(session.mode));
  region = area || kingdom;
  skySelected = Math.min(region.first + player[region.progress], region.last);
  const sky = !!area;
  setChapter(fromHome ? player.completed === places.length : session.mode >= jungleFirst, sky);
}

export function leaveMap() {
  stopOpening();
  cancelDrag();
  main.classList.remove('upper', 'browsing', 'skyMap', 'spaceMap', 'winterMap');
}

export function setChapter(upper, sky = false) {
  upper ||= sky;
  stopOpening();
  prepareArt(sky ? (region === winter ? 'winter' : region === galaxy ? 'galaxy' : 'palace')
    : upper ? 'rainforest' : 'reef');
  main.classList.toggle('skyMap', sky);
  main.classList.toggle('winterMap', sky && region === winter);
  main.classList.toggle('spaceMap', sky && region === galaxy);
  const open = regionOpen(region);
  const total = availableStars(region);
  $('skyTitle').textContent = region.name;
  $('gateTitle').textContent = 'Собери ' + region.gate + ' звёзд';
  $('gateHint').textContent = region === galaxy ? 'Океан, Джунгли, Зима и Облака' : 'Океан, Джунгли и Сладкая зима';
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

export function bindMap(play, returnToModes, goHome) {
  clouds.forEach(createPortrait);
  places.forEach(createLevelPair);
  bindGestures(setChapter, returnToModes);
  const reveal = $('chapterReveal');
  reveal.addEventListener('animationend', e => {
    if (e.animationName === 'openGate') reveal.classList.remove('opening');
  });
  for (let i=0; i<14; i++) {
    const spark = document.createElement('i');
    spark.style.setProperty('--angle', (i * 360/14) + 'deg');
    spark.style.setProperty('--radius', (32+i%4*4) + 'cqw');
    reveal.append(spark);
  }
  $('back').onclick = () => {
    if (onSky()) return returnToModes();
    if (main.classList.contains('upper')) setChapter(false);
    else goHome();
  };
  $('start').onclick = () => startNew(() => play(screen.selected));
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

  const route = $('route').getContext('2d');
  route.scale(2, 2);
  route.strokeStyle = '#e3ffbfa8';
  route.lineWidth = 4;
  route.beginPath();
  for (const point of places) route.lineTo(...point);
  route.stroke();
}
