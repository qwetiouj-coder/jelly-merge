// Node 22+. Headless Matter playthrough, canvas hit testing, audio and rendering omitted.
// CSV columns: level, seed index, outcome, throws, active seconds, score, best blob, goal, throw interval in ticks.
// Set SHOT_TICKS=80 to play more slowly. A timeout is inconclusive, never a loss.
import assert from 'node:assert/strict';
import Matter from '../vendor/matter.min.js';
const node = { dataset: {openLevels:'all'}, style:{setProperty(){}}, append(){},
  setAttribute(){}, getContext(){return node}, parentElement:{style:{setProperty(){}}}, addEventListener(){} };
node.getContext=()=>new Proxy({}, {get:()=>()=>false});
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
const { session:s, screen, time } = await import('../src/core/state.js');
const { reset, tick } = await import('../src/play/session.js');
const { bindInput } = await import('../src/play/input.js');
const { goal } = await import('../src/core/balance.js');
// Compare placement strategies without changing the engine or the launch rate.
// Example: STRATEGY=center SHOT_TICKS=34 node tests/playtest.mjs 0 7 12 47 66
const strategy = process.env.STRATEGY || 'aim';
assert.ok(['aim','center','scatter'].includes(strategy));
const interval = Number(process.env.SHOT_TICKS || 40);
assert.ok(Number.isInteger(interval) && interval >= 34);
const { lastLevel } = await import('../src/core/cloud.js');
node.getBoundingClientRect=()=>({left:0,top:0,width:360,height:710});
node.setPointerCapture=()=>{};
bindInput();
screen.page='';

// One simple player: match exposed values, otherwise find the emptiest column.
// Only use pointer events. Never move bodies or force a score or outcome.
function aim() {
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
    const score=top+(match ? 550-Math.abs(x-hit.x)*3 : 0)+Math.random()*18;
    if(score>best) { target=x; best=score; }
  }
  // Keep the random draws above identical for all three policies.
  if (strategy==='center') target=180;
  if (strategy==='scatter') target=28+((s.shots*137)%304);
  const e={button:0,pointerId:1,clientX:target,clientY:153};
  node.onpointerdown(e);
  node.onpointerup({...e,clientY:strategy==='aim'?268:153});
}
function attempt(mode, trial) {
  let seed=127+mode*731+trial*569;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  s.mode=mode;
  time.now=0;
  reset();
  let end, next=0, stop=0;
  for(let i=0;i<18000&&!end;i++) {
    if(s.finishing) {s.ultra.fast=true; stop ||= i;}
    else if(s.current && i>=next && !s.engine.wild?.swap){
      aim();
      next=i+interval;
    }
    end=tick();
  }
  assert.ok(Number.isFinite(s.score) && s.shots>0);
  assert.equal(s.boostersUsed,0);
  return [mode,trial,end==='win'?'win':!end?'timeout':s.outOfMoves?'moves':'line',s.shots,
    ((stop || 18000)/60).toFixed(1),s.score,s.bestBlob,goal(mode),interval].join(',');
}
// node tests/playtest.mjs [seed index] [level numbers...]
const levels=process.argv.slice(3).map(Number);
if(!levels.length) for(let m=1;m<=lastLevel;m++) levels.push(m);
for(const m of levels) console.log(attempt(m,Number(process.argv[2]||0)));
