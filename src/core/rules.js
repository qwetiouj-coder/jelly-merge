import { towerSize } from './jungle-puzzles.js';
import { originalGoals } from './puzzles.js';
import { specialLevel } from './cloud.js';
import { goal, endlessRadius } from './balance.js';
import { Mode, SPLIT_DELAY } from './modes.js';
import { screen, session } from './state.js';
import { FLOOR, L, W } from './viewport.js';

const ledges = [
  [L, 345, 76, 23],
  [W - L - 76, 464, 76, 23],
];
const places = [
  [152, 265],
  [206, 265],
  [206, 317],
  [206, 369],
  [152, 369],
  [98, 369],
  [44, 369],
  [44, 317],
  [44, 265],
  [44, 213],
  [44, 161],
  [98, 161],
  [152, 161],
  [206, 161],
  [260, 161],
  [314, 161],
  [314, 213],
  [314, 265],
  [314, 317],
  [314, 369],
  [314, 421],
  [314, 473],
  [260, 473],
  [206, 473],
  [152, 473],
  [98, 473],
  [44, 473],
].map(([x, y]) => [x, 174 + ((y - 161) * 50) / 52]);
function progressValue() {
  if (session.vessels) return session.vessels.filter(t=>t!==null).length;
  const { mode, bestBlob, score } = session;
  return mode === Mode.TARGET || mode === Mode.GOLD ? bestBlob : score;
}
function goalReached() {
  if (session.puzzle?.kind==='chain') return session.puzzle.cells.length===0;
  if (session.daily) return session.score - (session.ultra?.points || 0) >= session.daily.target;
  return session.mode !== Mode.ENDLESS && progressValue() >= activeGoal();
}
// Interrupted games from before the board update keep their original goals.
export function activeGoal() {
  if (session.puzzle?.kind==='tower') return towerSize(session.puzzle.cells);
  if (session.legacyFan) return 13500;
  return (!session.puzzle && !session.vessels && originalGoals[session.mode]) || goal(session.mode);
}

const stages = [
  { from: 0, value: null },
  { from: 2000, value: 2, name: 'двойки' },
  { from: 4000, value: 4, name: 'четвёрки' },
  { from: 8000, value: 8, name: 'восьмёрки' },
];
function onesStage() {
  return stages.findLast((stage) => session.score >= stage.from);
}
function nextOnesStage() {
  return stages.find((stage) => session.score < stage.from);
}

const formatPoints = (n) => String(n).replace(/(\d)(\d{3})$/, '$1 $2');
const targetText = (n) => formatPoints(goal(n));
const jungleFirst = Mode.JUNGLE;
const jungleLast = Mode.CURSE;
const inJungle = () => !screen.page && session.mode >= jungleFirst && session.mode <= jungleLast;

const fanLevel = () => session.mode === Mode.FAN || session.legacyFan;
// Old physical runs can still be resumed until the next restart.
export const pulseLevel = () => (session.mode === Mode.PULSE && !session.legacyFan) ||
  (session.mode === Mode.VESSELS && !session.vessels);
const movingLevel = () =>
  pulseLevel() || [Mode.CROSS, Mode.BUBBLE, Mode.MOVING_LEDGES, Mode.GEARS].includes(session.mode);
const insetAt = (s) => (pulseLevel() ? 27 * (1 - Math.cos(s * 0.66)) : 0);
function platforms(s) {
  const x = ((W - 2 * L - 76) / 2) * (1 - Math.cos(s * 0.62));
  return [
    [L + x, 345, 76, 23],
    [W - L - 76 - x, 464, 76, 23],
  ];
}

function floorY() {
  if (session.winter) return FLOOR - session.winter.snow;
  return session.mode === Mode.TRAMPOLINE ? 644 : fanLevel() ? 625 : FLOOR;
}

function ground(x) {
  return session.mode === Mode.SLOPE ? FLOOR - 0.31 * (W - L - x) : floorY();
}

function gravityFor(n) {
  const d = Math.floor(n / 5) % 3;
  return { x: [0, -1, 1][d], y: d ? 0 : 1 };
}
function switchGravity(world, n) {
  Object.assign(world.gravity, gravityFor(n));
}

const sizes = {
  [Mode.ROW]: 0.565,
  [Mode.DIVIDER]: 0.69,
  [Mode.TOWER]: 0.625,
  [Mode.HOURGLASS]: 0.78,
  [Mode.TARGET]: 0.66,
  [Mode.BUTTON]: 0.77,
  [Mode.BOWL]: 0.83,
  [Mode.LIGHTNING]: 0.87,
  [Mode.DROUGHT]: 0.76,
  [Mode.MONKEY]: 0.78,
  [Mode.GEARS]: 0.79,
  [Mode.COLLECTOR]: 0.8,
  [Mode.GOLD]: 0.72,
  [Mode.CURSE]: 0.76,
  [Mode.MARK]: 0.84,
  [Mode.RESIN]: 0.87,
  [Mode.SPROUT]: 0.88,
  [Mode.RUINS]: 0.85,
  [Mode.PYRAMID]: 0.85,
  [Mode.BRIDGE]: 0.76,
};
// Reduce spare space only where moving mechanisms redistribute the pile.
const mixing = new Set([Mode.FAN, Mode.CROSS, Mode.TRAMPOLINE, Mode.GRAVITY,
  Mode.BUBBLE, Mode.GEYSER, Mode.QUAKE, Mode.GEARS,
  Mode.GRUMPY, Mode.BLACK_HOLE, Mode.BLIZZARD, Mode.CHRISTMAS]);
function radiusFor(v) {
  const base = 15 + 6.6 * Math.log2(v);
  if (screen.page) return base;
  if (session.daily) return base * .76;
  if (session.vessels) return base * .46;
  if (session.mode === Mode.ENDLESS) {
    // Preserve the saved zoom of pre-update games. Leave wall clearance at high tiers.
    return session.blitz ? base : Math.min(155, base * session.fieldScale * endlessRadius(v));
  }
  const scale = specialLevel(session.mode) ? .82 : sizes[session.mode] ?? 1;
  return base * scale * (mixing.has(session.mode) || session.legacyFan ? 1.07 : 1);
}

function randomShape() {
  if (session.daily) return 'circle';
  if (session.winter) return Math.random() < .28 ? 'cane' : 'circle';
  if (inJungle()) return Math.random() < 0.5 ? 'circle' : 'square';
  if (!session.mixedShapes || session.mode) return 'circle';
  const u = Math.random();
  return u < 0.03 ? 'star' : u < 0.21 ? 'triangle' : u < 0.41 ? 'square' : 'circle';
}

function canMerge(a, b) {
  if (!a || !b || a === b || a.gone || b.gone || a.age <= 1 || b.age <= 1) return false;
  if (a.gift || b.gift || a.asleep || b.asleep || a.cursed || b.cursed) return false;
  if (a.rain || b.rain) return !!(a.rain && b.rain);
  if (a.ice || b.ice || a.gray || b.gray || Math.max(a.v, b.v) >= 16384) return false;
  if (session.mode === Mode.DIVIDER && a.side !== b.side) return false;
  if (a.splitFrom && a.splitFrom === b.splitFrom && Math.min(a.age, b.age) < SPLIT_DELAY) return false;
  return a.v === b.v || a.wild || b.wild;
}
function launchBound(j) {
  if (session.winter?.ice) return 180 - Math.min(171-L,211)*Math.sin(25*Math.PI/32)+j.r+5;
  // The mystery sprite has a fixed display radius, but its collider can be larger.
  return L + (session.mode === Mode.BOWL ? (177 - L) * (1 - Math.sin(25 * Math.PI / 32)) + 4 : 0) + insetAt(session.elapsed) + Math.max(j.r, radiusFor(j.v)) + 3;
}

export {
  canMerge,
  fanLevel,
  floorY,
  formatPoints,
  goal,
  goalReached,
  progressValue,
  ground,
  inJungle,
  insetAt,
  jungleFirst,
  jungleLast,
  launchBound,
  ledges,
  movingLevel,
  nextOnesStage,
  onesStage,
  places,
  platforms,
  radiusFor,
  randomShape,
  switchGravity,
  targetText,
};

