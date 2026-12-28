import { cloudFirst, galaxy, lastLevel, winter } from '../cloud.js';
import { rating } from '../stars.js';
import { chapterFor, chapters, chapterSize, ocean, jungle } from '../chapters.js';

export function createCampaign({ readValue, saveValue, testMap }, player) {
  for (const chapter of chapters) {
    player[chapter.progress] = readValue(chapter.key, 0, chapter.legacy);
  }
  // The earliest jungle saves only stored a flag for winning its first level.
  if (!player.jungleCompleted) player.jungleCompleted = readValue('jelly.jungle.1', 0, true);

  const extraWins = new Set(testMap ? readValue('wins', []) : []);
  const nextLevel = chapter => chapter.first + player[chapter.progress];

  function cleared(n) {
    const chapter = Number.isInteger(n) && chapterFor(n);
    return !!chapter && (extraWins.has(n) || n < nextLevel(chapter));
  }

  function unlocked(n) {
    const chapter = Number.isInteger(n) && chapterFor(n);
    if (!chapter) return false;
    if (testMap) return true;
    if (chapter === jungle && player.completed !== chapterSize(ocean)) return false;
    if (chapter.region && !regionOpen(chapter.region)) return false;
    return n <= nextLevel(chapter);
  }

  // Only consecutive preview wins advance the suggested next level.
  function syncPreviewProgress() {
    for (const chapter of chapters) {
      while (nextLevel(chapter) <= chapter.last && extraWins.has(nextLevel(chapter))) {
        player[chapter.progress]++;
      }
    }
  }
  if (testMap) syncPreviewProgress();

  function completeLevel(n) {
    if (!unlocked(n) || cleared(n)) return;
    if (testMap) {
      extraWins.add(n);
      saveValue('wins', [...extraWins]);
      syncPreviewProgress();
      return;
    }
    const chapter = chapterFor(n);
    player[chapter.progress]++;
    saveValue(chapter.key, player[chapter.progress]);
    if (n === jungle.first) saveValue('jelly.jungle.1', 1);
  }

  // Legacy victories have no throw count. Give credit for the win only.
  const key = 'jelly.throws.v1';
  const saved = readValue(key, [], true);
  const throws = Array.from({ length: lastLevel }, (_, i) => cleared(i + 1) ? saved[i] ?? null : null);
  const bestThrows = mode => throws[mode - 1];
  function recordThrows(mode, count) {
    if (!count || (bestThrows(mode) && count >= bestThrows(mode))) return;
    throws[mode - 1] = count;
    saveValue(key, throws);
  }

  function stars(mode) {
    const count = bestThrows(mode);
    return count ? rating(mode, count) : Number(cleared(mode));
  }
  function chapterTotal(first, value) {
    const chapter = chapterFor(first);
    let total = 0;
    for (let n = first; n <= chapter.last; n++) total += Number(value(n));
    return total;
  }
  const chapterStars = first => chapterTotal(first, stars);
  const chapterCount = first => chapterTotal(first, cleared);
  const gateStars = () => chapterStars(ocean.first) + chapterStars(jungle.first) + chapterStars(winter.first);
  const availableStars = region => gateStars() + (region === galaxy ? chapterStars(cloudFirst) : 0);
  const regionOpen = region => testMap || availableStars(region) >= region.gate;

  return {
    cleared, unlocked, completeLevel, nextLevel, chapterCount, bestThrows, recordThrows,
    stars, chapterStars, gateStars, availableStars, regionOpen,
  };
}
