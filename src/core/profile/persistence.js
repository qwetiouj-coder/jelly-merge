import { saveNotice, saveWarning } from '../save-status.js';
import { lastLevel } from '../cloud.js';
import { chapters, chapterSize } from '../chapters.js';

// Keep the original keys readable by older versions. Mirror each successful
// write independently, including stock changes, so recovery cannot refund tools.
const validCount = x => Number.isSafeInteger(x) && x >= 0;
const limits = new Map([
  ...chapters.map(chapter => [chapter.key, chapterSize(chapter)]),
  ['jmute', 1], ['jelly.jungle.1', 1],
]);
function validValue(key, value) {
  if (limits.has(key)) return validCount(value) && value <= limits.get(key);
  if (key.startsWith('jelly.best.')) return validCount(value);
  switch (key) {
    case 'jelly.endless.gems':
      return validCount(value?.total) && validCount(value.paid) && typeof value.run === 'string';
    case 'jelly.shop.v1':
      return validCount(value?.spent) && Array.isArray(value.owned) && value.owned.every(id => typeof id === 'string');
    case 'jtools':
      if (Array.isArray(value)) return [2,3].includes(value.length) && value.every(validCount);
      return Array.isArray(value?.stock) && value.stock.length === 3 && value.stock.every(validCount) &&
        validCount(value.day) && validCount(value.claims) && validCount(value.gifts) && validCount(value.medals) &&
        (value.dailyGems === undefined || validCount(value.dailyGems)) &&
        ['lastDaily','dailyStreak','bestStreak','dailyWins'].every(k => value[k] === undefined || validCount(value[k])) &&
        (value.crystalDay === undefined || validCount(value.crystalDay));
    case 'jelly.tasks.v1':
      return value && ['day','merges','blob','combo','today'].every(k => validCount(value[k])) &&
        Array.isArray(value.wins) && value.wins.every(n => validCount(n) && n > 0 && n <= lastLevel);
    case 'jelly.throws.v1': return Array.isArray(value) && value.every(n => n === null || (validCount(n) && n > 0));
    case 'jelly.triples.202612':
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

export function createPersistence(testMap) {
  const storageKey = key => testMap ? 'jelly.preview.' + key : key;

  function readValue(key, fallback, legacy = false) {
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

  return { readValue, saveValue, storageKey, testMap };
}
