import { calendarDay, challengeFor, dailyPrize } from '../core/daily.js';
import { bindShop, openShop, refreshShop } from './shop.js';
import { taskBoard } from '../core/tasks.js';
import { flagTasks, openTasks, refreshTasks } from './tasks.js';
import { bindStatistics } from './statistics.js';
import { levelName, recordAttempt } from '../core/attempts.js';
import { $, setQuality } from '../core/viewport.js';
import { replayGuide } from '../core/guide.js';
import { regions, galaxy, winter } from '../core/cloud.js';
import { syncMotion, availableStars, candyUnlocked, regionOpen, chapterCount, cosmicUnlocked, skinUnlocked, options, saveOptions, bestFor, player, readValue, saveValue } from '../core/storage.js';
import { applyVolume, tap } from '../sound/effects.js';
import { checkpoint, loadCheckpoint, pendingCheckpoint } from '../play/checkpoint.js';

const key = 'jelly.runs.top5';
const scores = () => {
  const values = readValue(key, []);
  return Array.isArray(values) ? values.filter(v => Number.isSafeInteger(v) && v > 0) : [];
};
export function recordRun(score) {
  if (score > 0) saveValue(key, [...scores(), score].sort((a, b) => b - a).slice(0, 5));
}
function ranking() {
  const list = scores();
  const best = bestFor(0);
  if (best && !list.includes(best)) list.unshift(best);
  $('topRuns').textContent = '';
  for (let i = 0; i < 5; i++) {
    const row = document.createElement('li');
    row.textContent = list[i]?.toLocaleString('ru-RU') ?? '—';
    $('topRuns').append(row);
  }
  $('boardCaption').textContent = list.length ? 'Бесконечный режим · На этом устройстве' :
    'Сыграй в бесконечном режиме, чтобы попасть в пятёрку';
}

const seenKey = 'jelly.seenModes';
function updateModes(viewed = false) {
  const saved = readValue(seenKey, []);
  const seen = new Set(Array.isArray(saved) ? saved : []);
  const fresh = regions.filter(area => regionOpen(area) && !seen.has(area.id));
  const notify = !viewed && fresh.length > 0;
  $('special').classList.toggle('ready', notify);
  $('special').setAttribute('aria-label', notify ? 'Особые режимы, доступна новая локация' : 'Особые режимы');
  if (viewed) {
    for (const area of regions) $(area.id + 'Mode').classList.toggle('ready', fresh.includes(area));
    if (fresh.length) saveValue(seenKey, [...seen, ...fresh.map(area => area.id)]);
  }
}
export function updateHome() {
  updateModes();
  flagTasks();
  const run = checkpoint();
  $('continueRun').hidden = !run;
  $('choices').classList.toggle('saved', !!run);
  if (run) {
    const name = run.daily ? 'Уровень дня' : run.blitz ? 'Блиц' : !run.mode ? 'Бесконечный' : levelName(run.mode, true);
    $('savedInfo').textContent = name + ' · ' + run.score.toLocaleString('ru-RU');
  }
}
// Only deliberate starts from the menu may replace an unfinished run.
let waitingForSave = false;
export function startNew(action) {
  const pending = pendingCheckpoint();
  if (pending) {
    if (waitingForSave) return;
    waitingForSave = true;
    return pending.then(() => {
      waitingForSave = false;
      startNew(action);
    });
  }
  const run = checkpoint();
  if (!run || (!run.shots && !run.score)) return action();
  const panel = $('replaceRun');
  $('replaceYes').onclick = () => {
    panel.close();
    recordAttempt(run, 'restart');
    action();
  };
  $('replaceNo').onclick = () => panel.close();
  panel.showModal();
}
function modes() {
  const {series} = taskBoard();
  $('dailyStatus').textContent = challengeFor().name;
  $('dailyFire').textContent = series.streak;
  $('dailyFire').setAttribute('aria-label', 'Серия побед · ' + series.streak);
  $('dailyReward').textContent = series.done ? 'Сегодня пройдено ✓' : '+' + dailyPrize + ' алмазов за победу';
  for (const area of regions) {
    const open = regionOpen(area);
    const count = chapterCount(area.first);
    const earned = area === winter ? candyUnlocked() : area === galaxy ? cosmicUnlocked() : skinUnlocked();
    $(area.id + 'Status').textContent = open
      ? 'Пройдено ' + count + ' из ' + area.levels.length
      : availableStars(area) + ' / ' + area.gate + ' звёзд';
    $(area.id + 'Reward').textContent = (earned ? 'Получен скин' : 'Скин') + ' «' + area.skin + '»';
    $(area.id + 'Mode').classList.toggle('sealed', !open);
  }
}
export function bindMenu(play, resume, openLocation, playDaily) {
  bindStatistics();
  const panel = $('preferences');
  const muted = () => $('enableSound').hidden = !player.muted;
  function refreshDay() {
    if (!$('home').hidden) updateHome();
    if (panel.open && !$('specialPane').hidden) modes();
    refreshTasks();
  }
  function midnight() {
    const next=new Date();
    next.setHours(24,0,0,0);
    setTimeout(()=>{refreshDay();midnight()},Math.max(1000,next.getTime()-Date.now()+100));
  }
  midnight();
  globalThis.addEventListener('storage',event=>{
    if (event.key?.endsWith('jelly.shop.v1') || event.key?.endsWith('jtools')) refreshShop();
    if (event.key?.endsWith('jtools') || event.key?.endsWith('jelly.tasks.v1')) refreshTasks();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) refreshDay()});
  const titles = {tasks:'Награды',settings:'Настройки', ranking:'Таблица лидеров', skins:'Магазин', special:'Особые режимы'};
  function open(id, alternate = false) {
    panel.classList.toggle('daily', id === 'tasks');
    panel.classList.toggle('boutique', id === 'skins');
    $('closePanel').hidden = id === 'tasks' || id === 'skins';
    $('statsPane').hidden = true;
    for (const pane of Object.keys(titles)) $(pane + 'Pane').hidden = pane !== id;
    $('panelTitle').textContent = titles[id];
    $('closePanel').textContent = id === 'special' ? 'Назад' : 'Готово';
    if (id === 'tasks') openTasks(alternate, () => {
      panel.close();
      if (checkpoint()?.daily) resume();
      else startNew(playDaily);
    });
    if (id === 'ranking') ranking();
    if (id === 'settings') muted();
    if (id === 'skins') openShop(!alternate);
    if (id === 'special') { modes(); updateModes(true); }
    panel.showModal();
  }
  for (const id of Object.keys(titles)) $(id).onclick = () => open(id);
  bindShop();
  $('shop').onclick = () => open('skins', true);
  for (const area of regions) $(area.id + 'Mode').onclick = () => {
    panel.close();
    openLocation(area);
  };
  $('dailyMode').onclick = () => open('tasks','challenge');
  $('achievements').onclick = () => open('tasks', true);
  $('closeTasks').onclick = () => panel.close();
  $('closePanel').onclick = () => panel.close();
  $('enableSound').onclick = () => {
    if (player.muted) $('mu').onclick();
    muted();
  };
  $('learnAgain').onclick = () => {
    panel.close();
    startNew(() => {
      replayGuide();
      play(1);
    });
  };
  bindQuickSettings();
  $('lessEffects').checked = options.lessEffects;
  $('lessEffects').onchange = () => {
    options.lessEffects = $('lessEffects').checked;
    syncMotion();
    saveOptions();
  };
  $('quality').value = options.quality;
  setQuality(options.quality);
  $('quality').onchange = () => {
    options.quality = Number($('quality').value);
    setQuality(options.quality);
    saveOptions();
  };
  $('continueRun').onclick = resume;
  loadCheckpoint(() => {
    updateHome();
    const day = calendarDay();
    if ($('home').hidden || panel.open || $('replaceRun').open ||
        readValue('jelly.dailyInvite', 0) >= day || taskBoard().series.done) return;
    open('tasks', 'invite');
    saveValue('jelly.dailyInvite', day);
  });
}

// Both settings views use the same saved channel levels. Enabling only one
// channel while master mute is active must leave the other channel silent.
const channels = { music: 'quickMusic', effects: 'quickEffects' };
function setVolume(id, value) {
  if (options[id]) options[id + 'Last'] = options[id];
  options[id] = value;
  $(id).value = value;
  $(id + 'Value').textContent = value + '%';
}
export function syncQuickSettings() {
  for (const [id, control] of Object.entries(channels))
    $(control).checked = !player.muted && options[id] > 0;
  $('quickVibration').checked = $('vibration').checked = options.vibration;
}
function bindQuickSettings() {
  for (const [id, control] of Object.entries(channels)) {
    const slider = $(id);
    setVolume(id, options[id]);
    slider.oninput = () => {
      setVolume(id, Number(slider.value));
      saveOptions();
      applyVolume();
    };
    $(control).onchange = () => {
      if (player.muted) {
        setVolume(id === 'music' ? 'effects' : 'music', 0);
        $('mu').onclick();
      }
      setVolume(id, $(control).checked ? options[id] || options[id + 'Last'] : 0);
      saveOptions();
      applyVolume();
      syncQuickSettings();
      if (id === 'effects' && options.effects) tap();
    };
  }
  $('effects').onchange = () => tap();
  for (const id of ['quickVibration', 'vibration']) {
    $(id).onchange = () => {
      options.vibration = $(id).checked;
      saveOptions();
      syncQuickSettings();
      if (options.vibration) globalThis.navigator?.vibrate?.(18);
    };
  }
  syncQuickSettings();
}
