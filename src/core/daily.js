import { Mode } from './modes.js';

export const dailyPrize = 15;
// Compare local calendar dates as whole days, including across DST changes.
export function calendarDay(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
}

const variants = [
  ['Лунный прыжок', .32, false, 0],
  ['Заражение', 1, true, 0],
  ['Смена ветра', 1, false, 9],
  ['Лунный вирус', .32, true, 0],
  ['Солнечный ветер', .4, false, 7],
  ['Шторм в джунглях', 1, true, 8],
  ['Тяжёлые блобы', 1.8, false, 0],
  ['Под давлением', 1.8, true, 0],
];

// Keep cosmetics, retries and campaign randomness out of both draws.
function picker(key) {
  let seed = Math.imul(key, 2654435761);
  return n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  };
}

export function challengeFor(day = calendarDay()) {
  // Shuffle each block of eight dates, using only compatible rule sets.
  const cycle = Math.floor(day / variants.length);
  const draw = picker(cycle);
  const order = variants.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const [name, gravity, infection, wind] = order[day - cycle * variants.length];
  const pick = picker(day);
  const mode = infection ? Mode.CURSE : Mode.ROW;
  const limit = infection ? 26 : 24;
  const target = infection ? 4500 : wind || gravity < 1 ? 6500 : 8000;
  const deck = [];
  while (deck.length < limit) {
    const bag = [16,16,16,16,32,32,32,32,64,64,64,64];
    while (bag.length && deck.length < limit) deck.push(bag.splice(pick(bag.length),1)[0]);
  }
  const rules = [];
  if (gravity !== 1) rules.push(gravity < 1 ? 'Низкая гравитация' : 'Высокая гравитация');
  if (wind) rules.push('Ветер меняется каждый ход');
  if (infection) rules.push('Заражение каждые 5 ходов');
  return {day, name, mode, gravity, wind, infection, carrier:pick(5), deck, limit, target, rules};
}

export function streakFor(history, day = calendarDay()) {
  const { lastDaily = 0, dailyStreak = 0, bestStreak = 0, dailyWins = 0 } = history;
  return { done: lastDaily === day, streak: lastDaily <= day && lastDaily >= day - 1 ? dailyStreak : 0,
    best: bestStreak, wins: dailyWins };
}
