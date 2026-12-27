import assert from 'node:assert/strict';
import Matter from '../vendor/matter.min.js';
const motion = {matches:false};
const node = { dataset: {openLevels:'all'}, style:{setProperty(){}}, append(){},
  setAttribute(){}, getContext(){return node}, parentElement:{style:{setProperty(){}}}, addEventListener(){} };
const values = new Map();
Object.assign(globalThis, {
  Matter, innerHeight:710, innerWidth:360, devicePixelRatio:1,
  document: {documentElement:node, body:node, getElementById:()=>node, createElement:()=>node},
  getComputedStyle:()=>({paddingTop:'0',paddingBottom:'0'}), addEventListener(){},
  Image:class {}, Path2D:class {}, matchMedia:()=>motion,
});
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v)
}});
const { session:s, screen, time } = await import('../src/core/state.js');
const { reset, tick } = await import('../src/play/session.js');
const { beginUltra } = await import('../src/play/endless.js');
const { guideThrow, replayGuide, unlockTool } = await import('../src/core/guide.js');
const { options, reduced, syncMotion, saveOptions, readValue, player } = await import('../src/core/storage.js');
const { bindInput } = await import('../src/play/input.js');
const { beginTool, selectTool } = await import('../src/play/boosters.js');
const { toolCenter } = await import('../src/core/viewport.js');
const { goal } = await import('../src/core/balance.js');
screen.page = '';
node.getBoundingClientRect = () => ({left:0,top:0,width:360,height:710});
node.setPointerCapture = () => {};
bindInput();
s.mode = 1;
reset();
for (let i=1;i<=4;i++) {
  s.shots=i;
  guideThrow(i===2 ? .5 : 0);
  assert.equal(s.learning,i<4);
  assert.equal(s.triedDrag,i>=2);
}
reset();
assert.equal(s.learning,false);
replayGuide();
reset();
assert.equal(s.learning,true);
for (const [i,mode] of [5,7,10].entries()) {
  s.mode=mode;
  reset();
  assert.equal(unlockTool(mode),i);
  const event={clientX:toolCenter(i),clientY:108,pointerId:1};
  const stock=player.stock[i];
  player.stock[i]=0;
  assert.ok(beginTool(event,event.clientX,event.clientY));
  selectTool(event);
  assert.ok(s.toolHintUntil>time.now);
  assert.equal(s.shots,0);
  player.stock[i]=stock;
}
for (const [os,setting] of [[false,true],[true,false],[false,false]]) {
  motion.matches=os;
  options.lessEffects=setting;
  syncMotion();
  saveOptions();
  assert.equal(reduced.matches,os||setting);
  assert.equal(node.dataset.motion,os||setting?'reduced':'full');
  assert.equal(readValue('jelly.options',{}).lessEffects,setting);
}

function finish(mode,presses) {
  s.mode=mode;
  reset();
  s.shots=6;
  s.score=mode===1 ? goal(1)-1 : 100000;
  if (s.items.length) s.items[0].rain=true;
  const bonus=s.items.reduce((sum,j)=>sum+(j.rain?0:j.v),0);
  const total=s.score+bonus;
  beginUltra();
  for (let frame=0;frame<500;frame++) {
    if (presses.includes(frame)) node.onpointerdown({button:0});
    const result=tick();
    if (result) {
      assert.equal(s.score,total);
      assert.equal(s.ultra.points,bonus);
      assert.equal(s.items.length,0);
      assert.equal(result,mode===1?'win':'loss');
      return frame;
    }
  }
  assert.fail('Ultra did not finish');
}
const normal=finish(1,[]), fast=finish(1,[0]);
assert.ok(fast<normal);
assert.equal(finish(1,[0,1]),1);
assert.equal(finish(1,[0,5]),5);
finish(0,[0,1]);
finish(32,[0,1]);
console.log('Tutorial, boosters, motion preference and ultra scoring passed');

// Exercise Web Audio scheduling without a sound card or network access.
const listeners={}, active=new Set();
let context, track, loudness=.25, ceiling;
document.addEventListener=(name,fn)=>{listeners[name]=fn};
globalThis.fetch=async()=>({ok:false});
class Param {
  value=1;
  events=[];
  cancelScheduledValues(){}
  setValueAtTime(value){this.value=value}
  linearRampToValueAtTime(value){this.value=value}
  setTargetAtTime(value,t){this.events.push([value,t]); this.value=value}
}
class AudioNode {
  gain=new Param();
  frequency=new Param();
  playbackRate=new Param();
  connect(target){this.output??=target; return target}
  start(){active.add(this)}
  stop(){active.delete(this)}
}
globalThis.Audio=class {
  constructor(){track=this}
  paused=true;
  currentTime=1;
  addEventListener(name,fn){this[name]=fn}
  async play(){this.paused=false}
  pause(){this.paused=true}
};
globalThis.window={AudioContext:class {
  constructor(){context=this}
  sampleRate=22050;
  currentTime=1;
  state='running';
  destination=new AudioNode();
  createGain(){return new AudioNode()}
  createMediaElementSource(){return this.source=new AudioNode()}
  createAnalyser(){
    return this.meter={getFloatTimeDomainData(samples){samples.fill(loudness)}};
  }
  createBufferSource(){return new AudioNode()}
  createWaveShaper(){return ceiling=new AudioNode()}
  createBiquadFilter(){return new AudioNode()}
  createBuffer(channels,length,rate){
    return {duration:length/rate,getChannelData:()=>new Float32Array(length)};
  }
}};
const audio=await import('../src/sound/effects.js');
s.mode=1;
reset();
audio.bindSound();
listeners.pointerdown();
assert.ok(ceiling.curve.every(v=>Math.abs(v)<.708));
const trim=context.source.output, slider=trim.output, duck=slider.output;
function measure(value){
  loudness=value;
  for(let i=0;i<30;i++) track.timeupdate();
  return trim.gain.value;
}
assert.match(track.src,/Ocean/);
assert.ok(Math.abs(measure(.25)-.58)<.001);
assert.equal(measure(0),.58);
s.mode=28;
audio.soundScene();
assert.match(track.src,/Jungle/);
assert.equal(trim.gain.value,1);
assert.equal(measure(.1),1.35);
s.mode=1;
audio.soundScene();
assert.equal(trim.gain.value,.58);
for (s.mode=67;s.mode<=72;s.mode++) {
  audio.soundScene();
  assert.ok(track.src.endsWith('/assets/music/christmas_relax_loop.mp3'));
}
s.mode=1;
audio.soundScene();
for (let i=0;i<100;i++) audio.arrivalSound(512);
assert.equal(active.size,3);
for (let i=0;i<100;i++) audio.mergeSound(8,4);
audio.mergeSound(8192,8);
audio.bonusSound(1);
audio.tap();
assert.equal(active.size,12);
assert.ok(duck.gain.events.some(([v])=>v===.57));
assert.equal(duck.gain.events.at(-1)[0],1);
assert.equal(slider.gain.value,.18);
document.hidden=true;
listeners.visibilitychange();
assert.equal(active.size,0);
assert.ok(track.paused);
document.hidden=false;
listeners.visibilitychange();
assert.equal(track.paused,false);
audio.prizeSound();
assert.ok(active.size>0);
s.paused=true;
audio.soundScene();
assert.equal(active.size,0);
assert.ok(track.paused);
console.log('Audio scheduling, scene trim, reward ducking and pause passed');
