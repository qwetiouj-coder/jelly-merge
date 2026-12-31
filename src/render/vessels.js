import { vessels, spacing } from '../core/vessels.js';
import { session, input, time, clamp } from '../core/state.js';
import { reduced } from '../core/storage.js';
import { ruleFor } from '../core/guide.js';
import { C, box, dot, label, grad, star } from './drawing.js';
import { jellyBar } from './art.js';

const palette = {
  2: ['#ffb9cf','#ff4788','#b91865'],
  4: ['#fff698','#ffae16','#df590e'],
  8: ['#c7ff91','#64d928','#15923b'],
  16: ['#91f7ff','#08bff5','#1259c0'],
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
  const size=r*(v>=100?.83:v>=10?.99:1.16);
  C.font='700 '+size+'px Oswald,system-ui';
  C.textBaseline='middle';
  C.textAlign='center';
  C.lineJoin='round';
  C.strokeStyle=dark;
  C.lineWidth=r*.16;
  C.strokeText(v,x,y+r*.11);
  label(v,x,y+r*.09,size);
}

function glass(target) {
  const [light,mid,dark]=palette[target];
  box(-62,4,124,115,22,'#142d7166');
  box(-62,0,124,114,22,grad(0,114,'#08255ca8','#1161a690','#5ccaff66'),'#a3efff');
  box(-57,4,114,105,18,'#1950a74a','#99e8ff40');
  box(-58,17,5,45,3,'#c7ffff99');
  box(-58,65,5,9,3,'#eaffff99');
  box(53,21,3,68,2,'#b5efff6e');
  box(-42,107,84,4,2,'#d7ffff70');
  box(-67,-5,134,14,7,grad(-6,15,'#edffff','#76dcff','#338bdb'),'#b9ffff');
  box(-61,-3,122,5,3,'#175796');
  box(-59,-3,19,3,2,'#fff');
  box(-24,-13,48,25,11,grad(-13,25,light,mid,dark),light);
  label(target,0,1.8,17,dark);
  label(target,0,.2,17);
}
const cx=col=>(col-1)*spacing, cy=row=>92-row*33;
function stacks(jar,frame,t=0) {
  jar.forEach((column,c)=>column.forEach((v,r)=>{
    if (frame && c===frame.from && r===frame.level) return;
    const fall=frame && c===frame.from && r>frame.level ? 33*t*t : 0;
    blob(cx(c),cy(r)+fall,16,v);
  }));
  if (frame) {
    const {from,level,col,row}=frame;
    blob(cx(from)*(1-t)+cx(col)*t,cy(level)*(1-t)+cy(row)*t,16,jar[from][level]);
  }
}
function drawJar(v,i,p) {
  const a=p.animations[i];
  const jar=p.jars[i] || a?.closed;
  if (!jar) return;
  const t=a && !reduced.matches ? time.now-a.start : 10;
  const end=.23+(a?.frames.length??0)*.09;
  const fade=a?.closed ? clamp((t-end-.16)/.34,0,1) : 0;
  if (fade===1) return;
  C.save();
  C.translate(v.x,v.y);
  if (fade) {
    C.globalAlpha=1-fade;
    for (let k=0;k<8;k++) {
      const angle=Math.PI*k/4, distance=35+62*fade;
      star(distance*Math.cos(angle),54+distance*Math.sin(angle),9,'#fff5b4');
    }
    C.translate(0,56*fade);
    C.scale(1-fade,1-fade);
  }
  glass(v.target);
  const aim=input.drag?.aim ?? (p.blocked?.until>time.now ? p.blocked : null);
  if (aim?.i===i) {
    const pos=cx(aim.col);
    box(pos-17,12,34,96,12,aim.full?'#ff446577':'#c6ffff44',aim.full?'#ff92ab':'#c8ffff');
    if (!aim.full) blob(pos,-21,14,p.current);
  }
  C.save();
  C.globalAlpha*=jar.some(stack=>stack.length) ? .22 : .64;
  blob(0,57,32,v.target);
  C.restore();
  if (t<.23) {
    stacks(a.before);
    const landing=cy(a.before[a.col].length);
    blob(cx(a.col),-15+(landing+15)*(t/.23)**2,16,a.value);
  } else if (t<end) {
    const stage=(t-.23)/.09, frame=a.frames[Math.min(a.frames.length-1,Math.floor(stage))];
    stacks(frame.jar,frame,stage%1);
  } else {
    stacks(jar);
    if (t<end+.16 && a.frames.length) {
      const {col,row}=a.frames.at(-1);
      const pop=Math.sin(Math.PI*(t-end)/.16);
      blob(cx(col),cy(row),16+pop*(a.closed?10:4),jar[col][row]);
    }
  }
  C.restore();
}

export function drawVessels() {
  const {puzzle:p,score,shots,mode}=session;
  const [title,hint]=ruleFor(mode);
  C.save();
  jellyBar(20,54,320,18,score/vessels.length);
  C.shadowColor='#17266e';
  C.shadowOffsetY=2;
  label(title,180,105,23);
  if (p.blocked?.until>time.now && !input.drag) {
    label('Здесь занято. Выбери соседнее место',180,130,15,'#fff2a1');
  } else label(hint,180,130,15,'white','center',600,300);
  C.shadowOffsetY=0;
  vessels.forEach((v,i)=>drawJar(v,i,p));
  if (session.finishing) {
    label(session.won?'Все сосуды закрыты!':'Сосуд заполнен',180,607,22,'#fff8a4');
  } else {
    box(25,578,310,59,21,'#12226ab8','#94e3ff99');
    label('Бросок',56,607,15);
    blob(107,606,21,p.current);
    label('Далее',160,607,14,'#cff6ff');
    blob(203,606,17,p.next);
    label('Ходы  '+shots,279,607,16);
  }
  C.restore();
}
