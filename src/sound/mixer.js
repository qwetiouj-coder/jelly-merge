import { screen } from '../core/state.js';
import { player, options } from '../core/storage.js';
import { makeSample } from './samples.js';

// The first user gesture creates a single graph shared by effects and ambience.
export let ctx, master, effects;
let blobFilter;
const voices = new Set();
// Includes queued notes. Keep reward cues and the last bonus audible even
// if impact and merge samples from the same physics tick are still playing.
const maxVoices = 12;
const groups = {
  speech:  { priority: 5, limit: 2, trim: 1 },
  contact: { priority: 0, limit: 2, trim: .24 },
  pop:     { priority: 1, limit: 2, trim: .31 },
  throw:   { priority: 2, limit: 2, trim: .29 },
  combo:   { priority: 2, limit: 3, trim: .70 },
  accent:  { priority: 3, limit: 11, trim: .82 },
  bell:    { priority: 4, limit: 1, trim: 1 },
  tap:     { priority: 4, limit: 1, trim: .86 },
};
export const bank = new Map();
const blobSounds = new Set(['wall', 'slap', 'jelly', 'launch']);
export const extraSlime = ['impact', 'splat', 'swipe'];

const slimePitch = 2 ** (1 / 12);

// Bound simultaneous network reads and AudioContext decodes on mobile.
const queue = [], pending = new Map();
let active = 0;
function pump() {
  while (active < 3 && queue.length) {
    const {name,resolve} = queue.shift();
    active++;
    decodeEffect(name).finally(() => {
      active--;
      pending.delete(name);
      resolve();
      pump();
    });
  }
}
export function loadEffect(name) {
  if (!pending.has(name)) {
    pending.set(name,new Promise(resolve => queue.push({name,resolve})));
    pump();
  }
  return pending.get(name);
}
export function effectsReady() { return Promise.all([...pending.values()]); }

async function decodeEffect(name) {
  try {
    const version = name.startsWith('voice_') ? 'full128' : '48';
    const response = await fetch('assets/sfx/' + name + '.mp3?v=' + version);
    if (response.ok) bank.set(name, await ctx.decodeAudioData(await response.arrayBuffer()));
  } catch {
    // Synthesized sounds remain available while offline.
  }
}

export function openMixer() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return false;
  try {
    ctx = new Audio({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.8;
    effects = ctx.createGain();
    effects.gain.value = options.effects / 100;
    effects.connect(master);
    // Unity through -6 dBFS, soft shoulder up to -3 dBFS. No automatic
    // makeup gain: quiet effects stay quiet even after loud rewards.
    const ceiling = ctx.createWaveShaper();
    const headroom = 10 ** (-3 / 20) - .5;
    ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 2048 - 1;
      if (Math.abs(x) <= .5) return x;
      return Math.sign(x) * (.5 + headroom * Math.tanh((Math.abs(x) - .5) / headroom));
    });
    master.connect(ceiling).connect(ctx.destination);
    blobFilter = ctx.createBiquadFilter();
    blobFilter.type = 'highshelf';
    blobFilter.frequency.value = 2400;
    blobFilter.gain.value = -8;
    blobFilter.connect(effects);
    return true;
  } catch {
    ctx?.close?.();
    master = effects = blobFilter = ctx = null;
    return false;
  }
}

export function audible() {
  return options.effects > 0 && enabled();
}

export function enabled() {
  return ctx && !screen.platformPaused && !player.muted && !document.hidden && ctx.state !== 'closed';
}

// Cancel queued notes as well as audible ones. A short fade avoids clicks.
function fade(voice, t) {
  voices.delete(voice);
  const end = t + .012;
  if (voice.end <= end) return;
  const param = voice.gain.gain;
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
  else {
    const current = param.value;
    param.cancelScheduledValues(t);
    param.setValueAtTime(current, t);
  }
  param.linearRampToValueAtTime(0, end);
  voice.source.stop(voice.start > t ? t : end);
}

export function clearVoices(group) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const voice of voices) {
    if (!group || voice.group === group) fade(voice, t);
  }
}

export function clearGameVoices(keepSpeech) {
  for (const voice of voices) {
    if (voice.group === 'tap' || (keepSpeech && voice.group === 'speech')) continue;
    fade(voice, ctx.currentTime);
  }
}

export function sound(name, volume = 1, rate = 1, delay = 0, group = 'combo', startAt = null) {
  if (!audible()) return;
  const t = ctx.currentTime;
  let oldest, count = 0;
  for (const v of voices) {
    if (v.end <= t) voices.delete(v);
    else if (v.group === group) {
      oldest ??= v;
      count++;
    }
  }
  if (count >= groups[group].limit) fade(oldest, t);
  if (voices.size >= maxVoices) {
    let victim;
    for (const v of voices) {
      if (!victim || groups[v.group].priority < groups[victim.group].priority) victim = v;
    }
    if (groups[victim.group].priority > groups[group].priority) return;
    fade(victim, t);
  }
  if (!bank.has(name)) bank.set(name, makeSample(ctx, name));
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = bank.get(name);
  const original = blobSounds.has(name);
  source.playbackRate.value = original ? rate * slimePitch : rate;
  const blob = original || extraSlime.includes(name);
  // Reduce the tail of dense collisions without reducing the reward bus.
  const dense = group === 'pop' || group === 'combo' || group === 'contact';
  const scale = dense ? 1 / Math.sqrt(1 + .24 * Math.max(0, voices.size - 2)) : 1;
  gain.gain.value = volume * groups[group].trim * scale;
  source.connect(gain).connect(blob ? blobFilter : effects);
  const start = startAt ?? (t + delay);
  const end = start + source.buffer.duration / source.playbackRate.value;
  const voice = { source, gain, start, end, group };
  voices.add(voice);
  source.onended = () => voices.delete(voice);
  source.start(start);
  return voice;
}
