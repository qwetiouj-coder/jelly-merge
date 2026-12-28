// Node 22+. Headless Matter playthrough, canvas hit testing, audio and rendering omitted.
// CSV columns: level, seed index, outcome, throws, active seconds, score, best blob, goal, throw interval in ticks.
// Set SHOT_TICKS=80 to play more slowly. A timeout is inconclusive, never a loss.
import assert from 'node:assert/strict';
import { cycleLength, cycleScale } from '../src/core/endless-cycle.js';
import { Mode } from '../src/core/modes.js';
import { setupBrowser } from './helpers/browser.mjs';

const { node } = setupBrowser();
node.getContext = () => new Proxy({}, { get: () => () => false });
const { session:s, screen, time } = await import('../src/core/state.js');
const { reset, tick } = await import('../src/play/session.js');
const { bindInput } = await import('../src/play/input.js');
const { goal } = await import('../src/core/balance.js');
// Compare placement strategies without changing the engine or the launch rate.
// Example: STRATEGY=center SHOT_TICKS=34 node tests/playtest.mjs 0 7 12 47 66
const strategy = process.env.STRATEGY || 'aim';
assert.ok(['aim','center','scatter','spam','half','target'].includes(strategy));
const interval = Number(process.env.SHOT_TICKS || 40);
assert.ok(Number.isInteger(interval) && interval >= 34);
const { lastLevel } = await import('../src/core/cloud.js');
node.getBoundingClientRect=()=>({left:0,top:0,width:360,height:710});
node.setPointerCapture=()=>{};
bindInput();
screen.page='';

// One simple player: match exposed values, otherwise find the emptiest column.
// Only use pointer events. Never move bodies or force a score or outcome.
function aim(blindX, trial) {
  // The split launcher has a fixed origin. Steer the left half with a drag.
  const steer = s.mode === Mode.DIVIDER && ['spam','half','target'].includes(strategy);
  let best=-Infinity, target=180;
  const j=s.current;
  for(let x=28;x<=332;x+=8) {
    let top=670, hit;
    for(const b of s.items){
      const r=j.r+b.r, d=x-b.x;
      if(Math.abs(d)>=r || b.gone) continue;
      const y=b.y-Math.sqrt(r*r-d*d);
      if(y<top){top=y;hit=b;}
    }
    const match=hit && !hit.ice && !hit.gray && !hit.gift && !hit.cursed &&
      (j.wild || hit.wild || (!j.masked && j.v===hit.v));
    if (steer && x>155) continue;
    const score=top+(match ? 550-Math.abs(x-hit.x)*3 : 0)+Math.random()*18;
    if(score>best) { target=x; best=score; }
  }
  // Keep the random draws above identical for all three policies.
  if (strategy==='center') target=180;
  if (strategy==='scatter') target=28+((s.shots*137)%304);
  const precise = strategy==='aim' || strategy==='target' ||
    (strategy==='half' && (s.shots+trial)%2===0);
  if (strategy==='spam' || (strategy==='half' && !precise)) target=blindX;
  const dx = steer && precise ? (target-94.5)*.32 : 0;
  const e={button:0,pointerId:1,clientX:target,clientY:153};
  node.onpointerdown(e);
  node.onpointerup({...e,clientX:target+dx,clientY:precise?268:153});
}
// Optional fixed-duration probes. Count actual first-contact merges rather
// than treating every drag as a successful hit.
const probe = process.env.ENDLESS_SECONDS !== undefined;
const seconds = Number(process.env.ENDLESS_SECONDS ?? 300);
assert.ok(Number.isSafeInteger(seconds) && seconds>0);
// ENDLESS_GAME=1..10 exercises the same size curve as a new game in the menu.
const game = Number(process.env.ENDLESS_GAME ?? 9);
assert.ok(Number.isInteger(game) && game >= 1 && game <= cycleLength);
let direct = 0;
if (probe) {
  const {rewards} = await import('../src/render/rewards.js');
  const merge = rewards.merge;
  rewards.merge = function(...args) {
    if (args[6]) direct++;
    return merge.apply(this,args);
  };
}
function attempt(mode, trial) {
  direct = 0;
  let seed=127+mode*731+trial*569;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Independent tap positions never consume the game RNG.
  let taps=seed^0x547efa;
  s.mode=mode;
  time.now=0;
  reset(false, null, mode === Mode.ENDLESS ? cycleScale(game - 1) : 1);
  let end, next=0, stop=0;
  const limit = mode === 0 ? seconds*60 : 18000;
  let peak=0;
  for(let i=0;i<limit&&!end;i++) {
    if(s.finishing) {s.ultra.fast=true; stop ||= i;}
    else if(s.current && i>=next && !s.engine.wild?.swap){
      const blindX=28+304*((taps=Math.imul(taps,1664525)+1013904223>>>0)/4294967296);
      aim(blindX,trial);
      next=i+interval;
    }
    end=tick();
    if (mode===0 && probe) {
      peak=Math.max(peak,s.items.length);
      if ((i+1)%1800===0 || end || i===limit-1) {
        assert.equal(s.boostersUsed,0);
        assert.equal(s.runGems,2*Math.floor(s.score/10000));
        console.log([strategy,trial,((stop||i+1)/60).toFixed(1),end?'loss':s.finishing?'finale':'active',
          s.shots,s.score,s.bestBlob,s.items.length,peak,direct,s.clearIndex,s.runGems,Number(s.mixedShapes),game,s.fieldScale].join(','));
      }
    }
  }
  assert.ok(Number.isFinite(s.score) && s.shots>0);
  assert.equal(s.boostersUsed,0);
  if (!mode && probe) return;
  return [mode,trial,end==='win'?'win':!end?'timeout':s.outOfMoves?'moves':'line',s.shots,
    ((stop || 18000)/60).toFixed(1),s.score,s.bestBlob,goal(mode),interval].join(',');
}
// node tests/playtest.mjs [seed index] [level numbers...]
const levels=process.argv.slice(3).map(Number);
if(!levels.length) for(let m=1;m<=lastLevel;m++) levels.push(m);
for(const m of levels) {
  const result=attempt(m,Number(process.argv[2]||0));
  if(result) console.log(result);
}
