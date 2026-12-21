import { clamp, time } from '../core/state.js';
import { H, L, W, extra, viewWidth } from '../core/viewport.js';
import { C } from './drawing.js';

// Each banner is a transparent raster illustration. Timings use simulation time.
const rewards = (() => {
  const art = ['great', 'perfect', 'awesome', 'legendary'].map((name) => {
    const img = new Image();
    img.src = 'assets/rewards/' + name + '.webp';
    return img;
  });
  const colors = ['#50ffbb', '#55caff', '#ff54ad', '#ffbf26'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let bursts = [],
    banner = null;
  function reset() {
    bursts = [];
    banner = null;
  }
  function burst(x, y, r, color, rank = -1) {
    bursts.push({
      x,
      y,
      r,
      color,
      rank,
      start: time.now,
      duration: rank < 0 ? 0.46 : 0.72 + 0.1 * rank,
    });
    if (bursts.length > 16) bursts.shift();
  }
  function celebrate(x, y, r, rank) {
    burst(x, y, r, colors[rank], rank);
    if (banner && time.now - banner.start < 0.68 && rank <= banner.rank) return;
    banner = { rank, start: time.now, x, y };
    if (!reduced.matches)
      try {
        navigator.vibrate?.([14 + rank * 8, 35, 10 + rank * 4]);
      } catch {}
  }
  function merge(x, y, r, v, chain) {
    const rank = Math.min(3, Math.max(chain - 2, Math.log2(v) - 8));
    if (rank >= 0) celebrate(x, y, r, rank);
  }
  function star(x, y, r, color) {
    C.save();
    C.translate(x, y);
    for (const [size, fill] of [
      [r, color],
      [r * 0.55, 'white'],
    ]) {
      C.fillStyle = fill;
      C.beginPath();
      C.moveTo(0, -size);
      for (let i = 0; i < 4; i++) {
        C.quadraticCurveTo(size * 0.1, -size * 0.1, size, 0);
        C.rotate(Math.PI / 2);
      }
      C.fill();
    }
    C.restore();
  }
  function impact(b) {
    const p = (time.now - b.start) / b.duration,
      k = 1 - (1 - p) ** 3;
    const radius = b.r * (1 + k * (b.rank < 0 ? 1 : 1.55 + b.rank * 0.32));
    C.save();
    C.translate(b.x, b.y);
    C.globalAlpha = (1 - p) * (reduced.matches ? 0.35 : 1);
    C.strokeStyle = b.color;
    C.lineWidth = 7 * (1 - p) + 1;
    C.beginPath();
    C.arc(0, 0, radius, 0, 7);
    C.stroke();
    C.lineWidth = 1.8;
    C.strokeStyle = 'white';
    C.beginPath();
    C.arc(0, 0, radius * 0.92, 0, 7);
    C.stroke();
    if (!reduced.matches) {
      const count = 9 + 3 * b.rank;
      C.rotate(p * 0.26);
      for (let i = 0; i < count; i++) {
        C.rotate((2 * Math.PI) / count);
        const d = radius * (1.07 + 0.24 * Math.cos(i * 13.4));
        C.fillStyle = i % 2 ? b.color : '#fffdd1';
        C.beginPath();
        C.moveTo(d - 3, 0);
        C.lineTo(d, 5 * (1 - p));
        C.lineTo(d + (0.6 - p * 0.5) * b.r, 0);
        C.lineTo(d, -4 * (1 - p));
        C.fill();
        if (i % 2 === 0) star(d + 10, 0, (6 + 4 * Math.sin(i + 9 * p)) * (1 - p), b.color);
      }
    }
    C.restore();
  }
  function field() {
    if (!banner) return;
    const { start, rank, x, y } = banner,
      u = time.now - start;
    if (u > 1.24) {
      banner = null;
      return;
    }
    const color = colors[rank],
      power = Math.min(1, u * 12) * (1 - u / 1.24) ** 2;
    C.save();
    const rim = C.createRadialGradient(180, 355, 35, 180, 355, 380);
    rim.addColorStop(0, '#00000000');
    rim.addColorStop(0.56, color + '25');
    rim.addColorStop(1, color);
    C.fillStyle = rim;
    C.globalAlpha = power * (reduced.matches ? 0.2 : 0.58 + 0.13 * rank);
    C.fillRect(-extra, 0, viewWidth, H);
    if (!reduced.matches) {
      // Crossed blue trails, a rising pink fan, then a shower of gold.
      if (rank > 0) {
        C.save();
        C.translate(x, y);
        const count = rank === 1 ? 4 : rank === 2 ? 9 : 15;
        for (let i = 0; i < count; i++) {
          C.save();
          C.rotate(
            rank === 1
              ? Math.PI * (0.25 + i * 0.5)
              : (i / (count - 1) - 0.5) * (rank === 2 ? 2.45 : 3.5),
          );
          const d = 45 + u * (450 + 140 * (i % 4)),
            width = rank === 1 ? 15 : 8;
          C.globalAlpha = power * 0.86;
          C.fillStyle = i % 2 ? color : '#fffab7';
          C.beginPath();
          C.moveTo(0, -d * 0.36);
          C.lineTo(-width, -d);
          C.lineTo(0, -d + 9);
          C.lineTo(width, -d);
          C.fill();
          star(0, -d, 15, color);
          C.restore();
        }
        C.restore();
      }
      C.translate(x, y);
      C.rotate(u * 0.34);
      const count = 14 + rank * 4;
      for (let i = 0; i < count; i++) {
        C.rotate((2 * Math.PI) / count);
        C.globalAlpha = power * (0.15 + 0.04 * rank);
        C.fillStyle = rank === 3 ? colors[i % 4] : i % 2 ? color : '#fffce5';
        C.beginPath();
        C.moveTo(26, 0);
        C.lineTo(850, -28 - (i % 3) * 19);
        C.lineTo(850, 44);
        C.fill();
      }
      for (let i = 0; i < 18; i++) {
        C.globalAlpha = power * 0.95;
        C.rotate(2.4);
        star(75 + u * (240 + (i % 7) * 74), 0, 8 + (i % 5) * 3, colors[(i + rank) % 4]);
      }
    }
    C.restore();
  }
  function overlay() {
    C.save();
    C.beginPath();
    C.roundRect(L - 1, 82, W - 2 * L + 2, 582, 26);
    C.clip();
    if (banner?.rank === 3 && !reduced.matches) {
      const u = time.now - banner.start;
      for (let i = 0; i < 32; i++) {
        const f = u - (i % 8) * 0.055;
        if (f < 0) continue;
        C.globalAlpha = Math.max(0, 1 - u / 1.24);
        star(L + ((i * 137) % (W - 2 * L)), 86 + f * f * 680, 6 + (i % 10), '#ffc01c');
      }
    }
    C.restore();
    C.save();
    C.beginPath();
    C.roundRect(L - 1, 82, W - 2 * L + 2, 582, 26);
    C.clip();
    bursts = bursts.filter((b) => time.now - b.start < b.duration);
    bursts.forEach(impact);
    C.restore();
    if (!banner) return;
    const { rank, start, y } = banner,
      u = time.now - start,
      img = art[rank];
    if (!img.naturalWidth) return;
    const fade = clamp((1.24 - u) / 0.32, 0, 1);
    const scale = reduced.matches ? 1 : 1 - Math.exp(-13 * u) * Math.cos(19 * u) * 0.8;
    const w = (174 + rank * 37) * scale,
      h = (w * img.naturalHeight) / img.naturalWidth;
    C.save();
    C.globalAlpha = fade * Math.min(1, u * 14);
    C.translate(180, (y < 325 ? 435 : 278) - (reduced.matches ? 0 : 22 * u));
    C.drawImage(img, -w / 2, -h / 2, w, h);
    C.restore();
  }
  return {
    reset,
    burst,
    celebrate,
    merge,
    field,
    overlay,
    active: () => banner && time.now - banner.start < 1.12,
  };
})();

export { rewards };
