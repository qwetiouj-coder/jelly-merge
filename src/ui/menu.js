import { $, setQuality } from '../core/viewport.js';
import { replayGuide } from '../core/guide.js';
import { cloudFirst } from '../core/cloud.js';
import { skinUnlocked, options, saveOptions, bestFor, player, readValue, saveValue } from '../core/storage.js';
import { applyVolume, tap } from '../sound/effects.js';
import { checkpoint, loadCheckpoint } from '../play/checkpoint.js';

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

export function updateHome() {
  const run = checkpoint();
  $('continueRun').hidden = !run;
  $('choices').classList.toggle('saved', !!run);
  if (run) {
    const name = !run.mode ? 'Бесконечный' : run.mode < 28 ? 'Океан ' + run.mode : run.mode < cloudFirst ? 'Джунгли ' + (run.mode - 27) : 'Облака ' + (run.mode - cloudFirst + 1);
    $('savedInfo').textContent = name + ' · ' + run.score.toLocaleString('ru-RU');
  }
}
// Only deliberate starts from the menu may replace an unfinished run.
export function startNew(action) {
  const run = checkpoint();
  if (!run || (!run.shots && !run.score)) return action();
  const panel = $('replaceRun');
  $('replaceYes').onclick = () => {
    panel.close();
    action();
  };
  $('replaceNo').onclick = () => panel.close();
  panel.showModal();
}
export function bindMenu(play, resume) {
  const panel = $('preferences');
  const muted = () => $('enableSound').hidden = !player.muted;
  function open(board) {
    $('settingsPane').hidden = board;
    $('rankingPane').hidden = !board;
    $('panelTitle').textContent = board ? 'Таблица лидеров' : 'Настройки';
    if (board) ranking();
    else {
      muted();
      $('faces').disabled = !skinUnlocked();
      $('faces').checked = skinUnlocked() && options.faces;
      $('skinNote').hidden = skinUnlocked();
    }
    panel.showModal();
  }
  $('settings').onclick = () => open(false);
  $('ranking').onclick = () => open(true);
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
  for (const id of ['music','effects']) {
    const slider = $(id);
    slider.value = options[id];
    $(id + 'Value').textContent = options[id] + '%';
    slider.oninput = () => {
      options[id] = Number(slider.value);
      $(id + 'Value').textContent = slider.value + '%';
      saveOptions();
      applyVolume();
    };
  }
  $('effects').onchange = () => tap();
  $('vibration').checked = options.vibration;
  $('vibration').onchange = () => {
    options.vibration = $('vibration').checked;
    saveOptions();
    if (options.vibration) globalThis.navigator?.vibrate?.(18);
  };
  $('faces').onchange = () => {
    options.faces = skinUnlocked() && $('faces').checked;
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
  loadCheckpoint(updateHome);
}
