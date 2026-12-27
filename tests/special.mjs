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
const {touch,doMerges}=await import('../src/play/merges.js');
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
const {winterTick,winterTurn,restoreWinter}=await import('../src/physics/winter.js');
const {cloudContact}=await import('../src/physics/cloud.js');
const {spaceTick}=await import('../src/physics/space.js');
const {bindInput}=await import('../src/play/input.js');
for(let mode=67;mode<=72;mode++){
  s.mode=mode;
  reset();
  assert.ok([s.current,s.preview,...s.items].every(j=>j.hard));
  const cane=createBlob(180,235,2,false,'cane');
  addBody(cane);
  assert.equal(cane.parts.length,1);
  assert.equal(cane.hub.parts.length,10);
  for(let i=0;i<55;i++) tick();
  assert.ok(s.items.every(j=>Number.isFinite(j.y)&&j.hard));
}
empty(72);
const old=createBlob(130,300,4);
old.hard=false;
addBody(old);
restoreWinter();
assert.ok(old.hard && old.parts.length===1);
time.now+=5;
// The first merge starts the chain. The next 3 and then 4 qualifying
// merges trigger two regular bonuses, each of which should drop one gift.
for(const v of [2,4,8,16,32,64,128,256]){
  const a=blob(v,180,300), b=blob(v,180,310);
  touch({bodyA:a.hub,bodyB:b.hub});
  doMerges();
}
assert.equal(s.winter.pendingGifts,2);
for(let i=0;i<35;i++) winterTick();
const gifts=()=>s.items.filter(j=>j.gift).length;
assert.equal(gifts(),2);
for(s.shots=1;s.shots<=3;s.shots++){
  winterTurn(s.current);
  assert.equal(gifts(),s.shots===3?0:2);
}
for(const [x,y,eaten] of [[2,4,true],[8,4,true],[8,16,true],[128,256,true],[8,2,false],[8,8,false]]){
  empty(60);
  const a=blob(x,110,300), b=blob(y,130,300);
  const pair={bodyA:a.hub,bodyB:b.hub};
  cloudContact(pair);
  cloudContact(pair);
  doMerges();
  assert.equal(s.items.length,eaten?1:2);
  assert.equal(s.score,eaten?Math.min(x,y)*10:0);
  if(eaten) assert.equal(s.items[0].v,Math.max(x,y));
}
empty(65);
bindInput();
node.setPointerCapture=()=>{};
node.getBoundingClientRect=()=>({top:0,left:0,width:360,height:720});
for(let i=1;i<=6;i++){
  const p=s.portal, x=p.floor, y=p.height;
  const e={button:0,pointerId:i,clientX:180,clientY:280};
  node.onpointerdown(e);
  node.onpointerup(e);
  assert.equal(s.shots,i);
  assert.equal(!!p.slide,i%3===0);
  spaceTick();
  if(p.slide) assert.ok(Math.abs(x-p.floor)>0 && Math.abs(x-p.floor)<2);
  for(let k=0;k<36;k++) tick();
  assert.equal(Math.abs(p.floor-x)>=53.99 && Math.abs(p.height-y)>=53.99,i%3===0);
}
console.log('Winter solids, gifts, hungry pairs and portal turns passed');
