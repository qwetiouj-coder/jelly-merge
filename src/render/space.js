import { C, dot, star } from './drawing.js';
import { session as s, time } from '../core/state.js';
import { L, W, FLOOR } from '../core/viewport.js';
import { hole } from '../physics/space.js';

const atlas = new Image();
atlas.src = 'assets/planets.webp';
const bodies = [
  ['Луна', '#8998bf'], ['Меркурий', '#9c4a24'], ['Марс', '#bb2715'], ['Венера', '#e5941d'],
  ['Земля', '#1260cd'], ['Нептун', '#2046cb'], ['Уран', '#27c7d4'], ['Сатурн', '#d69c5d'],
  ['Юпитер', '#bf7135'], ['Солнце', '#ff9123'], ['Чёрная дыра', '#4b1f86'], ['Галактика', '#5a2484'],
];
export const planetFor = value => bodies[Math.log2(value) - 1];
export function onPlanetsReady(paint) {
  if (!atlas.complete) atlas.addEventListener?.('load', paint, {once:true});
}

// The atlas uses 200px cells. Extend the rim out to the corners once per
// planet so flattened jelly never picks up the black between the sprites.
const surfaces = new Map();
function surface(value) {
  if (surfaces.has(value)) return surfaces.get(value);
  const i = Math.log2(value) - 1;
  const x = i % 4 * 200 + 100, y = Math.floor(i / 4) * 200 + 100;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const ctx = tile.getContext('2d');
  ctx.fillStyle = bodies[i][1];
  ctx.fillRect(0, 0, 192, 192);
  for (let row = 0; row < 192; row++) {
    const dy = (row - 95.5) * .92;
    const dx = Math.sqrt(92 * 92 - dy * dy);
    const edge = Math.max(0, 96 - dx / .92);
    ctx.drawImage(atlas, x - dx, y + dy, 2 * dx, 1, edge, row, 192 - 2 * edge, 1);
    if (edge > 0) {
      ctx.drawImage(atlas, x - dx, y + dy, 1, 1, 0, row, edge + 1, 1);
      ctx.drawImage(atlas, x + dx - 1, y + dy, 1, 1, 191 - edge, row, edge + 1, 1);
    }
  }
  surfaces.set(value, tile);
  return tile;
}
export function planetTexture(value, left, top, w, h) {
  if (!atlas.naturalWidth) return;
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
  const glow = C.createRadialGradient(0,0,20,0,0,114);
  glow.addColorStop(0,'#ffb1ea');
  glow.addColorStop(.33,'#9827eebb');
  glow.addColorStop(1,'#461fbd00');
  dot(0,0,115,glow);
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
