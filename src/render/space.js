import { C, dot, star } from './drawing.js';
import { session as s, time } from '../core/state.js';
import { L, W, FLOOR } from '../core/viewport.js';
import { hole } from '../physics/space.js';

const bodies = [
  ['Луна', '#8998bf'], ['Меркурий', '#9c4a24'], ['Марс', '#bb2715'], ['Венера', '#e5941d'],
  ['Земля', '#1260cd'], ['Нептун', '#2046cb'], ['Уран', '#27c7d4'], ['Сатурн', '#d69c5d'],
  ['Юпитер', '#bf7135'], ['Солнце', '#ff9123'], ['Чёрная дыра', '#4b1f86'], ['Галактика', '#5a2484'],
];
export const planetFor = value => bodies[Math.log2(value) - 1];
// Paint each skin once. Fill the entire tile so the jelly outline can stretch.
const surfaces = new Map();
function surface(value) {
  if (surfaces.has(value)) return surfaces.get(value);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const g = tile.getContext('2d');
  g.scale(1.92, 1.92);
  const oval = (color, x, y, rx, ry = rx, tilt = 0) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, tilt, 0, tau);
    g.fill();
  };
  const shape = (color, d) => {
    g.fillStyle = color;
    g.fill(new Path2D(d));
  };
  const base = (light, dark) => {
    const fill = g.createLinearGradient(0, 6, 0, 94);
    fill.addColorStop(0, light);
    fill.addColorStop(1, dark);
    g.fillStyle = fill;
    g.fillRect(0, 0, 100, 100);
  };
  const bands = (tilt, ...rows) => {
    g.save();
    g.translate(50, 50);
    g.rotate(tilt);
    for (const [y, width, color] of rows) {
      g.beginPath();
      g.moveTo(-70, y - 15);
      g.quadraticCurveTo(0, y + 15, 70, y - 15);
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    }
    g.restore();
  };
  const sparkle = (x, y, size) => {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    shape('#fffbd1', 'M0 -1 Q.13 -.12 .85 0 Q.13 .12 0 1 Q-.13 .12 -.85 0 Q-.13 -.12 0 -1');
    g.restore();
  };
  switch (value) {
    case 2:
      base('#f4faff', '#8e9bea');
      for (const [x,y,r] of [[73,26,10],[23,68,12],[64,81,6]]) {
        oval('#ffffff80', x, y+2, r, r*.85);
        oval('#8793d7', x, y, r, r*.85);
        oval('#abb9ed', x, y+1.5, r*.88, r*.67);
      }
      break;
    case 4:
      base('#ffd2a1', '#b56850');
      bands(-.32, [-17,12,'#ffb676'], [28,17,'#e59259']);
      oval('#ae634b', 76, 61, 11, 8, -.6);
      oval('#bd7153', 61, 76, 5);
      break;
    case 8:
      base('#ff8861', '#ed2548');
      shape('#bf2048', 'M-2 57 Q16 44 24 61 T51 74 Q67 74 64 102 H0Z');
      oval('#ffb064', 76, 32, 16, 8, .55);
      oval('#ffb064', 84, 48, 5);
      break;
    case 16:
      base('#fff586', '#ff9123');
      bands(.32, [-21,15,'#ffb035'], [-9,6,'#fffada'], [24,14,'#ffe97b']);
      break;
    case 32:
      base('#49eeff', '#1464ed');
      shape('#80ed52', 'M-5 7 H50 Q65 21 43 27 Q34 29 36 39 Q38 50 21 46 Q6 42 -5 54Z');
      shape('#60df57', 'M102 25 Q74 15 68 33 Q64 43 75 47 Q85 53 73 60 Q61 64 62 81 Q62 91 77 94 L104 72Z');
      shape('#9bf55c', 'M-2 67 Q12 59 24 66 T43 78 Q49 87 30 101 H0Z');
      break;
    case 64:
      base('#498aff', '#4323cf');
      bands(.18, [-23,10,'#76dfff'], [20,15,'#2587ff']);
      oval('#a7faff', 29, 68, 13, 5, .43);
      break;
    case 128:
      base('#affff3', '#0bc5c8');
      bands(-.89, [-28,11,'#57e5cf'], [23,13,'#96ffec'], [35,4,'#eaffff']);
      break;
    case 256:
      base('#fff3ab', '#fe9566');
      bands(-.29, [-22,10,'#ffb652'], [-12,5,'#fff7d9'], [32,10,'#ffe187']);
      break;
    case 512:
      base('#ffbe87', '#e16b46');
      bands(.15, [-25,13,'#ffedd0'], [-12,9,'#d66842'], [20,15,'#ffdda0'], [34,6,'#ffbb7a']);
      oval('#ffebbe', 67, 73, 16, 10, .05);
      oval('#dc4233', 67, 73, 13, 7, .05);
      break;
    case 1024:
      base('#ffad19', '#ff5616');
      for (let i = 0; i < 10; i++) {
        const a = i*tau/10;
        oval('#ffdf35', 50+34*Math.cos(a), 50+34*Math.sin(a), 11);
      }
      oval('#fff268', 50, 50, 37);
      break;
    case 2048:
      base('#a96eff', '#46199f');
      oval('#ff81cd', 50, 50, 36);
      oval('#200e45', 50, 50, 32);
      oval('#ffbd75', 50, 50, 55, 13, -.34);
      oval('#200e45', 50, 50, 45, 7, -.34);
      oval('#200e45', 50, 45, 28);
      break;
    case 4096:
      base('#633edc', '#411593');
      for (let i = 0; i < 2; i++) {
        g.save();
        if (i) g.transform(-1, 0, 0, -1, 100, 100);
        shape(i ? '#ff8ae2' : '#70e9ff', 'M6 57 C3 10 84 -6 74 44 Q63 66 40 56 C91 29 22 9 6 57');
        g.restore();
      }
      oval('#ffe5fa', 50, 50, 20, 12, -.48);
      sparkle(84, 29, 10);
      sparkle(18, 72, 8);
      break;
  }
  // Shared jelly shading and candy highlights.
  shape('#35105f26', 'M0 49 C9 100 89 99 100 43 V100 H0Z');
  oval('#ffffffeb', 29, 18, 11, 4.7, -.52);
  oval('#ffffffdf', 44, 12, 2.8);
  oval('#ffffff66', 75, 79, 10, 3, -.64);
  surfaces.set(value, tile);
  return tile;
}
export function planetTexture(value, left, top, w, h) {
  C.drawImage(surface(value), left, top, w, h);
}
const tau = Math.PI * 2;
function arc(x, y, rx, ry, tilt, a, b, color, size) {
  C.beginPath();
  C.ellipse(x, y, rx, ry, tilt, a, b);
  C.strokeStyle = color;
  C.lineWidth = size;
  C.stroke();
}
export function saturn(x, y, w, h, front) {
  const start = front ? 0 : Math.PI;
  for (const [radius, thickness, color] of [[.64,.073,'#994923'],[.64,.055,'#fff2ab'],[.71,.017,'#ffc661']]) {
    arc(x, y, radius*w, .265*h, -.29, start, start + Math.PI, color, w*thickness);
  }
}
function portal(x, y, tilt, color, t) {
  C.save();
  C.translate(x, y);
  C.rotate(tilt);
  C.beginPath();
  C.ellipse(0, 0, 39, 10, 0, 0, tau);
  C.fillStyle = '#130942';
  C.fill();
  arc(0, 0, 39, 10, 0, 0, tau, color+'50', 13);
  arc(0, 0, 39, 10, 0, 0, tau, color, 5);
  for (let k=0; k<3; k++) {
    const a = t*3 + k*tau/3;
    arc(0, 0, 39, 10, 0, a, a+.95, '#fffdeb', 2);
    star(37*Math.cos(a), -14-8*Math.sin(a), 3.2, color);
  }
  C.restore();
}
let glowTile;
function drawGlow() {
  if (!glowTile) {
    glowTile = document.createElement('canvas');
    glowTile.width = glowTile.height = 256;
    const g = glowTile.getContext('2d');
    const glow = g.createRadialGradient(128,128,20,128,128,114);
    glow.addColorStop(0,'#ffb1ea');
    glow.addColorStop(.33,'#9827eebb');
    glow.addColorStop(1,'#461fbd00');
    g.fillStyle = glow;
    g.fillRect(0,0,256,256);
  }
  C.drawImage(glowTile,-128,-128);
}
export function spaceArt() {
  if (s.finishing) return;
  const p = s.portal;
  if (p) {
    portal(p.floor, FLOOR-8, 0, '#4dfbff', time.now);
    portal(p.left ? L+8 : W-L-8, p.height, p.left ? Math.PI/2 : -Math.PI/2, '#ff7ff7', -time.now);
  }
  if (!s.vortex) return;
  const age = hole.duration - s.vortex;
  const scale = Math.min(1, age/15, s.vortex/15);
  if (!scale) return;
  C.save();
  C.translate(hole.x, hole.y);
  C.scale(scale, scale);
  drawGlow();
  for (let i=0; i<24; i++) {
    const f = (i / 24 + age / 63) % 1;
    const r = 126 - f*95, a = i*2.4 + age*.062;
    C.globalAlpha = Math.sin(f*Math.PI);
    arc(0,0,r,r*.79,-.24,a,a+.5+f*.42,i%2 ? '#f6bcff' : '#96dfff',1.8);
    dot(Math.cos(a-.24)*r,Math.sin(a-.24)*r*.79,1.9,'#fff');
  }
  C.globalAlpha = 1;
  arc(0,0,62,15,-.3,Math.PI,tau,'#ffb53b',6);
  dot(0,0,33,'#ff843b');
  dot(0,0,31,'#fffaca');
  dot(0,0,29,'#080220');
  arc(0,0,62,15,-.3,0,Math.PI,'#ff8b38',8);
  arc(0,0,62,15,-.3,0,Math.PI,'#fff6b8',3);
  C.restore();
}
