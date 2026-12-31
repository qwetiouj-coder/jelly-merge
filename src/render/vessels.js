import { vessels, glassWidth } from '../core/vessels.js';
import { session, time, clamp } from '../core/state.js';
import { reduced } from '../core/storage.js';
import { C, box, dot, label, grad, star } from './drawing.js';

const palette = {
  32: ['#89ffe8','#08dbb5','#007f91'],
  64: ['#f7baff','#bf66ff','#6535c2'],
  128: ['#fff1a1','#ff9758','#e34336'],
};
function blob(x,y,r,v) {
  const [light,mid,dark]=palette[v];
  const g=C.createRadialGradient(x-.32*r,y-.5*r,.04*r,x,y,r);
  g.addColorStop(0,light);
  g.addColorStop(.64,mid);
  g.addColorStop(1,dark);
  dot(x,y+1.5,r,'#0e245b66');
  dot(x,y,r,g);
  dot(x-.47*r,y-.57*r,.15*r,'#fffe');
  dot(x-.19*r,y-.73*r,.065*r,'#fffd');
  const size=r*(v>=100 ? .83 : .99);
  C.font='700 '+size+'px Oswald,system-ui';
  C.textBaseline='middle';
  C.textAlign='center';
  C.lineJoin='round';
  C.strokeStyle=dark;
  C.lineWidth=r*.16;
  C.strokeText(v,x,y+r*.11);
  label(v,x,y+r*.09,size);
}

function glass({w,h,target}) {
  const [light,mid,dark]=palette[target], left=-w/2;
  // Fill the glass but only stroke the two sides and base.
  for (const inset of [0,glassWidth-3]) {
    const x=left+inset, y=h-inset, r=17-inset;
    C.beginPath();
    C.moveTo(x,1);
    C.lineTo(x,y-r);
    C.quadraticCurveTo(x,y,x+r,y);
    C.lineTo(-x-r,y);
    C.quadraticCurveTo(-x,y,-x,y-r);
    C.lineTo(-x,1);
    C.fillStyle=inset ? '#10358c44' : grad(0,h,'#09297050','#16499694','#56cfff80');
    C.fill();
    C.lineWidth=1.5;
    C.strokeStyle=inset ? '#99e8ff55' : '#a3efff';
    C.stroke();
  }
  box(left+3,14,4,h*.37,2,'#cbffffab');
  box(left+3,h*.37+18,4,8,2,'#edffffab');
  box(-left-6,19,3,h*.55,2,'#b5efff88');
  box(left+18,h-6,w-36,3,2,'#d7ffff92');
  // Leave the opening clear so the aiming line can reach inside.
  for (const x of [left-3,-left-13]) {
    box(x,-4,16,11,5,grad(-4,11,'#edffff','#76dcff','#338bdb'),'#b9ffff');
    box(x+3,-2,7,2,1,'#fff');
  }
  box(-20,h-8,40,19,9,grad(h-8,19,light,mid,dark),light);
  label(target,0,h+3,14,dark);
  label(target,0,h+1.5,14);
}

export function drawVessels() {
  vessels.forEach((v,i)=>{
    const closed=session.vessels[i];
    const t=closed===null ? 0 : reduced.matches ? 1 : clamp((time.now-closed)/.54,0,1);
    if (t===1) return;
    C.save();
    C.translate(v.x,v.y+v.h/2);
    if (t) {
      C.globalAlpha=1-t;
      for(let k=0;k<8;k++) {
        const a=k*Math.PI/4, r=v.w*(.3+t*.46);
        star(Math.cos(a)*r,Math.sin(a)*r,8,'#fff8bc');
      }
      const scale=1+.09*Math.sin(t*Math.PI)-t*t;
      C.scale(scale,scale);
    }
    C.translate(0,-v.h/2);
    glass(v);
    const populated=session.items.some(j=>Math.abs(j.x-v.x)<v.w/2 && j.y>v.y && j.y<v.y+v.h);
    C.globalAlpha*=t ? 1 : populated ? .2 : .62;
    blob(0,v.h/2-5,v.w*.22,v.target);
    C.restore();
  });
}
