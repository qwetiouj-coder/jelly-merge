import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
import { chapters, chapterSize, maxStars } from '../src/core/chapters.js';
import { lastLevel, winter, kingdom, galaxy } from '../src/core/cloud.js';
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

// Winter is open on a fresh profile. Its stage IDs must not unlock tools.
const winterFirst = await import('../src/core/storage.js?winterFirst');
for (const [done, count] of [[0,0],[3,0],[4,1],[5,1],[6,2],[7,2],[8,3],[9,3]]) {
  winterFirst.player.completed = done;
  for (const mode of [0,1,28,kingdom.first,galaxy.first,winter.first]) {
    session.mode = mode;
    assert.equal(winterFirst.toolCount(), mode === 0 ? 0 : count);
  }
}
winterFirst.player.completed = 0;
for (let i = 1; i <= 16; i++) win(winterFirst, i);
function winterWin(mode, shots) {
  Object.assign(session, {mode, shots, ultra:{}});
  winterFirst.saveVictory();
  return session.ultra;
}
winterWin(winter.first, 999);
assert.equal(winterFirst.gateStars(), 49);
assert.ok(!winterFirst.regionOpen(kingdom));
assert.ok(winterWin(winter.first, 90).cloudUnlocked);
assert.equal(winterFirst.gateStars(), 50);
for (let i = 17; i <= 25; i++) win(winterFirst, i);
winterWin(winter.first + 1, 100);
assert.equal(winterFirst.availableStars(galaxy), 79);
assert.ok(!winterFirst.regionOpen(galaxy));
assert.ok(win(winterFirst, winter.first).spaceUnlocked);
assert.equal(winterFirst.availableStars(galaxy), 80);
assert.ok(!win(winterFirst, winter.first).spaceUnlocked);
values.clear();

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
    const reward = id <= 54 && ({5:'knife',7:'hammer',9:'magnet',15:'knife',17:'hammer',19:'magnet'})[id-chapter.first+1];
    assert.deepEqual(first.gifts, reward ? {[reward]:1} : undefined, 'level ' + id);
    assert.equal(first.diamonds, 20);
    const stock = [...main.player.stock];
    const replay = win(main, id);
    assert.equal(replay.diamonds, 0);
    assert.deepEqual(main.player.stock, stock);
  }
  assert.equal(main.chapterStars(chapter.first), maxStars(chapter));
  assert.equal(values.get('jelly.player.v3.' + chapter.key), String(chapterSize(chapter)));
}
assert.equal(main.campaignStats().total, lastLevel * 3);
assert.equal(main.diamonds(), lastLevel * 20);
assert.deepEqual(main.player.stock,[7,7,7]);
session.mode = 0;
assert.equal(main.toolCount(),0);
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

// Upgraded accounts keep their stars and real records. A new profile cannot
// earn an old triple by reloading after a two-star result.
node.dataset.openLevels = undefined;
values.clear();
values.set('jelly.player.v3.jelly.campaign.v1','7');
values.set('jelly.player.v3.jelly.throws.v1',JSON.stringify([1,1,1,1,1,1,65]));
const upgrade = await import('../src/core/storage.js?upgrade');
assert.equal(upgrade.stars(7),3);
assert.equal(upgrade.bestThrows(7),65);
assert.equal(upgrade.diamonds(),140);
assert.equal(win(upgrade,7).diamonds,0);
values.clear();
values.set('jelly.player.v3.jelly.campaign.v1','21');
values.set('jelly.player.v3.jelly.triples.202612','[]');
const oldCounts=Array(21).fill(10);
oldCounts[6]=75;
oldCounts[13]=65;
oldCounts[20]=110;
values.set('jelly.player.v3.jelly.throws.v1',JSON.stringify(oldCounts));
const oldBoards=await import('../src/core/storage.js?beforeBoards');
assert.deepEqual([7,14,21].map(oldBoards.stars),[2,3,2]);
const wallet=oldBoards.diamonds();
Object.assign(session,{mode:14,shots:80,ultra:{}});
oldBoards.saveVictory();
assert.equal(oldBoards.stars(14),3);
assert.equal(oldBoards.bestMoves(14),80);
assert.equal(oldBoards.diamonds(),wallet);
values.clear();
const fresh = await import('../src/core/storage.js?fresh');
for (let mode=1;mode<=6;mode++) win(fresh,mode);
Object.assign(session,{mode:7,shots:120,ultra:{}});
fresh.saveVictory();
assert.equal(fresh.stars(7),2);
const reopened = await import('../src/core/storage.js?reopened');
assert.equal(reopened.stars(7),2);
assert.equal(win(reopened,7).diamonds,5);
assert.equal(reopened.diamonds(),140);

// An eight-blob save and a shorter replay have independent move records.
{
  const {createCampaign}=await import('../src/core/profile/campaign.js');
  const records = new Map([['wins',[48]],['jelly.moves.v1',[null,null,null,null,null,null,270]]]);
  const profile=createCampaign({
    testMap:true,readValue:(key,fallback)=>records.get(key)??fallback,
    saveValue:(key,value)=>records.set(key,value)
  },{});
  assert.equal(profile.stars(48),3);
  profile.recordThrows(48,85);
  profile.recordThrows(48,255,false,true);
  assert.equal(profile.bestMoves(48),85);
  assert.equal(profile.stars(48),3);
  assert.deepEqual(records.get('jelly.moves.v1').slice(6),[255,85]);
}
