import { Mode } from '../modes.js';
import { revisedModes } from '../puzzles.js';
import { cloudFirst, galaxy, lastLevel, winter } from '../cloud.js';
import { rating } from '../stars.js';
import { chapterFor, chapters, chapterSize, ocean, jungle } from '../chapters.js';

export function createCampaign({ readValue, saveValue, testMap }, player) {
  for (const chapter of chapters) {
    player[chapter.progress] = readValue(chapter.key, 0);
  }
  // The earliest jungle saves only stored a flag for winning its first level.
  if (!player.jungleCompleted) player.jungleCompleted = readValue('jelly.jungle.1', 0);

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
  const saved = readValue(key, []);
  const throws = Array.from({ length: lastLevel }, (_, i) => cleared(i + 1) ? saved[i] ?? null : null);
  // Launcher records and board moves use different scales. Preserve the
  // old star award without silently changing any wallet or chapter gate.
  const movesKey = 'jelly.moves.v1';
  const moves = readValue(movesKey, []);
  // Slot 6 holds the original eight-blob tower. Keep its award separately.
  const moveSlot = mode => mode===Mode.LIGHTNING ? 7 : revisedModes.indexOf(mode);
  const bestMoves = mode => moves[moveSlot(mode)];
  const bestThrows = mode => bestMoves(mode) ?? throws[mode - 1];
  // The wallet and region gates are derived from ratings. Preserve triples
  // earned before the tighter limits, without changing actual throw records.
  const legacyKey = 'jelly.triples.202612';
  let previous = readValue(legacyKey, null);
  if (previous === null) {
    const oldLimits = {7: 65, 41: 120, 42: 85, 44: 110, 48: 75, 50: 90, 57: 78};
    previous = Object.keys(oldLimits).map(Number).filter(mode =>
      bestThrows(mode) && bestThrows(mode) <= oldLimits[mode]);
    // Even an empty list marks a new profile, so future scores use new limits.
    saveValue(legacyKey, previous);
  }
  const retained = new Set(previous);
  function recordThrows(mode, count, legacy = false, eight = false) {
    if (!count) return;
    if (revisedModes.includes(mode) && !legacy) {
      const slot = eight ? revisedModes.indexOf(mode) : moveSlot(mode);
      if (!moves[slot] || count < moves[slot]) {
        moves[slot] = count;
        saveValue(movesKey, moves);
      }
      return;
    }
    if (throws[mode-1] && count >= throws[mode-1]) return;
    throws[mode - 1] = count;
    saveValue(key, throws);
  }

  const originalLimits = {7:[90,58],14:[100,70],21:[115,85],27:[120,90],
    34:[160,125],41:[145,92],48:[105,67]};
  function stars(mode) {
    if (!cleared(mode)) return 0;
    const count = throws[mode-1];
    if (count && retained.has(mode)) return 3;
    if (!revisedModes.includes(mode)) return count ? rating(mode, count) : 1;
    const [two,three] = originalLimits[mode];
    const previous = !count || count > two ? 1 : count <= three ? 3 : 2;
    const tower = mode===Mode.LIGHTNING && moves[revisedModes.indexOf(mode)];
    const oldTowerStars = tower ? rating(mode,tower,true) : 1;
    return Math.max(previous, oldTowerStars, bestMoves(mode) ? rating(mode,bestMoves(mode)) : 1);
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
    cleared, unlocked, completeLevel, nextLevel, chapterCount, bestMoves, bestThrows, recordThrows,
    stars, chapterStars, gateStars, availableStars, regionOpen,
  };
}
