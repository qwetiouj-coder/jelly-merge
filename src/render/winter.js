import { session as s, time } from '../core/state.js';
import { L, W, FLOOR } from '../core/viewport.js';
import { gustTicks, isIce } from '../physics/winter.js';
import { profile } from '../physics/blobs.js';
import { C, box, dot, grad, label } from './drawing.js';
import { jellyImage } from './art.js';

const colors = ['#fa315b','#00bf94','#ff9136','#9861f6','#009ee9','#ef4cb3','#84c631','#ff5543'];
const flavor = v => colors[Math.max(0, Math.log2(v)-1) % colors.length];
const sweets = new Map();

// Cache the flat confectionery patterns, then clip to the live jelly.
export function sweet(v, left, top, width, height) {
  const i = Math.max(0, Math.log2(v)-1) % colors.length;
  let tile = sweets.get(i);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = tile.height = 144;
    const g = tile.getContext('2d');
    g.fillStyle = '#fff5dd';
    g.fillRect(0,0,144,144);
    g.translate(72,72);
    g.fillStyle = colors[i];
    if (i%3 === 1) {
      g.rotate(-.56);
      for (let x=-108;x<108;x+=36) g.fillRect(x,-110,22,220);
      g.rotate(.56);
    } else if (i%3 === 2) {
      g.fillRect(-72,-72,144,144);
      g.strokeStyle = '#fff2aa';
      g.lineWidth = 9;
      for (const r of [33,55]) {
        g.beginPath();
        g.arc(0,0,r,0,Math.PI*2);
        g.stroke();
      }
    } else for (let k=0; k<8; k++) {
      g.rotate(Math.PI/4);
      g.beginPath();
      g.moveTo(0,0);
      g.bezierCurveTo(32,-2,32,-68,112,-48);
      g.lineTo(112,6);
      g.bezierCurveTo(44,-29,33,19,0,0);
      g.fill();
    }
    const shade = g.createRadialGradient(-12,-19,20,0,0,76);
    shade.addColorStop(0,'#ffffff00');
    shade.addColorStop(.71,'#ffffff00');
    shade.addColorStop(1,'#46136a55');
    g.fillStyle = shade;
    g.fillRect(-75,-75,150,150);
    sweets.set(i,tile);
  }
  C.drawImage(tile,left,top,width,height);
}

export function cane(j,k) {
  const r = j.r * j.sc * k;
  const points = j.skin || (j.hub ? j.parts.map(p=>p.position) : null);
  const pts = points ? points.map(p=>[j.x+(p.x-j.x)*j.sc,j.y+(p.y-j.y)*j.sc]) :
    profile('cane').map(([x,y])=>[j.x+x*r,j.y+y*r]);
  C.save();
  C.lineJoin = C.lineCap = 'round';
  C.beginPath();
  C.moveTo(...pts[0]);
  for (let i=1;i<pts.length;i++) C.lineTo(...pts[i]);
  C.strokeStyle = '#633675';
  C.lineWidth = r*.76;
  C.stroke();
  C.strokeStyle = '#fff8ec';
  C.lineWidth = r*.66;
  C.stroke();
  C.lineCap = 'butt';
  C.strokeStyle = flavor(j.v);
  C.setLineDash([r*.38,r*.33]);
  C.stroke();
  C.setLineDash([]);
  C.lineWidth = r*.11;
  C.strokeStyle = '#ffffff88';
  C.stroke();
  const [x,y] = pts[6];
  dot(x,y,r*.463,'#602657');
  dot(x,y,r*.413,flavor(j.v));
  label(String(j.v),x,y,r*.65,'white','center',700,r*.71);
  C.restore();
}

export function present(j,k) {
  const r = j.r * j.sc * k;
  C.save();
  C.translate(j.x,j.y);
  C.scale(r/24,r/24);
  box(-20,-14,40,36,6,grad(-15,37,'#ff7382','#eb1749','#ac1452'),'#7d1749');
  box(-22,-17,44,12,4,'#ff4061','#b41749');
  box(-5,-17,10,38,2,'#ffdc50');
  C.strokeStyle = '#ffdb46';
  C.lineWidth = 5;
  for (const sign of [-1,1]) {
    C.beginPath();
    C.ellipse(sign*8,-21,9,4,sign*-.54,0,Math.PI*2);
    C.stroke();
  }
  dot(0,-16,5,'#fff6a1');
  dot(0,5,12,'#82204d');
  label(j.openAt ? String(Math.max(0,j.openAt-s.shots)) : '?',0,5,18);
  C.restore();
}

export function flake() {
  C.save();
  C.beginPath();
  for (let i=0;i<6;i++) {
    C.rotate(Math.PI/3);
    C.moveTo(0,0); C.lineTo(0,-13);
    C.moveTo(-4,-10); C.lineTo(0,-6); C.lineTo(4,-10);
  }
  C.lineCap = C.lineJoin = 'round';
  C.lineWidth = 4;
  C.strokeStyle = '#4382db';
  C.stroke();
  C.lineWidth = 2.4;
  C.strokeStyle = '#efffff';
  C.stroke();
  C.restore();
}

export function snowyField(top, width, depth) {
  const w = s.winter;
  jellyImage('winter', L-1.25, top, width, depth);
  C.fillStyle = grad(top,depth,'#122c7c40','#1a468912','#28347a48');
  C.fillRect(L-1.25,top,width,depth);
  const t = time.now, gust = w.gust ? 1 : 0;
  if (w.drift || gust) {
    C.save();
    C.strokeStyle = '#ffffffc9';
    C.lineCap = 'round';
    C.lineWidth = 2.2;
    C.beginPath();
    for (let i=0;i<76;i++) {
      const wind = gust ? (w.direction || 1) * (gustTicks - w.gust) * 7 : 0;
      const x = L + ((i*157 + wind + Math.sin(t+i)*9 + width*2) % width);
      const y = top + (i*193 + t*(22+i%5*11)) % depth;
      C.moveTo(x,y); C.lineTo(x + (w.direction || 1)*21*gust,y+1.6);
    }
    C.stroke();
    C.restore();
  }
  if (w.snow) {
    const y = FLOOR-w.snow;
    C.fillStyle = grad(y,150,'#ffffff','#b3dcff','#8098eb');
    C.beginPath();
    C.moveTo(L-2,FLOOR+4); C.lineTo(L-2,y);
    for(let x=L-2;x<W-L+2;x+=26) C.quadraticCurveTo(x+13,y-5,x+26,y);
    C.lineTo(W-L+3,FLOOR+4); C.fill();
  }
  if (w.man) {
    const ground = FLOOR-w.snow;
    C.save();
    C.beginPath();
    C.ellipse(180,ground-3,45,5,0,0,Math.PI*2);
    C.fillStyle='#28458a55';
    C.fill();
    jellyImage('snowman',128,ground-120,104,121);
    C.restore();
  }
  if (isIce()) {
    C.save();
    const y = 206, x = L+4;
    C.beginPath();
    C.moveTo(x,y);
    C.lineTo(x,FLOOR-25);
    C.quadraticCurveTo(x,FLOOR-5,x+23,FLOOR-5);
    C.lineTo(W-x-23,FLOOR-5);
    C.quadraticCurveTo(W-x,FLOOR-5,W-x,FLOOR-25);
    C.lineTo(W-x,y);
    C.lineCap='round';
    for (const [size,color] of [[13,'#427dec'],[11,'#96edff'],[6,'#65c5fb'],[2,'#eeffff']]) {
      C.lineWidth=size; C.strokeStyle=color; C.stroke();
    }
    for (const edge of [x,W-x]) {
      box(edge-9,y-5,18,11,5,'#c7faff','#fff');
      for (let i=0;i<6;i++) {
        const cy=y+35+i*69;
        C.beginPath(); C.moveTo(edge-4,cy+10);
        C.lineTo(edge+4,cy-7); C.lineTo(edge+4,cy+6);
        C.fillStyle='#ffffffbd'; C.fill();
      }
    }
    C.restore();
  }
}
