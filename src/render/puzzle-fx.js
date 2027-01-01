import { session, time } from '../core/state.js';
import { reduced } from '../core/storage.js';
import { starLimits, oldTower } from '../core/stars.js';
import { C, box, dot, grad, label, star } from './drawing.js';

// All effects use game time, so pausing also freezes the particles.
export function ripple(x,y,t,r,color,water=false) {
  if (reduced.matches || !(t>=0 && t<1)) return;
  C.save();
  C.translate(x,y);
  const k=1-(1-t)**3;
  C.globalAlpha*=(1-t);
  C.strokeStyle=color;
  C.lineWidth=2.8-2*t;
  C.beginPath();
  C.arc(0,0,r*(.2+.65*k),0,Math.PI*2);
  C.stroke();
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4+.22*k, d=r*(.32+k*(i%2?.87:.65));
    const u=d*Math.cos(a),v=d*Math.sin(a)-k*r*.17;
    if (water && i%2) {
      dot(u,v,4.4,'#a5efffcc');
      dot(u-1,v-1.6,1.7,'white');
    } else star(u,v,6-3*t,i%2?color:'#fff8b0');
  }
  C.restore();
}

export function puzzleFooter(jungle) {
  const {mode,shots,puzzle,finishing,won}=session;
  const [two,three]=starLimits(mode,oldTower(puzzle));
  const age=time.now-puzzle.finishAt;
  const win=finishing && won && !reduced.matches && age<.85;
  const tone=jungle?'#063e43de':'#10245dce';
  box(66,604,228,40,20,tone,jungle?'#92edc380':'#9adeff88');
  label('Ходы  '+shots,120,624,17);
  box(172,613,1.5,22,1,'#ffffff45');
  for(let i=0;i<3;i++) {
    const earned=shots<=[Infinity,two,three][i];
    const x=198+32*i, t=age-i*.12;
    const r=14+(win && earned && t>0 && t<.36?5*Math.sin(t/.36*Math.PI):0);
    star(x,625,r,earned?'#dc6707':'#14294a',5);
    star(x,623,r,earned?grad(609,28,'#ffffb3','#ffda19','#ff9109'):'#637fae',5);
  }
  if (!win) return;
  for(let i=0;i<30;i++) {
    const t=(age-i%6*.032)/.71;
    if(t<0 || t>=1) continue;
    const x=(i%2?350:10)+(i%2?-1:1)*t*(85+i*6);
    const y=520-t*(480+i%7*44)+460*t*t;
    C.save();
    C.globalAlpha=1-t*t;
    C.translate(x,y);
    C.rotate(i+t*9);
    const c=['#fff28d','#65faff','#ff8eb6','#a8f685'][i%4];
    if (i%3) box(-2,-5,4,10,2,c);
    else star(0,0,6,c);
    C.restore();
  }
}
