// Original, normalized artwork for the shop collections. It is rasterized
// once per value by cosmetics.js, then follows the live jelly hull.
import { C, dot, grad, star } from './drawing.js';

const gold = ['#fff8a0','#ffd142','#ef951e'];
const emoji = [gold,gold,gold,gold,gold,gold,gold,
  ['#ffd4c0','#ff795f','#b92a35'], ['#d4ffbd','#91dc53','#41973a'], ['#ffed91','#ffbd40','#db7418']];
const balls = [
  ['#fff6b4','#ffab30','#ed5b12'], ['#ffffff','#f2fbff','#83a1ba'],
  ['#faff91','#c2ee28','#669b0c'], ['#69ebff','#1787ef','#153b9b'],
  ['#fffef7','#fff8de','#c9a449'], ['#ffffff','#f0f7ff','#94a6c1'],
  ['#ffc887','#c26134','#702817'], ['#c595ff','#7a33d3','#27126d'],
  ['#ffbb5c','#fc711f','#a8340e'], ['#a8feff','#14cee0','#0b6999']
];
const crops = [
  ['#ffe2ef','#f55a95','#bd285a'], ['#d5e8ff','#6889ed','#3748a3'],
  ['#fff3aa','#f9af31','#d37119'], ['#ffd8bb','#ff754b','#b63136'],
  ['#e7ffad','#a6dc47','#569629'], ['#ffe1a0','#ffac3a','#d05d18'],
  ['#fff6ac','#f7dc43','#c69622'], ['#b9ed91','#59b74c','#267542'],
  ['#e9c7ff','#b66bd7','#6a3b91'], ['#d4ff8d','#7cba42','#397432'],
  ['#fff9c0','#f4be49','#b87922'], ['#ffbec7','#f05770','#b72d4b']
];
export const collectionLength = id => ({emoji:emoji.length,sport:balls.length,harvest:crops.length})[id] || 0;
export function collectionIndex(id,value) {
  const tier = Math.max(0, Math.round(Math.log2(value))-1);
  return id === 'sport' ? Math.min(tier,balls.length-1) : tier % collectionLength(id);
}
export function collectionColors(id,value) {
  const palette = {emoji,sport:balls,harvest:crops}[id];
  return palette?.[collectionIndex(id,value)];
}
function oval(x,y,rx,ry,color,angle=0) {
  C.beginPath(); C.ellipse(x,y,rx,ry,angle,0,Math.PI*2); C.fillStyle=color; C.fill();
}
function curve(color,width,x,y,...p) {
  C.beginPath(); C.moveTo(x,y);
  for(let i=0;i<p.length;i+=4) C.quadraticCurveTo(...p.slice(i,i+4));
  C.lineCap='round'; C.lineJoin='round'; C.strokeStyle=color; C.lineWidth=width; C.stroke();
}
function line(color,width,...p) {
  C.beginPath(); C.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2) C.lineTo(p[i],p[i+1]);
  C.lineCap='round'; C.lineJoin='round'; C.strokeStyle=color; C.lineWidth=width; C.stroke();
}
function polygon(x,y,r,n,angle,color) {
  C.beginPath();
  for(let i=0;i<n;i++) { const a=angle+2*Math.PI*i/n; C.lineTo(x+r*Math.cos(a),y+r*Math.sin(a)); }
  C.closePath(); C.fillStyle=color; C.fill();
}
function heart(x,y,r,color) {
  C.save(); C.translate(x,y); C.scale(r/10,r/10);
  C.beginPath(); C.moveTo(0,9); C.bezierCurveTo(-3,4,-13,-1,-9,-7);
  C.bezierCurveTo(-6,-12,-1,-8,0,-5);
  C.bezierCurveTo(1,-8,6,-12,9,-7); C.bezierCurveTo(13,-1,3,4,0,9);
  C.fillStyle=color; C.fill(); C.restore();
}
// Familiar emoji expressions with a consistent look on Android, iOS and
// desktop. Keep the lower third clear for the merge value.
function expression(i) {
  const ink='#61351e', eyeY=-17;
  for(const s of [-1,1]) {
    const x=s*19;
    if(i===2) heart(x,eyeY,11,'#eb365a');
    else if(i===5) star(x,eyeY,11,'#a85f27');
    else if(i===3) {
      C.fillStyle='#322b41'; C.beginPath(); C.roundRect(x-16,eyeY-9,32,19,6); C.fill();
      line('#ffffff99',2,x-9,eyeY-4,x+2,eyeY-4);
    } else if(i===1 || (i===4 && s>0)) curve(ink,4,x-8,eyeY+2,x,eyeY-13,x+8,eyeY+2);
    else {
      oval(x,eyeY,5.5,i===6?8:7,ink);
      oval(x-1.6,eyeY-2.5,1.8,2.1,'#fff8d5');
    }
    if(i===0 || i===2 || i===4) oval(s*30,-3,8,4,'#ff836884');
    if(i===1) oval(s*29,1,4,8,'#61d5ff',s*.45);
    if(i===7) line(ink,3,x-8,eyeY-9,x+5*s,eyeY-5);
  }
  if(i===3) line('#322b41',4,-4,eyeY-3,4,eyeY-3);
  if(i===6 || i===8) oval(0,4,i===8?11:7,9,ink);
  else if(i===7) curve(ink,4,-12,8,0,-6,12,8);
  else {
    C.beginPath(); C.moveTo(-14,-1); C.quadraticCurveTo(0,3,14,-1);
    C.quadraticCurveTo(12,17,0,16); C.quadraticCurveTo(-12,17,-14,-1);
    C.fillStyle=ink; C.fill();
    curve('#fff9eb',4,-10,2,0,5,10,2);
    if(i===4) oval(6,12,6,6,'#ef6d81');
  }
  if(i===9) { star(34,-29,7,'#fff'); star(-33,-23,6,'#fff'); }
}
function rugby(bleed) {
  C.save();
  C.rotate(-.43);
  // Taper both noses, preserving a broad leather panel under the number.
  C.beginPath(); C.moveTo(-49,0);
  C.bezierCurveTo(-43,-31,30,-48,49,0);
  C.bezierCurveTo(43,31,-30,48,-49,0);
  C.closePath();
  C.fillStyle=grad(bleed ? -37 : -32,bleed ? 87 : 65,'#ffb875','#d3713d','#973d22','#642131');
  if (bleed) C.fillRect(-75,-75,150,150);
  else {
    C.fill(); C.strokeStyle='#632139'; C.lineWidth=2.5; C.stroke(); C.clip();
  }
  curve('#793325',2,-50,0,0,-24,50,0);
  curve('#ffbe8077',1.2,-50,2,0,-21,50,2);
  for(const side of [-1,1]) {
    const end=bleed ? 58 : 29;
    const edge=bleed ? 44 : 33;
    curve('#fff2d6',7,side*edge,-end,side*(55-edge),0,side*edge,end);
    curve('#92371e',1.4,side*(edge+6),-end,side*(61-edge),0,side*(edge+6),end);
  }
  curve('#71321b',5,-16,-13,0,-17,16,-13);
  curve('#fff4d1',2.4,-16,-14,0,-18,16,-14);
  for(let x=-12;x<=12;x+=6) {
    const y=-16+x*x/105;
    line('#793722',4.4,x,y-3,x,y+5);
    line('#fff9e2',3.3,x,y-4,x,y+4);
  }
  oval(-10,-24,12,2.1,'#fff6d999',-.14);
  C.restore();
}
function sports(i, bleed) {
  if(i===6) return rugby(bleed);
  C.save();
  const ink='#19273e';
  if(i===0) { // orange table tennis ball
    curve('#e77118',1.6,-53,-6,-5,37,52,5);
    curve('#fff7ab',1.5,-53,-8,-5,35,52,3);
    oval(-7,-17,25,11,'#ffffff25',-.4);
  } else if(i===1) {
    for(let row=-4;row<=4;row++) for(let col=-4;col<=4;col++) {
      const x=col*12+(row%2)*6, y=row*10.6;
      if(x*x+y*y>2220) continue;
      const r=4.8-(x*x+y*y)/1900;
      oval(x,y+1,r,r*.93,'#fff');
      oval(x,y,r,r*.88,grad(y-r,2*r,'#6f92ac','#bfd4e4','#fafcff'));
    }
  } else if(i===2) {
    for(let n=0;n<2;n++) {
      C.rotate(Math.PI);
      curve('#779c18',8,-53,-25,-7,-41,-21,7,-32,37,-1,53);
      curve('#ffffe7',5.7,-53,-25,-7,-41,-21,7,-32,37,-1,53);
    }
  } else if(i===3) {
    C.translate(0,-7); C.rotate(.31);
    for(let n=0;n<6;n++) {
      C.rotate(Math.PI/3);
      polygon(36,0,22,6,Math.PI/6,'#1045ad');
      polygon(36,0,20,6,Math.PI/6,n%2?'#21ccff':'#fff4bc');
      if(n%2) line('#0877cb',3,26,-9,40,0,26,9);
    }
    polygon(0,0,22,6,Math.PI/6,'#1045ad');
    polygon(0,0,19.5,6,Math.PI/6,'#ff7643');
    polygon(0,0,15,6,Math.PI/6,'#ffae43');
  } else if(i===4) {
    C.rotate(.3);
    for(let n=0;n<3;n++) {
      C.rotate(Math.PI*2/3);
      C.beginPath(); C.moveTo(0,0); C.quadraticCurveTo(-9,-32,-53,-32);
      C.lineTo(-42,-53); C.quadraticCurveTo(8,-38,0,0);
      C.fillStyle=grad(-45,46,'#fff483','#ffca10','#ec9b02'); C.fill();
      curve('#1950b5',12,9,-3,13,-44,-25,-53);
      curve('#429aef',4,7,-6,9,-42,-26,-53);
      curve('#876c3699',1.7,0,0,-9,-32,-53,-32);
    }
  } else if(i===5) {
    C.translate(0,-6);
    for(let n=0;n<5;n++) {
      C.rotate(Math.PI*2/5);
      line(ink,2.2,0,-17,0,-42);
      curve('#73859d',1.7,-39,-13,-31,-39,0,-42);
      polygon(0,-46,16,5,Math.PI/2,ink);
    }
    polygon(0,0,18,5,-Math.PI/2,ink);
    polygon(-1,-2,14,5,-Math.PI/2,'#303e55');
  } else if(i===7) {
    curve('#edbaff66',6,-51,4,-32,29,-7,31,34,32,49,-18);
    curve('#f9baff88',2,-52,0,-31,25,-8,26,31,29,47,-21);
    for(const [x,y,r] of [[-12,-24,7.3],[9,-27,7.3],[1,-6,9.5]]) {
      oval(x,y+1.6,r+1.6,r+1,'#dfadff');
      oval(x,y,r+1,r,'#190d39');
      oval(x,y+3,r*.82,r*.54,'#432064');
    }
  } else if(i===8) {
    for(let y=-45;y<50;y+=6) for(let x=-48;x<=48;x+=6)
      dot(x+(y%12===3?3:0),y,1.1,'#972c1955');
    C.rotate(.32);
    line('#422424',3.4,0,-51,0,51);
    line('#422424',3.4,-51,0,51,0);
    for(let n=0;n<2;n++) {
      C.rotate(Math.PI);
      curve('#422424',3.5,-37,-41,0,6,37,-41);
    }
  } else {
    for(let y=-43;y<=44;y+=9) {
      curve('#06729799',2.4,-51,y-6,0,y+12,51,y-6);
      curve('#bffcffaa',1.6,-51,y-4,0,y+14,51,y-4);
    }
    oval(18,-21,5,4,'#08759c');
    oval(18,-20,3.8,3,'#b5fbff');
  }
  C.restore();
  const shade=C.createRadialGradient(-15,-18,8,0,0,51);
  shade.addColorStop(0,'#ffffff22');
  shade.addColorStop(.58,'#ffffff00');
  shade.addColorStop(1,'#23144244');
  C.fillStyle=shade; C.fillRect(-50,-50,100,100);
}
function leaf(x,y,angle,color='#489a32') {
  C.save(); C.translate(x,y); C.rotate(angle);
  C.beginPath(); C.moveTo(0,-12); C.quadraticCurveTo(12,-5,0,10); C.quadraticCurveTo(-10,-5,0,-12);
  C.fillStyle=color; C.fill(); curve('#ffffff66',1.2,0,-8,1,0,0,7); C.restore();
}
function crown() {
  for(let n=-2;n<=2;n++) leaf(n*7,-31, n*.57,'#399c4b');
}
function fruit(i) {
  const [light,mid,dark]=crops[i];
  if(i===0) { // strawberry
    crown(); for(let y=-16;y<=31;y+=13) for(let x=-30;x<=30;x+=15) if(x*x+y*y<1400) oval(x+(y%2?4:0),y,1.9,3.1,'#fff2a1',-.24);
  } else if(i===1) { // blueberry
    for(let n=0;n<5;n++) { const a=n*2*Math.PI/5; oval(Math.cos(a)*9,-26+Math.sin(a)*9,5,8,'#344991',a+Math.PI/2); }
    dot(0,-26,4,'#a7c7ff');
  } else if(i===2) { // orange slice
    oval(0,0,39,39,'#fff1ad'); oval(0,0,35,35,grad(-35,70,light,mid,dark));
    for(let n=0;n<8;n++) { const a=n*Math.PI/4; line('#ffe5a0',2.6,0,0,35*Math.cos(a),35*Math.sin(a)); }
  } else if(i===3 || i===11) { // apple / tomato
    curve('#85532b',5,0,-18,-4,-32,5,-39);
    leaf(15,-31,1,'#429c42');
    if(i===11) crown();
    curve('#fff0c166',3,-35,23,-25,37,-11,40);
  } else if(i===4) { // kiwi slice
    oval(0,0,38,38,'#709b32'); oval(0,0,34,34,'#c4e76e'); oval(0,0,12,15,'#f9f4b0');
    for(let n=0;n<20;n++) { const a=n*Math.PI/10; oval(23*Math.cos(a),23*Math.sin(a),1.6,3.1,'#463e32',a+Math.PI/2); }
  } else if(i===5) { // carrot
    crown(); for(let y=-15;y<=33;y+=15) { curve('#bc6026',2,-35,y,-25,y+4,-17,y+2); curve('#bc6026',2,25,y+7,34,y+10,41,y+7); }
  } else if(i===6) { // lemon
    oval(0,0,40,40,'#fff9c4'); oval(0,0,36,36,'#ffe05c');
    for(let n=0;n<7;n++) {const a=n*2*Math.PI/7;line('#fff7ca',3,0,0,36*Math.cos(a),36*Math.sin(a));}
  } else if(i===7) { // watermelon slice
    oval(0,0,43,43,'#e1f4a0'); oval(0,0,37,37,grad(-37,74,'#ffadb2','#fb6372','#e13e58'));
    for(let n=0;n<12;n++) {const a=n*Math.PI/6;oval(25*Math.cos(a),25*Math.sin(a),2.3,4.5,'#57392d',a+Math.PI/2);}
  } else if(i===8) { // grapes
    for(const [x,y] of [[-22,-18],[0,-25],[22,-18],[-13,0],[13,0],[0,20]]) {oval(x,y,17,17,grad(y-17,34,light,mid,dark));oval(x-5,y-6,5,2.7,'#fff9',-.5);}
    leaf(5,-35,1,'#539b43');
  } else if(i===9) { // cucumber slice
    oval(0,0,39,39,'#d7f0a6'); oval(0,0,28,30,'#aed77a');
    for(let n=0;n<12;n++) {const a=n*Math.PI/6; oval(17*Math.cos(a),20*Math.sin(a),2.2,5,'#fff9ce',a+Math.PI/2);}
  } else { // pineapple
    crown();
    for(let x=-65;x<65;x+=18) {line('#b77b35',1.8,x,-42,x+75,42);line('#b77b35',1.8,x,42,x+75,-42);}
  }
}
export const collectionPatterns = {emoji:expression,sport:sports,harvest:fruit};

// Same artwork for the matching bursts, miniature throw trails and preview.
export function collectionMotif(id,n) {
  const skin = {reactions:'emoji',sportBurst:'sport',gardenBurst:'harvest'}[id];
  if(!skin) return false;
  const i=n%collectionLength(skin), [light,mid,dark]=collectionColors(skin,2**(i+1));
  C.save(); C.scale(.205,.205);
  if (skin==='sport' && i===6) { rugby(); C.restore(); return true; }
  oval(0,0,48,48,dark); oval(0,-1,45,45,grad(-46,90,light,mid,dark));
  C.save(); C.beginPath(); C.arc(0,0,44,0,Math.PI*2); C.clip();
  collectionPatterns[skin](i);
  C.restore(); C.restore();
  return true;
}
