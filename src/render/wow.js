import { C } from './drawing.js';
import { clamp } from '../core/state.js';

// Individual rounded vector glyphs, shared between both W sprites.
const W = new Path2D('M-25 -14 Q-27 -23 -17 -21 Q-12 -21 -12 -15 L-9 1 L-6 -12 Q-5 -18 0 -18 Q6 -18 7 -11 L10 1 L13 -16 Q14 -23 21 -21 Q28 -20 25 -11 L18 15 Q16 22 9 21 Q3 21 2 15 L0 7 L-3 16 Q-4 22 -11 21 Q-17 21 -19 14 Z');
const O = new Path2D();
O.ellipse(0,0,20,22,0,0,2*Math.PI);
O.moveTo(7,0);
O.ellipse(0,0,7,10,0,0,2*Math.PI);
const bang = new Path2D('M-8 -16 Q-9 -24 0 -24 Q9 -24 8 -16 L6 1 Q6 7 0 7 Q-6 7 -6 1 Z');
bang.moveTo(7,16);
bang.arc(0,16,7,0,2*Math.PI);
const sprites = [[W,-57,2,-.12],[O,-10,-3,.05],[W,37,0,.08],[bang,76,-4,.19]];

export function drawWow(x, y, age, still) {
  C.save();
  C.translate(x, y - (still ? 0 : age*18));
  C.scale(.85,.85);
  C.lineJoin = 'round';
  for (let i=0; i<sprites.length; i++) {
    const [path, dx, dy, tilt] = sprites[i];
    const t = still ? 1 : (age-i*.047)/.17;
    if (t <= 0) continue;
    const travel = (1-Math.min(t,1))**2;
    const scale = still ? 1 : 1 - .86*Math.exp(-3*t)*Math.cos(5*t);
    C.save();
    C.globalAlpha = Math.min(1,t*3,clamp((.72-age)/.16,0,1));
    C.translate(dx*(1+.35*travel),dy+(i%2 ? -32 : 32)*travel);
    C.rotate(tilt*(1+travel*4));
    C.scale(scale,scale);
    C.translate(0,4);
    C.strokeStyle = '#572085';
    C.lineWidth = 10;
    C.stroke(path);
    C.fillStyle = '#b92d78';
    C.fill(path,'evenodd');
    C.translate(0,-4);
    C.stroke(path);
    C.lineWidth = 5;
    C.strokeStyle = '#fffaff';
    C.stroke(path);
    const color = C.createLinearGradient(0,-23,0,20);
    color.addColorStop(0,'#fffebe');
    color.addColorStop(.38,'#ffe637');
    color.addColorStop(1,'#ff7829');
    C.fillStyle = color;
    C.fill(path,'evenodd');
    C.restore();
  }
  C.restore();
}
