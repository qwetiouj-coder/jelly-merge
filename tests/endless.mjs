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
const {clearSmall,advanceSweep,expandField}=await import('../src/play/endless.js');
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
    advanceSweep();
    const sweep=s.sweep;
    if(sweep && sweep.index<n){
      assert.ok(sweep.duration<=previous);
      previous=sweep.duration;
    }
    frames++;
  }
  assert.equal(s.sweep,null);
  assert.equal(s.score,10000+n*(n+3));
  assert.equal(s.items.length,0);
  assert.ok(frames<=48*n+1);
  console.log(n,'pops:',((frames-1)/60).toFixed(2),'seconds');
}
reset();
const original=s.current.r;
const j=createBlob(100,480,16);
addBody(j);
const radius=j.r, link=j.cons[0].rest, bead=j.hub.circleRadius;
s.score=99999;
expandField();
assert.equal(s.fieldScale,1);
s.score=100000;
s.nextClear=135000;
for(let i=0;i<45;i++) tick();
assert.equal(s.fieldScale,.8);
for(const [a,b] of [[j.r,radius],[j.hub.circleRadius,bead],[j.cons[0].rest,link],[s.current.r,original],[radiusFor(16),radius]]){
  assert.ok(Math.abs(a/b-.8)<1e-8);
}
assert.equal(j.hub.inertia,Infinity);
for(let i=0;i<150;i++) tick();
assert.ok(Number.isFinite(j.x+j.y));
assert.equal(s.zoomTicks,45);
for(const [mode,blitz] of [[1,false],[0,true],[0,false]]){
  s.mode=mode;reset(blitz);
  assert.equal(s.fieldScale,1);
  if(mode||blitz){
    s.score=150000;
    for(let i=0;i<60;i++) expandField();
    assert.equal(s.fieldScale,1);
  }
}
