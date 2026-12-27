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
const {input,PHYSICS_MS}=await import('../src/core/state.js');
const {drawValue}=await import('../src/core/balance.js');
const {radiusFor}=await import('../src/core/rules.js');
const {touch,doMerges}=await import('../src/play/merges.js');
const {launch,predict}=await import('../src/play/shots.js');
const {settle}=await import('../src/physics/pile.js');
screen.page='';

function empty(mode=1) {
  s.mode=mode;
  reset();
  for(const item of s.items) item.gone=true;
  pruneRemoved();
}
function blob(v,x,y) {
  const b=createBlob(x,y,v);
  addBody(b);
  b.age=20;
  return b;
}
function collide(a,b) {
  touch({bodyA:a.hub,bodyB:b ? b.hub : {position:{y:670}}});
}

for (const first of ['pair','floor','wrong','passive','vortex']) {
  empty();
  const a=blob(4,120,400), b=blob(4,120,456);
  if(first!=='passive') a.shotId=1;
  if(first==='vortex') s.vortex=50;
  if(first==='floor') collide(a,null);
  if(first==='wrong') collide(a,blob(8,60,400));
  collide(b,a);
  collide(a,b);
  doMerges();
  assert.equal(s.score,first==='pair'?12:8,first);
  assert.equal(s.combo,1);
  const c=s.items.at(-1);
  c.age=3;
  collide(c,blob(8,180,456));
  doMerges();
  assert.equal(s.combo,2);
  assert.equal(s.score,first==='pair'?44:40);
}
empty();
const double=blob(4,140,315), twin=blob(8,190,315);
double.shotId=twin.shotId=1;
collide(double,twin);
collide(double,blob(4,140,370));
doMerges();
assert.equal(s.score,12);

// Vertical pile: 2 is exposed, 4 covered, 8 absent. No changes to the preview.
const items=[{v:2,x:160,y:350,r:30},{v:4,x:160,y:420,r:25}];
const state={mode:7,items,bag:[],nextValue:32};
const original=Math.random;
const counts={2:0,4:0,8:0};
for(let i=0;i<100;i++){
  Math.random=()=>(i+.5)/100;
  state.bag=[2,4,8];
  state.difficultDraws=0;
  counts[drawValue(state)]++;
}
assert.deepEqual(counts,{2:40,4:40,8:20});
state.bag=[2,4,8];
state.difficultDraws=0;
assert.deepEqual([drawValue(state),drawValue(state),drawValue(state)],[8,4,2]);
assert.equal(state.nextValue,32);
Math.random=original;

// Simulate the same first throw the player makes, through the real Matter engine.
empty();
const target=blob(2,180,640);
s.current.x=target.x;
input.power=.9; input.dy=1; input.dx=0;
const path=predict(s.current);
assert.equal(s.items.length,1);
const shot=launch(s.engine.world,s.current);
s.current=null;
for(let i=0;i<60&&!s.score;i++){
  tick();
  if (i<8) assert.ok(Math.abs(shot.y-path[i][1])<.001);
}
assert.equal(s.score,6);
assert.ok(Math.abs(PHYSICS_MS*120-1150)<1e-8);
empty(7);
assert.ok(Math.abs(radiusFor(2)-21.6*1.07)<.001);
empty(12);
assert.ok(Math.abs(radiusFor(2)-21.6)<.001);
for(let i=0;i<25;i++) settle();
assert.ok(!s.resting);
settle();
assert.ok(s.resting);
console.log('First contact, chain scoring, 40/40/20, forecast, radius and settling passed');
