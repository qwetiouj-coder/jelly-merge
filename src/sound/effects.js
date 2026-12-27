import { Mode } from '../core/modes.js';
import { FPS, screen, session } from '../core/state.js';
import { duckMusic, musicScene, startMusic } from './music.js';
import { player, saveValue, options } from '../core/storage.js';
import { $ } from '../core/viewport.js';

let ctx, master, effects, blobFilter, rubber;
let nextHit = 0, nextMerge = 0, nextBell = 0, nextTap = 0;
const voices = new Set();
// Includes queued notes. Keep reward cues and the last bonus audible even
// if impact and merge samples from the same physics tick are still playing.
const maxVoices = 12;
const priority = { speech: 5, contact: 0, pop: 1, throw: 2, combo: 2, accent: 3, bell: 4, tap: 4 };
const limits = { speech: 2, contact: 2, pop: 2, throw: 2, combo: 3, accent: 11, bell: 1, tap: 1 };
const trims = { speech: 1, contact: .24, pop: .31, throw: .29, combo: .70, accent: .82, bell: 1, tap: .86 };
const bank = new Map();
const blobSounds = new Set(['wall', 'slap', 'jelly', 'launch']);
const extraSlime = ['impact', 'splat', 'swipe'];

const slimePitch = 2 ** (1 / 12);
const tau = Math.PI * 2;

const bells = Array.from({ length: 5 }, (_, i) => 'combo_step_' + (i + 1));
const inGame = '1_bonus_in_game', endGame = '2_bonus_game_end', victory = '3_level_complete';

const pops = ['pop_1_soft', 'pop_2_crisp', 'pop_3_jelly', 'pop_4_water', 'pop_5_glass', 'pop_6_double'];
const mini = ['mini_bonus_1_ding', 'mini_bonus_2_triple', 'mini_bonus_3_sparkle', 'mini_bonus_4_bubbles'];
let sweepLoading = false;
function prepareSweep() {
  if (!audible() || screen.page || session.mode !== Mode.ENDLESS || sweepLoading) return;
  const missing = [...pops, ...mini].filter(name => !bank.has(name));
  if (!missing.length) return;
  sweepLoading = true;
  Promise.all(missing.map(loadEffect))
    .then(() => { sweepLoading = false; });
}

export function sweepSound(index, finale = false) {
  if (!audible()) return;
  if (index < 1) return; // An empty sweep has no audible start or finish.
  if (!finale && index === 1) {
    clearVoices('combo');
    if (bank.has(inGame)) accent(inGame, .51);
  }
  const number = session.sweep?.number ?? 1;
  const i = (index - 1) % pops.length;
  const name = finale ? mini[(number - 1) % mini.length] : pops[i];
  if (!bank.has(name)) return bonusSound(Math.max(1, index), .8, finale);
  const volume = finale ? .68 : [.58, .69, .48, .6, .69, .65][i];
  sound(name, volume, 1, 0, 'bell');
  duckMusic(finale ? .65 : .26);
}

async function loadEffect(name) {
  try {
    const version = name.startsWith('voice_') ? 'full128' : '48';
    const response = await fetch('assets/sfx/' + name + '.mp3?v=' + version);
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
      cheers.forEach(loadEffect);
      ['slap', 'jelly', 'launch', ...extraSlime, 'trampoline', ...bells, inGame, endGame, victory].forEach(loadEffect);
    } catch {
      ctx = null;
      return;
    }
  }
  startMusic(ctx, master);
  prepareSweep();
  syncAmbience();
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
}

function audible() {
  return options.effects > 0 && enabled();
}

function enabled() {
  return ctx && !player.muted && !document.hidden && ctx.state !== 'closed';
}

// Each voice has its own pitch glide, attack and tail. Generate the
// mono samples once, keeping noise independent of the game's random draws.
function makeSample(name) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * {
    chirp: .26, swell: 0.48, lift: 0.33, gem: 0.47,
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
    case 'chirp':
      voice(0, 340, 940, .04, .27, .058, .006, .16);
      voice(.072, 1150, 660, .028, .14, .045);
      break;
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

function clearVoices(group) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const voice of voices) {
    if (!group || voice.group === group) fade(voice, t);
  }
}

export function silenceGame(keepSpeech = false) {
  release();
  for (const voice of voices) {
    if (voice.group === 'tap' || (keepSpeech && voice.group === 'speech')) continue;
    fade(voice, ctx.currentTime);
  }
  if (!keepSpeech) speechUntil = 0;
  nextHit = nextMerge = nextBounce = nextBell = nextArrival = 0;
  lastAccent = -1;
  duckMusic(0);
}

function sound(name, volume = 1, rate = 1, delay = 0, group = 'combo', startAt = null) {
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
  if (count >= limits[group]) fade(oldest, t);
  if (voices.size >= maxVoices) {
    let victim;
    for (const v of voices) {
      if (!victim || priority[v.group] < priority[victim.group]) victim = v;
    }
    if (priority[victim.group] > priority[group]) return;
    fade(victim, t);
  }
  if (!bank.has(name)) bank.set(name, makeSample(name));
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = bank.get(name);
  const original = blobSounds.has(name);
  source.playbackRate.value = original ? rate * slimePitch : rate;
  const blob = original || extraSlime.includes(name);
  // Reduce the tail of dense collisions without reducing the reward bus.
  const dense = group === 'pop' || group === 'combo' || group === 'contact';
  const scale = dense ? 1 / Math.sqrt(1 + .24 * Math.max(0, voices.size - 2)) : 1;
  gain.gain.value = volume * trims[group] * scale;
  source.connect(gain).connect(blob ? blobFilter : effects);
  const start = startAt ?? (t + delay);
  const end = start + source.buffer.duration / source.playbackRate.value;
  const voice = { source, gain, start, end, group };
  voices.add(voice);
  source.onended = () => voices.delete(voice);
  source.start(start);
  return voice;
}

function accent(name, volume, rate = 1, delay = 0) {
  sound(name, volume, rate, delay, 'accent');
}

let lastChirp = -1;
export function cloudSound() {
  if (!audible() || ctx.currentTime - lastChirp < .22) return;
  lastChirp = ctx.currentTime;
  sound('chirp', .94, 1.28 - ((session.mode - Mode.SLEEPY) % 6) * .086, 0, 'pop');
}

export function tap() {
  if (!audible() || ctx.currentTime < nextTap) return;
  nextTap = ctx.currentTime + .045;
  sound('tap', 1, 1, 0, 'tap');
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
  gain.gain.setTargetAtTime(0.048 + 0.032 * power, t, 0.014);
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
  if (bank.has('swipe')) sound('swipe', 0.21 + power * 0.16, 0.96 + power * 0.12, 0, 'throw');
  sound('launch', 0.82 + power * 0.24, 0.93 + 0.22 * power, 0, 'throw');
}

const scale = [0, 2, 4, 7, 9];
const pitch = semitones => 2 ** (semitones / 12);
const degree = i => scale[i % 5] + 12 * Math.floor(i / 5);

// Coalesce fast-forward ticks into audible strikes. The last one always plays.
export function bonusSound(index, interval = 0.8, finale = false) {
  if (!audible()) return;
  const t = ctx.currentTime;
  if (!finale && t < nextBell && index !== 1) return;
  nextBell = t + .075;
  // Start the full cue once, with the first pop. It has its own tail.
  const ultra = session.finishing;
  if (ultra && index === 1) {
    clearVoices('accent');
    clearVoices('combo');
    clearVoices('contact');
    clearVoices('pop');
    if (bank.has(endGame)) accent(endGame, .78);
  }
  const step = Math.min(bells.length - 1, Math.max(0, index - 1));
  const name = finale && !ultra ? inGame : bells[step];
  const quick = interval < .25 && !finale;
  const volume = ultra ? (quick ? .21 : .32) : finale ? .66 : quick ? .39 : .53;
  const note = bank.has(name)
    ? sound(name, volume, 1, 0, 'bell')
    : sound('gem', volume * 3, pitch(degree(step)), 0, 'bell');
  if (quick && note) {
    // Shorten the tail when the next pop is close.
    const duration = Math.max(.07, Math.min(.145, interval));
    note.end = note.start + duration;
    note.gain.gain.setValueAtTime(note.gain.gain.value, note.end - .032);
    note.gain.gain.linearRampToValueAtTime(0, note.end);
    note.source.stop(note.end);
  }
  duckMusic(ultra ? .7 : finale ? .85 : quick ? .14 : .34);
}

export function prizeSound() {
  if (!audible()) return;
  clearVoices('accent');
  clearVoices('bell');
  clearVoices('combo');
  if (bank.has(victory)) {
    duckMusic(1.4);
    return accent(victory, .83);
  }
  duckMusic(.56);
  accent('lift', 0.74, 1.16);
  [0, 4, 7, 12, 19].forEach((n, i) => accent('gem', 0.82 - i * 0.054, pitch(n), 0.05 + i * 0.065));
  accent('glass', 0.77, 784 / 659.25, 0.31);
}

// The launcher and pre-filled levels use a shorter arrival cue.
let nextArrival = 0;
export function arrivalSound(value) {
  if (value < 256 || !audible() || ctx.currentTime < nextArrival || ctx.currentTime - lastAccent < .42) return;
  nextArrival = ctx.currentTime + .24;
  const rank = Math.min(5, Math.log2(value) - 8);
  accent('lift', 0.64, 1 + 0.075 * rank);
  accent('gem', 0.68, pitch(degree(rank)), 0.064);
  accent('gem', 0.49, pitch(degree(rank) + 7), 0.135);
}

const cheers = ['voice_great', 'voice_perfect', 'voice_awesome', 'voice_legendary', 'voice_wow'];
let lastAccent = -1;
// The simulation and the audio device advance independently. Reserve the
// spoken line through its decoded end, even after its banner disappears.
let speechUntil = 0;
export function speaking() {
  return audible() && ctx.state === 'running' && ctx.currentTime < speechUntil;
}

export function cheer(rank) {
  const name = cheers[rank];
  if (!audible() || !bank.has(name)) return;
  clearVoices('combo');
  lastAccent = ctx.currentTime;
  // One protected pair on the same audio clock. Combo and sweep cleanup
  // must never stop either layer, including the longer chime tail.
  const start = ctx.currentTime + .012;
  const bell = bells[rank === 4 ? 0 : rank + 1];
  const line = sound(name, [1.12, .91, 1.04, 1.1, 1.4][rank], 1, 0, 'speech', start);
  const ring = sound(bank.has(bell) ? bell : 'glass', rank === 4 ? .35 : .43,
    1, 0, 'speech', start);
  const end = Math.max(line?.end ?? start, ring?.end ?? start);
  speechUntil = end + .06;
  duckMusic(end - ctx.currentTime);
}

const notes = [0, 2, 4, 7, 9, 12, 14, 16];
export function mergeSound(value, combo) {
  if (!audible()) return;
  const t = ctx.currentTime;
  if (nextMerge > t + .06 || t - lastAccent < .1) return;
  const delay = Math.max(0, nextMerge - t);
  nextMerge = t + delay + .075;
  if (session.mode >= Mode.SLEEPY && combo > 1) cloudSound();
  const size = Math.min(9, Math.log2(value));
  const pop = combo % 2 === 0 && bank.has('splat') ? 'splat' : 'jelly';
  sound(pop, pop === 'splat' ? 0.79 : 1.04, 1.13 - 0.041 * size, delay, 'pop');
  // The scoring merge runs before clearSmall reserves the sweep.
  if (session.mode === Mode.ENDLESS && (session.sweep || session.score >= session.nextClear)) return;
  if (value > 1 && !speaking() && t - lastAccent > .4) {
    const step = bells[Math.min(combo - 1, bells.length - 1)];
    if (bank.has(step)) {
      clearVoices('combo');
      sound(step, .51, 1, delay, 'combo');
      return;
    }
    const note = notes[Math.min(notes.length - 1, combo - 1)];
    sound('glass', 0.53, pitch(note), delay + 0.095);
    if (combo >= 2 && !delay && combo % 2 === 0) {
      sound('gem', 0.65, pitch(note), 0.082);
      if (combo >= 3) sound('gem', 0.44, pitch(note + 7), 0.14);
      if (combo === 6) sound('swell', 0.55, 1.1);
    }
  }
}

// A soft body produces many particle contacts. Pick the strongest new hit.
// Merges have already been marked by touch() and get their own splash.
export function impactSound(pairs) {
  if (!audible() || ctx.currentTime < nextHit || ctx.currentTime - lastAccent < .12) return;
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
  nextHit = ctx.currentTime + (speed >= 6 ? .095 : .14);
  const pitch = Math.max(0.76, 1.19 - radius * 0.006) + Math.min(speed, 12) * 0.009;
  const volume = Math.min(1.12, 0.25 + 0.088 * speed);
  if (speed >= 6 && bank.has('impact')) sound('impact', volume * 0.72, pitch, 0, 'contact');
  else if (type === 'slap' && speed >= 3 && bank.has('splat')) sound('splat', volume * 0.81, pitch, 0, 'contact');
  else sound(type, volume, pitch, 0, 'contact');
}

const loops = {
  [Mode.FAN]: ['fan', 0.106],
  [Mode.MOON_FAN]: ['fan', 0.093],
  [Mode.WIND]: ['wind', 0.12],
  [Mode.CROSS]: ['rotor', 0.092],
};
let ambience, loading, nextBounce = 0;

export function applyVolume() {
  if (effects) effects.gain.setTargetAtTime(options.effects / 100, ctx.currentTime, .02);
  if (!options.effects) {
    silenceGame();
    clearVoices('tap');
  }
  musicScene();
  prepareSweep();
  syncAmbience();
}
export function soundScene() {
  if (screen.page || session.paused || !enabled()) silenceGame();
  else if (session.dead) silenceGame(true);
  if (!enabled()) clearVoices('tap');
  musicScene();
  prepareSweep();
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
  if (ambience?.loop[0] !== 'fan' || ambience.loop !== loops[session.mode]) return;
  const { gain, source, loop } = ambience;
  const t = ctx.currentTime;
  const end = t + session.gust / FPS;
  source.playbackRate.cancelScheduledValues(t);
  gain.gain.cancelScheduledValues(t);
  source.playbackRate.setTargetAtTime(1.67, t, 0.09);
  source.playbackRate.setTargetAtTime(1, end, 0.16);
  gain.gain.setTargetAtTime(0.225, t, 0.07);
  gain.gain.setTargetAtTime(loop[1], end, 0.15);
}

export function bounceSound(speed, pulse = false) {
  if (!audible() || !bank.has('trampoline') || (!pulse && ctx.currentTime < nextBounce)) return;
  nextBounce = ctx.currentTime + 0.115;
  const strength = Math.min(1, speed / 16);
  sound('trampoline', 0.42 + strength * 0.67, pulse ? 0.83 : 1.16 - strength * 0.19, 0, 'contact');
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
