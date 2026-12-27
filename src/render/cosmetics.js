import { C, dot, grad, star, withContext } from './drawing.js';
import { blinking } from './faces.js';
import { time, input } from '../core/state.js';

// Shared by the actual game, wardrobe, shop and weekly reward. Paint the
// detailed decorations once per value, then clip to the live jelly hull.
const tiles = new Map();
const pink = [
  ['#fff6fb','#ffb9cf','#e45f94'], ['#fff0fd','#fc8cc3','#d74491'],
  ['#fff8f8','#ffa69e','#e95278'], ['#fff3ff','#e7a1ec','#b650b7'],
  ['#ffeff9','#f473a1','#c6326c'], ['#fff8fc','#ffd5ea','#ed7fa9'],
  ['#fff1f4','#ff83a0','#d93452'], ['#fff1fd','#ec7acf','#a93690']
];
const fur = [
  ['#fff8e6','#ffcc72','#d77836'], ['#f5f6ff','#b9c9ed','#6772b2'],
  ['#fff8f0','#fff0d6','#cc7e48'], ['#fff4fc','#ffb1d1','#cd568d'],
  ['#ece8ff','#b693e8','#68459f'], ['#ffedd4','#cb8c6b','#904535'],
  ['#e1fff9','#88e3d8','#25899b'], ['#fff5ea','#ff9372','#d04a3a']
];
const ice = ['#ff6aab','#71354b','#8e6bdf','#6bd7eb','#f76e68','#99d96e','#fff4ba','#bf7540'];
const stones = [
  ['#d4ffff','#17dcff','#284cdb'], ['#ffebfc','#ff538e','#b10954'],
  ['#fff6ff','#b06aff','#6023c9'], ['#c5ffed','#0de9a2','#0c9485'],
  ['#ffffc6','#ffbd27','#ed5b17'], ['#e4edff','#5184ff','#2c22c2'],
  ['#fbffe6','#96ed28','#17a34f'], ['#ffecea','#ff5856','#c81644']
];
const colors = ['#ff5a9a','#46caff','#ffba26','#a67bff','#39e0bc','#ff7158','#f4faff'];
const index = value => Math.max(0, Math.round(Math.log2(value)) - 1) % 8;
const palettes = {sakura:pink, kittens:fur, jewels:stones};
export function skinColors(id, value) {
  if (id === 'bakery') return ['#ffe5a0','#fda748','#b45524'];
  return palettes[id]?.[index(value)];
}

function ellipse(x,y,rx,ry,c,angle=0) {
  C.fillStyle = c;
  C.beginPath(); C.ellipse(x,y,rx,ry,angle,0,Math.PI*2); C.fill();
}
function poly(points, color) {
  C.beginPath();
  for (const [x,y] of points) C.lineTo(x,y);
  C.closePath(); C.fillStyle=color; C.fill();
}
function flower(x,y,r,color,n=5) {
  C.save();
  C.translate(x,y);
  for (let i=0;i<n;i++) {
    C.rotate(2*Math.PI/n);
    ellipse(0,-r*.51,r*.35,r*.52,'#ae48705e');
    ellipse(0,-r*.53,r*.31,r*.45,color);
    ellipse(-r*.09,-r*.71,r*.09,r*.12,'#ffffffb0');
  }
  dot(0,0,r*.31,'#ee862a'); dot(0,-r*.06,r*.27,'#ffde53');
  dot(-r*.08,-r*.15,r*.08,'white');
  C.restore();
}
function blossoms(i) {
  C.save();
  C.rotate(.31*i);
  for (let n=0;n<6;n++) {
    C.rotate(Math.PI/3);
    const x = n%2 ? 39 : 34;
    ellipse(x-7,10,3.8,7,'#fff9ccaa',.67);
    flower(x,0,n%2 ? 8 : 13,n%3 === 1 ? '#ff689b' : '#fff3fa',i%2 ? 5 : 6);
    dot(18,19,1.9,'#fffbdd');
    star(32,18,4,'white');
  }
  C.restore();
}
function pastry(i) {
  const frosting = ice[i], kind = i%3;
  C.save();
  C.rotate(-.28);
  if (kind === 1) {
    // A filled éclair with a border of custard and contrasting drizzle.
    C.fillStyle='#ffefbc'; C.beginPath(); C.roundRect(-58,-31,116,66,33); C.fill();
    C.fillStyle=frosting; C.beginPath(); C.roundRect(-58,-35,116,64,32); C.fill();
    C.lineCap='round'; C.lineWidth=4.5;
    C.strokeStyle = i === 1 ? '#ffddb3' : '#fff8ee';
    C.beginPath();
    for(let n=-44;n<44;n+=18) {
      C.moveTo(n,-34); C.bezierCurveTo(n+23,-18,n-16,15,n+5,28);
    }
    C.stroke();
    ellipse(0,-20,35,3.5,'#fff4');
  } else if (kind === 2) {
    C.fillStyle=frosting;
    C.beginPath(); C.moveTo(-58,-60); C.lineTo(58,-60); C.lineTo(58,0);
    for(let n=48;n>=-48;n-=16) {
      const y=20+12*Math.sin(n+i);
      C.bezierCurveTo(n+9,y,n-7,y+6,n-7,3);
    }
    C.closePath(); C.fill();
    ellipse(0,24,46,3,'#ffedb9');
  } else {
    C.fillStyle='#c55627'; C.beginPath(); C.arc(0,2,44,0,7); C.fill();
    C.beginPath();
    for(let n=0;n<70;n++) {
      const a=n*Math.PI/35, r=43+2*Math.cos(a*9+i);
      C.lineTo(r*Math.cos(a),r*Math.sin(a)-2);
    }
    C.closePath(); C.fillStyle=frosting; C.fill();
    dot(0,1,16,'#a84136'); dot(0,3,14,'#713726');
    ellipse(0,-30,18,5,'#ffffff5e');
  }
  for(let n=0;n<24;n++) {
    const a=2.4*n+i, r=24+n%4*4;
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    if ((kind===2 && y>3) || (kind===1 && (Math.abs(y)>26 || n%2))) continue;
    C.save(); C.translate(x,y); C.rotate(n*1.6+i);
    C.beginPath(); C.roundRect(-4,-1.7,8,3.4,1.6);
    C.fillStyle=colors[(n+i)%colors.length]; C.fill();
    C.restore();
  }
  C.restore();
}
function gem(i) {
  const [light,mid,dark]=stones[i];
  const vertices = (r,turn) => Array.from({length:8},(_,n)=>{
    const a = turn + n*Math.PI/4;
    return [r*Math.cos(a),r*Math.sin(a)];
  });
  const a=vertices(65,.3+i*.14), b=vertices(37,.3+i*.14), c=vertices(24,.07+i*.14);
  for (let n=0;n<8;n++) {
    const m=(n+1)%8;
    poly([a[n],a[m],b[n]],n%2?dark:mid);
    poly([a[m],b[m],b[n]],n%3?mid:light);
    poly([b[n],c[n],c[m]],n%2?light:dark);
    poly([b[n],b[m],c[m]],n%2?mid:light);
  }
  poly(c,grad(-24,48,light,mid,dark));
  poly([[-50,0],[-8,-55],[30,-55],[-30,20]],'#ffffff45');
  star(28,-22,10,'#fff'); star(19,-30,4,'#fff'); star(-29,21,6,'#fffd');
}
function markings(i) {
  const [, ,edge] = fur[i];
  ellipse(0,29,30,22,'#fff9');
  if(i===2 || i===5) {
    ellipse(-27,-36,27,24,'#ed984e',-.6);
    ellipse(30,-32,23,20,'#675074',.4);
  } else {
    for(let k=-1;k<=1;k++) ellipse(k*10,-39,3.2,k?10:13,edge,-.17*k);
  }
  for (const side of [-1,1]) {
    ellipse(side*43,4,8,2.4,edge,-.2*side);
    ellipse(side*42,13,7,2.3,edge,.15*side);
  }
}
const patterns = {sakura:blossoms, bakery:pastry, jewels:gem, kittens:markings};
export function pattern(id, value, left, top, w, h) {
  const i=index(value), key=id+i;
  if (!tiles.has(key)) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=192;
    const ctx=tile.getContext('2d');
    ctx.translate(96,96); ctx.scale(1.92,1.92);
    withContext(ctx,()=>patterns[id](i));
    tiles.set(key,tile);
  }
  C.drawImage(tiles.get(key),left,top,w,h);
}

export function ears(x,y,w,h,coat) {
  C.save(); C.translate(x,y); C.scale(w/100,h/100);
  C.lineJoin='round';
  for (const side of [-1,1]) {
    C.save(); C.scale(side,1);
    C.beginPath(); C.moveTo(9,-40); C.quadraticCurveTo(25,-55,36,-57);
    C.quadraticCurveTo(45,-60,43,-18); C.lineTo(24,-22); C.closePath();
    C.fillStyle=coat[1]; C.fill(); C.lineWidth=2.6; C.strokeStyle=coat[2]; C.stroke();
    C.beginPath(); C.moveTo(21,-40); C.quadraticCurveTo(29,-48,36,-50);
    C.quadraticCurveTo(39,-45,38,-27); C.fillStyle='#ff8da7'; C.fill();
    C.restore();
  }
  C.restore();
}
export function kitten(j,x,y,size) {
  const happy = j.poke || j.emoteUntil>time.now;
  const blink = blinking(j) || j.vy>9;
  const ink='#471d46';
  C.save(); C.translate(x,y); C.scale(size/100,size/100);
  C.strokeStyle=ink; C.lineCap='round'; C.lineWidth=3.1;
  for (const side of [-1,1]) {
    const u=side*16;
    ellipse(1.38*u,5,6.6,3.8,'#ff719a9e');
    if (blink || happy) {
      C.beginPath(); C.moveTo(u-5,-2); C.quadraticCurveTo(u,happy?-12:4,u+5,-2); C.stroke();
    } else {
      ellipse(u,-3,5.6,7.5,ink);
      ellipse(u,-.2,3.8,3.3,'#9b5880');
      dot(u-1.6+(input.aim?input.dx*1.2:0),-5.8,2.5,'white');
      dot(u+2,-1,1.1,'white');
    }
    C.beginPath(); C.moveTo(26*side,0); C.lineTo(34*side,-2); C.stroke();
    C.beginPath(); C.moveTo(26*side,5); C.lineTo(33*side,7); C.stroke();
    C.beginPath(); C.moveTo(0,3); C.quadraticCurveTo(4*side,10,7*side,4); C.stroke();
  }
  if(happy) ellipse(0,7,3.4,2.9,'#ed5980');
  poly([[-3.4,0],[3.4,0],[0,3.6]],ink);
  C.restore();
}

// Motifs use the same normalized coordinates in previews, trails and bursts.
const particles = new Map();
export function motif(id,x,y,r,n,rotation=0) {
  if (r<.4) return;
  // Reuse tiny sprites in the physics loop, even during long chains.
  if (r <= 14) {
    const key = id + n % (id === 'glitter' ? 2 : 21);
    if (!particles.has(key)) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 72;
      withContext(tile.getContext('2d'), () => motif(id,36,36,30,n));
      particles.set(key,tile);
    }
    C.save(); C.translate(x,y); C.rotate(rotation);
    C.drawImage(particles.get(key),-1.2*r,-1.2*r,2.4*r,2.4*r);
    C.restore();
    return;
  }
  const color=colors[n%colors.length];
  C.save(); C.translate(x,y); C.rotate(rotation); C.scale(r/10,r/10);
  if(id==='paws') {
    C.fillStyle=color; C.strokeStyle='#fff'; C.lineWidth=1.6;
    C.beginPath(); C.moveTo(-7,6); C.bezierCurveTo(-7,2,-3,-2,0,-2);
    C.bezierCurveTo(4,-2,9,5,6,8); C.bezierCurveTo(3,10,2,7,-2,8);
    C.quadraticCurveTo(-7,10,-7,6); C.fill(); C.stroke();
    for(const k of [-3,-1,1,3]) {
      ellipse(k*2.65,k*k>1?-2.8:-6.6,2.35,3.2,color,.15*k); C.lineWidth=1; C.stroke();
    }
  } else if (id==='petals') {
    flower(0,0,10,color,n%3+5);
  } else if (id==='party') {
    C.strokeStyle=color; C.lineCap='round'; C.lineWidth=5;
    C.beginPath(); C.moveTo(-3,-8);
    if(n%3===0) C.bezierCurveTo(12,-4,-12,4,3,9);
    else C.lineTo(-3,4);
    C.stroke();
    dot(5,-3,2.8,colors[(n+3)%colors.length]);
    ellipse(5,6,2,4,colors[(n+2)%colors.length],.8);
  } else if(id==='glitter') {
    star(0,0,11,n%2?'#ffbf35':'#87eaff'); star(0,0,7.4,'white');
    star(7,-7,3.3,'#fffde7'); dot(-7,5,1.5,'#fff');
  } else {
    dot(0,0,6,color); dot(-1.6,-2,2,'white');
  }
  C.restore();
}
