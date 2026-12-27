// node --expose-gc tests/performance.mjs (Node 22+). Synthetic CPU timings
// for simulation + aiming only. Canvas, sound and device FPS are excluded.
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
const { session:s, screen, time } = await import('../src/core/state.js');
const { reset, tick } = await import('../src/play/session.js');
const { addBody, createBlob, pruneRemoved } = await import('../src/physics/blobs.js');
const { updateGuide } = await import('../src/play/shots.js');
const { beginUltra } = await import('../src/play/endless.js');
screen.page = '';
function setup(mode,n,merge=false){
  let seed=127;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  time.now=0;
  s.mode=mode;
  reset();
  for(const blob of s.items) blob.gone=true;
  pruneRemoved();
  if(mode===66) s.vortex=132;
  if(!mode) {
    s.score=110000;
    s.nextClear=135000;
    s.clearStep=40000;
  }
  const cols=n>60?9:8;
  for(let i=0;i<n;i++){
    const j=createBlob(180+(i%cols-(cols-1)/2)*38,638-Math.floor(i/cols)*39,2,false);
    if(mode===70) j.gift=true;
    j.gray=!merge; // Keep blob count constant in sustained stress cases.
    addBody(j,Math.random()*.4-.2,0);
  }
  assert.equal(s.items.length, n);
}
function report(name,samples){
  samples.sort((a,b)=>a-b);
  const mid=samples[Math.floor(samples.length*.5)],p95=samples[Math.floor(samples.length*.95)];
  assert.ok(s.items.every(j=>Number.isFinite(j.hub.position.x+j.hub.position.y)));
  console.log(name,mid.toFixed(3),p95.toFixed(3),s.items.length,s.score,s.items.reduce((v,j)=>v+j.hub.position.y,0).toFixed(8));
}
function run(name,mode,n,steps=85,merge=false){
  setup(mode,n,merge);
  const samples=[];
  for(let i=0;i<steps;i++){
    s.resting=false;
    const start=performance.now();
    tick();
    updateGuide();
    if(merge||i>=20) samples.push(performance.now()-start);
    assert.ok(!s.finishing);
  }
  if(merge) {
    assert.ok(s.mergesMade > 0);
    assert.equal(s.items.reduce((sum,j)=>sum+j.v,0),n*2);
  } else assert.equal(s.items.length,n);
  if(mode===70) assert.ok(s.winter.links.length);
  report(name,samples);
}
console.log('scenario median_ms p95_ms remaining score sumY');
run('warmup',0,30,60);
for(const n of [30,60,100]) run('endless'+n,0,n);
run('cross',7,30);
run('gears',51,30);
run('vortex',66,30);
run('toffee',70,30);
run('chain',1,60,45,true);
setup(0,100);
beginUltra();
let frames=0;
while(!tick() && frames<1600) frames++;
assert.ok(frames<1600 && !s.items.length);
assert.equal(s.score,110200);
console.log('ultra',frames,s.score);

if (global.gc) {
  // Check retained memory after a warm-up and a second block of resets.
  const {releaseWorld} = await import('../src/play/session.js');
  const cycle = () => {
    for(let i=0;i<60;i++){
      s.mode=[0,7,51,66,70][i%5];
      reset();
      tick();
      updateGuide();
      releaseWorld?.();
    }
    global.gc();
    return process.memoryUsage().heapUsed;
  };
  cycle();
  const before = cycle(), after = cycle();
  console.log('heap delta after 60 additional resets (KiB)', Math.round((after-before)/1024));
}
