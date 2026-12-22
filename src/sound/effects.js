import { musicScene, startMusic } from './music.js';
import { player, saveValue } from '../core/storage.js';
import { $ } from '../core/viewport.js';

let ctx, master, rubber, nextHit = 0, nextMerge = 0;
const bank = new Map();
const tau = Math.PI * 2;

function unlock() {
  if (player.muted || document.hidden) return;
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      ctx = new Audio({ latencyHint: 'interactive' });
      master = ctx.createGain();
      master.gain.value = 0.8;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 4;
      limiter.ratio.value = 10;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.09;
      master.connect(limiter).connect(ctx.destination);
    } catch {
      ctx = null;
      return;
    }
  }
  startMusic(ctx, master);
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
    pulse: 0.37, lift: 0.33, gem: 0.47,
    tap: 0.085, wall: 0.225, slap: 0.275, launch: 0.29, jelly: 0.26, glass: 0.65,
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
  // A short broadband smack followed by a scatter of tiny rising bubbles.
  // Vary their size, pitch and spacing independently of the tonal body.
  function splash(offset, strength, seed, count) {
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let low = 0, high = 0;
    const start = Math.round(offset * rate);
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate;
      const x = random() * 2 - 1;
      low += Math.min(1, 2000 / rate) * (x - low);
      high += Math.min(1, 31500 / rate) * (x - high);
      const spray = Math.exp(-t / 0.022) + 0.43 * Math.exp(-(((t - 0.046) / 0.021) ** 2));
      data[i] += strength * 0.33 * (high - low) * spray * (1 - Math.exp(-t / 0.001));
    }
    for (let i = 0; i < count; i++) {
      const pitch = 305 + random() * 1020;
      const delay = 0.008 + i * 0.013 + random() * 0.009;
      voice(offset + delay, pitch, pitch * (1.45 + random()), 0.006 + 0.011 * random(),
        strength * 0.16 * (1 - i / count * 0.6), 0.009 + random() * 0.013, 0.0015, 0.22);
    }
  }
  switch (name) {
    case 'pulse':
      // Pitched thump with enough upper harmonics for phone speakers.
      voice(0, 360, 98, 0.023, 0.41, 0.085, 0.002, 0.43);
      voice(0.018, 214, 196, 0.032, 0.13, 0.08);
      splash(0.004, 0.76, 254, 11);
      break;
    case 'lift':
      voice(0, 148, 782, 0.085, 0.27, 0.086, 0.013, 0.27);
      voice(0.026, 246, 1174, 0.072, 0.14, 0.074, 0.012);
      splash(0.031, 0.44, 871, 14);
      break;
    case 'gem':
      voice(0, 423, 392, 0.006, 0.26, 0.094, 0.002, 0.28);
      voice(0.003, 784, 784, 0.01, 0.087, 0.115);
      voice(0.004, 1572, 1572, 0.01, 0.056, 0.052);
      voice(0.016, 1174, 1174, 0.01, 0.039, 0.077);
      break;
    case 'tap':
      voice(0, 980, 530, 0.009, 0.14, 0.015, 0.0015);
      voice(0, 420, 265, 0.007, 0.1, 0.013, 0.001);
      break;
    case 'wall':
      voice(0, 680, 148, 0.012, 0.46, 0.044, 0.0015, 0.31);
      voice(0.009, 164, 490, 0.022, 0.22, 0.036);
      voice(0.048, 275, 158, 0.017, 0.14, 0.028);
      splash(0, 1.15, 152, 8);
      break;
    case 'slap':
      voice(0, 480, 128, 0.018, 0.44, 0.056, 0.002, 0.27);
      voice(0.013, 135, 372, 0.021, 0.31, 0.042);
      voice(0.058, 240, 675, 0.024, 0.17, 0.031);
      splash(0.003, 1.24, 42, 10);
      break;
    case 'launch':
      voice(0, 635, 122, 0.027, 0.36, 0.058);
      voice(0.028, 123, 435, 0.023, 0.23, 0.042);
      voice(0.065, 410, 880, 0.016, 0.14, 0.026);
      voice(0.103, 330, 568, 0.013, 0.1, 0.026);
      splash(0.012, 0.92, 97, 10);
      break;
    case 'jelly':
      voice(0, 470, 126, 0.016, 0.39, 0.047, 0.002, 0.26);
      voice(0.019, 134, 550, 0.034, 0.37, 0.055);
      voice(0.075, 320, 722, 0.017, 0.12, 0.034);
      splash(0, 0.95, 903, 9);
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

function sound(name, volume = 1, rate = 1, delay = 0) {
  if (!audible()) return;
  if (!bank.has(name)) bank.set(name, makeSample(name));
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = bank.get(name);
  source.playbackRate.value = rate;
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  source.start(ctx.currentTime + delay);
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
    tone.connect(gain).connect(master);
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
  sound('launch', 0.82 + power * 0.24, 0.93 + 0.22 * power);
}

const scale = [0, 2, 4, 7, 9];
const pitch = semitones => 2 ** (semitones / 12);
const degree = i => scale[i % 5] + 12 * Math.floor(i / 5);

// Fit the entire run inside the 0.8 s between successive bonus pops.
export function bonusSound(index) {
  if (!audible()) return;
  const step = Math.max(0, index - 1);
  const root = degree(step < 8 ? step : 5 + (step - 5) % 4);
  const power = Math.min(1, step / 6);
  sound('jelly', 0.9, 0.88 + 0.37 * power);
  sound('gem', 1, pitch(root), 0.032);
  if (index >= 2) sound('gem', 0.62, pitch(root + 7), 0.134 - power * 0.042);
  if (index >= 4) sound('gem', 0.47, pitch(root + 12), 0.194 - power * 0.043);
  if (index >= 6) sound('pulse', 0.61, 1 + power * 0.3);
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
  sound('pulse', level, 1.23 - rise * 0.1);
  sound('lift', level * 0.83, 0.93 + 0.08 * rise, 0.018);
  const run = [0, 4, 7, 12, 16, 19, 24];
  const count = 3 + rise;
  const interval = 0.078 - 0.007 * rise;
  for (let i = 0; i < count; i++) {
    sound('gem', level * (0.75 - i * 0.046), pitch(run[i]), 0.065 + interval * i);
  }
  const end = 0.065 + (count - 1) * interval;
  sound('glass', level * 0.95, 392 / 659.25 * pitch(run[count - 1]), end);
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
  sound('jelly', 1.04, 1.13 - 0.041 * size, delay);
  if (value > 1) {
    const note = notes[Math.min(notes.length - 1, combo - 1)];
    sound('glass', 0.96, pitch(note), delay + 0.047);
    if (combo >= 2 && !delay) {
      sound('gem', 0.65, pitch(note), 0.082);
      if (combo >= 3) sound('gem', 0.44, pitch(note + 7), 0.14);
      if (combo >= 5) sound('pulse', 0.55, 1.1);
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
  sound(type, Math.min(1.12, 0.25 + 0.088 * speed), pitch);
}

export function bindSound() {
  const toggle = $('mu');
  const update = () => {
    musicScene();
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
