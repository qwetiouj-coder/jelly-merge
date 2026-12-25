import { ctx } from '../core/viewport.js';

let C = ctx;
// All drawing helpers use the same live binding, including gradients and paths.
export function withContext(target, paint) {
  const previous = C;
  C = target;
  try {
    paint();
  } finally {
    C = previous;
  }
}
function box(x, y, w, h, r, c, line) {
  C.beginPath();
  C.roundRect(x, y, w, h, r);
  C.fillStyle = c;
  C.fill();
  if (line) {
    C.lineWidth = 1.5;
    C.strokeStyle = line;
    C.stroke();
  }
}
function dot(x, y, r, c) {
  C.beginPath();
  C.arc(x, y, r, 0, 7);
  C.fillStyle = c;
  C.fill();
}
function label(s, x, y, size, c = '#fff', align = 'center', weight = 700, width) {
  C.font = weight + ' ' + size + 'px Oswald,system-ui';
  C.textAlign = align;
  C.textBaseline = 'middle';
  C.fillStyle = c;
  if (width) C.fillText(s, x, y, width);
  else C.fillText(s, x, y);
}
function grad(y, h, ...colors) {
  const g = C.createLinearGradient(0, y, 0, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function star(x, y, r, c, n = 4) {
  C.beginPath();
  for (let i = 0; i < 2 * n; i++) {
    let a = (Math.PI * i) / n - Math.PI / 2,
      d = i % 2 ? r * (n === 4 ? 0.32 : 0.56) : r;
    C.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  C.closePath();
  C.fillStyle = c;
  C.fill();
}

export { C, box, dot, grad, label, star };
