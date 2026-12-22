import { player, saveValue } from '../core/storage.js';
import { $ } from '../core/viewport.js';

let ctx, master, rubber, nextWall = 0, nextMerge = 0;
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
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      return;
    }
  }
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
}

function audible() {
  return ctx && !player.muted && !document.hidden && ctx.state !== 'closed';
}

// Each voice has its own pitch glide, attack and tail. Generate the five
// mono samples once, keeping noise independent of the game's random draws.
function makeSample(name) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * {
    tap: 0.085, wall: 0.18, launch: 0.29, jelly: 0.26, glass: 0.65,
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
  switch (name) {
    case 'tap':
      voice(0, 980, 530, 0.009, 0.14, 0.015, 0.0015);
      voice(0, 420, 265, 0.007, 0.1, 0.013, 0.001);
      break;
    case 'wall':
      voice(0, 355, 117, 0.016, 0.31, 0.039);
      voice(0.012, 180, 328, 0.026, 0.085, 0.024);
      break;
    case 'launch': {
      voice(0, 610, 116, 0.027, 0.28, 0.058);
      voice(0.028, 123, 435, 0.023, 0.19, 0.042);
      voice(0.065, 410, 880, 0.016, 0.106, 0.026);
      voice(0.103, 330, 568, 0.013, 0.095, 0.026);
      let noise = 0, seed = 97;
      for (let i = 0; i < data.length; i++) {
        const t = i / rate;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        noise += 0.32 * (seed / 2147483648 - 1 - noise);
        data[i] += 0.105 * noise * Math.exp(-(((t - 0.039) / 0.031) ** 2));
      }
      break;
    }
    case 'jelly':
      voice(0, 380, 126, 0.019, 0.23, 0.041);
      voice(0.019, 134, 550, 0.034, 0.29, 0.055);
      voice(0.075, 320, 722, 0.017, 0.087, 0.034);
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
  sound('jelly', 0.87, 1.13 - 0.041 * size, delay);
  if (value > 1) {
    const note = notes[Math.min(notes.length - 1, combo - 1)];
    sound('glass', 0.85, 2 ** (note / 12), delay + 0.047);
  }
}

// A single jelly can make a dozen contacts in one step. Use only the
// strongest normal impact against solid geometry, never a pile at rest.
export function wallSound(pairs) {
  if (!audible() || ctx.currentTime < nextWall) return;
  let speed = 1.55, blob;
  for (const { bodyA: a, bodyB: b, collision } of pairs) {
    const j = a.owner || b.owner;
    if (!j || j.gone || a.owner && b.owner || !(a.isStatic || b.isStatic)) continue;
    const n = collision.normal;
    const v = Math.abs((a.velocity.x - b.velocity.x) * n.x + (a.velocity.y - b.velocity.y) * n.y);
    if (v > speed) {
      speed = v;
      blob = j;
    }
  }
  if (!blob) return;
  nextWall = ctx.currentTime + 0.086;
  sound('wall', Math.min(0.83, speed * 0.066), Math.max(0.67, 1.34 - blob.r * 0.009));
}

export function bindSound() {
  const toggle = $('mu');
  const update = () => {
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
