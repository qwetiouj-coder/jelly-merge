import { cheer, speaking } from '../sound/effects.js';
import { drawWow } from './wow.js';
import { options, reduced } from '../core/storage.js';
import { BONUS_INTERVAL } from '../core/modes.js';
import { clamp, time } from '../core/state.js';
import { H, L, W, extra, viewWidth } from '../core/viewport.js';
import { resetSparkles, badge, fiesta, countUp, paintRewardIcon } from './sparkles.js';
import { C, grad } from './drawing.js';

// Each banner is a transparent raster illustration. Timings use simulation time.
const rewards = (() => {
  const art = ['great', 'perfect', 'awesome', 'legendary'].map((name) => {
    const img = new Image();
    img.src = 'assets/rewards/' + name + '.webp';
    return img;
  });
  const artHeights = [209, 177, 160, 196];
  const precisionArt = new Image();
  precisionArt.src = 'assets/rewards/precision.webp';
  const colors = ['#50ffbb', '#55caff', '#ff54ad', '#ffbf26'];
  let bursts = [],
    precision = null,
    popup = null,
    banner = null;
  let qualifying, threshold, triples, shown, wow, freeAt;
  const waiting = [];
  let pendingWow = null;
  function reset() {
    qualifying = triples = shown = 0;
    threshold = 3;
    freeAt = 0;
    pendingWow = null;
    wow = null;
    waiting.length = 0;
    resetSparkles();
    bursts = [];
    precision = popup = banner = null;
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
  // Alternate every three and four eligible merges. The mini cheer has
  // its own counter and never consumes a regular reward.
  function celebrate(x, y, r, rank, chain = 1, award = null) {
    if (++qualifying < threshold) return false;
    qualifying = 0;
    threshold = 7 - threshold;
    pendingWow = null;
    enqueue({ x, y, r, rank, chain, award });
    return true;
  }
  function enqueue(event) {
    waiting.push(event);
    playNext();
  }
  function playNext() {
    if (!waiting.length || time.now < freeAt || speaking()) return;
    const event = waiting.shift();
    const { x, y, r, rank } = event;
    banner = wow = null;
    // Reserve room for the full-size title, multiplier and score, including
    // queued rewards that start after a newer throw has already landed.
    const baseY = (precision?.y ?? popup?.y ?? y-r) < 400 ? 465 : 258;
    cheer(rank);
    if (rank === 4) {
      wow = { start: time.now, baseY };
      freeAt = time.now + 1.04;
      return;
    }
    burst(x, y, r, colors[rank], rank);
    banner = {
      ...event, start: time.now, baseY,
      growth: 1 + .035 * Math.min(shown++, 5),
    };
    freeAt = time.now + 1.24;
    if (options.vibration && !reduced.matches)
      try {
        navigator.vibrate?.([14 + rank * 8, 35, 10 + rank * 4]);
      } catch {}
  }
  function merge(x, y, r, v, chain, award = v * chain, precise = false, onBonus = null) {
    if (precise) {
      // Fix the anchor once. A chain, delayed voice or disappearing title
      // must never move a precision label that is already on screen.
      const place = precision ?? anchor(x, y-r-62);
      precision = { ...place, start:time.now };
    }
    const rank = Math.min(3, Math.max(chain - 2, Math.log2(v) - 8));
    const mini = chain === 3 && ++triples % 2 === 0;
    const main = rank >= 0 && celebrate(x, y, r, rank, chain, award);
    // Resolve WOW at tick end so a regular reward on any physics
    // substep wins before we play audio or award a winter gift.
    if (main) onBonus?.();
    else if (mini && !waiting.length && time.now >= freeAt && !speaking())
      pendingWow = { x, y, r, rank: 4, onBonus };
    // A queued banner owns its original score. Later merges only replace
    // the local popup, never the number under an older multiplier.
    // Keep the exact hit and its own award together through a cascade.
    if (!precise && precision) return;
    if (main) popup = null;
    else {
      const place = precise ? precision : anchor(x, y-r-54);
      popup = {x:place.x, y:place.y+41, value:award, start:time.now, precise};
    }
  }

  function anchor(x, y) {
    const title = banner || wow;
    const upper = title ? title.baseY > 400 : y < 400;
    return {
      x: clamp(x, L+89, W-L-89),
      y: upper ? clamp(y, 242, 337) : clamp(y, 458, 569),
    };
  }

  function points(value, age, y, size) {
    const number = countUp(value, age);
    const pulse = reduced.matches ? 0 : Math.sin(Math.min(1, age / 0.36) * Math.PI);
    C.save();
    C.translate(0, y);
    const scale = 1 + pulse * 0.14;
    C.scale(scale, scale);
    C.textAlign = 'center';
    C.textBaseline = 'middle';
    C.lineJoin = 'round';
    C.font = '700 ' + size + 'px Oswald,system-ui';
    C.lineWidth = size * 0.16;
    C.strokeStyle = '#351854';
    const text = '+' + number;
    const maxWidth = size <= 24 ? 138 : W - 2*L - 72;
    C.strokeText(text, 0, 0, maxWidth);
    C.fillStyle = grad(-size * 0.4, size * 0.9, '#ffffff', '#fffabd', '#ffbc38');
    C.fillText(text, 0, 0, maxWidth);
    C.restore();
  }

  function floatingPoints() {
    const age = time.now - popup.start;
    const delay = popup.precise && !reduced.matches ? .10 : 0;
    if (age < delay) return;
    const rise = reduced.matches || popup.precise ? 0 : 14 * Math.min(1, age/.65);
    C.save();
    C.translate(popup.x, popup.y - rise);
    C.globalAlpha = clamp((.88 - age) / .23, 0, 1);
    points(popup.value, age - delay, 0, 24);
    C.restore();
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
      const k = size * .14;
      C.moveTo(0, -size);
      C.quadraticCurveTo(k, -k, size, 0);
      C.quadraticCurveTo(k, k, 0, size);
      C.quadraticCurveTo(-k, k, -size, 0);
      C.quadraticCurveTo(-k, -k, 0, -size);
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
    if (reduced.matches) return;
    const color = colors[rank],
      power = Math.min(1, u * 12) * (1 - u / 1.24) ** 2;
    C.save();
    const rim = C.createRadialGradient(180, 355, 35, 180, 355, 380);
    rim.addColorStop(0, '#00000000');
    rim.addColorStop(0.56, color + '25');
    rim.addColorStop(1, color);
    C.fillStyle = rim;
    C.globalAlpha = power * (0.58 + 0.13 * rank);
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
  function bonus({ index, award, multiplier = index + 1, lastPop, duration = BONUS_INTERVAL }) {
    const age = time.now - lastPop;
    const t = age * BONUS_INTERVAL / duration;
    const power = Math.min(1, (index - 1) / 8);
    const color = colors[Math.min(index - 1, 3)];
    C.save();
    fiesta(age, 164, Math.min(3, index - 1));
    C.translate(W / 2, 163);
    const fade = duration < .32 ? 1 : clamp((BONUS_INTERVAL - t) / 0.17, 0, 1);
    C.globalAlpha = fade * fade * (3 - 2 * fade);
    if (!reduced.matches) {
      // Add more glints with each pop, keeping the center clear for the award.
      const count = 4 + Math.min(index, 20) * 2;
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + t * 0.65;
        const d = 0.85 + (i % 5) * 0.05 + t * 0.33;
        const r = (4 + power * 5) * (0.7 + 0.3 * Math.cos(i + t * 13));
        star(Math.cos(a) * 113 * d, Math.sin(a) * 40 * d, r, i % 2 ? color : '#ffe965');
      }
      const k = 1 - Math.min(.34, duration * .5) * Math.exp(-13 * t) * Math.cos(24 * t);
      C.scale(k, k);
    }
    C.lineJoin = 'round';
    C.textAlign = 'center';
    C.textBaseline = 'middle';
    function title(text, y, size, fill) {
      C.font = '700 ' + size + 'px Oswald,system-ui';
      C.lineWidth = 7;
      C.strokeStyle = '#281956';
      C.strokeText(text, 0, y + 2);
      C.lineWidth = 4;
      C.strokeStyle = '#623193';
      C.strokeText(text, 0, y);
      C.fillStyle = fill;
      C.fillText(text, 0, y);
    }
    title('БОНУС', -6, 28 + 4 * power, grad(-25, 30, '#fffde4', '#ffe75c', '#ff9b25'));
    badge(multiplier, 53, duration < .32 ? t + .36 : t, 0.9);
    points(award, duration < .32 ? t + .36 : t, 117, 41);
    C.restore();
  }
  function advance(hideBanner) {
    if (pendingWow) {
      const mini = pendingWow;
      pendingWow = null;
      if (!hideBanner) {
        enqueue(mini);
        mini.onBonus?.();
      }
    }
    if (hideBanner) {
      waiting.length = 0;
      wow = null;
    } else playNext();
    if (wow && time.now - wow.start >= .72) wow = null;
    if (popup && (hideBanner || time.now - popup.start >= 0.88)) popup = null;
    if (precision && (hideBanner || time.now - precision.start >= .94)) precision = null;
    if (banner && (hideBanner || time.now - banner.start >= 1.24)) banner = null;
  }

  function overlay(hideBanner = false) {
    if (!wow && !banner && !bursts.length && !popup && !precision) return;
    C.save();
    C.beginPath();
    C.roundRect(L - 1, 82, W - 2 * L + 2, 582, 26);
    C.clip();
    if (banner?.rank === 3 && !reduced.matches) {
      C.save();
      const u = time.now - banner.start;
      for (let i = 0; i < 32; i++) {
        const f = u - (i % 8) * 0.055;
        if (f < 0) continue;
        C.globalAlpha = Math.max(0, 1 - u / 1.24);
        star(L + ((i * 137) % (W - 2 * L)), 86 + f * f * 680, 6 + (i % 10), '#ffc01c');
      }
      C.restore();
    }
    let count = 0;
    for (const b of bursts) {
      if (time.now - b.start >= b.duration) continue;
      bursts[count++] = b;
      impact(b);
    }
    bursts.length = count;
    C.restore();
    if (hideBanner) return;
    if (banner) fiesta(time.now - banner.start, banner.baseY, banner.rank);
    if (popup) floatingPoints();
    if (wow) drawWow(W / 2, wow.baseY, time.now - wow.start, reduced.matches, star);
    if (precision) {
      const t = time.now - precision.start;
      const scale = reduced.matches ? 1 : 1 - .34 * Math.exp(-15*t) * Math.cos(20*t);
      const width = 158 * scale;
      C.save();
      C.translate(precision.x, precision.y);
      C.globalAlpha = clamp((.94 - t) / .22, 0, 1);
      if (precisionArt.naturalWidth) {
        const height = width * precisionArt.naturalHeight / precisionArt.naturalWidth;
        C.drawImage(precisionArt, -width / 2, -height / 2, width, height);
      } else {
        C.textAlign = 'center';
        C.textBaseline = 'middle';
        C.font = '900 18px Nunito, sans-serif';
        C.strokeStyle = '#411069';
        C.lineWidth = 5;
        C.lineJoin = 'round';
        C.strokeText('ТОЧНО! +50%', 0, 0);
        C.fillStyle = '#abffea';
        C.fillText('ТОЧНО! +50%', 0, 0);
      }
      C.restore();
    }
    if (!banner) return;
    const { rank, start, baseY, chain } = banner,
      u = time.now - start,
      img = art[rank];

    const fade = clamp((1.24 - u) / 0.32, 0, 1);
    const scale = reduced.matches ? 1 : 1 - Math.exp(-10 * u) * Math.cos(23 * u) * .84;
    const width = Math.min(281, (174 + rank * 30) * banner.growth);
    // Use the original aspect ratios even while the images are decoding.
    const height = width * artHeights[rank] / 660;
    const w = Math.min(W - 2*L - 16, width * scale), h = height * w/width;
    C.save();
    C.globalAlpha = fade * Math.min(1, u * 14);
    C.translate(W/2, baseY);
    if (img.naturalWidth) C.drawImage(img, -w / 2, -h / 2, w, h);
    else {
      const title = ['GREAT!', 'PERFECT!', 'AWESOME!', 'LEGENDARY!'][rank];
      C.font = '700 ' + Math.min(44, 37 * banner.growth) * scale + 'px Oswald,sans-serif';
      C.textAlign = 'center';
      C.textBaseline = 'middle';
      C.strokeStyle = '#35205f';
      C.lineWidth = 6;
      C.strokeText(title, 0, 0, W - 2*L - 20);
      C.fillStyle = colors[rank];
      C.fillText(title, 0, 0, W - 2*L - 20);
    }
    // Stagger the three beats but reserve their final positions up front.
    const badgeAge = reduced.matches ? u : u - .11;
    if (chain > 1 && badgeAge >= 0) badge(chain, height/2 + 38, badgeAge, .87);
    const age = u - (reduced.matches ? 0 : chain > 1 ? .23 : .12);
    if (banner.award != null && age >= 0)
      points(banner.award, age, height/2 + (chain > 1 ? 103 : 35), 34);
    C.restore();
  }
  return {
    reset,
    burst,
    bonus,
    celebrate,
    merge,
    field,
    advance,
    overlay,
    active: () => !!precision || !!pendingWow || speaking() || waiting.length > 0 || !!wow || (!!banner && time.now - banner.start < 1.12),
  };
})();

export { rewards };

const ultraTitle = new Image();
ultraTitle.src = 'assets/ultra.webp';
export function drawUltra(u) {
  if (!u.queue?.length) return;
  const age = time.now - u.start;
  C.save();
  const halo = C.createRadialGradient(180, 351, 65, 180, 351, 174);
  halo.addColorStop(0, '#22094c99');
  halo.addColorStop(1, '#22094c00');
  C.fillStyle = halo;
  C.fillRect(6, 177, 348, 348);
  C.translate(180, 328);
  const scale = reduced.matches ? 1 : 1 - Math.exp(-12 * age) * Math.cos(20 * age);
  C.scale(scale, scale);
  C.textAlign = 'center';
  C.textBaseline = 'middle';
  C.lineJoin = 'round';
  if (ultraTitle.naturalWidth) C.drawImage(ultraTitle, -151, -48, 302, 95);
  else {
    C.font = '700 35px Oswald,sans-serif';
    C.fillStyle = '#ffe150';
    C.fillText('УЛЬТРАБОНУС', 0, 0);
  }
  const elapsed = u.index ? time.now - u.lastPop : 0;
  const value = u.index ? u.points - u.award + countUp(u.award, elapsed, 0.045) : 0;
  const pulse = u.index && !reduced.matches ? Math.exp(-10 * elapsed) : 0;
  C.font = '700 ' + (44 + pulse * 5) + 'px Oswald,sans-serif';
  C.lineWidth = 7;
  C.strokeStyle = '#461767';
  C.strokeText('+' + value, 0, 70);
  C.fillStyle = grad(47, 47, '#fff', '#fff4a8', '#ffb21a');
  C.fillText('+' + value, 0, 70);
  C.restore();
  if (!u.skip) {
    C.save();
    C.font = '700 13px Oswald,sans-serif';
    C.textAlign = 'center';
    C.fillStyle = '#fff';
    C.shadowColor = '#20164b';
    C.shadowBlur = 5;
    C.fillText(u.fast ? 'Ещё раз — к результатам' : 'Коснись, чтобы ускорить', 180, 453);
    C.restore();
  }
  if (reduced.matches) return;
  for (const heart of u.hearts) {
    const t = (time.now - heart.start) / 0.72;
    const k = Math.min(1, t * 9) * (1.45 - t * 0.7);
    C.save();
    C.globalAlpha = Math.min(1, (1 - t) * 4);
    C.translate(heart.x + heart.sign * Math.sin(t * 4) * 23, heart.y - 115 * t);
    C.rotate(heart.sign * t * 0.45);
    C.scale(k, k);
    paintRewardIcon();
    C.restore();
  }
}
