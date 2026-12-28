// Original, normalized artwork for the shop collections. It is rasterized
// once per value by cosmetics.js, then follows the live jelly hull.
import { C, dot, grad, star } from './drawing.js';

const gold = ['#fff8a0','#ffd142','#ef951e'];
const emoji = [gold,gold,gold,gold,gold,gold,gold,
  ['#ffd4c0','#ff795f','#b92a35'], ['#d4ffbd','#91dc53','#41973a'], ['#ffed91','#ffbd40','#db7418']];
const balls = [
  ['#ffffff','#ffeedc','#df9c66'], ['#ffffff','#ecf5f9','#99b1c7'],
  ['#f3ff8b','#b8dd35','#6c9c24'], ['#c5edff','#438fee','#2655ae'],
  ['#fffdeb','#fff3ba','#cfaf64'], ['#ffffff','#e5edf5','#8898ad'],
  ['#ffedbb','#d8af77','#90532b'], ['#d4b8ff','#8d4ed9','#4f258c'],
  ['#ffce87','#ed8831','#ac461c'], ['#b2f6ff','#42cbdc','#168eae']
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
function sports(i) {
  if(i===0) { // table tennis
    curve('#f6c391',2,-43,24,0,42,45,24);
    oval(-27,-27,9,4,'#fff',-.6);
  } else if(i===1) { // golf dimples
    for(let y=-42;y<=42;y+=14) for(let x=-42;x<=42;x+=14) {
      const px=x+(y%28?7:0);
      if(px*px+y*y<2200) {oval(px,y,4.7,3.8,'#9bafbf88');oval(px,y+1.3,3.5,2.3,'#ffffffaa');}
    }
  } else if(i===2) {
    curve('#769e29',6,-45,-36,5,-12,-25,50);
    curve('#fffdd5',3.6,-45,-36,5,-12,-25,50);
    curve('#769e29',6,25,-50,-5,12,45,36);
    curve('#fffdd5',3.6,25,-50,-5,12,45,36);
  } else if(i===3) { // handball
    polygon(0,-11,22,6,.52,'#f6fbff');
    for(let n=0;n<6;n++) {
      const a=n*Math.PI/3; const x=Math.cos(a)*38,y=Math.sin(a)*38-9;
      line('#244d99',2,Math.cos(a)*22,Math.sin(a)*22-9,x,y);
      polygon(x,y,13,6,a,'#68e0ea');
    }
  } else if(i===4) { // volleyball
    C.save();
    for(let n=0;n<3;n++) {
      C.rotate(Math.PI*2/3);
      curve('#b9a468',3,-4,-1,-24,-23,-43,-31);
      curve('#b9a468',3,5,-6,-10,-34,-23,-48);
      curve('#f4ca67',10,14,-14,5,-34,-7,-45);
    }
    C.restore();
  } else if(i===5) { // football
    polygon(0,-10,17,5,-Math.PI/2,'#30384a');
    for(let n=0;n<5;n++) {
      const a=-Math.PI/2+n*Math.PI*2/5;
      line('#667488',2,Math.cos(a)*16,Math.sin(a)*16-10,Math.cos(a)*43,Math.sin(a)*43-10);
      polygon(Math.cos(a)*44,Math.sin(a)*44-10,16,5,a,'#30384a');
    }
  } else if(i===6) { // oval rugby ball inside the transparent jelly
    C.save(); C.rotate(-.27);
    oval(0,0,46,26,'#864626');
    oval(0,-1,44,24,grad(-25,50,'#fbc179','#d98b42','#a35a2c'));
    for(const s of [-1,1]) curve('#fff6de',6,s*30,-17,s*22,0,s*30,17);
    line('#fff6de',2.8,-13,-7,13,-7);
    for(let x=-10;x<=10;x+=5) line('#fff6de',2.8,x,-11,x,-3);
    C.restore();
  } else if(i===7) {
    for(const [x,y,r] of [[-12,-26,7],[7,-29,7],[-2,-10,8]]) {
      oval(x,y,r+1,r+1,'#ba84ff');oval(x,y,r,r,'#382152');oval(x,y+2,r*.65,r*.5,'#201238');
    }
  } else if(i===8) {
    curve('#773f29',3,-49,-22,0,-9,49,-22);
    curve('#773f29',3,-47,30,0,-12,47,30);
    curve('#773f29',3,0,-50,-8,0,0,50);
    for(let y=-40;y<=40;y+=10) for(let x=-40;x<=40;x+=10) if(x*x+y*y<1900) dot(x,y,.8,'#9f4f2c88');
  } else {
    for(let y=-40;y<=40;y+=12) curve('#177f9d88',2,-48,y,0,y+11,48,y);
  }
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
  oval(0,0,48,48,dark); oval(0,-1,45,45,grad(-46,90,light,mid,dark));
  C.save(); C.beginPath(); C.arc(0,0,44,0,Math.PI*2); C.clip();
  collectionPatterns[skin](i);
  C.restore(); C.restore();
  return true;
}
