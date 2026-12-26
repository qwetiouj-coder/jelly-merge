import { specialLevel } from './cloud.js';
import { Mode } from './modes.js';

// Each row is a group of nine consecutive levels in the chapter.
const ocean = [
  3000, 4000, 5000, 6000, 7000, 7500, 6500, 9000, 16000,
  7500, 9500, 7000, 9500, 10000, 8500, 15000, 8500, 14000,
  13500, 8500, 10500, 9500, 11000, 10000, 14000, 16000, 12500,
];
const jungle = [
  9500, 10500, 10000, 9000, 2048, 10500, 11000, 13500, 10000,
  11500, 11500, 11000, 10500, 9500, 11500, 10500, 12000, 10000,
  11000, 13000, 12000, 24000, 18000, 10000, 6500, 2048, 30000,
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
