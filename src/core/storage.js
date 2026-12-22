import { jungleFirst, jungleLast, places } from './rules.js';
import { session } from './state.js';

function readValue(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function saveValue(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage may be disabled. Keep playing in memory. */
  }
}
const validCount = (x) => Number.isSafeInteger(x) && x >= 0;
const savedTools = readValue('jtools', null);
const savedRecord = readValue('jbest', 0);
const progressKey = 'jelly.campaign.v1';
const savedLevels = readValue(progressKey, 0);
const jungleKey = 'jelly.jungle.completed';
const savedJungle = readValue(jungleKey, 0);
const firstWon = readValue('jelly.jungle.1', 0) === 1;
const player = {
  muted: readValue('jmute', 0) === 1,
  best: validCount(savedRecord) ? savedRecord : 0,
  stock:
    Array.isArray(savedTools) && savedTools.length === 2 && savedTools.every(validCount)
      ? savedTools
      : [3, 3],
  completed: validCount(savedLevels) && savedLevels <= places.length ? savedLevels : 0,
  jungleCompleted: validCount(savedJungle) && savedJungle > 0 && savedJungle <= jungleLast - jungleFirst + 1
    ? savedJungle : Number(firstWon),
};
function addScore(points) {
  session.score += points;
  if (session.score > player.best) {
    session.recorded = true;
    player.best = session.score;
    saveValue('jbest', player.best);
  }
}
function saveStock() {
  saveValue('jtools', player.stock);
}
function grantTool() {
  const i = Math.random() < 0.5 ? 0 : 1;
  player.stock[i]++;
  saveStock();
  return '+1 ' + ['нож', 'молот'][i];
}

function completeLevel(n) {
  if (n >= jungleFirst && n <= jungleLast && n === jungleFirst + player.jungleCompleted) {
    player.jungleCompleted++;
    saveValue(jungleKey, player.jungleCompleted);
    if (n === jungleFirst) saveValue('jelly.jungle.1', 1);
  } else if (n === player.completed + 1 && n <= places.length) {
    player.completed = n;
    saveValue(progressKey, n);
  }
}

export { addScore, completeLevel, grantTool, player, saveStock, saveValue };
