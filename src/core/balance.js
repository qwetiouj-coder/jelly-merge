import { specialLevel } from './cloud.js';
import { Mode } from './modes.js';

// Each row is a group of nine consecutive levels in the chapter.
const ocean = [
  6500, 7500, 8500, 9500, 10500, 11000, 10000, 12500, 19500,
  11000, 13000, 10500, 13000, 13500, 12000, 18500, 12000, 17500,
  17000, 12000, 14000, 13000, 14500, 13500, 17500, 19500, 16000,
];
const jungle = [
  13000, 14000, 13500, 12500, 2048, 14000, 14500, 17000, 13500,
  15000, 15000, 14500, 14000, 13000, 15000, 14000, 15500, 13500,
  14500, 16500, 15500, 27500, 21500, 13500, 10000, 2048, 33500,
];
export function goal(mode) {
  if (specialLevel(mode)) return specialLevel(mode).goal;
  return mode >= Mode.JUNGLE ? jungle[mode - Mode.JUNGLE] : ocean[mode - 1];
}

export const ONES_BONUS = 140;
export const COMBO_WINDOW = 1.6;
export const maxCombo = mode => mode === Mode.ENDLESS ? 12 : 8;

// Draw without replacement. The preview always commits to the next value.
// Main and secondary launchers keep independent bags.
const starter = [2, 2, 4, 4, 8, 8, 16, 16, 32, 32];
const standard = [2, 2, 2, 4, 4, 4, 8, 8, 8, 16, 16, 32];
const gold = [2, 4, 8, 8, 16, 16, 32, 32, 32, 32];
const endless = [...starter, 8];
const endless50 = [...endless, 64];
const endless100 = [...endless50, 128];
function distribution(mode, score) {
  if (mode === Mode.GOLD) return gold;
  if (mode === Mode.ENDLESS) {
    if (score >= 100000) return endless100;
    if (score >= 50000) return endless50;
    return endless;
  }
  return mode <= Mode.ROW ? starter : standard;
}

export function drawValue(s, bag = s.bag) {
  if (!bag.length) bag.push(...distribution(s.mode, s.score));
  const index = Math.floor(Math.random() * bag.length);
  return bag.splice(index, 1)[0];
}
