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
    hand?.animate([0,-65,-105,-60,-107,-58,-103,0].map(a=>({transform:'rotate('+a+'deg)'})),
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
let held, frame, carry, swipe, winkNext = false;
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
  flight?.cancel();
  clearCarry();
  expression();
  held=swipe=null;
  const el=$('petActor');
  el.style.removeProperty('animation-play-state');
  el.style.removeProperty('transform');
  el.style.removeProperty('--hem-tilt');
}

// Motion follows a damped spring while held and carries release velocity.
// Rebound against the room edges and return to the paused idle orbit.
function step(now) {
  const d=held;
  if (!d) return;
  const el=$('petActor');
  const elapsed=clamp((now-d.last)/1000,.001,.04);
  d.last=now;
  for (let remaining=elapsed;remaining>0;remaining-=.008) {
    const dt=Math.min(.008,remaining);
    for (const axis of [d.x,d.y]) {
      const gain=d.released?89:390, drag=d.released?10:29;
      axis.v+=((axis.goal-axis.pos)*gain-axis.v*drag)*dt;
      axis.pos+=axis.v*dt;
      if (axis.pos<axis.min || axis.pos>axis.max) {
        axis.pos=clamp(axis.pos,axis.min,axis.max);
        axis.v*=-.43;
      }
    }
  }
  const {x,y}=d;
  const dx=x.goal-x.pos, dy=y.goal-y.pos;
  const angle=Math.atan2(dy,dx);
  const stretch=1+Math.min(reduced.matches ? .05 : .42, Math.hypot(dx,dy)/d.size*.65);
  if (d.moved) lookAt(dx*.12,dy*.1);
  const tilt=reduced.matches?0:clamp(x.v/d.size*2,-11,11);
  el.style.setProperty('--hem-tilt',clamp(tilt*.23,-1.7,1.7)+'deg');
  el.style.transform=`translate(${x.pos}px,${y.pos}px) rotate(${angle}rad) scale(${stretch},${1/Math.sqrt(stretch)}) rotate(${-angle}rad) rotate(${tilt}deg)`;
  if (d.released && (reduced.matches || Math.hypot(dx,dy)+Math.hypot(x.v,y.v)*.05<.8 || now-d.released>1250)) {
    resetPosition();
    return;
  }
  frame=requestAnimationFrame(step);
}
function pickUp(e) {
  const el=$('petActor');
  const prev=el.getBoundingClientRect();
  resetPosition();
  el.style.animationPlayState='paused';
  const base=$('petRoom').getBoundingClientRect(), r=el.getBoundingClientRect();
  const bottom=($('petSheet').hidden?$('petDock'):$('petSheet')).getBoundingClientRect().top;
  const axis=(pos,min,max) => ({pos,goal:pos,v:0,min:Math.min(0,min),max:Math.max(0,max)});
  held={id:e.pointerId, last:performance.now(), size:r.width, startX:e.clientX,startY:e.clientY,
    x:axis(prev.x-r.x, base.left-r.left, base.right-r.right),
    y:axis(prev.y-r.y,base.top-r.top,bottom-r.bottom)};
  held.originX=held.x.pos;
  held.originY=held.y.pos;
  el.setPointerCapture(e.pointerId);
  frame=requestAnimationFrame(step);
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
export function bindTouch({drop,exit,toast}) {
  const el=$('petActor'), box=$('petRoom');
  box.onpointerdown=e=>{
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
    else if (!e.target.closest('button,input,#petSheet,#petDock')) swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  box.onpointermove=e=>{
    if (carry?.id===e.pointerId) return aim(e);
    const d=held;
    if (d?.id!==e.pointerId || d.released) return;
    const dx=e.clientX-d.startX, dy=e.clientY-d.startY;
    if (Math.hypot(dx,dy)>6*S && !d.moved) {
      d.moved=true;
      expression('surprise');
    }
    d.x.goal=clamp(d.originX+dx,d.x.min-d.size*.36,d.x.max+d.size*.36);
    d.y.goal=clamp(d.originY+dy,d.y.min-d.size*.36,d.y.max+d.size*.36);
  };
  box.onpointerup=e=>{
    if (carry?.id===e.pointerId) {
      aim(e);
      const c=carry;
      clearCarry();
      expression();
      if (c.moved && c.target) drop(c.food,c.crop,c.target,{x:e.clientX,y:e.clientY});
      else toast(c.food?'Перетащи овощ на блобика':'Перетащи семена в пустой горшок');
    } else if (held?.id===e.pointerId && !held.released) {
      const d=held;
      if (!d.moved) {
        resetPosition();
        reactToTap(el);
      } else {
        d.x.goal=d.y.goal=0;
        d.released=performance.now();
        expression('joy',720);
      }
    } else if (swipe?.id===e.pointerId) {
      if (swipe.x-e.clientX>Math.max(42*S,Math.abs(swipe.y-e.clientY)*1.3)) exit();
      swipe=null;
    }
  };
  box.onpointercancel=resetPosition;
  box.addEventListener('lostpointercapture',e=>{
    if (e.pointerId===carry?.id || (e.pointerId===held?.id && !held.released)) resetPosition();
  });
  addEventListener('blur',()=>{ if (carry || held || swipe) resetPosition(); });
}
export function plantDust(rect) { specks(rect,'soil'); }
