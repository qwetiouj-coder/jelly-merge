import { petSound } from '../sound/effects.js';
import { $, S } from '../core/viewport.js';
import { reduced, getPet, readValue, saveValue } from '../core/storage.js';
import { calendarDay } from '../core/daily.js';
import { icon } from './pet-panels.js';

export function animate(el, frames, duration, easing='ease-out') {
  if (reduced.matches || !el) return;
  return el.animate(frames,{duration,easing});
}
export function bounce() {
  animate($('petActor').firstElementChild, ['scale(1)','scale(1.19,.8)','scale(.87,1.15)','scale(1.06,.94)','scale(1)']
    .map(transform=>({transform})),480);
}
let expressionTimer, flight;
export function expression(mood='',ms=0) {
  clearTimeout(expressionTimer);
  const el = $('petActor');
  el.dataset.emotion = mood;
  if (ms) expressionTimer = setTimeout(()=>el.dataset.emotion='',ms);
}
export function welcome() {
  const el = $('petActor');
  const today = calendarDay();
  const first = getPet() && readValue('jelly.pet.hello',-1)!==today;
  if (first) petSound('hello');
  if (first) saveValue('jelly.pet.hello',today);
  flight = animate(el, first ? [
    {transform:'translate(60vw,-13vh) scale(.08) rotate(-17deg)',opacity:.25},
    {transform:'translate(9vw,-9vh) scale(.27)',offset:.37,opacity:.85},
    {transform:'translate(-2vw,0) scale(1.13) rotate(7deg)',offset:.8},
    {transform:'none'},
  ] : [{transform:'translateX(78vw) rotate(-20deg)'},{transform:'translateX(-4vw) rotate(5deg)',offset:.77},
    {transform:'none'}],first?1050:570);
  if (first && !reduced.matches) {
    const hand = el.querySelector('.petWave');
    const side = hand?.closest('.left') ? -1 : 1;
    hand?.animate([0,-65,-105,-60,-107,-58,-103,0].map(a=>({transform:'rotate('+side*a+'deg)'})),
      {duration:1270,delay:820,easing:'ease-in-out'});
  }
}
function specks(rect, kind) {
  if (reduced.matches) return;
  const hearts = kind==='heart', water = kind==='water';
  for (let i=0;i<(hearts?6:11);i++) {
    const el = document.createElement('span');
    const t = i/(hearts?5:10)-.5;
    el.className='petSpeck '+kind;
    if (hearts) el.textContent='♥';
    const side=i%2 ? 1 : -1;
    const origin=hearts ? .5+side*.24 : .5;
    el.style.left=rect.left+rect.width*origin+'px';
    el.style.top=rect.top+rect.height*(hearts ? .4 : .32)+'px';
    document.body.append(el);
    const x = rect.width*(hearts ? side*(.13+.05*Math.floor(i/2)) : t*(water ? .6 : 1));
    const size = .65+(i%4)*.17;
    const frame = (dx,dy,opacity) => ({transform:`translate(${dx}px,${dy}px) scale(${size})`,opacity});
    el.animate([frame(water?rect.width*.25:0,water?-45*S:0,0),
      frame(x*.55,water?-5*S:-(hearts?44:15+i%3*6)*S,1),
      frame(x,(hearts?-92+i%2*14:16)*S,0)],{
      duration:hearts?850:520,delay:i*(hearts?68:29),easing:'ease-out',
    }).onfinish=()=>el.remove();
  }
}
export function splash(rect) { specks(rect,'water'); }
export function eat(tile, start) {
  petSound('eat');
  const el = $('petActor'), rect = el.getBoundingClientRect();
  expression('chew',1050);
  if (reduced.matches) return;
  const art = document.createElement('div');
  art.className = 'petFly';
  art.innerHTML = icon(tile);
  document.body.append(art);
  const mouth = el.querySelector('.petMouth').getBoundingClientRect();
  const x = mouth.x+mouth.width/2, y = mouth.y+mouth.height/2;
  const key = (x,y,k) => ({transform:`translate(${x}px,${y}px) translate(-50%,-50%) scale(${k})`});
  art.animate([key(start.x,start.y,1),key(x,y,.85),key(x+4,y-2,.55),key(x,y,.32),key(x,y,.01)],
    {duration:570,easing:'ease-out'}).onfinish=()=>art.remove();
  specks(rect,'heart');
}

const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
let held, frame, carry, swipe, drift, winkNext = false;
function lookAt(dx,dy) {
  if (reduced.matches) return;
  const el=$('petActor');
  el.classList.add('tracking');
  el.style.setProperty('--look',clamp(dx,-3.8,3.8)+'px');
  el.style.setProperty('--lookY',clamp(dy,-2.8,2.8)+'px');
}
function releaseGaze() {
  const el=$('petActor');
  el.classList.remove('tracking');
  el.style.removeProperty('--look');
  el.style.removeProperty('--lookY');
}
function reactToTap(el) {
  if (winkNext) {
    animate(el.firstElementChild, [
      {transform:'none'},
      {transform:'translateY(4%) scale(1.09,.9)'},
      {transform:'translateY(-13%) rotate(-12deg) scale(.96,1.08)'},
      {transform:'translateY(1%) rotate(5deg) scale(1.04,.96)'},
      {transform:'none'},
    ],650,'ease-in-out');
    expression('wink',640);
  } else {
    bounce();
    expression('joy',620);
  }
  winkNext=!winkNext;
  specks(el.getBoundingClientRect(),'heart');
}
function clearCarry() {
  releaseGaze();
  carry?.art.remove();
  carry?.target?.classList.remove('petTarget');
  carry = null;
  $('petRoom').classList.remove('carrying');
}
export function resetPosition() {
  cancelAnimationFrame(frame);
  drift=null;
  flight?.cancel();
  clearCarry();
  expression();
  // Commit a drop even if a tap or panel interrupts the spring settling.
  if (held?.released) {
    const {cx,cy,x,y,room}=held;
    const point={x:100*(cx+x.goal)/room.width,y:100*(cy+y.goal)/room.height};
    if (layout==='') resting=point;
    place(point);
  }
  held=swipe=null;
  const el=$('petActor');
  el.style.removeProperty('animation-play-state');
  el.style.removeProperty('transform');
  el.style.removeProperty('--hem-tilt');
}

// Keep the room position when a sheet temporarily makes room for its controls.
let resting, layout;
export function petLayout(key) {
  if (layout===key) return;
  resetPosition();
  layout=key;
  place(key==='' ? resting : null);
}
function place(point) {
  const el=$('petActor');
  el.classList.toggle('placed',!!point);
  el.style.left=point ? point.x+'%' : '';
  el.style.top=point ? point.y+'%' : '';
}

function spring(axis,dt,gain,drag) {
  axis.v+=((axis.goal-axis.pos)*gain-axis.v*drag)*dt;
  axis.pos+=axis.v*dt;
  if (axis.pos<axis.min || axis.pos>axis.max) {
    axis.pos=clamp(axis.pos,axis.min,axis.max);
    axis.v*=-.36;
  }
}
function step(now) {
  const d=held;
  if (!d) return;
  const el=$('petActor');
  const elapsed=clamp((now-d.last)/1000,.001,.04);
  d.last=now;
  const {x,y,squeeze}=d;
  if (!d.released && !d.moved && now-d.start>180) {
    if (squeeze.goal===0) expression('surprise');
    squeeze.goal=-.24;
    d.angle=Math.PI/2;
  }
  for (let remaining=elapsed;remaining>0;remaining-=.008) {
    const dt=Math.min(.008,remaining);
    for (const axis of [x,y]) spring(axis,dt,d.released?140:405,d.released?14:29);
    spring(squeeze,dt,d.released?215:470,d.released?12:30);
  }
  const dx=x.goal-x.pos, dy=y.goal-y.pos;
  const speed=Math.hypot(dx,dy)/d.size;
  const pull=1+Math.min(reduced.matches ? .04 : .32,speed*.62);
  const tilt=reduced.matches?0:clamp(x.v/d.size*2,-11,11);
  const deform=(angle,k)=>`rotate(${angle}rad) scale(${k},${1/Math.sqrt(k)}) rotate(${-angle}rad)`;
  if (d.moved) lookAt(dx*.12,dy*.1);
  el.style.setProperty('--hem-tilt',clamp(tilt*.23,-1.7,1.7)+'deg');
  el.style.transform=`translate(${x.pos}px,${y.pos}px) ${deform(Math.atan2(dy,dx),pull)} ${deform(d.angle,1+squeeze.pos)} rotate(${tilt}deg)`;
  if (d.released && (reduced.matches || now-d.released>1100 ||
    (Math.hypot(dx,dy,x.v*.05,y.v*.05)<.6 && Math.abs(squeeze.pos)+Math.abs(squeeze.v)*.05<.006))) {
    resetPosition();
    return;
  }
  frame=requestAnimationFrame(step);
}

const axis=(pos,min,max)=>({pos,goal:pos,v:0,min,max});
// A pan gives the pet a short impulse in screen space. Its resting point
// belongs to the player, so neither the slider nor the swipe overwrites it.
export function followRoom(delta) {
  if (reduced.matches || held || carry || layout!=='') return;
  const el=$('petActor');
  if (!drift) {
    const room=$('petRoom').getBoundingClientRect(),r=el.getBoundingClientRect();
    const margin=r.width*.41, x=r.left+r.width/2-room.left;
    drift={last:performance.now(),size:r.width,
      x:axis(0,Math.min(0,margin-x),Math.max(0,room.width-margin-x)),
      y:axis(0,Math.min(0,room.top+room.height*.12+margin-r.top-r.height/2),0)};
    el.style.animationPlayState='paused';
    frame=requestAnimationFrame(fly);
  }
  const {x,y,size}=drift;
  x.v=clamp(x.v+delta*size*.14,-size*4,size*4);
  y.v=clamp(y.v-Math.abs(delta)*size*.06,-size*2,size*2);
}
function fly(now) {
  if (!drift) return;
  const {x,y,size,last}=drift;
  const el=$('petActor');
  if ($('petRoom').hidden || reduced.matches) return resetPosition();
  for(let left=clamp((now-last)/1000,0,.045); left>0; left-=.008) {
    spring(x,Math.min(left,.008),66,10);
    spring(y,Math.min(left,.008),86,12);
  }
  drift.last=now;
  const lean=clamp(x.v/size*5,-14,14);
  const k=1+Math.min(.13,Math.abs(x.v)/size*.05);
  lookAt(x.v*.024,y.v*.018);
  el.style.setProperty('--hem-tilt',-lean*.15+'deg');
  el.style.transform=`translate(${x.pos}px,${y.pos}px) rotate(${lean}deg) scale(${k},${1/k})`;
  if (Math.hypot(x.pos,y.pos,x.v*.1,y.v*.1)<.45) {
    drift=null;
    releaseGaze();
    el.style.removeProperty('animation-play-state');
    el.style.removeProperty('transform');
    el.style.removeProperty('--hem-tilt');
    return;
  }
  frame=requestAnimationFrame(fly);
}
function pickUp(e) {
  const el=$('petActor');
  const prev=el.getBoundingClientRect();
  resetPosition();
  el.style.animationPlayState='paused';
  const room=$('petRoom').getBoundingClientRect(), r=el.getBoundingClientRect();
  const floor=($('petSheet').hidden?$('roomScroll'):$('petSheet')).getBoundingClientRect().top;
  const cx=r.x+r.width/2-room.x, cy=r.y+r.height/2-room.y;
  const half=r.width/2;
  const upper=Math.min(room.height*.11+half,floor-room.top-half,cy);
  const now=performance.now();
  held={last:now,start:now,room,cx,cy,size:r.width,angle:0,moved:false,
    fingers:new Map([[e.pointerId,e]]),startX:e.clientX,startY:e.clientY,
    x:axis(prev.x+prev.width/2-room.x-cx,half-cx,room.width-half-cx),
    y:axis(prev.y+prev.height/2-room.y-cy,upper-cy,floor-room.top-half-cy),
    squeeze:axis(0,-.45,.72),lastMove:now};
  held.originX=held.x.pos;
  held.originY=held.y.pos;
  el.setPointerCapture(e.pointerId);
  frame=requestAnimationFrame(step);
}

function pinch(d,e) {
  petSound('pinch');
  const [a]=d.fingers.values();
  d.fingers.set(e.pointerId,e);
  d.moved=true;
  d.originX=d.x.goal;
  d.originY=d.y.goal;
  d.startX=(a.clientX+e.clientX)/2;
  d.startY=(a.clientY+e.clientY)/2;
  d.span=Math.max(12,Math.hypot(e.clientX-a.clientX,e.clientY-a.clientY));
  $('petActor').setPointerCapture(e.pointerId);
  expression('surprise');
}
function movePet(d,e) {
  d.fingers.set(e.pointerId,e);
  const [a,b]=d.fingers.values();
  const dx=(b?(a.clientX+b.clientX)/2:a.clientX)-d.startX;
  const dy=(b?(a.clientY+b.clientY)/2:a.clientY)-d.startY;
  if (!d.moved && Math.hypot(dx,dy)<6*S) return;
  if (!d.moved) { expression('surprise'); petSound('drag'); }
  d.moved=true;
  d.lastMove=performance.now();
  if (b) {
    const vx=b.clientX-a.clientX, vy=b.clientY-a.clientY;
    if (Math.hypot(vx,vy)>6) d.angle=Math.atan2(vy,vx);
    d.squeeze.goal=clamp(Math.hypot(vx,vy)/d.span-1,-.41,.63);
  } else d.squeeze.goal=0;
  d.x.goal=clamp(d.originX+dx,d.x.min,d.x.max);
  d.y.goal=clamp(d.originY+dy,d.y.min,d.y.max);
}
function letGo(d,e) {
  d.fingers.delete(e.pointerId);
  d.squeeze.goal=0;
  const [other]=d.fingers.values();
  if (other) {
    d.startX=other.clientX;
    d.startY=other.clientY;
    d.originX=d.x.goal;
    d.originY=d.y.goal;
  } else if (d.moved || d.squeeze.pos<-.08) {
    d.released=performance.now();
    // Carry a flick a little farther, with a damped rebound at the edges.
    if (!reduced.matches && d.released-d.lastMove<90) {
      for (const a of [d.x,d.y]) {
        const travel=clamp(a.v*.065,-d.size*.35,d.size*.35);
        a.goal=clamp(a.goal+travel,a.min,a.max);
      }
    }
    petSound('release');
    expression('joy',720);
  } else {
    resetPosition();
    petSound('tap');
    reactToTap($('petActor'));
  }
}
function aim(e) {
  const c=carry;
  c.art.style.transform=`translate(${e.clientX}px,${e.clientY}px) translate(-50%,-64%)`;
  if (Math.hypot(e.clientX-c.x,e.clientY-c.y)<6*S && !c.moved) return;
  c.moved=true;
  if (c.food) {
    const r=c.actorRect;
    lookAt(((e.clientX-r.left)/r.width-.5)*8,((e.clientY-r.top)/r.height-.56)*7);
  }
  const hit=document.elementFromPoint(e.clientX,e.clientY);
  let target=hit?.closest(c.food?'#petActor':'[data-pot]');
  if (target && !c.food && getPet().pots[+target.dataset.pot]) target=null;
  if (target!==c.target) {
    c.target?.classList.remove('petTarget');
    target?.classList.add('petTarget');
    c.target=target;
    if (c.food) expression(target?'yum':'');
  }
}
export function bindTouch({drop,exit,toast,play}) {
  const el=$('petActor'), box=$('petRoom');
  box.onpointerdown=e=>{
    if (box.dataset.panel==='place') return;
    if (held && !held.released) {
      if (e.pointerType==='touch' && held.fingers.size===1 && !e.target.closest('#petSheet,#petDock')) pinch(held,e);
      return;
    }
    if (!e.isPrimary || e.button!==0) return;
    const source=e.target.closest('[data-feed],[data-seed]');
    if (source && !source.disabled) {
      resetPosition();
      const food=source.hasAttribute('data-feed');
      const crop=Number(food?source.dataset.feed:source.dataset.seed);
      const art=document.createElement('div');
      art.className='petFly';
      art.innerHTML=icon(crop+(food?2:5));
      document.body.append(art);
      carry={id:e.pointerId,food,crop,art,x:e.clientX,y:e.clientY};
      box.classList.add('carrying');
      if (food) carry.actorRect=el.getBoundingClientRect();
      box.setPointerCapture(e.pointerId);
      aim(e);
    } else if (el.contains(e.target)) pickUp(e);
    else if ($('roomScroll').value==='100' && !e.target.closest('button,input,#petSheet,#petDock')) swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  box.onpointermove=e=>{
    if (carry?.id===e.pointerId) return aim(e);
    if (held?.fingers.has(e.pointerId)) movePet(held,e);
  };
  box.onpointerup=e=>{
    if (carry?.id===e.pointerId) {
      aim(e);
      const c=carry;
      clearCarry();
      expression();
      if (c.moved && c.target) drop(c.food,c.crop,c.target,{x:e.clientX,y:e.clientY});
      else toast(c.food?'Перетащи овощ на блобика':'Перетащи семена в пустой горшок');
    } else if (held?.fingers.has(e.pointerId)) {
      if (held.fingers.size===1) play(held.moved);
      letGo(held,e);
    } else if (swipe?.id===e.pointerId) {
      if (swipe.x-e.clientX>Math.max(42*S,Math.abs(swipe.y-e.clientY)*1.3)) exit();
      swipe=null;
    }
  };
  box.onpointercancel=e=>{
    if (held?.fingers.has(e.pointerId) || e.pointerId===carry?.id || e.pointerId===swipe?.id) resetPosition();
  };
  box.addEventListener('lostpointercapture',e=>{
    if (e.pointerId===carry?.id || held?.fingers.has(e.pointerId)) resetPosition();
  });
  addEventListener('blur',()=>{ if (carry || held || swipe) resetPosition(); });
}
export function plantDust(rect) { specks(rect,'soil'); }
