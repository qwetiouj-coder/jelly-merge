import { grid,gridAim,cluster,chainAim,launcher,trail,pathEnd,onTrail,marbleDistance,
  pegBase,gap,pegX,pegAt,discHeight,canStack,initialChain } from '../core/jungle-puzzles.js';
import { session,time,input,clamp } from '../core/state.js';
import { ruleFor } from '../core/guide.js';
import { activeGoal } from '../core/rules.js';
import { guidePointer } from './hud.js';
import { reduced } from '../core/storage.js';
import { puzzleFooter, ripple } from './puzzle-fx.js';
import { C,box,dot,grad,label,star } from './drawing.js';
import { jellyBar } from './art.js';

const tints=[
  ['#ffd4df','#ff4279','#c50c50'],['#fff49b','#ffad0c','#e56409'],
  ['#a8feff','#00c9ff','#0667dc'],['#d5ff98','#72db2c','#178538'],
  ['#f3c6ff','#c26dff','#713adb'],['#a0ffda','#13dca4','#078373'],
  ['#ffcc9a','#ff7a47','#ce3028'],['#d4dbff','#758bff','#4435bf']
];
const tint=v=>tints[Math.log2(v)-1];
const unit=t=>clamp(t,0,1);
function marble(x,y,v,r,lit=false) {
  const [light,mid,deep]=tint(v);
  if (lit) dot(x,y,r+2,'#fff6b8');
  dot(x,y+1.6,r+.5,'#082245a6');
  const g=C.createRadialGradient(x-.32*r,y-.5*r,.07*r,x,y,r);
  g.addColorStop(0,light);
  g.addColorStop(.6,mid);
  g.addColorStop(1,deep);
  dot(x,y,r,g);
  dot(x-.43*r,y-.57*r,.15*r,'#fff');
  dot(x-.16*r,y-.72*r,.066*r,'#fffa');
  C.font='700 '+r*1.14+'px Oswald,system-ui';
  C.textBaseline='middle';
  C.textAlign='center';
  C.lineJoin='round';
  C.strokeStyle=deep;
  C.lineWidth=r*.17;
  C.strokeText(v,x,y+r*.11);
  label(v,x,y+r*.09,r*1.14);
}
function sparkle(x,y,v,t) {
  if (t<0 || t>=1 || reduced.matches) return;
  C.save();
  C.globalAlpha*=1-t;
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, d=7+t*23;
    star(x+d*Math.cos(a),y+d*Math.sin(a),5,i%2?tint(v)[0]:'#fffbd0');
  }
  C.restore();
}
function text(s,x,y,size,c='#fff',w=310) {
  C.save();
  C.shadowColor='#063842';
  C.shadowOffsetY=2;
  label(s,x,y,size,c,'center',700,w);
  C.restore();
}
const cell=i=>({x:grid.x+(i%8+.5)*grid.step,y:grid.y+(Math.floor(i/8)+.5)*grid.step});
function arrow(x,y,angle,color) {
  C.save();
  C.translate(x,y);
  C.rotate(angle);
  C.beginPath();
  C.moveTo(-3,-6);C.lineTo(3,0);C.lineTo(-3,6);
  C.lineWidth=3.5;C.strokeStyle=color;C.lineCap='round';C.stroke();
  C.restore();
}
function drawGrid(p,d,t) {
  const a=p.animation, aimed=d && gridAim(d.x,d.y,(d.u??d.x)-d.x,(d.v??d.y)-d.y);
  const match=aimed && p.cells[aimed.index]===p.current;
  const lit=new Set(match?cluster(p.cells,aimed.index):[]);
  const before=a && t<.16, falling=a && t>=.16 && t<.42;
  const cells=before?a.before:p.cells;
  box(17,199,326,330,25,'#063841');
  box(17,197,326,326,25,grad(197,326,'#41989a','#126367','#0c4c58'),'#b1ffd2');
  box(41,223,278,278,14,'#082f44','#6cd8ba');
  for(let k=0;k<8;k++) {
    const x=cell(k).x,y=cell(k*8).y;
    const c=i=>p.cells[i]===p.current?'#ffed7d':'#a2e3d3';
    arrow(29,y,0,c(k*8));arrow(331,y,Math.PI,c(k*8+7));
    arrow(x,211,Math.PI/2,c(k));arrow(x,512,-Math.PI/2,c(k+56));
  }
  C.save();
  C.beginPath(); C.roundRect(42,224,276,276,12); C.clip();
  const drop=falling ? 1-unit((t-.16)/.26)**2 : 0;
  cells.forEach((v,i)=>{
    const {x,y}=cell(i);
    const f=falling && a.falls.find(m=>m.to===i);
    const r=before && a.popped.includes(i) ? 15*(1-unit((t-.1)/.06)) : 15;
    const miss=a && !a.points && a.index===i && t<.34 && t>.11;
    const shake=miss?Math.sin((t-.11)*54)*3:0;
    const landing=a && t>.42 && t<.55 && a.falls.some(m=>m.to===i);
    const bounce=landing?Math.sin((t-.42)/.13*Math.PI)*2.8:0;
    if (r>0) marble(x+shake,y-(f?f.rows*grid.step*drop:0)-bounce,v,r,lit.has(i));
  });
  C.restore();
  if (aimed || before) {
    const {index,dx,dy}=aimed||a;
    const {x,y}=cell(index);
    const dist=aimed?32:32*(1-unit(t/.13));
    marble(x-dx*dist,y-dy*dist,aimed?p.current:a.value,13,true);
  }
  if (a && t<.72) {
    for(const i of a.popped) {
      const {x,y}=cell(i);
      sparkle(x,y,a.value,(t-.12)/.35);
    }
    const {x,y}=cell(a.index);
    if (a.points) {
      ripple(x,y,(t-.1)/.4,25,tint(a.value)[0]);
      if (t>.1) text('+'+a.points,x,y-6-33*t,20,'#fff390');
    }
  }
  if (!session.finishing) {
    text('Бросок',83,560,16);
    marble(137,558,p.current,21);
    text('Далее',218,560,14,'#d7ffe9');
    marble(263,558,p.next,16);
    const note=aimed ? (match?'В группе '+lit.size+'   +'+(p.current+lit.size)*2:'На краю другой цвет') :
      a && t<1.6 ? (a.points?'('+a.value+' + '+a.popped.length+') × 2 = '+a.points:'Мимо! Ищи подсвеченную стрелку') :
      session.shots<2?'Нажми на стрелку или проведи по ряду':'';
    text(note,180,589,13,'#fff9b7');
  }
}
function drawChain(p,d) {
  const aim=d && chainAim(d.u??d.x,d.v??d.y);
  const {x,y}=launcher;
  const danger=p.tail+(p.cells.length-1)*gap>pathEnd-120;
  C.save();
  C.lineCap='round';C.lineJoin='round';
  C.beginPath();
  for(const pos of trail) C.lineTo(pos.x,pos.y);
  for(const [w,color] of [[37,'#072e3eaa'],[34,'#87d298'],[30,'#12605d'],[26,'#083d48']]) {
    C.lineWidth=w; C.strokeStyle=color; C.stroke();
  }
  for(let k=10;k<pathEnd;k+=18) {
    const pt=onTrail(k);
    dot(pt.x,pt.y,2,'#8bd7c477');
  }
  const end=trail.at(-1);
  dot(end.x,end.y,22,'#662441');
  dot(end.x,end.y,19,danger?'#ff4950':'#ff9640');
  dot(end.x,end.y,15,'#521835');
  text('!',end.x,end.y,20,'#fff1c1');
  p.cells.forEach((v,i)=>{
    const pos=onTrail(marbleDistance(p,i));
    marble(pos.x,pos.y,v,12.25);
  });
  if (aim) {
    for(let k=42;k<230;k+=12) {
      const tx=x+aim.dx*k,ty=y+aim.dy*k;
      if (tx<21||tx>339||ty<181||ty>553) break;
      dot(tx,ty,2.4,'#fff7c0');
    }
  }
  if (p.shot) {
    const {x,y,dx,dy,value}=p.shot;
    if (!reduced.matches) {
      C.save();
      for (let i=1;i<=5;i++) {
        C.globalAlpha=.7-i*.11;
        dot(x-dx*i*7,y-dy*i*7,9-i*1.35,tint(value)[0]);
      }
      C.restore();
    }
    marble(x,y,value,12);
  }
  if (p.burst) {
    const t=(time.now-p.burst.start)/.38;
    if (t<1) for(const b of p.burst.items) sparkle(b.x,b.y,b.value,t);
    if (!reduced.matches && t<1.6) {
      const b=p.burst.items[0];
      ripple(b.x,b.y,t,30,tint(b.value)[0]);
      C.save();
      C.globalAlpha=1-(t/1.6)**2;
      text('+'+p.burst.items.length*10,clamp(b.x,35,325),b.y-10-t*19,20,'#fff6a0');
      C.restore();
    }
  }
  // Leaf-shaped petals surround a brass seed launcher.
  C.save();
  C.translate(x,y);
  C.rotate(aim?Math.atan2(aim.dy,aim.dx):-Math.PI/2);
  for(let i=0;i<6;i++) {
    C.rotate(Math.PI/3);
    box(-12,-38,24,36,13,grad(-38,36,'#d3ff6e','#54c746','#0b8554'),'#126847');
  }
  box(4,-11,39,22,6,grad(-11,22,'#fff2a1','#ffa522','#b14c08'),'#995511');
  box(34,-14,9,28,5,grad(-14,28,'#fffbc4','#ffcb30','#d65e0e'));
  dot(0,1,29,'#114740');dot(0,0,27,'#ffe684');dot(0,0,24,'#854b24');
  C.restore();
  if (p.cells.length) marble(x,y,p.current,21);
  C.restore();
  if (!session.finishing) {
    text('Далее',146,448,14,'#d7ffe9');
    marble(192,447,p.next,15);
    if (danger || !p.started) text(danger?'Финиш рядом!':'Коснись тропы для выстрела',180,575,15,'#fff4a8');
  }
}
function disc(x,y,size,selected=false) {
  const [light,mid,deep]=tints[size-1],w=31+size*9.2;
  if (selected) box(x-w/2-3,y-17,w+6,35,17,'#ffff94');
  box(x-w/2,y-13,w,30,15,'#122c4570');
  box(x-w/2,y-15,w,30,15,grad(y-15,30,light,mid,deep),'#ffffff8c');
  box(x-w/2+6,y-12,w*.22,4,2,'#ffffffaa');
  for(const dx of [-6,6]) {
    dot(x+dx,y-1,4.7,'white');
    dot(x+dx,y-1.4,3.8,'#2c2145');
    dot(x+dx-1.3,y-2.6,1.3,'white');
    dot(x+dx*2,y+4,2.2,'#ff889a');
  }
  C.beginPath();C.arc(x,y+3,2.9,.2,Math.PI-.2);
  C.lineWidth=1.6;C.strokeStyle='#411f46';C.stroke();
}
function drawTower(p,d,t) {
  const a=p.animation, tween=a && t<.2;
  const src=d?pegAt(d.x,d.y):-1;
  const drag=src>=0 && p.cells[src].length && Math.hypot((d.u??d.x)-d.x,(d.v??d.y)-d.y)>8;
  const dest=drag?pegAt(d.u,d.v):-1;
  for(let i=0;i<3;i++) {
    const x=pegX(i),stack=p.cells[i];
    const valid=drag && dest===i && canStack(p.cells,src,i);
    box(x-51,213,102,308,22,valid?'#c3ff9980':'#032e453f',valid?'#eeffb2':'#cbffcc40');
    box(x-8,238,16,273,8,grad(238,273,'#fed58f','#db8a39','#a95526'),'#8d4829');
    box(x-6,243,4,254,3,'#fff5b370');
    dot(x,237,11,'#bc6126');dot(x,234,10,'#ffc450');dot(x-3,230,3,'#fff6a6');
    box(x-52,pegBase,104,20,10,'#84441c');
    box(x-52,pegBase-3,104,18,9,grad(500,18,'#ffea9b','#ffc253','#d87929'),'#9c5020');
    if(i && !stack.length) star(x,480,14,'#fff3a7',5);
    stack.forEach((size,j)=>{
      const top=j===stack.length-1;
      if (top && ((drag && i===src) || (tween && a.to===i))) return;
      const active=top && (p.selected===i || p.hint?.from===i);
      disc(x,pegBase-discHeight*(j+.5)-(active?8:0),size,active);
    });
  }
  if (tween && !drag) {
    const u=t/.2, start=pegBase-(a.was-.5)*discHeight;
    const end=pegBase-(p.cells[a.to].length-.5)*discHeight;
    disc(pegX(a.from)*(1-u)+pegX(a.to)*u,start*(1-u)+end*u-48*Math.sin(Math.PI*u),a.size);
  }
  if (a && !drag && t>=.2 && t<.62) {
    const y=pegBase-(p.cells[a.to].length-.5)*discHeight;
    const k=(t-.2)/.42;
    const dx=14+a.size*4.4;
    for(const side of [-1,1]) sparkle(pegX(a.to)+side*dx,y,2**a.size,k);
  }
  if (drag) disc(clamp(d.u,45,315),clamp(d.v-12,190,500),p.cells[src].at(-1),true);
  if (p.hint?.from!=null && !drag && !tween && !session.finishing) {
    const {from,to}=p.hint, x=pegX(from), tx=pegX(to);
    const y=pegBase-(p.cells[from].length-.5)*discHeight-8;
    const ty=pegBase-(p.cells[to].length+.5)*discHeight;
    const phase=reduced.matches ? 0 : (session.playTicks-(p.hintStart||0))%108/108;
    const u=unit((phase-.18)/.55), k=u*u*(3-2*u);
    const arc=f=>y+(ty-y)*f-58*Math.sin(Math.PI*f);
    for(let i=1;i<12;i++) dot(x+(tx-x)*i/12,arc(i/12),2.6,'#fffaaecc');
    dot(tx,ty,10,'#fff49b');
    dot(tx,ty,6,'#28baff');
    C.save();
    C.globalAlpha*=unit((1-phase)*7);
    guidePointer(x+(tx-x)*k,arc(k),u,.76,Math.max(x,tx)>280);
    C.restore();
  }
  if (!session.finishing) {
    box(104,547,152,36,17,'#00445c');
    box(104,543,152,36,17,grad(543,36,'#78edff','#10b4ef','#1870cb'),'#a3fdff');
    text(p.hint?'Скрыть подсказку':'Подсказка',180,562,16);
  }
}
export function drawJunglePuzzle(p) {
  const {mode,score}=session;
  const [title,hint]=ruleFor(mode);
  const progress=p.kind==='chain'?1-p.cells.length/initialChain:score/activeGoal();
  const t=p.animation && !reduced.matches?time.now-p.animation.start:2;
  C.save();
  jellyBar(20,54,320,18,unit(progress));
  text('ДЖУНГЛИ  •  '+(mode-27),180,101,12,'#d2ffce');
  text(title,180,129,23);
  text(hint,180,159,15);
  if (p.kind==='grid') drawGrid(p,input.drag,t);
  if (p.kind==='chain') drawChain(p,input.drag);
  if (p.kind==='tower') drawTower(p,input.drag,t);
  if (session.finishing) text(session.won?'Получилось!':'Змейка дошла до финиша',180,572,17,'#fff5ad');
  puzzleFooter(true);
  C.restore();
}
