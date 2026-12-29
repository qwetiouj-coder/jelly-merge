import { specialLevel } from './cloud.js';
import { Mode } from './modes.js';

// Each row is a group of nine consecutive levels in the chapter.
const ocean = [
  6500, 7500, 8500, 9500, 10500, 11000, 10000, 12500, 19500,
  11000, 13000, 10500, 13000, 13500, 12000, 21000, 12000, 17500,
  17000, 12000, 14000, 13000, 14500, 13500, 17500, 19500, 16000,
];
const jungle = [
  13000, 14000, 13500, 12500, 2048, 14000, 14500, 17000, 13500,
  15000, 15000, 14500, 14000, 13000, 15000, 14000, 15500, 13500,
  14500, 16500, 15500, 27500, 21500, 13500, 6200, 2048, 33500,
];
export function goal(mode) {
  if (specialLevel(mode)) return specialLevel(mode).goal;
  return mode >= Mode.JUNGLE ? jungle[mode - Mode.JUNGLE] : ocean[mode - 1];
}

export const ONES_BONUS = 140;
export const COMBO_WINDOW = 1.6;
export const maxCombo = mode => mode === Mode.ENDLESS ? 12 : 8;

// A cascade keeps its earned multiplier. Beyond ×6 a first-contact match
// advances two steps. The time window stays the same for every merge.
export function nextCombo(run, elapsed, precise) {
  if (elapsed >= COMBO_WINDOW) return 1;
  const high = run.mode === Mode.ENDLESS && !run.blitz && run.combo >= 6;
  const gain = high ? (precise ? 2 : 0) : 1;
  return Math.min(maxCombo(run.mode), run.combo + gain);
}

// Draw without replacement. The preview always commits to the next value.
// Main and secondary launchers keep independent bags.
const starter = [2, 2, 4, 4, 8, 8, 16, 16, 32, 32];
const standard = [2, 2, 2, 4, 4, 4, 8, 8, 8, 16, 16, 32];
// Separate short cycles for volatile mechanics. Already queued draws survive a resume.
const lesson = [4, 8, 16, 32, 32, 64];
const collector = [16, 32, 32, 64, 64, 128];
const monkey = [16, 16, 32, 32, 64, 128];
const bridge = [4, 8, 8, 16, 16, 32];
const rescue = [2, 2, 4, 4, 8, 8, 8, 16, 16, 16, 32, 32];
const gold = [2, 4, 8, 8, 16, 16, 32, 32, 32, 32];
// One 32 per full bag, before and after the 50k milestone.
const endless = [2,2, 4,4,4, 8,8,8, 16,16, 32];
const lateEndless = [2,2,2,2, 4,4,4,4,4, 8,8,8,8,8, 16,16,16,16,16, 32];

// Indexed by log2(value) - 7, capped at 32768.
const radiusScale = [1, 1.03, 1.05, 1.08, 1.12, 1.16, 1.20, 1.25, 1.30];
const coreScale = [.50, .55, .60, .65, .70, .75, .80, .85, .85];
const tier = v => Math.min(8, Math.floor(Math.log2(v)) - 7);
export const endlessRadius = v => v < 128 ? 1 : radiusScale[tier(v)];
export const endlessCore = v => v < 128 ? .44 : coreScale[tier(v)];

// Increment after each completed milestone, in thousands of eligible points.
const gaps = [10, 15, 25, 40, 60, 90, 130, 180, 250, 350, 500];
export function advanceMilestone(run) {
  const gap = gaps[++run.clearIndex];
  run.clearStep = (gap ?? Math.round(run.clearStep * 1.4 / 1000)) * 1000;
  run.nextClear += run.clearStep;
}

function distribution(mode, score) {
  if (mode === Mode.TUTORIAL) return lesson;
  if (mode === Mode.COLLECTOR) return collector;
  if (mode === Mode.MONKEY) return monkey;
  if (mode === Mode.MARK || mode === Mode.SWAP || mode === Mode.PIPES ||
      mode === Mode.GEARS || mode === Mode.HUNGRY || mode === Mode.MYSTERY) return rescue;
  if (mode === Mode.GOLD) return gold;
  if (mode === Mode.ENDLESS) return score >= 50000 ? lateEndless : endless;
  return mode <= Mode.ROW ? starter : standard;
}

// Estimate an open shot by probing the top of the pile at several offsets.
// This is a snapshot for the NEXT preview, not a guarantee about moving bodies.
function exposed(target, items, left, right) {
  const r = target.r;
  for (const offset of [0, -.85, .85, -1.4, 1.4]) {
    const x = target.x + offset*r;
    if (x < left+r || x > right-r) continue;
    const y = target.y - Math.sqrt(4-offset*offset)*r;
    let blocked = false;
    for (const item of items) {
      if (item === target || item.y - item.r - r >= y) continue;
      const dx = item.x-x, dy = Math.max(0,item.y-y);
      if (dx*dx + dy*dy < (r+item.r)**2) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return true;
  }
  return false;
}

function category(value, items, left, right) {
  let present = false;
  for (const j of items) {
    if (j.gray || j.ice || j.cursed || j.gift || j.rain || j.asleep || (j.v!==value && !j.wild)) continue;
    present = true;
    if (exposed(j,items,left,right)) return 0;
  }
  return present ? 1 : 2;
}

// Separate matching values so the player can leave a lane open for a return.
// Every prefix fits even the smallest eligible bag. Only its order changes.
const patterns = [
  [2, 4, 8, 4, 2, 16],
  [4, 8, 16, 4, 8, 2],
  [8, 2, 4, 8, 16, 2],
  [2, 8, 4, 16, 8, 4],
  [4, 2, 16, 8, 2, 4],
  [8, 4, 2, 16, 4, 8],
];
const patternedPools = new Set([starter, standard, rescue, endless, lateEndless]);
const exceptions = new Set([Mode.RAINBOW, Mode.MYSTERY, Mode.PRESENTS, Mode.BRIDGE]);

function planPattern(s, bag, pool) {
  if (bag !== s.bag || s.blitz || !patternedPools.has(pool) || exceptions.has(s.mode) ||
      !(s.shots >= 10) || (s.mode && s.mode < Mode.FAN)) return;
  if (s.plainBags > 0) {
    s.plainBags--;
    return;
  }
  const choices = patterns.filter(p => p !== patterns[s.lastPattern] && p[0] !== s.current?.v);
  const pattern = choices[Math.floor(Math.random() * choices.length)];
  for (const value of pattern) bag.splice(bag.indexOf(value), 1);
  bag.unshift(...pattern);
  s.patternLeft = pattern.length;
  s.lastPattern = patterns.indexOf(pattern);
  s.plainBags = 1 + Math.floor(Math.random() * 2);
}

export function drawValue(s, bag = s.bag, edge = 6) {
  const pool = s.mode === Mode.BRIDGE && s.engine.bridge ? bridge : distribution(s.mode,s.score);
  if (!bag.length) {
    bag.push(...pool);
    planPattern(s, bag, pool);
  }
  if (bag === s.bag && s.patternLeft > 0) {
    s.patternLeft--;
    s.difficultDraws = 0;
    return bag.shift();
  }
  const take = list => list[Math.floor(Math.random()*list.length)];
  // Leave the tutorial, bespoke sequences and wildcard previews alone.
  if (!s.items?.length || s.blitz || s.wildNext || pool === lesson || pool === collector ||
      pool === monkey || pool === bridge || pool === gold || s.mode === Mode.MYSTERY) {
    return bag.splice(Math.floor(Math.random()*bag.length),1)[0];
  }
  const secondary = bag === s.secondaryBag;
  const split = s.mode === Mode.DIVIDER;
  const left = split && secondary ? 185 : edge;
  const right = split && !secondary ? 175 : 360-edge;
  const items = s.items.filter(j=>!j.gone && (!split || j.side === (secondary ? 1 : -1)));
  const groups = [[],[],[]];
  const seen = new Map();
  for (const v of bag) {
    if (!seen.has(v)) seen.set(v,category(v,items,left,right));
    groups[seen.get(v)].push(v);
  }
  const key = secondary ? 'secondaryDifficultDraws' : 'difficultDraws';
  const streak = s[key] || 0;
  // 40 / 40 / 20, renormalized over nonempty buckets. Never modify a
  // committed preview. After two hard draws favour a visible pair.
  const weights = groups.map((g,i)=>g.length ? [2,2,1][i] : 0);
  const roll = Math.random()*(weights[0]+weights[1]+weights[2]);
  const kind = groups[0].length && streak >= 2 ? 0 :
    roll < weights[0] ? 0 : roll < weights[0]+weights[1] ? 1 : 2;
  s[key] = kind === 0 ? 0 : Math.min(2,streak+1);
  return bag.splice(bag.indexOf(take(groups[kind])),1)[0];
}
