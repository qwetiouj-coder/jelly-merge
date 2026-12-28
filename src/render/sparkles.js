import { rollEffect } from '../core/catalog.js';
import { motif } from './cosmetics.js';
import { reduced } from '../core/storage.js';
import { flake } from './winter.js';
import { Mode } from '../core/modes.js';
import { galaxy, kingdom, locationFor } from '../core/cloud.js';
import { clamp, forestTheme, session, time } from '../core/state.js';
import { L, W } from '../core/viewport.js';
import { C, dot, grad, label, star, withContext } from './drawing.js';
import { outline, path } from './blobs.js';
import { pal } from './palette.js';

const hues = ['#67fff6', '#ffd753', '#ff73c0', '#a8ff63', '#b592ff', '#67bcff'];
let ghosts = [], heart, nextHeart, lastScore, scoreFrom, scoreTime, tint;
let seed = 173;
function random() {
  // Cosmetic decisions never advance the throw sequence.
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function resetSparkles() {
  ghosts.length = 0;
  heart = null;
  nextHeart = 0;
  scoreTime = -1;
  lastScore = scoreFrom = 0;
  tint = 0;
}

export function rememberPair(a, b) {
  if (reduced.matches) return;
  for (const j of [a, b]) {
    const color = j.rain ? '#88efff' : pal(session.mode === Mode.RED ? 'red' : j.v).base;
    ghosts.push({ hull: j.displayOutline || outline(j), color, start: time.now });
  }
  if (ghosts.length > 10) ghosts.splice(0, ghosts.length - 10);
  if (!a.rain && time.now >= nextHeart && random() < (session.winter ? .55 : .095)) {
    heart = {
      start: time.now, x: clamp((a.x + b.x) / 2 + (a.x < 180 ? 31 : -31), L + 49, W - L - 49),
      y: Math.max(211, Math.min(a.y, b.y) - Math.max(a.r, b.r) - 8),
    };
    nextHeart = time.now + (session.winter ? .75 : 3);
  }
}

export function afterglow() {
  let alive = 0;
  for (const ghost of ghosts) {
    const age = (time.now - ghost.start) / 0.31;
    if (age >= 1) continue;
    ghosts[alive++] = ghost;
    C.save();
    C.globalCompositeOperation = 'lighter';
    path(ghost.hull);
    C.strokeStyle = ghost.color;
    const alpha = (1 - age) ** 1.4;
    for (const width of [14, 7, 3]) {
      C.globalAlpha = alpha * 1.65 / width;
      C.lineWidth = width;
      C.stroke();
    }
    C.globalAlpha = alpha;
    C.lineWidth = 1.6;
    C.strokeStyle = '#fff';
    C.stroke();
    C.restore();
  }
  ghosts.length = alive;
}

// A short fan of location icons shares one timer and the original spawn chance.
export function drawHeart() {
  if (!heart) return;
  const age = time.now - heart.start;
  if (age >= 1.04) { heart = null; return; }
  for (let i = 0; i < 5; i++) {
    const t = (age - i * 0.055) / 0.82;
    if (t <= 0 || t >= 1) continue;
    const lane = [0, -1, 1, -0.5, 0.5][i];
    const x = heart.x + lane * (13 + 28 * t) + Math.sin(t * 5 + i) * 4;
    const y = heart.y - (96 - Math.abs(lane) * 30) * t;
    const pop = (1 - Math.exp(-7 * t) * Math.cos(16 * t)) * (i ? i < 3 ? 0.68 : 0.46 : 1);
    C.save();
    C.translate(x, y);
    C.rotate(lane * 0.35 - 0.15 + 0.25 * t);
    C.globalAlpha = Math.min(1, (1 - t) * 3);
    C.scale(pop, pop);
    paintRewardIcon();
    C.restore();
  }
}

const leaf = new Path2D('M-9 10 Q-20 -9 12 -14 Q16 15 -9 10Z');
const veins = new Path2D('M-12 14 L7 -8 M-4 5 L-5 -3 M0 0 L6 0');
const shell = new Path2D('M-5 10 L-14 -2 Q-16 -9 -9 -9 Q-6 -15 0 -12 Q6 -15 9 -9 Q16 -9 14 -2 L5 10 Q9 15 0 13 Q-9 15 -5 10Z');
const ribs = new Path2D('M-2 8 L-9 -7 M2 8 L9 -7 M0 7 V-10');
export function paintRewardIcon() {
  if (session.winter) return flake();
  const region = locationFor(session.mode);
  if (region === galaxy) {
    C.lineJoin = 'round';
    C.lineWidth = 3;
    C.strokeStyle = '#fff8cd';
    star(0, 0, 14, grad(-14, 28, '#fff68c', '#ffc62d', '#ff8312'), 5);
    C.stroke();
    dot(-3, -3, 2, '#fff');
    return;
  }
  if (region !== kingdom) {
    const green = forestTheme();
    const icon = green ? leaf : shell;
    C.lineJoin = C.lineCap = 'round';
    C.lineWidth = 3;
    C.strokeStyle = green ? '#eeffd5' : '#fff6e2';
    C.stroke(icon);
    C.fillStyle = green ? grad(-14, 26, '#d6ff54', '#75de30', '#0ba96e')
      : grad(-13, 26, '#fff1c1', '#ffac84', '#fc6385');
    C.fill(icon);
    C.lineWidth = 1.8;
    C.strokeStyle = green ? '#168f51' : '#df5475';
    C.stroke(green ? veins : ribs);
    return;
  }
  C.beginPath();
  C.moveTo(0, 13);
  C.bezierCurveTo(-26, -3, -9, -21, 0, -9);
  C.bezierCurveTo(9, -21, 26, -3, 0, 13);
  C.strokeStyle = '#fff6ff';
  C.lineWidth = 3;
  C.stroke();
  C.fillStyle = grad(-12, 24, '#ffb1df', '#ff3878', '#d22455');
  C.fill();
  dot(-6, -7, 2.4, '#ffffffdc');
}

// Sample positions on simulation ticks so the ribbon follows curved flights
// consistently at 30, 60 and 120 Hz. Idle blobs allocate nothing.
export function trackFall(j) {
  const meteor = session.mode === Mode.METEORS;
  if (j.rain || reduced.matches || (meteor ? !j.meteor : j.vy < 2.3)) return;
  if (!meteor && j.v < 8 && session.effectPool?.length === 1 && session.effectPool[0] === 'standard') return;
  const h = j.trail ??= new Float32Array(24);
  if (!h[2] || time.now - h[2] > 0.05 || Math.abs(j.x - h[0]) + Math.abs(j.y - h[1]) > 50) {
    h.fill(-10);
    j.trailStyle = rollEffect(session.effectPool);
  }
  if (meteor || j.v >= 8 || j.trailStyle !== 'standard') h.copyWithin(3, 0, 21);
  h[0] = j.x;
  h[1] = j.y;
  h[2] = time.now;
}

export function trails() {
  if (reduced.matches) return;
  let count = 0;
  for (let k = session.items.length - 1; k >= 0 && count < 10; k--) {
    const j = session.items[k], h = j.trail;
    if (!h || time.now - h[2] > 0.14 || h[5] < 0) continue;
    count++;
    const meteor = session.mode === Mode.METEORS;
    const color = meteor ? { base: '#ff722d', lo: '#fff098' } : pal(session.mode === Mode.RED ? 'red' : j.v);
    C.save();
    C.globalCompositeOperation = 'lighter';
    for (let i = 21; i >= 3; i -= 3) {
      const strength = 1 - (time.now - h[i + 2]) / 0.16;
      if (strength <= 0) continue;
      if (j.trailStyle && j.trailStyle !== 'standard' && i%9 === 3) {
        C.globalCompositeOperation = 'source-over';
        C.globalAlpha = Math.min(1,strength*1.6);
        const side = i === 12 ? 1 : -1;
        motif(j.trailStyle,h[i]+side*j.r*.42,h[i+1],4+4*strength,j.id+i/3,side*.4);
        C.globalCompositeOperation = 'lighter';
      }
      const r = j.r * (0.25 + 0.68 * strength);
      C.globalAlpha = strength * (meteor ? .55 : .15);
      dot(h[i], h[i + 1], r, color.base);
      if (meteor) dot(h[i], h[i + 1], r * .54, '#ffdf64');
      C.globalAlpha = strength * 0.42;
      dot(h[i] - r * 0.63, h[i + 1], 1.7 + strength, color.lo);
      dot(h[i] + r * 0.62, h[i + 1], 1.3, '#fff');
    }
    C.restore();
  }
}

export function countUp(value, age, duration = 0.36) {
  if (reduced.matches || age >= duration) return value;
  const t = clamp(age / duration, 0, 1);
  return Math.floor(value * t * (2 - t));
}

// A new award starts at the currently visible count, even mid-chain.
export function scoreLabel(value) {
  if (value !== lastScore) {
    const age = time.now - scoreTime;
    scoreFrom = value < lastScore ? value : scoreFrom + countUp(lastScore - scoreFrom, age);
    if (age > 0.1) tint = (tint + 1) % hues.length;
    lastScore = value;
    scoreTime = time.now;
  }
  const age = time.now - scoreTime;
  const t = clamp(age / 0.42, 0, 1);
  const bounce = reduced.matches ? 0 : 2.5 * Math.sin(Math.PI * t) * (1 - t);
  const size = value > 99999 ? 15 : value > 9999 ? 18 : 21;
  // Droplet points already arrive individually.
  const instant = session.finishing || session.dead || session.mode === Mode.COLLECTOR;
  const shown = instant ? value : scoreFrom + countUp(value - scoreFrom, age);
  label(shown, 45, 40 - bounce, size + bounce, t < 1 ? hues[tint] : '#fff', 'left', 700, 64);
}

const points = Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 22 : 39;
  return [r * Math.cos(a), r * Math.sin(a)];
});
function starPath() {
  C.beginPath();
  for (let i = 0; i < 10; i++) {
    const [x, y] = points[i], [u, v] = points[(i + 1) % 10], [a, b] = points[(i + 9) % 10];
    const f = i % 2 ? 0.16 : 0.32;
    const px = x + (a - x) * f, py = y + (b - y) * f;
    if (i) C.lineTo(px, py);
    else C.moveTo(px, py);
    C.quadraticCurveTo(x, y, x + (u - x) * f, y + (v - y) * f);
  }
  C.closePath();
}

// Apply opacity once to the finished star. Fading individual strokes
// lets the purple backing and text outlines bleed through their fills.
let badgeLayer;
export function badge(multiplier, y, age, size = 1) {
  C.save();
  C.translate(0, y);
  const bounce = reduced.matches ? 1 : 1 - 0.86 * Math.exp(-12 * age) * Math.cos(23 * age);
  C.scale(bounce * size, bounce * size);
  if (C.globalAlpha < 1) {
    if (!badgeLayer) {
      badgeLayer = document.createElement('canvas');
      badgeLayer.width = badgeLayer.height = 288;
    }
    const layer = badgeLayer.getContext('2d');
    layer.setTransform(3, 0, 0, 3, 144, 144);
    layer.clearRect(-48, -48, 96, 96);
    withContext(layer, () => paintBadge(multiplier, age));
    C.drawImage(badgeLayer, -48, -48, 96, 96);
  } else paintBadge(multiplier, age);
  C.restore();
}

function paintBadge(multiplier, age) {
  C.save();
  if (!reduced.matches) C.rotate(Math.sin(14 * age) * 0.24 * Math.exp(-4 * age));
  C.lineJoin = 'round';
  C.translate(0, 3);
  starPath();
  C.strokeStyle = '#532069';
  C.lineWidth = 9;
  C.stroke();
  C.fillStyle = '#f27118';
  C.fill();
  C.translate(0, -3);
  starPath();
  C.strokeStyle = '#f39010';
  C.lineWidth = 5;
  C.stroke();
  C.strokeStyle = '#fff6ae';
  C.lineWidth = 2.5;
  C.stroke();
  C.fillStyle = grad(-27, 55, '#fffac1', '#ffeb4b', '#ffb118');
  C.fill();
  C.restore();
  C.save();
  C.lineJoin = 'round';
  const text = '×' + String(multiplier).replace('.', ',');
  C.font = '700 ' + (text.length <= 2 ? 25 : text.length === 3 ? 20 : text.length === 4 ? 16 : 13) + 'px Oswald,sans-serif';
  C.textBaseline = 'middle';
  C.textAlign = 'center';
  C.strokeStyle = '#fff5a8';
  C.lineWidth = 3;
  C.strokeText(text, 0, 1);
  C.fillStyle = '#672357';
  C.fillText(text, 0, 1);
  C.restore();
}

export function fiesta(age, y, rank) {
  if (reduced.matches || age > 1.15 || rank < 2) return;
  C.save();
  C.beginPath();
  C.roundRect(L, 83, W - L * 2, 579, 25);
  C.clip();
  const g = C.createLinearGradient(0, 80 + age * 280, 360, 515 - age * 290);
  for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, hues[(i + rank) % hues.length]);
  C.strokeStyle = g;
  const fade = Math.min(1, age * 11) * Math.max(0, 1 - age / 1.15);
  for (const width of [30, 14, 6]) {
    C.globalAlpha = fade * 4 / width;
    C.lineWidth = width;
    C.stroke();
  }
  for (let i = 0; i < 24 + 6 * rank; i++) {
    const t = age - i % 6 * 0.024;
    if (t < 0) continue;
    const dx = (i % 2 ? 1 : -1) * (45 + (i * 37) % 195);
    const dy = 60 - (i * 71) % 351;
    C.save();
    C.translate(180 + dx * (t + 0.2) + 9 * Math.sin(i + t * 9), y + dy * t + 370 * t * t);
    C.rotate(i * 3 + t * (4 + i % 10));
    C.globalAlpha = Math.min(1, (1.15 - age) * 3.2);
    C.fillStyle = hues[(i * 5 + rank) % hues.length];
    C.fillRect(-3, -5, 6 * Math.cos(10 * t + i), 7 + i % 6);
    C.restore();
  }
  C.restore();
}

// A tap can land on DOM controls above the canvas, including the pause dialog.
export function bindSparkles() {
  document.addEventListener('pointerdown', e => {
    if (reduced.matches || e.button !== 0 || !e.isPrimary) return;
    const group = document.createElement('span');
    group.className = 'tap-light';
    group.setAttribute('aria-hidden', 'true');
    group.style.left = e.clientX + 'px';
    group.style.top = e.clientY + 'px';
    for (let i = 0; i < 7; i++) {
      const part = document.createElement('i');
      const a = (i + random() * 0.5) * 2 * Math.PI / 7, r = 23 + random() * 26;
      part.style.setProperty('--dx', Math.cos(a) * r + 'px');
      part.style.setProperty('--dy', Math.sin(a) * r + 'px');
      part.style.color = hues[(i + tint) % hues.length];
      group.append(part);
    }
    document.body.append(group);
    setTimeout(() => group.remove(), 500);
  }, true);
}
