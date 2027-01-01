import { Mode } from './modes.js';

export const grid = {x:44,y:226,step:34};
export const launcher = {x:180,y:371};
export const pegX = i => 70+110*i;
export const pegBase = 503;
export const discHeight = 32;
const values=[2,4,8];
const pick=a=>a[Math.floor(Math.random()*a.length)];
export const initialChain=32;
export const gap=25;

export function makeJunglePuzzle(mode) {
  if (mode===Mode.PYRAMID) {
    return {kind:'grid',cells:Array.from({length:64},()=>pick(values)),current:pick(values),next:pick(values)};
  }
  if (mode===Mode.MARK) {
    const cells=[];
    while (cells.length<initialChain) {
      const v=pick(values);
      if (v!==cells.at(-1) || v!==cells.at(-2)) cells.push(v);
    }
    return {kind:'chain',cells,current:pick(cells),next:pick(cells),tail:0,started:false,shot:null};
  }
  if (mode===Mode.LIGHTNING) {
    return {kind:'tower',cells:[[6,5,4,3,2,1],[],[]],selected:null,hint:null};
  }
  return null;
}

// A tap chooses the closest side. A swipe specifies a row or column and
// the direction of travel independently of where it began within the board.
export function gridAim(x,y,u=0,v=0) {
  const {step}=grid;
  const col=(x-grid.x)/step, row=(y-grid.y)/step;
  if (col< -1.15 || col>9.15 || row< -1.15 || row>9.15) return null;
  let side;
  if (Math.max(Math.abs(u),Math.abs(v))>10) {
    side=Math.abs(u)>Math.abs(v) ? (u>0?0:1) : (v>0?2:3);
  } else {
    const distances=[col,8-col,row,8-row];
    side=distances.indexOf(Math.min(...distances));
  }
  const lane=Math.floor(side<2?row:col);
  if (lane<0 || lane>7) return null;
  const index=[lane*8,lane*8+7,lane,56+lane][side];
  return {index,dx:[1,-1,0,0][side],dy:[0,0,1,-1][side]};
}
export function cluster(cells,index) {
  const found=new Set([index]);
  for (const i of found) {
    for (const j of [i-8,i+8,i%8?i-1:-1,i%8<7?i+1:-1]) {
      if (cells[j]===cells[index]) found.add(j);
    }
  }
  return [...found];
}
function gridMove(p,x,y,u,v) {
  const aim=gridAim(x,y,u,v);
  if (!aim) return null;
  const value=p.current, before=p.cells;
  const popped=value===before[aim.index] ? cluster(before,aim.index) : [];
  const falls=[];
  if (popped.length) {
    const holes=new Set(popped);
    const after=Array(64);
    for(let c=0;c<8;c++) {
      let dest=56+c;
      for(let i=dest;i>=0;i-=8) {
        if (holes.has(i)) continue;
        after[dest]=before[i];
        if (dest!==i) falls.push({to:dest,rows:(dest-i)/8});
        dest-=8;
      }
      const rows=(dest-c)/8+1;
      for(;dest>=0;dest-=8) {
        after[dest]=pick(values);
        falls.push({to:dest,rows});
      }
    }
    p.cells=after;
  }
  const points=popped.length ? (value+popped.length)*2 : 0;
  p.animation={...aim,value,before,popped,falls,points};
  p.current=p.next;
  p.next=pick(values);
  return {points};
}

// Sample a continuous, rounded jungle trail by distance. The renderer and
// collision tests use exactly the same positions, including on the turns.
export const trail=[];
function segment(x,y,cx,cy) {
  const a=trail.at(-1);
  if (!a) {trail.push({x,y,d:0});return;}
  const steps=cx==null?1:24;
  for(let i=1;i<=steps;i++) {
    const t=i/steps, q=1-t;
    const px=steps===1?x:q*q*a.x+2*t*q*cx+t*t*x;
    const py=steps===1?y:q*q*a.y+2*t*q*cy+t*t*y;
    const prev=trail.at(-1);
    trail.push({x:px,y:py,d:prev.d+Math.hypot(px-prev.x,py-prev.y)});
  }
}
segment(74,203);
segment(261,203);
segment(320,262,320,203);
segment(320,474);
segment(259,535,320,535);
segment(102,535);
segment(40,473,40,535);
segment(40,318);
segment(103,255,40,255);
segment(205,255);
segment(268,318,268,255);
segment(268,394);
export const pathEnd=trail.at(-1).d;
export function onTrail(distance) {
  let lo=0, hi=trail.length-1;
  while(hi-lo>1) {
    const mid=(lo+hi)>>1;
    if (trail[mid].d<distance) lo=mid;
    else hi=mid;
  }
  const a=trail[lo], b=trail[hi], t=Math.max(0,Math.min(1,(distance-a.d)/(b.d-a.d)));
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
export function marbleDistance(p,i) {
  return p.tail+i*gap+(p.offsets?.[i]||0);
}
export function chainAim(x,y) {
  const dx=x-launcher.x,dy=y-launcher.y,d=Math.hypot(dx,dy);
  return d<15 ? null : {dx:dx/d,dy:dy/d};
}
function fire(p,x,y) {
  const aim=chainAim(x,y);
  if (!aim || p.shot || p.offsets) return null;
  p.started=true;
  p.shot={...launcher,...aim,value:p.current};
  p.current=p.next;
  p.next=pick(p.cells);
  p.animation={};
  return {points:0};
}
function insert(p,i,at) {
  const shot=p.shot, cells=p.cells;
  const left=onTrail(at-2),right=onTrail(at+2),center=onTrail(at);
  if ((shot.x-center.x)*(right.x-left.x)+(shot.y-center.y)*(right.y-left.y)>0) i++;
  // Preserve the old distances while adjacent groups reconnect.
  const distances=cells.map((_,k)=>k*gap);
  distances.splice(i,0,at-p.tail);
  cells.splice(i,0,shot.value);
  const bursts=[];
  while(i>=0 && i<cells.length) {
    let a=i,b=i;
    while(a && cells[a-1]===cells[i]) a--;
    while(b+1<cells.length && cells[b+1]===cells[i]) b++;
    if (b-a<2) break;
    for(let k=a;k<=b;k++) bursts.push({...onTrail(p.tail+distances[k]),value:cells[k]});
    cells.splice(a,b-a+1);
    distances.splice(a,b-a+1);
    if (!a || cells[a-1]!==cells[a]) break;
    i=a;
  }
  if (cells.length) {
    if (!cells.includes(p.current)) p.current=pick(cells);
    if (!cells.includes(p.next)) p.next=pick(cells);
    p.offsets=distances.map((d,k)=>d-k*gap);
    p.slide=0;
  }
  p.shot=null;
  return bursts;
}
export function advanceChain(p,dt) {
  if (!p.started || !p.cells.length) return null;
  if (p.offsets) {
    const left=Math.max(0,.19-p.slide);
    p.slide+=dt;
    if (dt>=left) p.offsets=null;
    else for(let i=0;i<p.offsets.length;i++) p.offsets[i]*=1-dt/left;
  }
  p.tail+=dt*9;
  let bursts=null;
  const s=p.shot;
  if (s) {
    s.x+=s.dx*560*dt;
    s.y+=s.dy*560*dt;
    let hit=-1,nearest=23;
    for(let i=0;i<p.cells.length;i++) {
      const pos=onTrail(marbleDistance(p,i));
      const d=Math.hypot(s.x-pos.x,s.y-pos.y);
      if (d<nearest) {nearest=d;hit=i;}
    }
    if (hit>=0) bursts=insert(p,hit,marbleDistance(p,hit));
    else if (s.x<0 || s.x>360 || s.y<170 || s.y>565) p.shot=null;
  }
  return {bursts,stuck:!!p.cells.length && p.tail+(p.cells.length-1)*gap>=pathEnd};
}

export const pegAt=(x,y)=>x>=15 && x<345 && y>=196 && y<=534 ? Math.floor((x-15)/110) : -1;
export const hintAt=(x,y)=>Math.abs(x-180)<77 && Math.abs(y-563)<21;
export function canStack(cells,from,to) {
  if (from<0 || to<0 || from===to || !cells[from].length) return false;
  return !cells[to].length || cells[from].at(-1)<cells[to].at(-1);
}
// The longest correct base on either destination is the current progress.
export const towerSize = cells => cells.reduce((n,peg)=>n+peg.length,0);
export function built(cells) {
  const size=towerSize(cells);
  return Math.max(...cells.slice(1).map(peg=>{
    let n=0;
    while(n<size && peg[n]===size-n) n++;
    return n;
  }));
}
// Find the next legal move toward either destination from ANY legal state.
export function towerHint(cells) {
  const location=[];
  cells.forEach((peg,i)=>peg.forEach(d=>location[d]=i));
  function towards(n,to) {
    if (!n) return {count:0};
    const from=location[n];
    if (from===to) return towards(n-1,to);
    const sub=towards(n-1,3-from-to);
    return {from:sub.from??from,to:sub.to??to,count:sub.count+2**(n-1)};
  }
  const size=towerSize(cells),a=towards(size,1),b=towards(size,2);
  return a.count<=b.count?a:b;
}
function towerMove(p,x,y,u,v) {
  if (hintAt(x,y)) {
    p.hint=p.hint?null:towerHint(p.cells);
    p.selected=null;
    return null;
  }
  const start=pegAt(x,y),end=pegAt(x+u,y+v);
  if (start<0 || end<0) return null;
  const from=start===end ? p.selected : start;
  if (from==null || from===end) {
    p.selected=from===end || !p.cells[end].length ? null : end;
    return null;
  }
  if (!canStack(p.cells,from,end)) {
    p.selected=p.cells[end].length ? end : null;
    return null;
  }
  const was=p.cells[from].length;
  const size=p.cells[from].pop();
  p.cells[end].push(size);
  p.animation={size,from,to:end,was};
  p.selected=null;
  if (p.hint) p.hint=towerHint(p.cells);
  return {matched:built(p.cells)};
}
export function jungleMove(p,x,y,u,v) {
  if (p.kind==='grid') return gridMove(p,x,y,u,v);
  if (p.kind==='chain') return fire(p,x+u,y+v);
  return towerMove(p,x,y,u,v);
}
