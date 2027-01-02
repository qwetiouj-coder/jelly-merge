// Compose one profile per page. All stores share this namespace and player.
import { isPuzzle } from './puzzles.js';
import { galaxy, kingdom, lastLevel } from './cloud.js';
import { session, STEP, time } from './state.js';
import { rating, oldTower } from './stars.js';
import { chapterFor, jungle } from './chapters.js';
import { createPersistence } from './profile/persistence.js';
import { createPreferences } from './profile/preferences.js';
import { createInventory, tools } from './profile/inventory.js';
import { createCampaign } from './profile/campaign.js';
import { createShop, levelGems } from './profile/shop.js';

// Only the preview HTML opts in. URL parameters cannot unlock the release.
export const testMap = document.documentElement.dataset.openLevels === 'all';
const store = createPersistence(testMap);
export const runDB = await store.openRuns();
export const { readValue, saveValue, flushProfile, slot } = store;
const preferences = createPreferences(store);
export const { options, saveOptions, reduced, syncMotion } = preferences;

export const player = { muted: readValue('jmute', 0) === 1 };
const campaign = createCampaign(store, player);
export const {
  cleared, unlocked, completeLevel, nextLevel, chapterCount, bestMoves, bestThrows,
  stars, chapterStars, gateStars, availableStars, regionOpen,
} = campaign;
const inventory = createInventory(store, player);
export { tools };
export const { rewardHistory, stockChanges, saveStock, collectReward, toolCount, grantTool } = inventory;
const shop = createShop(store, player, preferences, rewardHistory, stars);
export const {
  recordPlay, flushPlays, getPet, updatePet, diamonds, videoBonus, owns, purchase, selectedEffects, equip, selectedSkin,
  unlockCosmic, skinUnlocked, cosmicUnlocked, candyUnlocked,
} = shop;

globalThis.addEventListener?.('pagehide', shop.flushPlays);
document.addEventListener?.('visibilitychange', () => {
  if (document.hidden) shop.flushPlays();
});
globalThis.addEventListener?.('storage', ({ key }) => {
  inventory.refreshStock(key);
  shop.refreshOrders(key);
});

// jbest mixed all modes. Leave it intact as an archive instead of guessing its origin.
const scores = new Map();
const scoreKey = mode => 'jelly.best.' + mode;
export function bestFor(mode) {
  if (!scores.has(mode)) {
    const score = readValue(scoreKey(mode), 0);
    scores.set(mode, score);
  }
  return scores.get(mode);
}
export const recordKey = () => session.daily ? 'daily' : session.blitz ? 'blitz' :
  session.puzzle ? 'puzzle.' + session.mode : session.mode;
export function addScore(points) {
  const previous = session.score;
  session.score += points;
  const score = session.score, mode = recordKey();
  if (mode === 0) {
    const before = Math.floor(previous / STEP), after = Math.floor(score / STEP);
    const gain = after > before ? shop.creditEndless(session.gemRun, before, after) : 0;
    if (gain) {
      // Combine payouts from a single cascade without touching the wallet twice.
      session.gemGain = gain + (session.gemNoticeUntil - time.now > 2.4 ? session.gemGain : 0);
      session.runGems += gain;
      session.gemNoticeUntil = time.now + 3;
    }
  }
  if (score > bestFor(mode)) {
    // The persistent best advances on every merge. Celebrate only the
    // crossing of the record that was in force at the start of this run.
    if (!session.mode && !session.finishing && session.previousBest > 0 &&
        previous <= session.previousBest && score > session.previousBest)
      session.recordAt = time.now;
    scores.set(mode, score);
    saveValue(scoreKey(mode), score);
  }
}

// A platform adapter can read the best score later, without submitting test scores.
export function leaderboardEntry() {
  const score = bestFor(0);
  return testMap || !score ? null : { board: 'endless', score };
}

export function campaignStats() {
  let total = 0, levels = 0, perfect = 0, score = 0, next = 0;
  for (let i = 1; i <= lastLevel; i++) {
    if (!cleared(i)) continue;
    levels++;
    const count = stars(i);
    total += count;
    score += isPuzzle(i) ? Math.max(bestFor(i),bestFor('puzzle.'+i)) : bestFor(i);
    if (count === 3) perfect++;
    else if (!next) next = i;
  }
  return { levels, perfect, score, next, total };
}

export function saveVictory() {
  if (session.daily) return;
  const { mode, shots, ultra } = session;
  if (!unlocked(mode)) return;
  const chapter = chapterFor(mode);
  const { first, region } = chapter;
  const gated = !regionOpen(kingdom), galaxyLocked = !regionOpen(galaxy);
  const oldStars = stars(mode);
  const firstWin = !cleared(mode);
  if (firstWin) {
    ultra.firstWin = true;
    const gift = !region && grantTool(mode - first + 1);
    if (gift) ultra.gifts = { [gift.icon]: 1 };
    if (mode !== jungle.last && mode !== region?.last && !cleared(mode + 1)) ultra.next = mode + 1;
  }
  completeLevel(mode);
  if (firstWin && region && player[region.progress] === region.levels.length &&
      (region !== galaxy || unlockCosmic())) {
    ultra.skinUnlocked = region.skin;
    if (!options.skin) equip(region.outfit);
  }
  if (!cleared(mode)) return;
  const eight = session.mode===mode && oldTower(session.puzzle);
  campaign.recordThrows(mode, shots, !!session.engine && !session.puzzle && !session.vessels, eight);
  session.rating = shots ? rating(mode, shots, eight) : 1;
  ultra.starsGained = stars(mode) - oldStars;
  ultra.diamonds = levelGems(stars(mode)) - levelGems(oldStars);
  if (gated && regionOpen(kingdom)) ultra.cloudUnlocked = true;
  if (galaxyLocked && regionOpen(galaxy)) ultra.spaceUnlocked = true;
  // A star gate may open on a replay, several maps away from its entrance.
  if (ultra.next === jungle.first) saveValue('jelly.reveal.' + jungle.first, true);
  if (ultra.cloudUnlocked) saveValue('jelly.reveal.' + kingdom.first, true);
  if (ultra.spaceUnlocked) saveValue('jelly.reveal.' + galaxy.first, true);
}
