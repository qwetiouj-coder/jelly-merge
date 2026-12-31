import {isPuzzle, createPuzzle, movePuzzle, canSlide} from '../src/core/puzzles.js';
import {routes} from './puzzle-routes.mjs';
import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

const { values } = setupBrowser();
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
  if (isPuzzle(m)) {
    // Replay the actual board instead of using historical launcher samples.
    if (m===7) {
      let seed=7;
      const random=Math.random;
      try {
        Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
        const p=createPuzzle(m);
        let moves=0,score=0;
        const gestures=[[0,90],[90,0],[0,90],[-90,0],[0,-90]];
        for(let turn=0;turn<500 && score<goal(m);turn++) {
          const result=movePuzzle(p,180,330,...gestures[turn%gestures.length]);
          if(result) {
            moves++;
            score+=result.points;
            if (result.stuck) break;
          }
        }
        assert.equal(score,1024);
        assert.equal(rating(m,moves),3);
        assert.ok(Math.max(...p.cells)<1024);
        p.cells=[2,2,2,2,...Array(12).fill(0)];
        assert.equal(movePuzzle(p,150,240,0,-80),null);
        const turn=movePuzzle(p,150,240,-80,0);
        assert.equal(turn.points,8);
        assert.equal(turn.merges,2);
        assert.deepEqual(p.cells.slice(0,2),[4,4]);
        assert.equal(p.cells.filter(Boolean).length,3);
        assert.ok(!canSlide([2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,2]));
      } finally { Math.random=random; }
    } else if (m===27) {
      const {vessels,spacing}=await import('../src/core/vessels.js');
      let seed=7;
      const random=Math.random;
      try {
        Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
        const p=createPuzzle(m);
        let moves=0;
        assert.deepEqual(vessels.map(v=>v.target),[32,32,64,128,128]);
        for (const [i,v] of vessels.entries()) {
          while(p.jars[i] && moves<250) {
            assert.ok([2,4].includes(p.current));
            const col=p.jars[i].findIndex(stack=>stack.length<3);
            const result=movePuzzle(p,v.x+(col-1)*spacing,v.y+44,0,0);
            assert.ok(result && !result.stuck);
            moves++;
            if (!p.jars[i]) {
              assert.equal(result.value,v.target);
              assert.equal(result.matched,i+1);
            }
          }
          assert.equal(p.jars[i],null);
          assert.equal(movePuzzle(p,v.x,v.y,0,0),null);
        }
        assert.equal(rating(m,moves),3);
        const chain=createPuzzle(m);
        chain.current=4;
        chain.jars[0]=[[16,8],[4],[]];
        assert.equal(movePuzzle(chain,95,205,0,0).merges,3);
        assert.equal(chain.jars[0],null);
        chain.jars[4]=[[64,32,8],[16,4,64],[32,8]];
        chain.current=2;
        assert.equal(movePuzzle(chain,228,480,0,0),null);
        assert.equal(movePuzzle(chain,302,480,0,0).stuck,true);
      } finally { Math.random=random; }
    } else {
      const p=createPuzzle(m), n=p.n, z=320/n;
      assert.equal(movePuzzle(p,30,215,100,0),null);
      if (m===21) {
        // A wide obstacle cannot jump through its neighbour.
        assert.equal(movePuzzle(p,110,290,300,0),null);
      }
      for(const [a,b] of routes[m]) {
        const col=i=>i%n, row=i=>Math.floor(i/n);
        assert.ok(movePuzzle(p,20+(col(a)+.5)*z,198+(row(a)+.5)*z,
          (col(b)-col(a))*z,(row(b)-row(a))*z));
      }
      assert.deepEqual(p.cells.slice(0,goal(m)),p.targets);
      assert.equal(rating(m,routes[m].length),3);
    }
    continue;
  }
  // The pulse layout was recorded in slot 27 before moving to 24.
  assert.ok(samples.some(([mode,seed,result,shots,seconds,score,blob,target]) =>
    Number(mode)===(m===24?27:m) && result==='win' && Number(target)===goal(m) &&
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
assert.ok(!values.has('jelly.player.v3.jelly.attempts.v1.1'));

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

// A pattern changes order only. Cover each template in every eligible pool.
const random = Math.random;
try {
  for (const [mode, score] of [[7,0],[14,0],[42,0],[0,0],[0,50000]]) {
    const run = createSession(mode);
    run.score = score;
    const fullBag = () => {
      const result = [drawValue(run)];
      while (run.bag.length) result.push(drawValue(run));
      return result;
    };
    const sorted = a => [...a].sort((a,b)=>a-b);
    const original = sorted(fullBag());
    assert.equal(run.lastPattern,-1);
    run.shots = original.length;
    const seen = new Set();
    for (let i=0;i<6;i++) {
      Math.random = () => (i+.5)/6;
      run.lastPattern = -1;
      const draws = fullBag();
      assert.deepEqual(sorted(draws),original);
      const prefix = draws.slice(0,6);
      if (!i) assert.deepEqual(prefix,[2,4,8,4,2,16]);
      assert.ok(prefix.every((v,k)=>!k || prefix[k-1]!==v));
      seen.add(prefix.join(','));
      const gap = run.plainBags;
      assert.ok(gap===1 || gap===2);
      for(let j=0;j<gap;j++) {
        assert.deepEqual(sorted(fullBag()),original);
        assert.equal(run.plainBags,gap-j-1);
      }
    }
    assert.equal(seen.size,6);
  }
  Math.random = () => 0;
  const split = createSession(16);
  split.shots = 12;
  assert.equal(drawValue(split),2);
  drawValue(split,split.secondaryBag);
  assert.equal(split.patternLeft,5);
  assert.equal(drawValue(split),4);
  for (const mode of [1,2,3,4,19,22,35,50,52,53,68]) {
    const run = createSession(mode);
    run.engine = {bridge:false};
    run.shots = 50;
    drawValue(run);
    assert.equal(run.lastPattern,-1);
  }
} finally {
  Math.random = random;
}
console.log('Six patterns, normal gaps, independent launchers and preserved distributions passed');
