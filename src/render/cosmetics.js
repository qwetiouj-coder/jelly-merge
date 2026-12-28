import { collectionColors, collectionIndex, collectionLength, collectionPatterns, collectionMotif } from './collections.js';
import { C, dot, grad, star, withContext } from './drawing.js';
import { blinking, gaze } from './faces.js';
import { time, input } from '../core/state.js';

// Shared by the actual game, wardrobe, shop and weekly reward. Paint the
// detailed decorations once per value, then clip to the live jelly hull.
const tiles = new Map();
const blossomsPalette = [
  ['#fff0f8','#ff88be','#cf286d'], ['#d4fffc','#32d3be','#047f8b'],
  ['#fffac7','#ffc234','#e47313'], ['#f5e1ff','#ad7aff','#602ab3'],
  ['#ffe2ce','#ff6556','#c52145'], ['#e1faff','#53b9ff','#2047be'],
  ['#f4ffc8','#a6dc41','#428025'], ['#ffecf6','#ed49ad','#8c197d']
];
const fur = [
  ['#fff8e6','#ffcc72','#d77836'], ['#f5f6ff','#b9c9ed','#6772b2'],
  ['#fff8f0','#fff0d6','#cc7e48'], ['#fff4fc','#ffb1d1','#cd568d'],
  ['#ece8ff','#b693e8','#68459f'], ['#ffedd4','#cb8c6b','#904535'],
  ['#e1fff9','#88e3d8','#25899b'], ['#fff5ea','#ff9372','#d04a3a']
];
const stones = [
  ['#d4ffff','#17dcff','#284cdb'], ['#ffebfc','#ff538e','#b10954'],
  ['#fff6ff','#b06aff','#6023c9'], ['#c5ffed','#0de9a2','#0c9485'],
  ['#ffffc6','#ffbd27','#ed5b17'], ['#e4edff','#5184ff','#2c22c2'],
  ['#fbffe6','#96ed28','#17a34f'], ['#ffecea','#ff5856','#c81644']
];
const colors = ['#ff5a9a','#46caff','#ffba26','#a67bff','#39e0bc','#ff7158','#f4faff'];
const index = value => Math.max(0, Math.round(Math.log2(value)) - 1) % 8;
const palettes = {sakura:blossomsPalette, kittens:fur, jewels:stones};
export function skinColors(id, value) {
  if (id === 'bakery') return ['#fff1ae','#ffbe55','#c05b22'];
  return collectionColors(id,value) || palettes[id]?.[index(value)];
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
// Notched petals, stamens and a soft rim of light around the blossom.
function sakura(x,y,size,angle,light) {
  C.save(); C.translate(x,y); C.rotate(angle); C.scale(size/20,size/20);
  C.lineJoin='round';
  for(let k=0;k<5;k++) {
    C.rotate(2*Math.PI/5);
    C.beginPath(); C.moveTo(0,0);
    C.bezierCurveTo(-13,-8,-9,-23,-2,-19);
    C.lineTo(0,-16); C.lineTo(2,-19);
    C.bezierCurveTo(9,-23,13,-8,0,0);
    C.strokeStyle=light?'#e9619188':'#fff4f3'; C.lineWidth=1.6; C.stroke();
    C.fillStyle=light?grad(-20,20,'#ffffff','#fff1f4','#ff83a3'):grad(-20,20,'#ffbade','#ff598b','#d32c69');
    C.fill();
    ellipse(-4,-13,1.3,3,'#fffc',.28);
    ellipse(0,-5,1,4,light?'#ff88ac':'#ffd4da');
  }
  for(let k=0;k<8;k++) {
    C.rotate(Math.PI/4);
    dot(0,-5.5,1.2,'#ffb332');
  }
  dot(0,0,4,'#e47933');dot(0,-.7,3.8,'#ffdb4d');dot(-1,-2,1.5,'white');
  C.restore();
}
function blossoms(i) {
  C.save();
  if (i%2) C.scale(-1,1);
  C.rotate([-.14,-1.47,.28,-.48,1.34,.32,-1.15,.88][i]);
  C.lineCap='round'; C.lineWidth=2; C.strokeStyle=blossomsPalette[i][2];
  C.beginPath(); C.moveTo(-50,0); C.bezierCurveTo(-36,17,-28,43,9,38); C.stroke();
  for(const [x,y,a] of [[-13,36,1.6],[-37,9,-.35],[17,-36,1.1],[38,-14,.27]]) {
    ellipse(x,y,4.2,9,'#409f8c',a);
    ellipse(x,y-1,4,8.5,'#99efd1',a);
    ellipse(x-1,y-2,1,5,'#f3ffe5',a);
  }
  if (i%2) flower(-29,22,18,'#fffbea',i===1 || i===5 ? 7 : 6);
  else sakura(-29,22,18+i%3,.29,true);
  sakura(-9,37,9,-.2,false);
  if (i%2) flower(28,-26,14,'#ffd7ed',6);
  else sakura(28,-26,13+i%4,.54,i%3!==0);
  for(const [x,y,a] of [[-32,-16,.8],[31,14,-.6],[19,31,1.15],[-10,-33,-.74]]) {
    ellipse(x,y,3,6,'#fff6f5bb',a+i*.45);
    star(x+5,y+5,3,'#fffdea');
  }
  C.restore();
}
// Each glaze has its own highlight, body and shaded edge.
const glazes = [
  ['#ffb4cc','#ff619e','#d52669'], ['#b86852','#76362e','#491e29'],
  ['#d4b8ff','#996af3','#6535bc'], ['#a7f9fa','#3bcce1','#108aad'],
  ['#ffaca8','#fb525d','#bf2440'], ['#d6f799','#8fd552','#4c943e'],
  ['#fffdf5','#ffefbc','#f9b851'], ['#ffcf80','#e58533','#a54c20'],
];
function sprinkle(x,y,a,color) {
  C.save();
  C.translate(x,y);
  C.rotate(a);
  C.beginPath();
  C.roundRect(-3.3,-1.45,6.6,2.9,1.45);
  C.fillStyle=color;
  C.fill();
  ellipse(-.7,-.6,1.8,.36,'#ffffff8c');
  C.restore();
}

function donut(i, icing, bleed) {
  const rim = glazes[i][2];
  if (!bleed) dot(0,0,49,'#9b4122');
  dot(0,-.8,bleed ? 73 : 47,grad(-48,94,'#ffec9b','#ffc258','#df732a'));
  // A continuous, slightly uneven edge leaves the baked dough visible.
  C.beginPath();
  for(let n=0;n<128;n++) {
    const a=n*Math.PI/64;
    const r=42+1.35*Math.cos(8*a+i)+.7*Math.sin(5*a);
    C.lineTo(Math.cos(a)*r,Math.sin(a)*r-2);
  }
  C.closePath();
  C.strokeStyle=rim; C.lineWidth=2; C.stroke();
  C.fillStyle=icing; C.fill();
  ellipse(0,-4,19,18,grad(-22,36,rim,'#faab47','#ffe595'));
  ellipse(0,-3,16.5,15.5,grad(-18,31,'#632436','#a64b28','#d07634'));
  // Punch through the cached pastry alone. The field behind it stays intact.
  C.save();
  C.globalCompositeOperation='destination-out';
  ellipse(0,-2,14,13,'#fff');
  C.restore();
  C.beginPath(); C.arc(0,-2,38,3.54,4.52);
  C.lineWidth=3.1; C.lineCap='round'; C.strokeStyle='#ffffffbc'; C.stroke();
  const sugar=['#fffdf5','#ffdb51','#71324a','#ff4770','#58edf1'];
  for(let n=0;n<18;n++) {
    const a=n*Math.PI/9 + .09, r=n%2?34:27;
    if(Math.sin(a)>.58) continue;
    sprinkle(Math.cos(a)*r,Math.sin(a)*r-2,a+n*1.14,sugar[(n+i)%sugar.length]);
  }
}

function eclair(i, icing, bleed) {
  C.rotate(-.32);
  const layer = (x,y,w,h,r,c) => {
    C.beginPath(); C.roundRect(x,y,w,h,r); C.fillStyle=c; C.fill();
  };
  if (!bleed) layer(-49,-29,98,60,29,'#873a21');
  const dough=grad(-27,bleed ? 68 : 56,'#ffb34e','#ffdf77','#cf5c1f');
  if (bleed) layer(-75,-75,150,150,0,dough);
  else layer(-47,-27,94,56,28,dough);
  if (bleed) C.scale(1.07,1.14);
  layer(-46,-19,92,40,20,'#fff2bb');
  for(let x=-32;x<=32;x+=13) ellipse(x,15,8,7,'#fff9de');
  layer(-47,-29,94,45,22,grad(-29,45,'#ffd574','#ffbb46','#c65920'));
  layer(-45,-28,90,40,20,glazes[i][2]);
  layer(-44,-27,88,36,18,icing);
  C.clip();
  C.lineCap='round';
  for(let x=-42;x<=42;x+=17) {
    C.beginPath(); C.moveTo(x-3,-38);
    C.bezierCurveTo(x+19,-17,x-15,4,x+4,26);
    C.lineWidth=4.8; C.strokeStyle='#53203533'; C.stroke();
    C.lineWidth=3.4; C.strokeStyle=i===7?'#713331':'#fff1c9'; C.stroke();
  }
  ellipse(-4,-21,25,2.4,'#ffffff38');
}

function cake(i, icing, bleed) {
  C.beginPath();
  if (bleed) C.rect(-52,-52,104,104);
  else C.roundRect(-41,-29,82,69,12);
  C.lineJoin='round'; C.lineWidth=4; C.strokeStyle='#9f4926'; C.stroke();
  C.fillStyle='#ffcb59'; C.fill();
  C.save(); C.clip();
  // Sponge and filling follow the same shallow curve under the icing.
  for (const [y,color] of [[15,'#cb612c'],[17,'#fff6d2'],[23,'#e4933a'],[25,'#ffbd50'],[32,'#fff1bb'],[36,'#f19534']]) {
    C.beginPath(); C.moveTo(-54,y-5);
    C.quadraticCurveTo(0,y+6,54,y-5); C.lineTo(54,52); C.lineTo(-54,52);
    C.fillStyle=color; C.fill();
  }
  C.beginPath(); C.moveTo(-54,-52); C.lineTo(54,-52); C.lineTo(54,3);
  C.bezierCurveTo(40,2,47,19,37,19);
  C.bezierCurveTo(28,19,36,6,26,6);
  C.bezierCurveTo(17,6,27,13,10,13);
  C.bezierCurveTo(-3,13,1,8,-11,8);
  C.bezierCurveTo(-23,8,-14,23,-25,23);
  C.bezierCurveTo(-36,23,-26,5,-39,5);
  C.lineTo(-54,7); C.closePath();
  C.lineWidth=2; C.strokeStyle=glazes[i][2]; C.stroke();
  C.fillStyle=icing; C.fill();
  const depth=C.createLinearGradient(-41,0,41,0);
  depth.addColorStop(0,'#81292955'); depth.addColorStop(.21,'#ffffff11');
  depth.addColorStop(.69,'#ffffff00'); depth.addColorStop(1,'#75213760');
  C.fillStyle=depth; C.fillRect(-41,-29,82,69); C.restore();
  if (bleed) {
    C.fillStyle=grad(-50,30,'#fffbdd',glazes[i][0]);
    C.fillRect(-51,-51,102,25);
    ellipse(0,-27,52,9,glazes[i][0]);
  } else ellipse(0,-24,39,7,glazes[i][0]);
  ellipse(-2,-27,14,4.7,'#72333940');
  for(const x of [-26,23]) {
    ellipse(x,-27,10,5,'#fff6df');
    ellipse(x+1,-30,6,4,'#ffffff');
    dot(x+1,-32,2.7,'#ffd164');
  }
  for(const [x,y,r] of [[-11,-31,5.6],[5,-31,6.5],[-3,-34,7.5]]) dot(x,y,r,'#fff6de');
  dot(0,-37,6.2,grad(-43,12,'#ff9196','#f43053','#b30f43'));
  dot(-2,-39,1.5,'white');
  ellipse(7,-41,5,2.1,'#56af46',-.52);
  sprinkle(26,-13,.62,'#fff6c1');
  sprinkle(-33,-9,-.9,'#ffdd61');
  sprinkle(37,-6,-.4,'#fffdf7');
}

function pastry(i, bleed) {
  C.save();
  const icing=grad(-44,84,...glazes[i]);
  if (i%3===0) donut(i,icing,bleed);
  else if (i%3===1) eclair(i,icing,bleed);
  else cake(i,icing,bleed);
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
const pastries = ['donut','eclair','cake'];
// These skins supply their own complete silhouette rather than a surface decal.
export function silhouette(id, value) {
  if (id === 'bakery') return pastries[index(value)%3];
  if (id === 'sport' && collectionIndex(id,value) === 6) return 'rugby';
  return null;
}
const patterns = {sakura:blossoms, bakery:pastry, jewels:gem, kittens:markings,...collectionPatterns};
// Full-bleed variants let the live outline cut the outside edge. The donut
// hole is still punched only in this transparent tile, never in the field.
export function pattern(id, value, left, top, w, h, bleed = false) {
  const i=collectionLength(id) ? collectionIndex(id,value) : index(value), key=id+i+(bleed ? ':live' : '');
  if (!tiles.has(key)) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=192;
    const ctx=tile.getContext('2d');
    ctx.translate(96,96); ctx.scale(1.92,1.92);
    withContext(ctx,()=>patterns[id](i,bleed));
    tiles.set(key,tile);
  }
  C.drawImage(tiles.get(key),left,top,w,h);
}

// Only the anchors move with the hull. Share the artwork across all
// kittens, including those too active to reuse a whole-body tile.
const earTiles = new Map(), faceTiles = new Map();
function sprite(cache, key, width, height, paint) {
  let tile = cache.get(key);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = width;
    tile.height = height;
    const g = tile.getContext('2d');
    if (!g) return null;
    g.setTransform(3,0,0,3,width/2,height/2);
    withContext(g,paint);
    cache.set(key,tile);
  }
  return tile;
}

// Follow the upper edge on each side as the jelly squashes and stretches.
export function ears(hull,x,y,w,h,coat) {
  const size=Math.min(w,h);
  const stroke = Math.round(Math.max(2.2,145/size)*2)/2;
  const tile = size >= 25 && size <= 100 && sprite(earTiles, coat[2]+stroke, 150, 162,
    () => paintEar(coat,stroke));
  for (const side of [-1,1]) {
    const anchor=x+side*w*.275;
    let top=y;
    for(let i=0;i<hull.length;i++) {
      const [ax,ay]=hull[i], [bx,by]=hull[(i+1)%hull.length];
      if (ax===bx || anchor<Math.min(ax,bx) || anchor>Math.max(ax,bx)) continue;
      top=Math.min(top,ay+(by-ay)*(anchor-ax)/(bx-ax));
    }
    C.save(); C.translate(anchor,top); C.scale(side*size/100,size/100);
    if (tile) C.drawImage(tile,-25,-27,50,54);
    else paintEar(coat,Math.max(2.2,145/size));
    C.restore();
  }
}
function paintEar(coat,stroke) {
  C.beginPath(); C.moveTo(-20,5);
  C.bezierCurveTo(-15,-6,1,-20,9,-20);
  C.bezierCurveTo(16,-20,18,4,14,23);
  C.lineTo(-13,23); C.closePath();
  C.fillStyle=grad(-20,40,coat[0],coat[1],coat[2]); C.fill();
  C.strokeStyle=coat[2]; C.lineJoin='round'; C.lineWidth=stroke; C.stroke();
  C.beginPath(); C.moveTo(-11,3); C.quadraticCurveTo(-1,-10,7,-12);
  C.quadraticCurveTo(11,-12,10,14); C.closePath();
  C.fillStyle=grad(-12,23,'#ff6796','#ffbed0'); C.fill();
  ellipse(4,-16,4,1.4,'#fff9',-.54);
}
export function kitten(j,x,y,size) {
  const happy = j.poke || j.emoteUntil>time.now;
  const blink = blinking(j) || j.vy>9;
  const look = gaze();
  const tile = size <= 100 && sprite(faceTiles, happy ? 'happy' : blink ? 'blink' : look,
    228,78, () => paintFace(happy,blink,look/8));
  if (tile) return C.drawImage(tile,x-size*.38,y-size*.13,size*.76,size*.26);
  C.save(); C.translate(x,y); C.scale(size/100,size/100);
  paintFace(happy,blink,input.aim ? input.dx : 0);
  C.restore();
}
function paintFace(happy,blink,look) {
  const ink='#471d46';
  C.strokeStyle=ink; C.lineCap='round'; C.lineWidth=3.1;
  for (const side of [-1,1]) {
    const u=side*16;
    ellipse(1.38*u,5,6.6,3.8,'#ff719a9e');
    if (blink || happy) {
      C.beginPath(); C.moveTo(u-5,-2); C.quadraticCurveTo(u,happy?-12:4,u+5,-2); C.stroke();
    } else {
      ellipse(u,-3,5.6,7.5,ink);
      ellipse(u,-.2,3.8,3.3,'#9b5880');
      dot(u-1.6+look*1.2,-5.8,2.5,'white');
      dot(u+2,-1,1.1,'white');
    }
    C.beginPath(); C.moveTo(26*side,0); C.lineTo(34*side,-2); C.stroke();
    C.beginPath(); C.moveTo(26*side,5); C.lineTo(33*side,7); C.stroke();
    C.beginPath(); C.moveTo(0,3); C.quadraticCurveTo(4*side,10,7*side,4); C.stroke();
  }
  if(happy) ellipse(0,7,3.4,2.9,'#ed5980');
  poly([[-3.4,0],[3.4,0],[0,3.6]],ink);
}

// Motifs use the same normalized coordinates in previews, trails and bursts.
const particles = new Map();
export function motif(id,x,y,r,n,rotation=0) {
  if (r<.4) return;
  // Reuse tiny sprites in the physics loop, even during long chains.
  if (r <= 14) {
    const key = id + n % (id === 'glitter' ? 2 : id === 'reactions' || id === 'sportBurst' ? 10 : id === 'gardenBurst' ? 12 : 21);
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
  if(collectionMotif(id,n)) {
    // Collection sprites share the same bounded particle cache.
  } else if(id==='paws') {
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
