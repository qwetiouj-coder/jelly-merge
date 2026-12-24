import { jungleFirst, jungleLast, places } from './rules.js';
import { session } from './state.js';

// Only the preview HTML opts in. URL parameters cannot unlock the release.
export const testMap = document.documentElement.dataset.openLevels === 'all';
const storageKey = key => testMap ? 'jelly.preview.' + key : key;

function readValue(key, fallback, legacy = false) {
  try {
    const raw = localStorage.getItem(storageKey(key));
    // Carry existing progress forward on Pages, never write back into release saves.
    return JSON.parse(raw ?? (testMap && legacy ? localStorage.getItem(key) : null)) ?? fallback;
  } catch {
    return fallback;
  }
}
function saveValue(key, value) {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(value));
  } catch {
    /* Storage may be disabled. Keep playing in memory. */
  }
}
const validCount = (x) => Number.isSafeInteger(x) && x >= 0;
const savedTools = readValue('jtools', null, true);
// jbest mixed all modes. Leave it intact as an archive instead of guessing its origin.
const scores = new Map();
const scoreKey = mode => 'jelly.best.' + mode;
export function bestFor(mode) {
  if (!scores.has(mode)) {
    const score = readValue(scoreKey(mode), 0);
    scores.set(mode, validCount(score) ? score : 0);
  }
  return scores.get(mode);
}
const progressKey = 'jelly.campaign.v1';
const savedLevels = readValue(progressKey, 0, true);
const jungleKey = 'jelly.jungle.completed';
const savedJungle = readValue(jungleKey, 0, true);
const firstWon = readValue('jelly.jungle.1', 0, true) === 1;
const player = {
  muted: readValue('jmute', 0, true) === 1,
  stock:
    Array.isArray(savedTools) && [2, 3].includes(savedTools.length) && savedTools.every(validCount)
      ? [savedTools[0], savedTools[1], savedTools[2] ?? 3]
      : [3, 3, 3],
  completed: validCount(savedLevels) && savedLevels <= places.length ? savedLevels : 0,
  jungleCompleted: validCount(savedJungle) && savedJungle > 0 && savedJungle <= jungleLast - jungleFirst + 1
    ? savedJungle : Number(firstWon),
};
function addScore(points) {
  session.score += points;
  const { mode, score } = session;
  if (score > bestFor(mode)) {
    scores.set(mode, score);
    saveValue(scoreKey(mode), score);
  }
}
function saveStock() {
  saveValue('jtools', player.stock);
}
export const tools = [
  { level: 5, name: 'нож', icon: 'knife' },
  { level: 7, name: 'молот', icon: 'hammer' },
  { level: 10, name: 'магнит', icon: 'magnet' },
];
export function toolCount() {
  const level = session.mode || player.completed + 1;
  return tools.filter(tool => tool.level <= level).length;
}
function grantTool() {
  const count = toolCount();
  if (!count) return '';
  const stock = player.stock.slice(0, count);
  const least = Math.min(...stock);
  const choices = stock.map((_, i) => i).filter(i => stock[i] === least);
  const i = choices[Math.floor(Math.random() * choices.length)];
  player.stock[i]++;
  saveStock();
  return '+1 ' + tools[i].name;
}

// The preview allows arbitrary wins. Keep them separate from sequential unlocks.
const previews = testMap ? readValue('wins', []) : [];
const extraWins = new Set(Array.isArray(previews)
  ? previews.filter(n => Number.isInteger(n) && n >= 1 && n <= jungleLast) : []);
export function cleared(n) {
  return extraWins.has(n) || (n < jungleFirst
    ? n <= player.completed : n < jungleFirst + player.jungleCompleted);
}
export function chapterCount(first) {
  if (!testMap) return first === 1 ? player.completed : player.jungleCompleted;
  return places.reduce((sum, _, i) => sum + Number(cleared(first + i)), 0);
}

function syncPreviewProgress() {
  while (player.completed < places.length && cleared(player.completed + 1)) player.completed++;
  while (jungleFirst + player.jungleCompleted <= jungleLast && cleared(jungleFirst + player.jungleCompleted))
    player.jungleCompleted++;
}
if (testMap) syncPreviewProgress();

function completeLevel(n) {
  if (!Number.isInteger(n) || n < 1 || n > jungleLast || cleared(n)) return;
  if (testMap) {
    extraWins.add(n);
    saveValue('wins', [...extraWins]);
    syncPreviewProgress();
    return;
  }
  if (player.completed === places.length && n === jungleFirst + player.jungleCompleted) {
    player.jungleCompleted++;
    saveValue(jungleKey, player.jungleCompleted);
    if (n === jungleFirst) saveValue('jelly.jungle.1', 1);
  } else if (n === player.completed + 1 && n <= places.length) {
    player.completed = n;
    saveValue(progressKey, n);
  }
}

export { addScore, completeLevel, grantTool, player, saveStock, saveValue };

