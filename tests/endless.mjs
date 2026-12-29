import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

setupBrowser();
const { session:s, screen, time } = await import('../src/core/state.js');
const { reset, tick } = await import('../src/play/session.js');
const { addBody, createBlob, pruneRemoved } = await import('../src/physics/blobs.js');
const {clearSmall,advanceSweep}=await import('../src/play/endless.js');
const {radiusFor}=await import('../src/core/rules.js');
screen.page='';
for (const n of [1,5,10,20,50]) {
  s.mode=0;
  reset();
  for(const item of s.items) item.gone=true;
  pruneRemoved();
  s.score=10000;
  for(let i=0;i<n;i++) addBody(createBlob(120,500,2));
  s.resting=true;
  clearSmall();
  let frames=0,previous=Infinity;
  while(s.sweep && frames<1000){
    const before = s.sweep.index;
    advanceSweep();
    const sweep=s.sweep;
    if (sweep && sweep.index > before) {
      assert.equal(sweep.multiplier, 1 + sweep.index / 2);
      assert.equal(sweep.award, 2 + sweep.index);
    }
    if(sweep && sweep.index<n){
      assert.ok(sweep.duration<=previous);
      previous=sweep.duration;
    }
    frames++;
  }
  assert.equal(s.sweep,null);
  assert.equal(s.score,10000+n*(n+5)/2);
  assert.equal(s.items.length,0);
  assert.ok(frames<=48*n+1);
  console.log(n,'pops:',((frames-1)/60).toFixed(2),'seconds');
}
reset();
const {addScore, diamonds, player}=await import('../src/core/storage.js');
const {advanceMilestone}=await import('../src/core/balance.js');
const {beginUltra,advanceUltra}=await import('../src/play/endless.js');
const stock=player.stock.slice(), initial=diamonds();
const thresholds=[10000,25000,50000,90000,150000,240000,370000,550000,800000,1150000,1650000,2350000];
for (const n of thresholds) {
  assert.equal(s.nextClear,n);
  advanceMilestone(s);
}
reset();
addScore(9999);
assert.equal(s.gemGain,0);
assert.equal(diamonds(),initial);
addScore(1);
assert.equal(s.gemGain,2);
assert.equal(diamonds(),initial+2);
addScore(25999);
assert.equal(s.gemGain,6);
const noticeUntil=s.gemNoticeUntil;
time.now+=4;
assert.equal(diamonds(),initial+6);
s.score=9999; // fall back to an older checkpoint from this run
addScore(26000);
assert.equal(s.gemNoticeUntil,noticeUntil);
assert.equal(diamonds(),initial+6);
addScore(4001);
assert.equal(s.gemGain,2);
assert.equal(diamonds(),initial+8);
assert.deepEqual(player.stock,stock);
reset();
for (const item of s.items) item.gone=true;
pruneRemoved();
addBody(createBlob(120,500,2));
addScore(19999);
s.resting=true;
clearSmall();
while(s.sweep) advanceSweep();
assert.equal(s.score,20002);
assert.equal(s.sweepPoints,3);
assert.equal(s.runGems,4);
assert.equal(diamonds(),initial+12);
addBody(createBlob(120,500,16384));
beginUltra();
s.ultra.skip=true;
advanceUltra();
assert.equal(s.runGems,6);
assert.equal(diamonds(),initial+14);
assert.deepEqual(player.stock,stock);
for(const [mode,blitz] of [[1,false],[0,true]]){
  s.mode=mode;reset(blitz);
  addScore(100000);
  assert.equal(diamonds(),initial+14);
  assert.equal(s.runGems,0);
}
s.mode=0;reset();
const original=s.current.r;
s.score=100000;
s.nextClear=150000;
for(let i=0;i<60;i++) tick();
assert.equal(s.current.r,original);
for(const [v,scale,core] of [[64,1,.44],[128,1,.5],[1024,1.08,.65],[16384,1.25,.85]]){
  const j=createBlob(180,500,v);
  addBody(j);
  assert.equal(radiusFor(v),(15+6.6*Math.log2(v))*scale);
  assert.equal(j.hub.circleRadius,j.r*core);
}
console.log('Passed gem rewards, checkpoint replay, sweep and finale, scale and core sizes');

// Real contacts and scoring, including a passive cascade after a direct hit.
const {touch, doMerges} = await import('../src/play/merges.js');
const {COMBO_WINDOW, nextCombo}=await import('../src/core/balance.js');
function mergePair(precise) {
  const a=createBlob(100,400,4), b=createBlob(140,400,4);
  addBody(a);
  addBody(b);
  a.age=b.age=10;
  if (precise) a.shotId=1;
  touch({bodyA:a.hub,bodyB:b.hub});
  doMerges();
}
reset();
for(let i=1;i<=7;i++){
  mergePair(false);
  assert.equal(s.combo,Math.min(i,6));
}
for(const expected of [8,10,12,12]){
  const before=s.score;
  mergePair(true);
  assert.equal(s.combo,expected);
  assert.equal(s.score-before,12*expected);
  mergePair(false);
  assert.equal(s.combo,expected);
  assert.equal(s.score-before,20*expected);
}
assert.equal(nextCombo(s,COMBO_WINDOW,true),1);
assert.equal(nextCombo({mode:1,combo:6},.1,false),7);
assert.equal(nextCombo({mode:0,combo:6,blitz:true},.1,true),7);
assert.equal(nextCombo({mode:0,combo:11},.1,true),12);
console.log('Endless direct hits, cascade continuity, cap and reset passed');
