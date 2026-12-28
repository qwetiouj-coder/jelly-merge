import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
import { chapters, chapterSize, maxStars } from '../src/core/chapters.js';
import { lastLevel } from '../src/core/cloud.js';
import { session } from '../src/core/state.js';

const { values, node } = setupBrowser({ preview: false });
const main = await import('../src/core/storage.js');
const { places } = await import('../src/core/rules.js');
assert.equal(chapterSize(chapters[0]), places.length);
assert.equal(chapterSize(chapters[1]), places.length);
let next = 1;
for (const chapter of chapters) {
  assert.equal(chapter.first, next);
  if (chapter.region) assert.equal(chapterSize(chapter), chapter.levels.length);
  next = chapter.last + 1;
}
assert.equal(next, lastLevel + 1);

function win(profile, mode) {
  Object.assign(session, { mode, shots: 1, ultra: {} });
  profile.saveVictory();
  return session.ultra;
}

// An invalid or locked level must not grant even a partial reward.
for (const id of [-1, 0, 1.5, '1', 5, 28, 55, 61, 68, 73]) {
  assert.equal(main.unlocked(id), false);
  assert.deepEqual(win(main, id), {});
}
assert.deepEqual(main.player.stock, [3, 3, 3]);
assert.equal(main.diamonds(), 0);

for (const chapter of chapters) {
  for (let id = chapter.first; id <= chapter.last; id++) {
    assert.equal(main.nextLevel(chapter), id);
    assert.ok(main.unlocked(id));
    if (id < chapter.last) assert.ok(!main.unlocked(id + 1));
    const first = win(main, id);
    assert.equal(first.firstWin, true);
    assert.equal(first.diamonds, 20);
    const stock = [...main.player.stock];
    const replay = win(main, id);
    assert.equal(replay.diamonds, 0);
    assert.deepEqual(main.player.stock, stock);
  }
  assert.equal(main.chapterStars(chapter.first), maxStars(chapter));
  assert.equal(values.get(chapter.key), String(chapterSize(chapter)));
}
assert.equal(main.campaignStats().total, lastLevel * 3);
assert.equal(main.diamonds(), lastLevel * 20);
const release = new Map(values);
node.dataset.openLevels = 'all';
const preview = await import('../src/core/storage.js?preview');
for (const id of [72, 71, 70, 69, 68]) win(preview, id);
assert.equal(preview.player.winterCompleted, 0);
assert.equal(preview.chapterCount(67), 5);
win(preview, 67);
assert.equal(preview.player.winterCompleted, 6);
assert.ok(preview.candyUnlocked());
for (const [key, value] of release) assert.equal(values.get(key), value);
console.log('All campaign gates, rewards, replays and preview isolation passed');
