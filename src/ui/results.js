import { portrait } from '../render/pet.js';
import { initialLook } from '../core/pet.js';
import { beginUltra, reviveEndless } from '../play/endless.js';
import { offerVideo } from './reward-video.js';
import { showFinale } from './finale.js';
import { setFlame } from './streak.js';
import { diamondIcon, drawSkin } from './shop.js';
import { syncQuickSettings, recordRun } from './menu.js';
import { $, main } from '../core/viewport.js';
import { FPS, input, screen, session } from '../core/state.js';
import { flushPlays, bestFor, campaignStats, recordKey, toolCount, tools, reduced } from '../core/storage.js';
import { jungleFirst, jungleLast, places } from '../core/rules.js';
import { saveCheckpoint, discardCheckpoint } from '../play/checkpoint.js';
import { prizeSound, soundScene } from '../sound/effects.js';
import { showCriteria, duration } from './statistics.js';
import { recordAttempt, levelName } from '../core/attempts.js';
import { chapterFor, campaignMaxStars } from '../core/chapters.js';
import { lastLevel, kingdom, galaxy, winter, locationFor } from '../core/cloud.js';
import { cancel } from '../play/input.js';

// Guard the dialog against the last gameplay tap, including a press
// that starts during the guard but ends after it. Keep keyboard activation.
let readyAt = 0, earlyPress = false;

let platform;
export function bindResults(adapter) {
  platform = adapter;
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
  $('pause').onclick = () => {
    show(false);
  };
  $('resumePlay').onclick = $('resume').onclick = () => {
    session.paused = false;
    soundScene();
    closeDialog();
  };
  $('over').addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('secondChance').hidden && session.dead) $('endRun').click();
    if (e.key === 'Escape' && session.paused && !session.dead) $('resume').onclick();
  });
}

export function closeDialog() {
  if ($('campaignFinal').open) $('campaignFinal').close();
  main.inert = false;
  $('over').style.display = 'none';
}

export function exitTarget() {
  if (session.daily) return 'home';
  if (session.dead && session.blitz) return 'special';
  if (!session.dead || !session.mode) return 'home';
  const last = session.mode === locationFor(session.mode)?.last || session.mode === jungleLast;
  return session.won && last ? 'home' : 'map';
}

// Deterministic decorations never consume the next throw's randomness.
function recordCelebration(end) {
  const { score, previousBest } = session;
  const improved = end && score > previousBest;
  const celebrate = improved && (previousBest > 0 || !session.mode);
  $('over').classList.toggle('recordRun', celebrate);
  $('newBest').hidden = !improved;
  $('recordGain').textContent = improved && previousBest > 0
    ? '+' + (score - previousBest).toLocaleString('ru-RU') + ' к прошлому рекорду' : '';
  const shower = $('recordShower');
  if (!celebrate || reduced.matches || shower.children.length) return;
  for (let i = 0; i < 32; i++) {
    const bit = document.createElement('i');
    bit.style.setProperty('--x', (i*37 % 100) + '%');
    bit.style.setProperty('--drift', (i*19 % 23 - 11) + 'vw');
    bit.style.setProperty('--wait', (.28 + i%9 * .068) + 's');
    bit.style.setProperty('--fall', (1.45 + i%7 * .14) + 's');
    shower.append(bit);
  }
}

function stats(end) {
  const { mode, shots, mergesMade, peakCombo, bestBlob, rating, score } = session;
  $('runName').textContent = session.daily ? 'Уровень дня · ' + session.daily.name : session.blitz ? 'Блиц' : mode ? levelName(mode) : 'Бесконечный режим';
  $('quickSettings').hidden = end;
  $('resultBody').hidden = !end;
  $('details').open = false;
  $('runStats').hidden = !end;
  $('toolReveal').hidden = true;
  recordCelebration(end);
  if (!end) return syncQuickSettings();
  $('medals').hidden = !mode || !!session.daily;
  const earned = session.won ? rating : 0;
  $('medals').dataset.count = earned;
  $('medals').setAttribute('aria-label', 'Звёзд за партию ' + earned + ' из 3');
  const text = $('runStats');
  const rules = $('resultRules');
  rules.hidden = !mode || !!session.daily;
  if (session.daily) {
    text.textContent = 'Броски ' + shots + ' / ' + session.daily.limit + ' · До бонуса ' +
      (score - (session.ultra?.points || 0)) + ' / ' + session.daily.target;
    return;
  }
  if (mode) {
    showCriteria(rules, mode);
    text.textContent = (session.puzzle ? 'Ходы ' : 'Броски ') + shots + '  ·  Время ' + duration(session.playTicks / FPS) +
      (!session.puzzle && session.boostersUsed === 0 ? '  ·  Без бустеров' : '');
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
export function show(end) {
  if (session.dead || screen.page) return;
  flushPlays();
  earlyPress = false;
  readyAt = end ? performance.now() + 420 : 0;
  $('secondChance').hidden = true;
  $('runActions').hidden = false;
  $('unlocked').hidden = true;
  $('unlocked').classList.remove('skinReward');
  $('unlocked').classList.remove('dayResult');
  offerVideo();
  $('prize').textContent = '';
  $('prize').removeAttribute('aria-label');
  $('advance').hidden = true;
  $('over').dataset.state = end ? (session.won ? 'win' : 'loss') : 'pause';
  cancel();
  session.dead = end;
  session.paused = !end;
  soundScene();
  stats(end);
  if (end && !session.mode && !session.blitz && session.runGems) {
    showPrizes({ diamonds: session.runGems });
    $('prize').setAttribute('aria-label', 'Алмазы за партию');
  }
  if (end) {
    discardCheckpoint();
    if (!session.mode && !session.blitz) recordRun(session.score);
    if (!session.won && $('over').classList.contains('recordRun')) prizeSound();
  } else saveCheckpoint();
  resultScore(end);
  $('record').textContent = bestFor(recordKey()).toLocaleString('ru-RU');
  $('dialog-title').textContent = !end ? 'Пауза' : session.blitz ? 'Блиц завершён!' : !session.mode ? 'Игра окончена' :
    session.puzzle?.kind==='chain' && session.outOfMoves ? 'Змейка на финише!' :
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
  $('resumePlay').hidden = $('resume').hidden = end;
  $('rb').classList.toggle('primary', end && !session.won);
  $(end ? 'rb' : 'resumePlay').focus({ preventScroll: true });
}

function showChance() {
  flushPlays();
  cancel();
  earlyPress = false;
  readyAt = performance.now() + 420;
  session.dead = true;
  soundScene();
  main.inert = true;
  const over = $('over'), watch = $('watchChance'), end = $('endRun'), status = $('chanceStatus');
  over.classList.remove('recordRun');
  over.dataset.state = 'chance';
  $('dialog-title').textContent = 'Ещё один шанс?';
  $('runName').textContent = 'Счёт ' + session.score.toLocaleString('ru-RU');
  $('quickSettings').hidden = $('resume').hidden = $('resultBody').hidden = $('runActions').hidden = true;
  $('secondChance').hidden = watch.disabled = end.disabled = false;
  status.hidden = true;
  over.style.display = 'flex';
  over.querySelector('.dialog-frame').scrollTop = 0;
  end.focus({preventScroll:true});
  function leave() {
    $('secondChance').hidden = true;
    watch.onclick = end.onclick = null;
    input.guardUntil = performance.now() + 300;
    closeDialog();
  }
  end.onclick = () => {
    if (end.disabled) return;
    leave();
    session.dead = false;
    beginUltra();
    soundScene();
  };
  watch.onclick = async () => {
    if (watch.disabled) return;
    watch.disabled = end.disabled = true;
    status.hidden = true;
    const result = await platform.rewarded(() => {
      if (!reviveEndless()) return;
      leave();
      // Replace both old save slots so a fallback cannot grant a second try.
      saveCheckpoint(true, { both: true });
    });
    if (result === 'rewarded') return;
    watch.disabled = end.disabled = false;
    status.hidden = false;
    status.textContent = result === 'skipped' ? 'Видео не досмотрено. Можно попробовать ещё раз.' :
      'Реклама пока недоступна. Попробуй позже.';
  };
}

export function finish(result) {
  if (session.dead || screen.page) return;
  if (result === 'chance') return showChance();
  session.won = result === 'win';
  recordAttempt(session, result);
  show(true);
  if (session.daily) {
    const u = session.ultra;
    const note = $('unlocked');
    note.hidden = false;
    note.classList.add('dayResult');
    note.textContent = 'До бонуса · ' + (session.score-u.points) + ' / ' + session.daily.target;
    if (session.won) {
      $('dialog-title').textContent = 'Уровень дня пройден!';
      note.textContent = u.failed ? 'Награда не сохранена. Проверь память устройства' :
        u.expired ? 'День сменился. Доступно новое испытание' :
        (u.repeat ? 'Награда уже получена · ' : '') + 'Серия побед · ' + u.streak;
      if (u.streak) note.append(setFlame(document.createElement('b'), u.streak, !!u.diamonds));
      showPrizes(u);
      prizeSound();
    }
    return;
  }
  if (!session.won) return;
  showPrizes(session.ultra);
  showUnlocks(session.ultra);
  if (session.mode === 1 && session.ultra.firstWin) {
    $('unlocked').innerHTML = portrait(initialLook) +
      '<div>Уровень 2 и блобик открыты!<br>В главном меню проведи вправо.</div>';
    $('unlocked').hidden = false;
  }
  prizeSound();
  $('advance').hidden = false;
  ($('advance').firstElementChild || $('advance')).textContent =
    session.mode === locationFor(session.mode)?.last || session.mode === jungleLast ? 'К карте' :
    session.mode === places.length ? 'Джунгли' : 'Дальше';
  const c = campaignStats();
  if (!session.blitz) offerVideo(platform, session.mode, session.ultra, c.levels);
  // A star improvement can complete the collection long after the last first win.
  const allStars = c.total === campaignMaxStars && session.ultra.starsGained > 0;
  const allLevels = session.ultra.firstWin && c.levels === lastLevel;
  $('dialog-title').textContent = allStars ?
    'Все ' + c.total + ' звёзд!' :
    allLevels ? 'Игра пройдена!' :
    session.mode === winter.last ? 'Сладкая зима пройдена!' :
    session.mode === galaxy.last ? 'Архипелаг пройден!' :
    session.mode === kingdom.last ? 'Королевство пройдено!' :
    session.mode === jungleLast ? 'Джунгли пройдены!' : 'Уровень пройден!';
  $('advance').focus({ preventScroll: true });
  if (allLevels || allStars) showFinale(c);
  return session.ultra.next;
}

function showPrizes(ultra) {
  if (ultra.diamonds) {
    const badge = document.createElement('span');
    badge.className = 'gemPrize';
    badge.append(diamondIcon(), '+' + ultra.diamonds);
    if (!reduced.matches) {
      for (let i=0; i<4; i++) {
        const gem = document.createElement('i');
        gem.setAttribute('aria-hidden', 'true');
        badge.append(gem);
      }
    }
    $('prize').append(badge);
  }
  if (ultra.gifts || ultra.diamonds) $('prize').setAttribute('aria-label', 'Награда за уровень');
  for (const {icon, name} of tools) {
    const amount = ultra.gifts?.[icon];
    if (!amount) continue;
    const badge = document.createElement('span');
    const image = document.createElement('img');
    image.src = 'assets/' + icon + '.webp';
    image.alt = name;
    badge.append(image);
    badge.append('+' + amount);
    $('prize').append(badge);
  }
}

function showUnlocks(ultra) {
  const next = ultra.next;
  const gift = next && tools.find((t, i) => t.level === next && i < toolCount());
  if (next) {
    const title = next === jungleFirst ? 'Открыты Джунгли!' :
      'Открыт уровень ' + (next - chapterFor(next).first + 1);
    $('unlocked').textContent = title + (gift ? ' · ' + gift.name : '');
    $('unlocked').hidden = false;
  }
  // A new booster becomes usable on entering its level. Announce it on
  // the preceding win instead of hiding the next level behind a late reveal.
  if (gift) {
    $('unlocked').hidden = true;
    $('giftIcon').src = 'assets/' + gift.icon + '.webp';
    $('giftName').textContent = '«' + gift.name + '»';
    $('giftLevel').textContent = 'Уровень ' + gift.level;
    $('toolReveal').hidden = false;
  }
  if (ultra.cloudUnlocked || ultra.spaceUnlocked || ultra.skinUnlocked) {
    $('unlocked').hidden = false;
    const messages = [];
    if (ultra.skinUnlocked) messages.push('Скин «' + ultra.skinUnlocked + '» открыт!');
    if (ultra.cloudUnlocked) messages.push('Открыто Облачное королевство!');
    if (ultra.spaceUnlocked) messages.push('Открыт Звёздный архипелаг!');
    const notice = $('unlocked');
    notice.textContent = messages.join(' ');
    if (ultra.skinUnlocked) {
      const icon = document.createElement('canvas');
      icon.width = icon.height = 144;
      icon.setAttribute('aria-hidden', 'true');
      drawSkin(icon, locationFor(session.mode).outfit);
      notice.classList.add('skinReward');
      notice.append(icon);
    }
  }
}
