import { products, isExtraSkin, isEffect, jewels, glitter } from './catalog.js';
import { saveNotice, saveWarning } from './save-status.js';
import { clouds, cloudFirst, lastLevel, kingdom, galaxy, winter, locationFor } from './cloud.js';
import { rating } from './stars.js';
import { jungleFirst, jungleLast, places } from './rules.js';
import { session } from './state.js';

// Only the preview HTML opts in. URL parameters cannot unlock the release.
export const testMap = document.documentElement.dataset.openLevels === 'all';
const storageKey = key => testMap ? 'jelly.preview.' + key : key;

// Keep the original keys readable by older versions. Mirror each successful
// write independently, including stock changes, so recovery cannot refund tools.
const validCount = x => Number.isSafeInteger(x) && x >= 0;
const limits = new Map([
  ['jelly.campaign.v1', places.length], ['jelly.jungle.completed', jungleLast - jungleFirst + 1],
  ['jelly.cloud.completed', clouds.length], ['jelly.space.completed', galaxy.levels.length],
  ['jelly.winter.completed', winter.levels.length], ['jmute', 1], ['jelly.jungle.1', 1],
]);
function validValue(key, value) {
  if (limits.has(key)) return validCount(value) && value <= limits.get(key);
  if (key.startsWith('jelly.best.')) return validCount(value);
  switch (key) {
    case 'jelly.shop.v1':
      return validCount(value?.spent) && Array.isArray(value.owned) && value.owned.every(id => typeof id === 'string');
    case 'jtools':
      if (Array.isArray(value)) return [2,3].includes(value.length) && value.every(validCount);
      return Array.isArray(value?.stock) && value.stock.length === 3 && value.stock.every(validCount) &&
        validCount(value.day) && validCount(value.claims) && validCount(value.gifts) && validCount(value.medals) &&
        (value.dailyGems === undefined || validCount(value.dailyGems)) &&
        (value.crystalDay === undefined || validCount(value.crystalDay));
    case 'jelly.tasks.v1':
      return value && ['day','merges','blob','combo','today'].every(k => validCount(value[k])) &&
        Array.isArray(value.wins) && value.wins.every(n => validCount(n) && n > 0 && n <= lastLevel);
    case 'jelly.throws.v1': return Array.isArray(value) && value.every(n => n === null || (validCount(n) && n > 0));
    case 'wins': return Array.isArray(value) && value.every(n => validCount(n) && n > 0 && n <= lastLevel);
    case 'jelly.runs.top5': return Array.isArray(value) && value.every(validCount);
    case 'jelly.guide.v1': return Array.isArray(value);
    case 'jelly.skin.cosmic': return typeof value === 'boolean';
    case 'jelly.options': return value && typeof value === 'object' && !Array.isArray(value);
    default: return value != null;
  }
}
function parse(key, raw) {
  if (raw === null) return;
  try {
    const value = JSON.parse(raw);
    if (validValue(key, value)) return value;
  } catch { /* Try the mirror. */ }
}
export function readValue(key, fallback, legacy = false) {
  const name = storageKey(key);
  try {
    const raw = localStorage.getItem(name);
    const copy = localStorage.getItem(name + '.backup');
    const primary = parse(key, raw);
    if (primary !== undefined) {
      // Also protect existing installations on the first read after updating.
      if (copy !== raw) {
        try { localStorage.setItem(name + '.backup', raw); } catch { saveWarning(); }
      }
      return primary;
    }
    const recovered = parse(key, copy);
    if (recovered !== undefined) {
      saveNotice('Прогресс восстановлен из резервной копии.');
      try { localStorage.setItem(name, copy); } catch { saveWarning(); }
      return recovered;
    }
    if (raw !== null || copy !== null) saveNotice('Часть сохранённых данных повреждена.');
    if (testMap && legacy) return parse(key, localStorage.getItem(key)) ?? fallback;
  } catch { saveWarning(); }
  return fallback;
}
function saveValue(key, value) {
  const name = storageKey(key);
  try {
    const raw = JSON.stringify(value);
    localStorage.setItem(name, raw);
    try { localStorage.setItem(name + '.backup', raw); } catch { saveWarning(); }
    return true;
  } catch { saveWarning(); return false; }
}
const settings = readValue('jelly.options', {});
const volume = n => Number.isInteger(n) && n >= 0 && n <= 100 ? n : 100;
export const options = {
  ...(isExtraSkin(settings.skin) && {skin: settings.skin}),
  effectIds: Array.isArray(settings.effectIds) ? settings.effectIds : settings.effect ? [settings.effect] : [],
  faces: settings?.faces === true,
  cosmic: settings?.cosmic === true,
  candy: settings?.candy === true,
  music: volume(settings?.music), effects: volume(settings?.effects),
  musicLast: volume(settings?.musicLast) || 100, effectsLast: volume(settings?.effectsLast) || 100,
  vibration: settings?.vibration !== false,
  lessEffects: settings?.lessEffects === true,
  quality: [1, 2, 3].includes(settings?.quality) ? settings.quality : 3,
};
export const saveOptions = () => saveValue('jelly.options', options);

// One live preference for all canvas renderers. Respect OS accessibility
// changes even when they happen in the middle of a run.
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = {
  get matches() { return options.lessEffects || systemMotion.matches; },
};
export function syncMotion() {
  document.documentElement.dataset.motion = reduced.matches ? 'reduced' : 'full';
}
syncMotion();
systemMotion.addEventListener?.('change', syncMotion);

const inventory = readValue('jtools', null, true);
const savedTools = inventory?.stock ?? inventory;
const receipts = inventory?.stock ? inventory : { day:0, claims:0, gifts:0, medals:0 };
export function rewardHistory() {
  const {day,claims,gifts,medals} = receipts;
  return {day, claims, gifts, medals, dailyGems: receipts.dailyGems ?? 0, crystalDay: receipts.crystalDay ?? 0};
}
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
export const recordKey = () => session.blitz ? 'blitz' : session.mode;
let cosmicEarned = readValue('jelly.skin.cosmic', false) === true;
export const cosmicUnlocked = () => cosmicEarned;
export const candyUnlocked = () => player.winterCompleted === winter.levels.length;
// A purchase is a single write. Reconstruct the campaign portion from the
// existing best results, so an upgrade credits old levels without a migration.
const shopKey = 'jelly.shop.v1';
let orders = readValue(shopKey, {owned: [], spent: 0});
const levelGems = count => count > 0 ? 10 + (count - 1) * 5 : 0;
export function diamonds() {
  let earned = receipts.dailyGems ?? 0;
  for (let mode = 1; mode <= lastLevel; mode++) earned += levelGems(stars(mode));
  return Math.max(0, earned - orders.spent);
}
export function owns(id) {
  if (id === jewels.id || id === glitter.id) return !!receipts.crystalDay;
  return orders.owned.includes(id);
}
export function purchase(id) {
  const product = products.find(item => item.id === id);
  orders = readValue(shopKey, orders);
  if (!product || owns(id) || diamonds() < product.price) return false;
  const next = {spent: orders.spent + product.price, owned: [...orders.owned, id]};
  if (!saveValue(shopKey, next)) return false;
  orders = next;
  return true;
}
export function selectedEffects() {
  const ids = options.effectIds.filter(id => id === 'standard' || (isEffect(id) && owns(id)));
  return ids.length ? [...new Set(ids)] : ['standard'];
}
export function equip(id) {
  if (isEffect(id) || id === 'standard') {
    if (id !== 'standard' && !owns(id)) return false;
    const ids = selectedEffects();
    // The automatic default gives way to the first pack. It can be added back explicitly.
    if (ids.includes(id)) options.effectIds = ids.filter(key => key !== id);
    else if (ids[0] === 'standard' && !options.effectIds.includes('standard')) options.effectIds = [id];
    else options.effectIds = [...ids,id];
  } else {
    if (!(id === 'classic' || (id === 'candy' && candyUnlocked()) ||
        (id === 'live' && skinUnlocked()) || (id === 'cosmic' && cosmicUnlocked()) ||
        (isExtraSkin(id) && owns(id)))) return false;
    options.faces = id === 'live';
    options.cosmic = id === 'cosmic';
    options.candy = id === 'candy';
    if (isExtraSkin(id)) options.skin = id;
    else delete options.skin;
  }
  saveOptions();
  return true;
}
export function selectedSkin() {
  if (owns(options.skin)) return options.skin;
  if (options.candy && candyUnlocked()) return 'candy';
  if (options.faces && skinUnlocked()) return 'live';
  return options.cosmic && cosmicUnlocked() ? 'cosmic' : 'classic';
}
export function unlockCosmic() {
  if (cosmicUnlocked()) return false;
  cosmicEarned = true;
  saveValue('jelly.skin.cosmic', true);
  return true;
}
const progressKey = 'jelly.campaign.v1';
const savedLevels = readValue(progressKey, 0, true);
const jungleKey = 'jelly.jungle.completed';
const savedJungle = readValue(jungleKey, 0, true);
const firstWon = readValue('jelly.jungle.1', 0, true) === 1;
const cloudKey = 'jelly.cloud.completed';
const savedCloud = readValue(cloudKey, 0);
const spaceKey = 'jelly.space.completed';
const savedSpace = readValue(spaceKey, 0);
const winterKey = 'jelly.winter.completed';
const savedWinter = readValue(winterKey, 0);
const player = {
  winterCompleted: validCount(savedWinter) && savedWinter <= winter.levels.length ? savedWinter : 0,
  spaceCompleted: validCount(savedSpace) && savedSpace <= galaxy.levels.length ? savedSpace : 0,
  cloudCompleted: validCount(savedCloud) && savedCloud <= clouds.length ? savedCloud : 0,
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
  const score = session.score, mode = recordKey();
  if (score > bestFor(mode)) {
    scores.set(mode, score);
    saveValue(scoreKey(mode), score);
  }
}
let inventoryRevision = 0;
export const stockChanges = () => inventoryRevision;
function saveStock() {
  inventoryRevision++;
  saveValue('jtools', receipts.stock ? {...rewardHistory(),stock:player.stock} : player.stock);
}

// The receipt and the awarded tools must land in the same localStorage write.
export function collectReward(history, amounts) {
  const stock = player.stock.map((n,i)=>n+amounts[i]);
  if (!saveValue('jtools', {...history,stock})) return false;
  Object.assign(receipts,history,{stock});
  player.stock=stock;
  inventoryRevision++;
  return true;
}
export const tools = [
  { level: 5, name: 'нож', icon: 'knife' },
  { level: 7, name: 'молот', icon: 'hammer' },
  { level: 10, name: 'магнит', icon: 'magnet' },
];
export function toolCount() {
  if (session.blitz) return 0;
  const level = session.mode || player.completed + 1;
  return tools.filter(tool => tool.level <= level).length;
}
function grantTool() {
  const count = toolCount();
  if (!count) return null;
  const stock = player.stock.slice(0, count);
  const least = Math.min(...stock);
  const choices = stock.map((_, i) => i).filter(i => stock[i] === least);
  const i = choices[Math.floor(Math.random() * choices.length)];
  player.stock[i]++;
  saveStock();
  return tools[i];
}

// The preview allows arbitrary wins. Keep them separate from sequential unlocks.
const previews = testMap ? readValue('wins', []) : [];
const extraWins = new Set(Array.isArray(previews)
  ? previews.filter(n => Number.isInteger(n) && n >= 1 && n <= lastLevel) : []);
export function cleared(n) {
  const region = locationFor(n);
  if (region) return extraWins.has(n) || n < region.first + player[region.progress];
  return extraWins.has(n) || (n < jungleFirst
    ? n <= player.completed : n < jungleFirst + player.jungleCompleted);
}
export function chapterCount(first) {
  const region = locationFor(first);
  if (region) return region.levels.reduce((n, _, i) => n + Number(cleared(first + i)), 0);
  if (!testMap) return first === 1 ? player.completed : player.jungleCompleted;
  return places.reduce((sum, _, i) => sum + Number(cleared(first + i)), 0);
}

function syncPreviewProgress() {
  while (player.completed < places.length && cleared(player.completed + 1)) player.completed++;
  while (jungleFirst + player.jungleCompleted <= jungleLast && cleared(jungleFirst + player.jungleCompleted))
    player.jungleCompleted++;
  for (const { first, levels, progress } of [kingdom, galaxy, winter]) {
    while (player[progress] < levels.length && cleared(first + player[progress])) player[progress]++;
  }
}
if (testMap) syncPreviewProgress();

function completeLevel(n) {
  if (!Number.isInteger(n) || n < 1 || n > lastLevel || cleared(n)) return;
  const region = locationFor(n);
  if (!testMap && region && (!regionOpen(region) || n !== region.first + player[region.progress])) return;
  if (testMap) {
    extraWins.add(n);
    saveValue('wins', [...extraWins]);
    syncPreviewProgress();
    return;
  }
  if (region) {
    player[region.progress]++;
    saveValue(region === winter ? winterKey : region === galaxy ? spaceKey : cloudKey, player[region.progress]);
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


// Legacy victories have no throw count. Give credit for the win only.
const savedRuns = readValue('jelly.throws.v1', [], true);
const throws = Array.from({ length: lastLevel }, (_, i) => {
  const n = Array.isArray(savedRuns) && savedRuns[i];
  return cleared(i + 1) && validCount(n) && n > 0 ? n : null;
});
export const bestThrows = mode => throws[mode - 1];
export function stars(mode) {
  return bestThrows(mode) ? rating(mode, bestThrows(mode)) : Number(cleared(mode));
}
export function chapterStars(first) {
  return (locationFor(first)?.levels ?? places).reduce((sum, _, i) => sum + stars(first + i), 0);
}
export const gateStars = () => chapterStars(1) + chapterStars(jungleFirst);
export const availableStars = region => gateStars() + (region === galaxy ? chapterStars(cloudFirst) : 0);
export const regionOpen = region => testMap || availableStars(region) >= region.gate;
export const skinUnlocked = () => player.cloudCompleted === clouds.length;
export function campaignStats() {
  let levels = 0, perfect = 0, score = 0, next = 0;
  for (let i = 1; i <= lastLevel; i++) {
    if (!cleared(i)) continue;
    levels++;
    score += bestFor(i);
    if (stars(i) === 3) perfect++;
    else if (!next) next = i;
  }
  return { levels, perfect, score, next, total: availableStars(galaxy) + chapterStars(galaxy.first) + chapterStars(winter.first) };
}
export function saveVictory() {
  const { mode, shots, ultra } = session;
  const region = locationFor(mode);
  if (!testMap && region && (!regionOpen(region) || mode > region.first + player[region.progress])) return;
  const gated = !regionOpen(kingdom), galaxyLocked = !regionOpen(galaxy);
  const first = region?.first ?? (mode < jungleFirst ? 1 : jungleFirst);
  const before = chapterStars(first);
  const oldStars = stars(mode);
  const firstWin = !cleared(mode);
  if (firstWin) {
    ultra.firstWin = true;
    const gift = grantTool();
    if (gift) ultra.gifts = { [gift.icon]: 1 };
    if (mode !== jungleLast && mode !== region?.last && !cleared(mode + 1)) ultra.next = mode + 1;
  }
  completeLevel(mode);
  if (firstWin && region && player[region.progress] === region.levels.length &&
      (region !== galaxy || unlockCosmic())) {
    ultra.skinUnlocked = region.skin;
    if (!options.skin) equip(region === winter ? 'candy' : region === kingdom ? 'live' : 'cosmic');
  }
  if (!cleared(mode)) return;
  if (shots && (!bestThrows(mode) || bestThrows(mode) > shots)) {
    throws[mode - 1] = shots;
    saveValue('jelly.throws.v1', throws);
  }
  session.rating = shots ? rating(mode, shots) : 1;
  ultra.diamonds = levelGems(stars(mode)) - levelGems(oldStars);
  if (gated && regionOpen(kingdom)) ultra.cloudUnlocked = true;
  if (galaxyLocked && regionOpen(galaxy)) ultra.spaceUnlocked = true;
  const max = region ? region.levels.length * 3 : 81;
  if (before < max && chapterStars(first) === max) {
    player.stock = player.stock.map(n => n + 1);
    saveStock();
    ultra.gifts ??= {};
    for (const {icon} of tools) ultra.gifts[icon] = (ultra.gifts[icon] || 0) + 1;
  }
}

// A platform adapter can read the best score later, without submitting test scores.
export function leaderboardEntry() {
  const score = bestFor(0);
  return testMap || !score ? null : { board: 'endless', score };
}

// A second open tab can collect a gift while this one is in the game.
globalThis.addEventListener?.('storage', event=>{
  if (event.key === storageKey(shopKey)) orders = readValue(shopKey, orders);
  if (event.key!==storageKey('jtools')) return;
  const updated=readValue('jtools',null);
  if (!updated?.stock) return;
  Object.assign(receipts,updated);
  player.stock=updated.stock;
  inventoryRevision++;
});
