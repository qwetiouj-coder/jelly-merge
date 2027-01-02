import { C } from './drawing.js';
import { clamp } from '../core/state.js';

const sheet = new Image();
export function prepareWow() { sheet.src = 'assets/rewards/wow.webp'; }
// Four independent source rectangles on the transparent 804 x 200 sheet.
// Left, width, resting offset, rotation.
const sprites = [
  [24, 216, -56, 2, -.115],
  [246, 170, -13, -2, -.04],
  [426, 217, 30, 0, .055],
  [667, 108, 66, -4, .11],
];

export function drawWow(x, y, age, still, star) {
  C.save();
  C.translate(x, y);
  const fade = clamp((.72 - age) / .16, 0, 1);
  for (let i = 0; i < sprites.length; i++) {
    const [left, width, dx, dy, tilt] = sprites[i];
    const t = still ? 1 : (age - i * .047) / .17;
    if (t <= 0) continue;
    const travel = (1 - Math.min(t, 1)) ** 2;
    const scale = still ? 1 : 1 - .86 * Math.exp(-3 * t) * Math.cos(5 * t);
    C.save();
    C.globalAlpha = Math.min(1, t * 3, fade);
    C.translate(dx * (1 + .35 * travel), dy + (i % 2 ? -32 : 32) * travel);
    C.rotate(tilt * (1 + travel * 4));
    C.scale(scale, scale);
    if (sheet.naturalWidth) {
      C.drawImage(sheet, left, 0, width, 200, -width / 8, -25, width / 4, 50);
    } else {
      C.textAlign = 'center';
      C.textBaseline = 'middle';
      C.font = '900 40px Nunito, sans-serif';
      C.lineWidth = 6;
      C.strokeStyle = '#641184';
      C.fillStyle = '#ffdf37';
      C.strokeText('WOW!'[i], 0, 0);
      C.fillText('WOW!'[i], 0, 0);
    }
    C.restore();
  }
  if (!still) {
    C.globalAlpha = fade;
    for (let i = 0; i < 4; i++) {
      const t = clamp((age - .12 - i * .055) / .36, 0, 1);
      if (t > 0 && t < 1)
        star((i % 2 ? 1 : -1) * (84 + t * 16), i < 2 ? -13 : 11,
          (i < 2 ? 10 : 6) * Math.sin(t * Math.PI), '#ffbf24');
    }
  }
  C.restore();
}
