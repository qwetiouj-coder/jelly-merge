import { snowyField } from './winter.js';
import { Mode } from '../core/modes.js';
import { fanLevel, ground, insetAt, ledges, platforms } from '../core/rules.js';
import { forestTheme, FPS, LOSS_TICKS, screen, session, time } from '../core/state.js';
import { FLOOR, L, LINE, W } from '../core/viewport.js';
import { lossBoundary } from '../physics/challenges.js';
import { hangingVines, jungleObstacles } from './obstacles.js';
import { lagoon } from './jungle.js';
import { facet, goldStar, jellyImage, metal, trampoline } from './art.js';
import { C, box, dot, grad, label, star } from './drawing.js';

const bubbles = Array.from({ length: 28 }, (_, i) => [
  22 + ((i * 137) % 314),
  (i * 193) % 590,
  1 + (i % 6),
  4 + (i % 9),
]);
function sea() {
  const home = screen.page === 'home', top = home ? 0 : screen.page ? 65 : 81,
    depth = home ? 710 : screen.page === 'map' ? 632 : 666 - top,
    cloud = !screen.page && session.mode >= Mode.SLEEPY, forest = forestTheme();
  if (!home) box(
    L - 1.25,
    top,
    W - 2 * L + 2.5,
    depth,
    28,
    forest
      ? grad(top, depth, '#328d6c', '#1c6954', '#114539', '#092d29')
      : grad(top, depth, '#338bc1', '#245ca4', '#243c87', '#191f62'),
    cloud ? '#fff4ff' : forest ? '#a8e4a0' : '#a3efffbb',
  );
  C.save();
  if (!home) C.clip();
  if (cloud) {
    const width = W - 2 * L + 2.5;
    if (session.winter) {
      snowyField(top, width, depth);
      lossLine();
      C.restore();
      return;
    }
    const space = session.mode >= Mode.ORBIT;
    jellyImage(space ? 'galaxy' : 'palace', L - 1.25, top, width, depth);
    C.fillStyle = space ? grad(top, depth, '#120b5477', '#140f440a', '#16094255') : grad(top, depth, '#31207975', '#44379550', '#6c429667', '#3e286298');
    C.fillRect(L - 1.25, top, width, depth);
    for (let i = 0; i < 16; i++)
      star(L + 21 + (i * 197 % (width - 42)), 173 + (i * 73 % 460), 2.6 + 1.7 * Math.sin(i + time.now * 2), '#fff9cbcf');
    lossLine();
    C.restore();
    return;
  }
  if (forest) {
    const width = W - 2 * L + 2.5;
    jellyImage('rainforest', L - 1.25, top, width, depth);
    C.fillStyle = grad(top, depth, '#022c3a91', '#053d3859', '#00212377');
    C.fillRect(L - 1.25, top, width, depth);
    if (session.mode === Mode.WATER) lagoon();
    if (session.mode === Mode.HOVER) hangingVines();
    if (session.mode !== Mode.TARGET) lossLine();
    C.restore();
    return;
  }
  C.fillStyle = grad(65, 410, '#b3ffff21', '#b3ffff00');
  for (let i = 0; i < 5; i++) {
    let x = i * 93;
    C.beginPath();
    C.moveTo(x, home ? 0 : 65);
    C.lineTo(x + 20 + i * 9, home ? 0 : 65);
    C.lineTo(x - 72, 490);
    C.lineTo(x - 158, 490);
    C.fill();
  }
  for (const [x, y, r, s] of bubbles) {
    let a = x + Math.sin(time.now * 0.6 + y) * 6,
      b = 654 - ((y + time.now * s) % 590);
    dot(a, b, r, '#c9ffff0b');
    C.strokeStyle = '#afffff26';
    C.lineWidth = 0.9;
    C.stroke();
    dot(a - r * 0.3, b - r * 0.5, r * 0.2, '#eeffff4d');
  }
  for (let i = 0; i < 12; i++)
    star(32 + ((i * 97) % 295), 213 + ((i * 107) % 337), 2.7 + Math.sin(time.now * 2 + i), '#b2f6ff77');
  for (let side = 0; side < 2; side++) {
    C.save();
    if (side) {
      C.translate(W, 0);
      C.scale(-1, 1);
    }
    for (let i = 0; i < 13; i++) {
      let x = L + 5 + i * 14,
        b = top - 2 + depth,
        h = (1 - i / 15) * (86 + 53 * Math.sin(i * 8 + side)),
        u = 17 * Math.cos(i) + Math.sin(time.now + i) * 4;
      C.fillStyle = i % 2 ? '#4374be44' : '#439ecd33';
      C.beginPath();
      C.moveTo(x - 11, b);
      C.bezierCurveTo(x - 24, b - h * 0.7, x + u + 18, b - h * 0.6, x + u, b - h);
      C.bezierCurveTo(x + u + 35, b - h * 0.64, x - 1, b - h * 0.6, x + 10, b);
      C.fill();
    }
    C.restore();
  }
  if (home) {
    C.restore();
    return;
  }
  C.strokeStyle = '#ffffff25';
  C.lineWidth = 3;
  C.lineCap = 'round';
  C.beginPath();
  C.moveTo(L + 6, 111);
  C.lineTo(L + 6, 152);
  C.moveTo(L + 6, 161);
  C.lineTo(L + 6, 166);
  C.stroke();
  if (screen.page) {
    C.restore();
    return;
  }
  lossLine();
  C.restore();
}

function terrain() {
  if (session.mode === Mode.DIVIDER)
    box(175, 115, 10, FLOOR - 115, 5, metal(175, 10, '#2472aa', '#beffff', '#48c6db', '#135091'));
  if (session.mode === Mode.STICKY)
    for (const x of [L, W - L]) {
      box(x - 4, LINE, 8, FLOOR - LINE, 4, '#a5e942');
      for (let i = 0; i < 19; i++) {
        const y = LINE + 9 + i * 24;
        dot(x, y, 5 + 2 * Math.sin(i * 8 + time.now), '#a5e942');
        dot(x, y - 2, 2, '#eeffc7');
      }
    }
  if (session.mode === Mode.SLOPE) {
    C.beginPath();
    C.moveTo(L, ground(L));
    C.lineTo(W - L, FLOOR);
    C.lineTo(L, FLOOR);
    C.closePath();
    C.fillStyle = grad(ground(L), 105, '#77e4df', '#324d96');
    C.fill();
    C.strokeStyle = '#bdffff';
    C.lineWidth = 3;
    C.stroke();
  }
  if (session.mode === Mode.TRAMPOLINE) trampoline();
}

function decor() {
  if (session.mode >= Mode.HOURGLASS && session.mode <= Mode.CURSE) jungleObstacles();
  if (session.mode === Mode.LEDGES || session.mode === Mode.MOVING_LEDGES)
    for (const [x, y, w, h] of session.mode === Mode.MOVING_LEDGES
      ? platforms(session.elapsed)
      : ledges) {
      box(x, y, w, h, 7, grad(y, h, '#b7ffff', '#52accf', '#4072ac'), '#a3ecff');
      for (let i = 12; i < w; i += 17) dot(x + i, y + 11, 3, '#28629b');
    }
  if (session.mode === Mode.CROSS) {
    C.save();
    C.translate(180, 420);
    C.rotate(session.engine.rotor[0].angle);
    for (let i = 0; i < 2; i++) {
      box(-115, -12, 230, 24, 9, grad(-12, 24, '#c9ffff', '#5edadf', '#2378ab'), '#214580');
      for (let s of [-1, 1]) {
        box(s * 99 - 6, -10, 12, 20, 4, '#ffcb71');
        dot(s * 81, 0, 3, '#236395');
      }
      C.rotate(Math.PI / 2);
    }
    dot(0, 0, 23, '#234673');
    dot(0, 0, 19, grad(-20, 40, '#dcffff', '#59ccd8'));
    dot(0, 0, 11, '#31609a');
    goldStar(0, 0, 8);
    C.restore();
  }
  if (fanLevel()) {
    C.save();
    C.translate(180, 642);
    const oval = (y, w, h, c) => {
      C.beginPath();
      C.ellipse(0, y, w, h, 0, 0, Math.PI * 2);
      C.fillStyle = c;
      C.fill();
    };
    for (let i = 10; i >= 0; i--) oval(i, 92, 18, i > 7 ? '#112857' : i > 3 ? '#29609a' : '#478cbd');
    oval(0, 92, 18, grad(-18, 36, '#91e5ff', '#317daf', '#bbffff'));
    oval(0, 84, 15, '#0e2451');
    C.save();
    C.scale(1, 0.18);
    C.rotate(session.spin);
    for (let i = 0; i < 8; i++) {
      C.rotate(Math.PI / 4);
      C.beginPath();
      C.moveTo(6, 0);
      C.bezierCurveTo(34, -42, 81, -25, 80, 2);
      C.quadraticCurveTo(80, 34, 10, 9);
      C.closePath();
      C.fillStyle = grad(-24, 47, '#ffffff', '#67efe2', '#2487b9');
      C.fill();
    }
    C.restore();
    for (let i = -6; i <= 6; i++) {
      let x = i * 12,
        h = 14 * Math.sqrt(1 - (x * x) / 7056);
      box(x - 1, -h, 2, 2 * h, 1, '#bdeeff77');
    }
    oval(0, 20, 6, '#216392');
    oval(-3, 19, 6, grad(-9, 12, '#fff5b1', '#ff9e38'));
    for (let i = -3; i <= 3; i++)
      dot(
        i * 14,
        22 - i * i * 0.21,
        2.1,
        session.score % 1000 >= (i + 3) * 143 || session.gust ? '#72ffec' : '#123466',
      );
    C.restore();
    if (session.gust)
      for (let i = 0; i < 19; i++) {
        const y = 621 - (((48 - session.gust) * 8 + i * 41) % 361),
          x = 180 + (i - 9) * (8 + (621 - y) * 0.021);
        box(x, y, 3, 41, 2, grad(y, 41, '#cdffff00', '#90ffffbc'));
      }
  }
}

function motionArt() {
  if (session.mode === Mode.PULSE)
    for (const x of [L + insetAt(session.elapsed), W - L - insetAt(session.elapsed)]) {
      C.save();
      if (x > 180) {
        C.translate(W, 0);
        C.scale(-1, 1);
      }
      const w = Math.min(x, W - x) - L;
      box(L, 111, w + 1, FLOOR - 111, 1, '#12255799');
      box(L + w - 4, 111, 5, FLOOR - 111, 2, '#83ecff');
      for (let y = 230; y < 640; y += 90) {
        C.save();
        C.translate(L + w - 2, y);
        C.scale(Math.sin(session.elapsed * 0.66) > 0 ? 1 : -1, 1);
        facet('M-3 -8L4 0L-3 8', null, '#e1ffff', 3);
        C.restore();
      }
      C.restore();
    }
  if (session.bubble) {
    const { x, y } = session.bubble.position;
    const g = C.createRadialGradient(x - 5, y - 7, 1, x, y, 36);
    g.addColorStop(0, '#ffffff0d');
    g.addColorStop(0.8, '#5fe9ff4f');
    g.addColorStop(1, '#c6fbffe6');
    dot(x, y, 36, g);
    C.save();
    C.translate(x, y);
    facet('M-27 -12 Q-24 -24 -10 -27', null, 'white', 4);
    facet('M8 29 Q24 26 29 9', null, '#ffaaff', 2);
    dot(0, -29, 2, 'white');
    C.restore();
  }
}

function lossLine() {
  const { dir, x } = lossBoundary(),
    c = session.danger ? '#ff8b95' : session.mode >= Mode.SLEEPY ? '#fff7deee' : '#beefff88',
    pad = L + insetAt(session.elapsed);
  C.save();
  C.setLineDash([4, 6]);
  C.lineWidth = 1.5;
  C.strokeStyle = c;
  C.beginPath();
  if (dir) {
    C.moveTo(x, 118);
    C.lineTo(x, FLOOR);
  } else {
    C.moveTo(pad, LINE);
    C.lineTo(W - pad, LINE);
  }
  C.stroke();
  C.setLineDash([]);
  for (const [a, b] of dir
    ? [
        [x, 119],
        [x, FLOOR - 3],
      ]
    : [
        [pad + 4, LINE],
        [W - pad - 4, LINE],
      ])
    dot(a, b, 3, c);
  C.restore();
}
function lossClock() {
  if (session.mode === Mode.TARGET) return;
  const { dir, x } = lossBoundary();
  const a = dir ? x + 21 : W - L - insetAt(session.elapsed) - 22,
    b = dir ? 132 : LINE - 15;
  const left = Math.max(0, LOSS_TICKS - session.danger);
  box(
    a - 19,
    b - 10,
    38,
    20,
    10,
    session.danger ? '#ba3359' : '#113769ce',
    session.danger ? '#ffbc99' : '#96daff88',
  );
  label((left / FPS).toFixed(1).replace('.', ',') + 'с', a, b, 11);
}

export { decor, lossClock, motionArt, sea, terrain };
