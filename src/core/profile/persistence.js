import { revisedModes } from '../puzzles.js';
import { validPet } from '../pet.js';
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
    case 'jelly.video.gems':
      return value && typeof value === 'object' && !Array.isArray(value) &&
        Object.entries(value).every(([key,amount]) => /^[1-9]\d*$/.test(key) && +key <= lastLevel &&
          [10,15,20].includes(amount));
    case 'jelly.endless.gems':
      return validCount(value?.total) && validCount(value.paid) && typeof value.run === 'string';
    case 'jelly.shop.v1':
      return validCount(value?.spent) && Array.isArray(value.owned) && value.owned.every(id => typeof id === 'string') &&
        (value.pet === undefined || validPet(value.pet));
    case 'jtools':
      if (Array.isArray(value)) return [2,3].includes(value.length) && value.every(validCount);
      return Array.isArray(value?.stock) && value.stock.length === 3 && value.stock.every(validCount) &&
        validCount(value.day) && validCount(value.claims) && validCount(value.gifts) && validCount(value.medals) &&
        (value.dailyGems === undefined || validCount(value.dailyGems)) &&
        ['lastDaily','dailyStreak','bestStreak','dailyWins'].every(k => value[k] === undefined || validCount(value[k])) &&
        (value.dragon === undefined || (value.dragon && typeof value.dragon === 'object' &&
          Object.entries(value.dragon).every(([k,v])=>['3','5','7'].includes(k) && validCount(v)))) &&
        (value.crystalDay === undefined || validCount(value.crystalDay));
    case 'jelly.tasks.v1':
      return value && ['day','merges','blob','combo','today'].every(k => validCount(value[k])) &&
        Array.isArray(value.wins) && value.wins.every(n => validCount(n) && n > 0 && n <= lastLevel);
    case 'jelly.moves.v1':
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
  // Keep the new profiles isolated even if an old tab writes after cleanup.
  const slot = testMap ? 'preview.v3' : 'release.v3';
  const prefix = testMap ? 'jelly.test.v3.' : 'jelly.player.v3.';
  const storageKey = key => prefix + key;
  const resetKey = 'jelly.reset.v3';

  // The browser can acknowledge a localStorage write several seconds before
  // flushing it to disk. Keep a compact receipt with the game save, including
  // when victory deletes both run slots. Never restore an older balance.
  const profileKey = slot + '.profile';
  const revisionKey = storageKey('jelly.profile.revision');
  const critical = new Set([...limits.keys(), 'wins', 'jtools', 'jelly.throws.v1', 'jelly.moves.v1',
    'jelly.triples.202612', 'jelly.skin.cosmic', 'jelly.shop.v1', 'jelly.endless.gems',
    'jelly.video.gems', 'jelly.endless.cycle', 'jelly.runs.top5']);
  const tracked = new Set([...critical, 'jelly.tasks.v1', 'jelly.options']);
  for (let i = 0; i <= lastLevel; i++) {
    tracked.add('jelly.best.' + i);
    tracked.add('jelly.attempts.v1.' + i);
  }
  for (const mode of revisedModes) {
    tracked.add('jelly.best.puzzle.' + mode);
    tracked.add('jelly.attempts.v1.puzzle.' + mode);
  }
  // Only retire Jelly Merge data. Other games can share this origin.
  let cleanup = false;
  try {
    if (localStorage.getItem(resetKey) !== '1') {
      const oldKeys = new Set([...tracked, 'jelly.dailyInvite', 'jelly.guide.v1',
        'jelly.seenModes', 'jelly.profile.revision', 'jelly.best.daily', 'jelly.best.blitz',
        ...chapters.map(chapter => 'jelly.reveal.' + chapter.first)]);
      oldKeys.delete('wins'); // Only ever written with a preview prefix.
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const name = localStorage.key(i);
        if (!name) continue;
        if (name.startsWith('jelly.preview.') ||
            name.startsWith('jelly.test.v2.') || oldKeys.has(name.replace(/\.backup$/, ''))) {
          localStorage.removeItem(name);
        }
      }
      cleanup = true;
    }
  } catch { saveWarning(); }
  let database, queued = false;
  function revision() {
    const value = Number(localStorage.getItem(revisionKey));
    return validCount(value) ? value : 0;
  }

  // Restore before constructing the in-memory inventory, store and campaign.
  function openRuns() {
    return new Promise(resolve => {
      let settled = false;
      const timeout = setTimeout(() => finish(null), 2000);
      function finish(db) {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        database = db;
        resolve(db);
      }
      try {
        const open = indexedDB.open('jelly.runs', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('runs');
        open.onerror = open.onblocked = () => finish(null);
        open.onsuccess = () => {
          const db = open.result;
          if (settled) return db.close();
          db.onversionchange = () => { db.close(); database = null; saveWarning(); };
          if (cleanup) {
            try {
              const tx = db.transaction('runs', 'readwrite');
              const runs = tx.objectStore('runs');
              for (const old of ['release', 'preview', 'preview.v2']) {
                for (const suffix of ['', '.backup', '.profile']) runs.delete(old + suffix);
              }
              tx.oncomplete = () => {
                try { localStorage.setItem(resetKey, '1'); } catch { saveWarning(); }
              };
              tx.onabort = saveWarning;
            } catch { saveWarning(); }
          }
          let request;
          try { request = db.transaction('runs').objectStore('runs').get(profileKey); }
          catch { db.close(); return finish(null); }
          request.onerror = () => { saveWarning(); finish(db); };
          request.onsuccess = () => {
            if (settled) return db.close();
            try {
              const copy = request.result;
              if (validCount(copy?.revision) && copy.revision > revision()) {
                for (const [key, raw] of Object.entries(copy.values)) {
                  if (!tracked.has(key) || typeof raw !== 'string' || parse(key, raw) === undefined) continue;
                  localStorage.setItem(storageKey(key), raw);
                  localStorage.setItem(storageKey(key) + '.backup', raw);
                }
                localStorage.setItem(revisionKey, String(copy.revision));
              }
            } catch { saveWarning(); }
            finish(db);
          };
        };
      } catch { finish(null); }
    });
  }

  function flushProfile(runs) {
    if (!queued) return;
    queued = false;
    try {
      const values = {};
      for (const key of tracked) {
        const raw = localStorage.getItem(storageKey(key));
        if (raw !== null) values[key] = raw;
      }
      runs.put({ revision: revision(), values }, profileKey);
    } catch { saveWarning(); }
  }
  function queueProfile() {
    if (queued || !database) return;
    queued = true;
    queueMicrotask(() => {
      if (!queued) return;
      try {
        const tx = database.transaction('runs', 'readwrite', { durability: 'strict' });
        tx.onabort = saveWarning;
        flushProfile(tx.objectStore('runs'));
      } catch { queued = false; saveWarning(); }
    });
  }

  function readValue(key, fallback) {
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
    } catch { saveWarning(); }
    return fallback;
  }
  function saveValue(key, value) {
    const name = storageKey(key);
    try {
      const raw = JSON.stringify(value);
      localStorage.setItem(name, raw);
      if (critical.has(key)) {
        try {
          localStorage.setItem(revisionKey, String(revision() + 1));
          queueProfile();
        } catch { saveWarning(); }
      }
      try { localStorage.setItem(name + '.backup', raw); } catch { saveWarning(); }
      return true;
    } catch { saveWarning(); return false; }
  }

  return { readValue, saveValue, storageKey, testMap, slot, openRuns, flushProfile };
}
