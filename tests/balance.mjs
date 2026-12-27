import assert from 'node:assert/strict';
import Matter from '../vendor/matter.min.js';
const node = { dataset: {openLevels:'all'}, style:{setProperty(){}}, append(){},
  setAttribute(){}, getContext(){return node}, parentElement:{style:{setProperty(){}}}, addEventListener(){} };
const values = new Map();
Object.assign(globalThis, {
  Matter, innerHeight:800, innerWidth:390, devicePixelRatio:1,
  document: {documentElement:node, body:node, getElementById:()=>node, createElement:()=>node},
  getComputedStyle:()=>({paddingTop:'0',paddingBottom:'0'}), addEventListener(){},
  Image:class {}, Path2D:class {}, matchMedia:()=>({matches:false}),
});
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v)
}});
const { session:s, screen } = await import('../src/core/state.js');
const { createSession } = await import('../src/core/state.js');
const { recordAttempt, summary, exportStats } = await import('../src/core/attempts.js');
const { rating, starLimits } = await import('../src/core/stars.js');
const { goal } = await import('../src/core/balance.js');
const { lastLevel } = await import('../src/core/cloud.js');
const { beginUltra } = await import('../src/play/endless.js');
const { reset, tick } = await import('../src/play/session.js');
const { readFileSync } = await import('node:fs');
const samples = readFileSync(new URL('./playtest.csv',import.meta.url),'utf8').trim().split('\n')
  .slice(1).map(row=>row.split(','));
// Generate an aggregate view with the exact same counters as a local profile.
// The simulated runs live in a separate in-memory store, never in the game.
if (process.argv.includes('--report')) {
  for (const [mode,trial,outcome,shots,seconds,score,blob,target] of samples) {
    if (outcome === 'timeout' || +target !== goal(+mode)) continue;
    recordAttempt({...createSession(+mode),shots:+shots,playTicks:Math.round(+seconds*60),
      outOfMoves:outcome==='moves'},outcome==='win'?'win':'loss');
  }
  process.stdout.write(exportStats()+'\r\n');
  values.clear();
}
for (let m=1; m<=lastLevel; m++) {
  const [two,three] = starLimits(m);
  assert.ok(two>three && three>0);
  assert.equal(rating(m,three),3);
  assert.equal(rating(m,three+1),2);
  assert.equal(rating(m,two),2);
  assert.equal(rating(m,two+1),1);
  // A recorded win on the current objective must fit the top tier.
  assert.ok(samples.some(([mode,seed,result,shots,seconds,score,blob,target]) =>
    Number(mode)===m && result==='win' && Number(target)===goal(m) &&
    Number(shots)<=three && Number([32,53].includes(m)?blob:score)>=goal(m)), 'level '+m);
}
assert.equal(starLimits(32)[0],19);
assert.equal(summary(1).seconds,null);
const win = {...createSession(1),shots:28,playTicks:1200};
recordAttempt({...win,shots:0},'restart');
recordAttempt({...win,mode:0},'win');
recordAttempt({...win},'restart');
recordAttempt({...win,shots:68,playTicks:2400},'loss');
recordAttempt(win,'win');
recordAttempt(win,'win');
recordAttempt({...win,attemptDone:false,boostersUsed:1},'win');
recordAttempt({...win,attemptDone:false,boostersUsed:null},'win');
const a=summary(1);
assert.deepEqual([a.attempts,a.restarts,a.first,a.n,a.wins,a.line,a.rate],[5,1,3,4,3,1,75]);
assert.deepEqual([a.clean,a.cleanWins,a.cleanTriples,a.triples,a.seconds,a.meanShots],[2,1,1,3,25,38]);
assert.equal(summary(0).attempts,0);
recordAttempt({...createSession(32),shots:20,outOfMoves:true},'loss');
assert.equal(summary(32).moves,1);
assert.equal(summary(32).line,0);
const rows=exportStats().split('\r\n');
assert.equal(rows.length,73);
assert.ok(rows.every(row=>row.split(';').length===22));
assert.equal(rows[1].split(';')[13],'0');
assert.equal(rows[2].split(';')[9],'');
assert.equal(rows[72].split(';')[1],'Сладкая зима 6');
assert.ok(!values.has('jelly.attempts.v1.1'));

screen.page='';
s.mode=1;
reset();
tick();
s.paused=true;
tick();
assert.equal(s.playTicks,1);
s.paused=false;
s.score=goal(1)-1;
s.shots=10;
assert.ok(s.items.length);
beginUltra();
assert.ok(!s.won);
s.ultra.fast=true;
for(let i=0;i<200 && !s.won;i++) tick();
assert.ok(s.won);
assert.equal(summary(1).wins,4);
assert.equal(s.playTicks,1);
recordAttempt(s,'win');
assert.equal(summary(1).wins,4);
console.error('Balance, thresholds, playthrough coverage, retries, ultra, timing and local CSV passed');

// Validate complete draws, including the first refill after a checkpoint.
const {drawValue}=await import('../src/core/balance.js');
for (const [m,expected] of [
  [1,[4,8,16,32,32,64]], [35,[4,8,8,16,16,32]],
  [52,[16,32,32,64,64,128]],
  [50,[16,16,32,32,64,128]],
  ...[22,41,42,44,51,60].map(m=>[m,[2,2,4,4,8,8,8,16,16,16,32,32]])
]) {
  const state={mode:m,score:0,bag:[],engine:{bridge:true}};
  for(let i=0;i<20;i++) {
    const draws=expected.map(()=>drawValue(state));
    assert.deepEqual(draws.sort((a,b)=>a-b),expected);
    assert.equal(state.bag.length,0);
  }
  state.bag=[8];
  assert.equal(drawValue(state),8);
}
