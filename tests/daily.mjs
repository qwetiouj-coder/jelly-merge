import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
import { calendarDay, challengeFor, dailyPrize } from '../src/core/daily.js';

const { node, values } = setupBrowser({preview:false});
node.getContext = () => new Proxy({}, { get: () => () => false });
const RealDate = Date;
let offset = 0;
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [2026, 11, 31 + offset, 12])); }
};
values.set('jelly.player.v3.jtools',JSON.stringify({stock:[2,1,3],day:20261231,claims:1,gifts:1,medals:1,dailyGems:10}));
const { session:s, screen } = await import('../src/core/state.js');
const { reset, releaseWorld, tick } = await import('../src/play/session.js');
const { beginUltra, advanceUltra } = await import('../src/play/endless.js');
const { completeDaily, taskBoard, claimTask } = await import('../src/core/tasks.js');
const { diamonds, toolCount, bestFor, campaignStats, saveStock } = await import('../src/core/storage.js');
screen.page = '';
const start = calendarDay();
const cycle = Array.from({length:8},(_,i) => challengeFor(start - start%8 + i));
assert.equal(new Set(cycle.map(c=>c.name)).size,8);
const baseline = campaignStats();
function play(c) {
  s.mode = c.mode;
  reset(false,c);
}
for (const c of cycle) {
  assert.deepEqual(c,challengeFor(c.day));
  assert.equal(c.deck.length,c.limit);
  play(c);
  assert.equal(s.current.v,c.deck[0]);
  assert.equal(s.nextValue,c.deck[1]);
  assert.equal(s.wind,c.wind);
  assert.equal(s.engine.gravity.y,c.gravity);
  assert.equal(s.items.findIndex(j=>j.cursed),c.infection ? c.carrier : -1);
  assert.equal(toolCount(),0);
  assert.equal(s.learning,false);
  const layout = () => s.items.map(j=>[j.x,j.y,j.r,j.v,j.shape,!!j.cursed]);
  const first = layout();
  play(c);
  assert.deepEqual(layout(),first);
}
function skipAndWait() {
  let result=advanceUltra();
  for(let i=0;!result && i<90;i++) result=tick();
  return result;
}
const today = challengeFor();
play(today);
s.score = today.target - 1;
s.shots = today.limit;
s.current = null;
s.resting = true;
tick();
assert.ok(s.outOfMoves && s.finishing);
s.ultra.fast = s.ultra.skip = true;
assert.equal(skipAndWait(),'loss');
assert.ok(s.score >= today.target);
assert.equal(diamonds(),10);
assert.equal(taskBoard().series.wins,0);
for (let i=0;i<2;i++) {
  play(today);
  s.score = today.target;
  beginUltra();
  s.ultra.fast = s.ultra.skip = true;
  assert.equal(skipAndWait(),'win');
  assert.equal(diamonds(),10 + dailyPrize);
  assert.equal(bestFor(today.mode),0);
  assert.deepEqual(taskBoard().series,{done:true,streak:1,best:1,wins:1});
  assert.equal(taskBoard().gift.claimed,true);
  assert.equal(taskBoard().medals[0].claimed,true);
  assert.deepEqual(campaignStats(),baseline);
}
releaseWorld();
assert.equal(s.daily,null);
reset();
assert.equal(s.daily,null);
for (offset=1; offset<30; offset++) {
  assert.equal(calendarDay(),start+offset);
  assert.equal(taskBoard().series.streak,offset);
  assert.equal(taskBoard().series.done,false);
  assert.ok(completeDaily(calendarDay()-1).expired);
  assert.equal(completeDaily(calendarDay()).streak,offset+1);
  assert.ok(completeDaily(calendarDay()).repeat);
  assert.deepEqual(taskBoard().streakMedals.map(m=>m.ready),[3,7,14,30].map(n=>n<=offset+1));
}
offset++;
assert.deepEqual(taskBoard().series,{done:false,streak:0,best:30,wins:30});
for (const medal of taskBoard().streakMedals) {
  assert.ok(claimTask(taskBoard().day,true,medal.bit));
  assert.ok(!claimTask(taskBoard().day,true,medal.bit));
}
assert.equal(completeDaily(calendarDay()).streak,1);
saveStock();
const reloaded = await import('../src/core/storage.js?daily');
assert.equal(reloaded.diamonds(),10 + 31*dailyPrize + 20 + 40 + 75 + 150);
assert.equal(reloaded.rewardHistory().bestStreak,30);
assert.equal(reloaded.rewardHistory().dailyWins,31);
assert.deepEqual(reloaded.player.stock,[2,1,3]);
offset--;
assert.ok(completeDaily(calendarDay()).expired);
console.log('Daily levels, move limits, independent progress, rollover, streaks and rewards OK');
