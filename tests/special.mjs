import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

const { node } = setupBrowser();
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
const {winterTick,winterTurn,restoreWinter,stick}=await import('../src/physics/winter.js');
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
// A compressed toffee cluster from a landing after a merge. Even old
// saves with short bonds must settle without throwing or breaking candy.
empty(70);
const cluster=[[128,187,552],[16,118,557],[16,197,624],[2,136,519],[4,243,596],[4,144,606,'cane']];
for(const [v,x,y,shape] of cluster) {
  const j=createBlob(x,y,v,false,shape);
  addBody(j,(564-y)*.058,(x-173)*.058);
}
for(const [a,b] of [[0,1],[0,2],[0,3],[0,4],[0,5],[1,3],[1,5],[2,4],[2,5]]) {
  stick(s.items[a],s.items[b]);
}
s.winter.links[0].length=69;
restoreWinter();
assert.ok(s.winter.links[0].length>=s.items[0].r+s.items[1].r);
for(let t=0;t<360 && !s.resting;t++) tick();
assert.ok(s.resting);
assert.equal(s.items.length,cluster.length);
assert.ok(s.winter.links.length>=9);

empty(11);
s.score=2460;
tick();
assert.equal(s.fanAt,3000);
assert.ok(s.gust);
s.score=4080;
for(let t=0;t<70;t++) tick();
assert.equal(s.fanAt,5000);
assert.equal(s.gust,0);
s.score=5020;
tick();
assert.ok(s.gust);
assert.equal(s.fanAt,6000);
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
