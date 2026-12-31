import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
import { vessels } from '../src/core/vessels.js';
const {node}=setupBrowser({width:360,height:800});
node.getContext=()=>new Proxy({},{get:()=>()=>false});
const {session:s,screen}=await import('../src/core/state.js');
const {tick,reset}=await import('../src/play/session.js');
const {bindInput}=await import('../src/play/input.js');
const {predict}=await import('../src/play/shots.js');
const {progressValue,goalReached}=await import('../src/core/rules.js');
const {addBody,createBlob}=await import('../src/physics/blobs.js');
const {rating}=await import('../src/core/stars.js');

node.getBoundingClientRect=()=>({left:0,top:0,width:360,height:710});
node.setPointerCapture=()=>{};
bindInput();
screen.page='';
s.mode=27;
reset();
const shoot=(x,dx=0,dy=0)=>{
  const e={button:0,pointerId:1,clientX:x,clientY:153};
  node.onpointerdown(e);
  node.onpointerup({...e,clientX:x+dx,clientY:153+dy});
};
const walls=()=>s.engine.world.bodies.filter(b=>b.vessel!=null).length;
assert.equal(walls(),15);
assert.ok(!s.puzzle && !s.engine.world.bodies.some(b=>b.mat));
assert.deepEqual(vessels.map(v=>v.target),[32,32,64,128,128]);
assert.ok(predict({...s.current,x:96}).at(-1)[1]<336);
shoot(23);
for(let f=0;f<120;f++) tick();
assert.equal(s.items.length,0,'a missed shot leaves the field');
assert.equal(s.engine.world.bodies.length,18);
assert.equal(s.engine.world.constraints.length,0);
shoot(87,8,90);
assert.ok(s.items[0].hub.velocity.x>0 && s.items[0].parts.length>1);
for(let f=0;f<80;f++) tick();
assert.ok(s.items[0].y<336);
s.score=99999;
s.resting=false;
assert.ok(!goalReached());
addBody(createBlob(180,420,32));
addBody(createBlob(264,300,32));
tick();
assert.equal(progressValue(),1);
assert.ok(s.items.some(b=>b.v===32),'a different target leaves the blob in play');
assert.equal(walls(),12);
assert.ok(predict({...s.current,x:264}).at(-1)[1]>500);
reset();

// Play a complete round with the same gestures and cooldown as on a phone.
let seed=18;
Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
reset();
let end;
for(let f=0;f<11000 && !end;f++) {
  if(s.current && !s.finishing && f%39===0) {
    assert.ok([2,4].includes(s.current.v) && [2,4].includes(s.preview.v));
    shoot(vessels[s.vessels.indexOf(null)].x,0,97);
  }
  end=tick();
}
assert.equal(end,'win');
assert.equal(progressValue(),5);
assert.equal(walls(),0);
assert.equal(s.boostersUsed,0);
assert.equal(rating(27,s.shots),3);
console.log('Ocean 27 cleared with physical throws:',s.shots,'score:',s.score);
