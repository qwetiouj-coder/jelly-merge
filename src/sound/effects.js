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

const notes = [0, 2, 4, 7, 9, 12, 14, 16];
export function mergeSound(value, combo) {
  if (!audible()) return;
  const t = ctx.currentTime;
  if (nextMerge > t + 0.115) return;
  const delay = Math.max(0, nextMerge - t);
  nextMerge = t + delay + 0.056;
  const size = Math.min(9, Math.log2(value));
  sound('jelly', 1.04, 1.13 - 0.041 * size, delay);
  if (value > 1) {
    const note = notes[Math.min(notes.length - 1, combo - 1)];
    sound('glass', 0.96, 2 ** (note / 12), delay + 0.047);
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
