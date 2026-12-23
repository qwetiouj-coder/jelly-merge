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
    Array.isArray(savedTools) && [2, 3].includes(savedTools.length) && savedTools.every(validCount)
      ? [savedTools[0], savedTools[1], savedTools[2] ?? 3]
      : [3, 3, 3],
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
  const i = Math.floor(Math.random() * count);
  player.stock[i]++;
  saveStock();
  return '+1 ' + tools[i].name;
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
