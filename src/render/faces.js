import { reduced } from '../core/storage.js';
import { Mode } from '../core/modes.js';
import { input, session as s, time } from '../core/state.js';
import { C, dot } from './drawing.js';

const ink = '#3e214b';
const now = () => Math.floor(time.now * 6);
// A full sweep of the aim moves a kitten's catchlights by 2.4% of its width.
export const gaze = () => input.aim ? Math.round(input.dx * 8) : 0;
// The resting-pile texture only needs rebuilding during a blink or reaction.
export function facePhase() {
  if (!s.faces) return 0;
  let key = s.outfit === 'kittens' ? gaze() : 0;
  for (const j of s.items) {
    const state = (j.emoteUntil > time.now ? 1 : 0) | (blinking(j) ? 2 : 0);
    if (state) key = (key * 67 + j.id * 4 + state) | 0;
  }
  return key;
}
export function blinking(j) {
  return !reduced.matches && (now() + (j.id || 1) * 13 + j.v) % 29 === 0;
}
function curve(x, y, w, bend) {
  C.beginPath();
  C.moveTo(x - w, y);
  C.quadraticCurveTo(x, y + bend, x + w, y);
  C.stroke();
}
function heart(x) {
  C.fillStyle = '#bf2157';
  C.beginPath();
  C.moveTo(x, 6);
  C.bezierCurveTo(x - 15, -3, x - 5, -12, x, -6);
  C.bezierCurveTo(x + 5, -12, x + 15, -3, x, 6);
  C.fill();
}
function oval(x, y, w, h, color) {
  C.beginPath();
  C.ellipse(x, y, w, h, 0, 0, 7);
  C.fillStyle = color;
  C.fill();
}

// Local units: the smaller visible jelly dimension is 100.
// Keep the eyes upright even as individual perimeter particles turn.
export function face(j, x, y, size) {
  const v = j.v, mode = j.portraitMode ?? s.mode;
  const sleepy = j.asleep;
  const scared = (input.aim && j === s.current && input.power > .18) ||
    (mode === Mode.SHY && v <= 4) || (!j.portraitMode && s.danger && j.top < 240);
  const happy = j.poke || j.emoteUntil > time.now;
  const angry = !happy && (mode === Mode.GRUMPY || v === 256);
  const hungry = mode === Mode.HUNGRY && v >= 4;
  const loving = mode === Mode.LOVE || v === 512;
  const wink = !j.portraitMode && blinking(j) || j.vy > 8;
  C.save();
  C.translate(x, y);
  C.scale(size / 100, size / 100);
  C.lineCap = 'round';
  C.lineJoin = 'round';
  C.strokeStyle = ink;
  C.lineWidth = 3.5;
  for (const side of [-1, 1]) {
    const u = 17 * side;
    if (happy || v === 32 || loving || v === 2)
      oval(side * 24, 6, 6, 3.5, v === 32 ? '#ff558abf' : '#f5508077');
    if (sleepy || wink || (!happy && !scared && !loving && !angry && v === 8 && mode !== Mode.SLEEPY))
      curve(u, 0, 5, 5);
    else if (happy || (v === 4 && !angry && !scared && !loving)) curve(u, 1, 5, -10);
    else if (loving) heart(u);
    else if (v === 1024) {
      C.fillStyle = ink;
      C.beginPath(); C.roundRect(u - 13, -7, 26, 15, 6); C.fill();
      curve(0, -4, 5, -1);
      oval(u - 5, -4, 4, 1.4, '#a3f6ff');
    } else {
      oval(u, 0, scared ? 6 : 5, v === 128 ? 4 : 6.7, ink);
      dot(u - 1.3, -2.6, 1.85, 'white');
      if (angry || (v === 128 && side > 0)) {
        C.beginPath(); C.moveTo(u - side * 6, -6); C.lineTo(u + side * 6, -11); C.stroke();
      }
    }
  }
  if (sleepy) {
    oval(0, 6, 3, 2, ink);
    C.font = 'bold 16px sans-serif'; C.textAlign = 'center'; C.textBaseline = 'middle';
    C.fillStyle = ink; C.fillText('z', 20, -14);
  } else if (happy || hungry || (v === 4 && !scared && !angry && !loving)) {
    oval(0, 5, 6.6, 5.2, ink);
    oval(0, 7.3, 4, 2, '#ff8895');
  } else if (scared || v === 64) oval(0, 6, 3.4, 4, ink);
  else if (v === 16 && !angry) { curve(-3, 4, 3, 5); curve(3, 4, 3, 5); }
  else curve(0, angry ? 7 : 4, 5, angry ? -5 : 6);
  if (v >= 2048) {
    C.fillStyle = '#ffdb48';
    C.strokeStyle = '#a84921'; C.lineWidth = 1.4;
    C.beginPath();
    for (const [a,b] of [[-10,-11],[-14,-23],[-5,-18],[0,-27],[6,-18],[14,-23],[10,-11]]) C.lineTo(a,b);
    C.closePath(); C.fill(); C.stroke();
    dot(0,-16,2.4,'#ff5775');
  }
  C.restore();
}
