import { isPuzzle } from '../core/puzzles.js';
import { exportStats, levelName, summary } from '../core/attempts.js';
import { lastLevel } from '../core/cloud.js';
import { starLimits } from '../core/stars.js';
import { $ } from '../core/viewport.js';

export function showCriteria(container, mode) {
  const [two, three] = starLimits(mode);
  const unit = isPuzzle(mode) ? ' ход' : ' броск';
  const line = document.createElement('div');
  line.className = 'starRules';
  line.setAttribute('role','img');
  line.setAttribute('aria-label', 'Одна звезда за победу. Для двух звёзд максимум ' + two +
    unit + 'ов, для трёх максимум ' + three + '.');
  ['Победа', '≤ ' + two, '≤ ' + three + unit + suffix(three)].forEach((text, i) => {
    const group = document.createElement('span');
    for (let k = 0; k <= i; k++) group.append(document.createElement('i'));
    group.append(text);
    line.append(group);
  });
  container.replaceChildren(line);
}
function suffix(n) {
  if (n % 100 >= 11 && n % 100 <= 14) return 'ов';
  return n % 10 === 1 ? '' : [2,3,4].includes(n % 10) ? 'а' : 'ов';
}

export function duration(seconds) {
  const n = Math.round(seconds);
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}

function refresh() {
  const mode = Number($('statsLevel').value);
  const a = summary(mode);
  const list = $('levelNumbers');
  list.replaceChildren();
  const lines = [
    ['Попытки / перезапуски', a.attempts + ' / ' + a.restarts],
    ['Победы', a.n ? a.wins + ' из ' + a.n + ' · ' + a.rate.toLocaleString('ru-RU') + '%' : '—'],
    ['Первая победа', a.first ? 'Попытка ' + a.first : '—'],
    ['Среднее время', a.n ? duration(a.seconds) : '—'],
    [isPuzzle(mode) ? 'В среднем ходов' : 'В среднем бросков', a.meanShots?.toLocaleString('ru-RU') ?? '—'],
    ['Победы на 3 звезды', a.triples],
    ['Победы без бустеров', a.clean ? a.cleanWins + ' из ' + a.clean : '—'],
    ['На 3 звезды без бустеров', a.cleanTriples],
    ['Банка полна', a.line],
    ['Закончились ходы', a.moves],
  ];
  for (const [name,value] of lines) {
    const label = document.createElement('dt'), data = document.createElement('dd');
    label.textContent = name;
    data.textContent = value;
    list.append(label, data);
  }
}

export function bindStatistics() {
  const select = $('statsLevel');
  for (let n = 1; n <= lastLevel; n++) select.add(new Option(levelName(n), n));
  select.onchange = refresh;
  $('openStats').onclick = () => {
    $('rankingPane').hidden = true;
    $('statsPane').hidden = false;
    $('panelTitle').textContent = 'Статистика уровней';
    refresh();
    select.focus();
  };
  $('backToRanking').onclick = () => {
    $('statsPane').hidden = true;
    $('rankingPane').hidden = false;
    $('panelTitle').textContent = 'Таблица лидеров';
    $('openStats').focus();
  };
  $('downloadStats').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exportStats()], { type: 'text/csv;charset=utf-8' }));
    link.download = 'Jelly-Merge-72.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
}
