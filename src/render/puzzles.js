import { drawJunglePuzzle } from './jungle-puzzles.js';
import { guidePointer } from './hud.js';
import { board } from '../core/puzzles.js';
import { session, time, clamp, input } from '../core/state.js';
import { ruleFor } from '../core/guide.js';
import { goal } from '../core/balance.js';
import { reduced } from '../core/storage.js';
import { puzzleFooter, ripple } from './puzzle-fx.js';
import { C, box, dot, grad, label, star } from './drawing.js';
import { jellyBar } from './art.js';

const colors = [
  ['#ff9b9e','#ff416e','#be1659'],
  ['#fff890','#ffb416','#de660d'],
  ['#90fbff','#12cffa','#0471d4'],
  ['#c4acfb','#9071db','#5946ab'],
  ['#ceff79','#77de22','#2d9c41'],
  ['#ffc28b','#ff8734','#dd422b'],
  ['#ffa4fa','#ee4cc7','#a41a9c'],
  ['#8cffe1','#1cdda1','#029182'],
];
function symbol(i,x,y,color) {
  if (i===1) return star(x,y,16,color,5);
  C.beginPath();
  C.moveTo(x,y+13);
  if (!i) {
    C.bezierCurveTo(x-30,y-7,x-9,y-20,x,y-9);
    C.bezierCurveTo(x+9,y-20,x+30,y-7,x,y+13);
  } else {
    C.lineTo(x-12,y);
    C.lineTo(x,y-15);
    C.lineTo(x+12,y);
  }
  C.fillStyle=color;
  C.fill();
}
function eyes(x,y,scale) {
  C.save();
  C.translate(x,y);
  C.scale(scale,scale);
  for (const side of [-1,1]) {
    const dx=side*8;
    dot(dx,0,6,'#fff');
    dot(dx,-.5,4.6,'#311949');
    dot(dx-1.6,-2.5,1.8,'#fff');
    dot(dx*1.95,6,2.4,'#ff7b99');
  }
  C.beginPath();
  C.arc(0,5,3.8,.22,Math.PI-.22);
  C.strokeStyle='#461b59';
  C.lineWidth=1.9;
  C.stroke();
  C.restore();
}
function tile(x,y,w,h,tint,value,marked=false) {
  const [light,mid,deep]=colors[tint];
  const r=Math.min(w,h)*.31, cx=x+w/2, cy=y+h/2;
  box(x,y+2,w,h,r,deep,marked?'#fff':'#10225588');
  box(x,y,w,h-4,r,grad(y,h,light,mid,deep),marked?'#fff':'#ffffff77');
  box(x+3,y+1,w-6,h*.5,r*.86,grad(y,h*.5,'#ffffff50','#ffffff00'));
  C.save();
  C.translate(x+r*.86,y+r*.5);
  C.rotate(-.43);
  box(-w*.078,-2.1,w*.156,4.2,3,'#ffffffdc');
  dot(w*.117,.4,1.7,'#fffd');
  C.restore();
  if (value) {
    const size = w*(value>=100?.35:.44);
    eyes(cx,y+h*.27,w/89);
    C.font = '700 '+size+'px Oswald,system-ui';
    C.textAlign='center';
    C.textBaseline='middle';
    C.lineJoin='round';
    C.lineWidth=4;
    C.strokeStyle=deep;
    C.strokeText(value,cx,y+h*.65);
    label(value,cx,y+h*.64,size);
  } else if (tint===3) eyes(cx,cy-3,1.35);
  else {
    symbol(tint,cx,cy+1,deep);
    symbol(tint,cx,cy-1,'white');
    if (marked) star(x+w-6,y+5,9,'#fffdb5');
  }
}

export function drawPuzzle() {
  const {puzzle:p,mode,score,shots}=session;
  if (p.kind) return drawJunglePuzzle(p);
  const {n,cells,animation:a}=p;
  const {x,y,width}=board, size=width/n;
  const [title,hint]=ruleFor(mode);
  const elapsed=a && !reduced.matches ? time.now-a.start : 1;
  const t=1-(1-clamp(elapsed/.13,0,1))**3;
  const pop=Math.sin(Math.PI*clamp((elapsed-.13)/.16,0,1));
  C.save();
  jellyBar(20,54,320,18,score/goal(mode));
  label('ОКЕАН  •  '+mode,180,101,12,'#bdeaff');
  C.shadowColor='#182b78';
  C.shadowOffsetY=2;
  label(title,180,129,23,'white','center',700,292);
  label(hint,180,159,15,'#fff','center',600,292);
  C.shadowOffsetY=0;
  box(x-6,y-5,width+12,width+16,24,'#252065');
  box(x-6,y-7,width+12,width+14,24,grad(y,width,'#58edff','#3497f6','#644fce'),'#b6faff');
  box(x-2,y-2,width+4,width+4,20,'#153e8b');
  for (let k=0;k<n*n;k++) {
    const left=x+k%n*size, top=y+Math.floor(k/n)*size;
    const i=p.sizes?p.targets.indexOf(k):-1;
    const c=i<0?null:colors[i];
    box(left+2,top+2,size-4,size-4,15,grad(top,size,'#082668','#275aa4'),c?.[0]??'#4586cb');
    if (c) {
      C.setLineDash([6,4]);
      C.strokeStyle=c[1];
      C.lineWidth=3;
      C.stroke();
      C.setLineDash([]);
      symbol(i,left+size/2,top+size/2,c[1]);
    }
  }
  function draw(from,to,v,i,scale=1) {
    const [w,h]=p.sizes?.[i]??[1,1];
    const col=(1-t)*(from%n)+t*(to%n), row=(1-t)*Math.floor(from/n)+t*Math.floor(to/n);
    const tint=p.sizes?Math.min(i,3):p.targets?i:(Math.log2(v)+1)%colors.length;
    const marked=p.targets && to===p.targets[i];
    C.save();
    C.translate(x+(col+w/2)*size,y+(row+h/2)*size);
    C.scale(scale,scale);
    tile(3-size*w/2,3-size*h/2,size*w-6,size*h-8,tint,v,marked);
    C.restore();
  }
  const preview=input.drag?.preview;
  if (preview) {
    const {to,i}=preview;
    const [w,h]=p.sizes?.[i]??[1,1];
    box(x+to%n*size+4,y+Math.floor(to/n)*size+4,w*size-8,h*size-8,16,'#a5fff77a','#fff');
  }
  if (p.targets) cells.forEach((to,i)=>draw(a?.i===i?a.from:to,to,p.sizes?0:i+1,i));
  else if (t<1) for (const f of a.flights) draw(f.from,f.to,f.v);
  else cells.forEach((v,i)=>{
    if (v) draw(i,i,v,null,a?.spawned===i?clamp((elapsed-.13)/.09,.05,1):a?.merges.includes(i)?1+.095*pop:1);
  });
  if (n===3) {
    for (const k of [0,4,7]) {
      const left=x+k%3*size, top=y+Math.floor(k/3)*size;
      if (cells.includes(k)) {
        // Keep a small goal visible above an occupied tile.
        box(left+size-29,top+6,21,26,8,'#24134a70');
        label(k+1,left+size-18.5,top+19,19,'#ffffffbd');
      } else label(k+1,left+size/2,top+size/2,60,'#ffffff68');
    }
    if (!shots && !input.drag && !session.finishing) {
      const phase=reduced.matches ? .25 : session.playTicks/120%1;
      const slide=clamp((phase-.22)/.48,0,1);
      const start=x+size*1.5, cy=y+size*2.5;
      C.save();
      C.globalAlpha=clamp((1-phase)*5,0,1);
      box(start+26,cy-2,47,4,2,'#ffffffae');
      C.beginPath();
      C.moveTo(start+68,cy-9);
      C.lineTo(start+83,cy);
      C.lineTo(start+68,cy+9);
      C.fillStyle='#fff';
      C.fill();
      guidePointer(start+size*slide*slide*(3-2*slide),cy,1-slide,.7);
      C.restore();
    }
  }
  // Keep the destination visible even if a different piece covers it.
  if (p.sizes) p.targets.forEach((cell,i)=>{
    const occupied=cells.some((c,j)=>c<n && cell>=c && cell<c+p.sizes[j][0]);
    if (cells[i]===cell || !occupied) return;
    const cx=x+(cell+.5)*size;
    dot(cx,y+4,11,'#172958');
    C.save();
    C.translate(cx,y+4);
    C.scale(.52,.52);
    symbol(i,0,0,colors[i][1]);
    C.restore();
  });
  if (a && elapsed>=.13 && elapsed<.63) {
    const k=(elapsed-.13)/.5;
    const landed=p.targets && a.to===p.targets[a.i];
    const hits=p.targets ? (landed?[a.to]:[]) : a.merges;
    for (const cell of hits) {
      const px=x+(cell%n+.5)*size,py=y+(Math.floor(cell/n)+.5)*size;
      ripple(px,py,k,size*.57,'#acffff',true);
      if (!p.targets) {
        C.save();
        C.globalAlpha=1-k*k;
        C.shadowOffsetY=2;
        label('+'+cells[cell],px,py-size*.35-22*k,19,'#fffa8a');
        C.restore();
      }
    }
  }
  const note=p.sizes?'Большие блоки можно сдвигать':p.targets?'Оставь пустую клетку внизу справа':'Пара даёт очки по сумме чисел';
  if (session.finishing || shots<2) label(session.finishing ? (session.won?'Получилось!':'Нет ходов') : note,180,562,15,'#fff','center',600,300);
  puzzleFooter(false);
  C.restore();
}
