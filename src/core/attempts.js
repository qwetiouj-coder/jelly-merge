import { isPuzzle } from './puzzles.js';
import { lastLevel } from './cloud.js';
import { levelName } from './chapters.js';
import { Mode } from './modes.js';
import { FPS } from './state.js';
import { readValue, saveValue } from './storage.js';
import { starLimits, rating } from './stars.js';
import { goal } from './balance.js';

// Completed games and deliberate restarts only. No play history or player IDs.
const key = mode => 'jelly.attempts.v1.' + (isPuzzle(mode)?'puzzle.':'') + mode;
const empty = () => ({
  wins: 0, line: 0, moves: 0, restarts: 0, first: 0, ticks: 0, shots: 0,
  triples: 0, clean: 0, cleanWins: 0, cleanTriples: 0, bestClean: 0,
});
const count = x => Number.isSafeInteger(x) && x >= 0;
const completed = a => a.wins + a.line + a.moves;
function totals(mode) {
  const a = readValue(key(mode), null);
  return a && Object.keys(empty()).every(k => count(a[k])) &&
    a.cleanWins <= a.clean && a.clean <= completed(a) && a.triples <= a.wins &&
    a.cleanTriples <= a.cleanWins && a.first <= completed(a) + a.restarts ? a : empty();
}
export function recordAttempt(run, result) {
  const mode = run?.mode;
  if (run?.daily || !count(mode) || !mode || mode > lastLevel || run.attemptDone ||
      !count(run.shots) || !count(run.playTicks)) return;
  const a = totals(mode);
  if (result === 'restart') {
    if (!run.shots && !run.boostersUsed) return;
    a.restarts++;
  } else {
    const win = result === 'win';
    if (!win && result !== 'loss') return;
    a.ticks += run.playTicks;
    a.shots += run.shots;
    const triple = win && run.shots > 0 && rating(mode, run.shots) === 3;
    if (win) {
      a.wins++;
      if (!a.first) a.first = completed(a) + a.restarts;
      if (triple) a.triples++;
    } else if (run.outOfMoves) a.moves++;
    else a.line++;
    // A resumed save from before tracking began has unknown booster history.
    if (run.boostersUsed === 0) {
      a.clean++;
      if (win) {
        a.cleanWins++;
        if (triple) a.cleanTriples++;
        if (run.shots && (!a.bestClean || run.shots < a.bestClean)) a.bestClean = run.shots;
      }
    }
  }
  run.attemptDone = true;
  saveValue(key(mode), a);
}

export { levelName };
export function summary(mode) {
  const a = totals(mode), n = completed(a);
  const average = v => n ? Math.round(10 * v / n) / 10 : null;
  return { ...a, n, rate: average(a.wins * 100), seconds: average(a.ticks / FPS),
    meanShots: average(a.shots), attempts: n + a.restarts };
}

export function exportStats() {
  const rows = [['ID','Уровень','Тип цели','Цель','2 звезды','3 звезды','Попытки','Завершено',
    'Победы','Победы %','Среднее время (с)','Среднее бросков','Первая победа (попытка)',
    'Победа с первой попытки','Три звезды','Без бустеров','Победы без бустеров',
    'Три звезды без бустеров','Мин. бросков без бустеров','Переполнение','Нет ходов','Перезапуски']];
  for (let mode = 1; mode <= lastLevel; mode++) {
    const a = summary(mode);
    rows.push([mode,levelName(mode),[Mode.TARGET, Mode.GOLD].includes(mode) ? 'Блоб' :
      mode===Mode.LIGHTNING ? 'Пирамида' : mode===Mode.MARK ? 'Цепочка' :
      mode===Mode.ICE ? 'По порядку' : mode===Mode.BUBBLE ? 'По цветам' : mode===Mode.VESSELS ? 'Сосуды' : 'Очки',
      goal(mode),...starLimits(mode),a.attempts,a.n,a.wins,a.rate,a.seconds,a.meanShots,a.first || null,
      a.attempts ? Number(a.first === 1) : null,a.triples,a.clean,a.cleanWins,a.cleanTriples,
      a.bestClean || null,a.line,a.moves,a.restarts]);
  }
  return '\uFEFF' + rows.map(row => row.map(v => typeof v === 'number' ?
    String(v).replace('.', ',') : v).join(';')).join('\r\n');
}
