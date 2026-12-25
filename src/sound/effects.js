import { Mode } from '../core/modes.js';
import { FPS, screen, session } from '../core/state.js';
import { musicScene, startMusic } from './music.js';
import { player, saveValue, options } from '../core/storage.js';
import { $ } from '../core/viewport.js';

let ctx, master, effects, bonusBus, blobFilter, rubber, nextHit = 0, nextMerge = 0;
const bank = new Map();
const blobSounds = new Set(['wall', 'slap', 'jelly', 'launch']);
const extraSlime = ['impact', 'splat', 'swipe'];
const bellGain = 2.37 * 10 ** (10 / 20);
const slimePitch = 2 ** (1 / 12);
const tau = Math.PI * 2;

const bells = Array.from({ length: 8 }, (_, i) => 'bonus_0' + (i + 1));

async function loadEffect(name) {
  try {
    const response = await fetch('assets/sfx/' + name + '.mp3?v=48');
    if (response.ok) bank.set(name, await ctx.decodeAudioData(await response.arrayBuffer()));
  } catch {
    // Synthesized sounds remain available while offline.
  }
}

function unlock() {
  if (player.muted || document.hidden) return;
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      ctx = new Audio({ latencyHint: 'interactive' });
      master = ctx.createGain();
      master.gain.value = 0.8;
      effects = ctx.createGain();
      effects.gain.value = options.effects / 100;
      effects.connect(master);
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 4;
      limiter.ratio.value = 10;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.09;
      // Catch even overlapping transients after the compressor's makeup gain.
      const ceiling = ctx.createWaveShaper();
      const peak = 10 ** (-3 / 20);
      ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) =>
        Math.max(-peak, Math.min(peak, i / 2048 - 1)));
      master.connect(limiter).connect(ceiling).connect(ctx.destination);

      // Keep the experiment's extra 20 dB upstream of a dedicated compressor.
      bonusBus = ctx.createGain();
      bonusBus.gain.value = 10 ** (20 / 20);
      const bellsLimiter = ctx.createDynamicsCompressor();
      bellsLimiter.threshold.value = -6;
      bellsLimiter.knee.value = 0;
      bellsLimiter.ratio.value = 12;
      bellsLimiter.attack.value = 0;
      bellsLimiter.release.value = 0.065;
      bonusBus.connect(bellsLimiter).connect(effects);
      blobFilter = ctx.createBiquadFilter();
      blobFilter.type = 'highshelf';
      blobFilter.frequency.value = 2400;
      blobFilter.gain.value = -8;
      blobFilter.connect(effects);
      ['slap', 'jelly', 'launch', ...extraSlime, 'trampoline', ...bells, 'bonus_ultra'].forEach(loadEffect);
    } catch {
      ctx = null;
      return;
    }
  }
  startMusic(ctx, master);
  syncAmbience();
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
}

function audible() {
  return ctx && !player.muted && !document.hidden && ctx.state !== 'closed';
}

// Each voice has its own pitch glide, attack and tail. Generate the
// mono samples once, keeping noise independent of the game's random draws.
function makeSample(name) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * {
    swell: 0.48, lift: 0.33, gem: 0.47,
    tap: 0.085, wall: 0.31, slap: 0.35, launch: 0.32, jelly: 0.395, glass: 0.65,
  }[name]), rate);
  const data = buffer.getChannelData(0);
  function voice(offset, from, to, sweep, volume, decay, attack = 0.003, overtone = 0.1) {
    let phase = 0;
    const start = Math.round(offset * rate);
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate;
      phase += tau / rate * (to + (from - to) * Math.exp(-t / sweep));
      const envelope = (1 - Math.exp(-t / attack)) * Math.exp(-t / decay);
      data[i] += volume * envelope * (Math.sin(phase) + overtone * Math.sin(2 * phase));
    }
  }
  // A splash starts with turbulent water, then a cluster of air pockets
  // rings out. Small bubbles resonate higher and disappear more quickly.
  function water(seed, base, spread, density, strength) {
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const seconds = data.length / rate;
    let low = 0, mid = 0, high = 0;
    const pole = hz => 1 - Math.exp(-tau * hz / rate);
    const a = pole(180), b = pole(1550), c = pole(6700);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate, u = t / seconds;
      const white = random() * 2 - 1;
      low += a * (white - low);
      mid += b * (white - mid);
      high += c * (white - high);
      const swell = (1 - Math.exp(-t / 0.009)) * Math.exp(-u * 5);
      const spray = Math.exp(-(((u - 0.27) / 0.115) ** 2));
      data[i] = (mid - low) * (0.53 * swell + 0.17 * spray) +
        (high - mid) * (0.13 * swell + 0.055 * spray);
    }
    function bubble(start, hz, gain, life, rise) {
      let phase = random() * tau;
      const first = Math.round(start * rate);
      const end = Math.min(data.length, first + Math.ceil(6 * life * rate));
      for (let i = first; i < end; i++) {
        const u = (i - first) / (rate * life);
        phase += tau * hz * (1 + rise * (1 - Math.exp(-u * 0.75))) / rate;
        data[i] += gain * (1 - Math.exp(-5 * u)) * Math.exp(-u) * Math.sin(phase);
      }
    }
    for (let k = 0; k < density; k++) {
      const u = random() ** 1.8;
      const hz = base * (1 + u * spread) * 2 ** (random() * 2.95);
      bubble(seconds * (0.025 + 0.67 * u), hz, (0.036 + random() * 0.095) * (1 - 0.64 * u),
        0.004 + 5.3 / hz, 0.06 + random() * 0.35);
    }
    bubble(0.018, base, 0.32, 0.039, 0.57);
    bubble(0.048, base * 1.46, 0.23, 0.027, 0.78);
    for (let i = 0; i < 4; i++) {
      bubble(seconds * (0.32 + i * 0.15 + random() * 0.072), base * (1.8 + random() * 2.6),
        0.18 - i * 0.028, 0.016, 0.48 + 0.42 * random());
    }
    for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * strength);
  }
  switch (name) {
    case 'swell':
      water(254, 226, 1.65, 98, 1.22);
      break;
    case 'lift':
      water(871, 386, 1.2, 45, 0.96);
      break;
    case 'gem':
      voice(0, 388, 392, 0.012, 0.16, 0.108, 0.012, 0.12);
      voice(0.003, 784, 784, 0.01, 0.068, 0.115, 0.012);
      voice(0.004, 1572, 1572, 0.01, 0.03, 0.052, 0.009);
      voice(0.016, 1174, 1174, 0.01, 0.039, 0.077);
      break;
    case 'tap':
      voice(0, 980, 530, 0.009, 0.14, 0.015, 0.0015);
      voice(0, 420, 265, 0.007, 0.1, 0.013, 0.001);
      break;
    case 'wall':
      water(152, 348, 1.42, 48, 1.07);
      break;
    case 'slap':
      water(42, 282, 1.1, 62, 1.08);
      break;
    case 'launch':
      water(97, 395, 0.95, 55, 1.05);
      break;
    case 'jelly':
      water(903, 315, 1.38, 73, 1.14);
      break;
    case 'glass':
      voice(0, 637, 659.25, 0.006, 0.17, 0.133, 0.007, 0.18);
      voice(0.006, 1323, 1323, 0.01, 0.042, 0.093);
      voice(0.063, 987.77, 987.77, 0.01, 0.075, 0.094, 0.008);
      break;
  }
  for (let i = 1; i < rate * 0.012; i++) data[data.length - i] *= i / (rate * 0.012);
  return buffer;
}

function sound(name, volume = 1, rate = 1, delay = 0, output = effects) {
  if (!audible()) return;
  if (!bank.has(name)) bank.set(name, makeSample(name));
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = bank.get(name);
  const original = blobSounds.has(name);
  source.playbackRate.value = original ? rate * slimePitch : rate;
  const blob = original || extraSlime.includes(name);
  gain.gain.value = blob ? volume * 0.53 : volume;
  source.connect(gain).connect(blob ? blobFilter : output);
  const start = ctx.currentTime + delay;
  source.start(start);
  return { source, gain, start };
}

export function tap() {
  sound('tap');
}

export function stretch(power) {
  if (!audible()) return;
  if (power < 0.035) return release();
  const t = ctx.currentTime;
  if (!rubber) {
    const tone = ctx.createOscillator(), gain = ctx.createGain();
    tone.type = 'triangle';
    tone.frequency.value = 142;
    gain.gain.value = 0;
    tone.connect(gain).connect(effects);
    tone.start();
    rubber = { tone, gain };
  }
  const { tone, gain } = rubber;
  tone.frequency.setTargetAtTime(150 + 325 * power ** 1.35, t, 0.048);
  // Decay while the player holds still, without repeating a loop.
  gain.gain.cancelScheduledValues(t);
  gain.gain.setTargetAtTime(0.064 + 0.042 * power, t, 0.014);
  gain.gain.setTargetAtTime(0, t + 0.046, 0.067);
}

export function release() {
  if (!rubber) return;
  const t = ctx.currentTime;
  rubber.gain.gain.cancelScheduledValues(t);
  rubber.gain.gain.setTargetAtTime(0, t, 0.005);
  rubber.tone.stop(t + 0.035);
  rubber = null;
}

export function launchSound(power) {
  if (bank.has('swipe')) sound('swipe', 0.21 + power * 0.16, 0.96 + power * 0.12);
  sound('launch', 0.82 + power * 0.24, 0.93 + 0.22 * power);
}

const scale = [0, 2, 4, 7, 9];
const pitch = semitones => 2 ** (semitones / 12);
const degree = i => scale[i % 5] + 12 * Math.floor(i / 5);

// When Ultra accelerates, fade before the second strike (155 ms).
export function bonusSound(index, interval = 0.8, finale = false) {
  if (!audible()) return;
  const step = Math.max(0, index - 1) % bells.length;
  const name = finale && bank.has('bonus_ultra') ? 'bonus_ultra' : bells[step];
  const quick = interval < 0.25 && !finale;
  const volume = bellGain * (quick ? 0.73 : 1);
  const note = bank.has(name) ? sound(name, volume, 1, 0, bonusBus) : sound('gem', volume, pitch(degree(step)), 0, bonusBus);
  if (quick) {
    const end = note.start + Math.min(0.145, interval + 0.03);
    note.gain.gain.setValueAtTime(volume, end - 0.04);
    note.gain.gain.linearRampToValueAtTime(0, end);
    note.source.stop(end);
  }
}

export function prizeSound() {
  if (!audible()) return;
  sound('lift', 0.74, 1.16);
  [0, 4, 7, 12, 19].forEach((n, i) => sound('gem', 0.82 - i * 0.054, pitch(n), 0.05 + i * 0.065));
  sound('glass', 0.77, 784 / 659.25, 0.31);
}

// The launcher and pre-filled levels use a shorter arrival cue.
export function arrivalSound(value) {
  if (value < 256 || !audible()) return;
  const rank = Math.min(5, Math.log2(value) - 8);
  sound('lift', 0.64, 1 + 0.075 * rank);
  sound('gem', 0.68, pitch(degree(rank)), 0.064);
  sound('gem', 0.49, pitch(degree(rank) + 7), 0.135);
}

let lastAccent = -1, lastRank = -1;
function milestone(value) {
  const rank = Math.min(6, Math.log2(value) - 8);
  const t = ctx.currentTime;
  // A larger merge always wins over a simultaneous smaller one.
  if (t - lastAccent < 0.23 && rank <= lastRank) return;
  const level = t - lastAccent < 0.23 ? 0.72 : 1;
  lastAccent = t;
  lastRank = rank;
  const rise = Math.min(4, rank);
  sound('swell', level, 1.23 - rise * 0.1);
  sound('lift', level * 0.57, 0.93 + 0.08 * rise, 0.089);
  const run = [0, 4, 7, 12, 16, 19, 24];
  const count = 3 + rise;
  const interval = 0.078 - 0.007 * rise;
  for (let i = 0; i < count; i++) {
    sound('gem', level * (0.75 - i * 0.046), pitch(run[i]), 0.065 + interval * i);
  }
  const end = 0.065 + (count - 1) * interval;
  sound('glass', level * 0.61, 392 / 659.25 * pitch(run[count - 1]), end);
  if (rank >= 3) sound('gem', level * 0.58, 1, end + 0.028);
}

const notes = [0, 2, 4, 7, 9, 12, 14, 16];
export function mergeSound(value, combo) {
  if (!audible()) return;
  const t = ctx.currentTime;
  if (value >= 256) {
    milestone(value);
    return;
  }
  if (nextMerge > t + 0.115) return;
  const delay = Math.max(0, nextMerge - t);
  nextMerge = t + delay + 0.056;
  const size = Math.min(9, Math.log2(value));
  const pop = combo % 2 === 0 && bank.has('splat') ? 'splat' : 'jelly';
  sound(pop, pop === 'splat' ? 0.79 : 1.04, 1.13 - 0.041 * size, delay);
  if (value > 1) {
    const note = notes[Math.min(notes.length - 1, combo - 1)];
    sound('glass', 0.53, pitch(note), delay + 0.095);
    if (combo >= 2 && !delay) {
      sound('gem', 0.65, pitch(note), 0.082);
      if (combo >= 3) sound('gem', 0.44, pitch(note + 7), 0.14);
      if (combo >= 5) sound('swell', 0.55, 1.1);
    }
  }
}

// A soft body produces many particle contacts. Pick the strongest new hit.
// Merges have already been marked by touch() and get their own splash.
export function impactSound(pairs) {
  if (!audible() || ctx.currentTime < nextHit) return;
  let speed = 1.25, radius = 0, type;
  for (const { bodyA: a, bodyB: b, collision } of pairs) {
    const first = a.owner, second = b.owner;
    if ((!first && !second) || first === second || first?.gone || second?.gone) continue;
    if (session.mode === Mode.TRAMPOLINE && (a.mat || b.mat) && bank.has('trampoline')) continue;
    const n = collision.normal;
    const va = first ? first.hub.velocity : a.velocity;
    const vb = second ? second.hub.velocity : b.velocity;
    const v = Math.abs((va.x - vb.x) * n.x + (va.y - vb.y) * n.y);
    if (v <= speed) continue;
    speed = v;
    type = first && second ? 'slap' : 'wall';
    radius = first && second ? (first.r + second.r) / 2 : (first || second).r;
  }
  if (!type) return;
  nextHit = ctx.currentTime + 0.065;
  const pitch = Math.max(0.76, 1.19 - radius * 0.006) + Math.min(speed, 12) * 0.009;
  const volume = Math.min(1.12, 0.25 + 0.088 * speed);
  if (speed >= 6 && bank.has('impact')) sound('impact', volume * 0.72, pitch);
  else if (type === 'slap' && speed >= 3 && bank.has('splat')) sound('splat', volume * 0.81, pitch);
  else sound(type, volume, pitch);
}

const loops = {
  [Mode.FAN]: ['fan', 0.106],
  [Mode.WIND]: ['wind', 0.12],
  [Mode.CROSS]: ['rotor', 0.092],
};
let ambience, loading, nextBounce = 0;

export function applyVolume() {
  if (effects) effects.gain.setTargetAtTime(options.effects / 100, ctx.currentTime, .02);
  musicScene();
}
export function soundScene() {
  musicScene();
  syncAmbience();
}

function activeLoop() {
  if (!audible() || screen.page || session.paused || session.dead || session.finishing) return;
  return loops[session.mode];
}

// Only decode the current level's loop. Recheck after the asynchronous fetch
// so a quick level change or a pause cannot start an obsolete sound.
export async function syncAmbience() {
  const loop = activeLoop();
  if (ambience && ambience.loop !== loop) {
    const t = ctx.currentTime;
    ambience.gain.gain.cancelScheduledValues(t);
    ambience.gain.gain.setTargetAtTime(0, t, 0.018);
    ambience.source.stop(t + 0.11);
    ambience = null;
  }
  if (!loop || ambience || loading === loop) return;
  const [name, volume] = loop;
  if (!bank.has(name)) {
    loading = loop;
    await loadEffect(name);
    if (loading === loop) loading = null;
    if (activeLoop() !== loop || ambience || !bank.has(name)) return;
  }
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = bank.get(name);
  source.loop = true;
  gain.gain.value = 0;
  source.connect(gain).connect(effects);
  source.start();
  gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.19);
  ambience = { loop, source, gain };
  if (name === 'fan' && session.gust) fanSound();
}

export function fanSound() {
  if (ambience?.loop !== loops[Mode.FAN] || session.mode !== Mode.FAN) return;
  const { gain, source, loop } = ambience;
  const t = ctx.currentTime;
  const end = t + session.gust / FPS;
  source.playbackRate.setTargetAtTime(1.67, t, 0.09);
  source.playbackRate.setTargetAtTime(1, end, 0.16);
  gain.gain.setTargetAtTime(0.225, t, 0.07);
  gain.gain.setTargetAtTime(loop[1], end, 0.15);
}

export function bounceSound(speed, pulse = false) {
  if (!audible() || !bank.has('trampoline') || (!pulse && ctx.currentTime < nextBounce)) return;
  nextBounce = ctx.currentTime + 0.115;
  const strength = Math.min(1, speed / 16);
  sound('trampoline', 0.16 + strength * 0.28, pulse ? 0.83 : 1.16 - strength * 0.19);
}

export function bindSound() {
  const toggle = $('mu');
  const update = () => {
    soundScene();
    toggle.setAttribute('aria-pressed', String(!player.muted));
    if (master) master.gain.setTargetAtTime(player.muted || document.hidden ? 0 : 0.8, ctx.currentTime, 0.006);
  };
  update();
  toggle.onclick = () => {
    player.muted = !player.muted;
    saveValue('jmute', +player.muted);
    if (player.muted) release();
    else unlock();
    update();
    tap();
  };
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || button === toggle || button.disabled) return;
    unlock();
    tap();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
    update();
  });
}
