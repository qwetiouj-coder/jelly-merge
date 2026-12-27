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
const endless = [...starter, 8];
const endless50 = [...endless, 64];
const endless100 = [...endless50, 128];
function distribution(mode, score) {
  if (mode === Mode.TUTORIAL) return lesson;
  if (mode === Mode.COLLECTOR) return collector;
  if (mode === Mode.MONKEY) return monkey;
  if (mode === Mode.MARK || mode === Mode.SWAP || mode === Mode.PIPES ||
      mode === Mode.GEARS || mode === Mode.HUNGRY || mode === Mode.MYSTERY) return rescue;
  if (mode === Mode.GOLD) return gold;
  if (mode === Mode.ENDLESS) {
    if (score >= 100000) return endless100;
    if (score >= 50000) return endless50;
    return endless;
  }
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

export function drawValue(s, bag = s.bag, edge = 6) {
  const pool = s.mode === Mode.BRIDGE && s.engine.bridge ? bridge : distribution(s.mode,s.score);
  if (!bag.length) bag.push(...pool);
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
