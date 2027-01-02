import { Mode } from '../core/modes.js';
import { screen, session } from '../core/state.js';
import { duckMusic, musicScene, startMusic } from './music.js';
import { player, saveValue, options } from '../core/storage.js';
import { $ } from '../core/viewport.js';

import {
  audible, enabled, bank, loadEffect, extraSlime, ctx, master, effects,
  openMixer, clearVoices, clearGameVoices, sound,
} from './mixer.js';
import { syncAmbience } from './ambience.js';
export { fanSound, syncAmbience } from './ambience.js';

let rubber, nextBounce = 0;
let nextHit = 0, nextMerge = 0, nextBell = 0, nextTap = 0;

const bells = Array.from({ length: 5 }, (_, i) => 'combo_step_' + (i + 1));
const inGame = '1_bonus_in_game', endGame = '2_bonus_game_end', victory = '3_level_complete';

const pops = ['pop_1_soft', 'pop_2_crisp', 'pop_3_jelly', 'pop_4_water', 'pop_5_glass', 'pop_6_double'];
const mini = ['mini_bonus_1_ding', 'mini_bonus_2_triple', 'mini_bonus_3_sparkle', 'mini_bonus_4_bubbles'];
let sweepLoading = false;
let prepared = false;
function prepareGameAudio() {
  if (!audible() || screen.page) return;
  if (!prepared) {
    prepared = true;
    ['launch','jelly','slap',...extraSlime,...bells,...cheers,inGame,endGame,victory,'trampoline'].forEach(loadEffect);
  }
  prepareSweep();
}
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

function unlock() {
  if (screen.platformPaused || player.muted || document.hidden) return;
  if (!ctx && !openMixer()) return;
  startMusic(ctx, master);
  prepareGameAudio();
  syncAmbience();
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
}

export function silenceGame(keepSpeech = false) {
  release();
  clearGameVoices(keepSpeech);
  if (!keepSpeech) speechUntil = 0;
  nextHit = nextMerge = nextBounce = nextBell = nextArrival = 0;
  lastAccent = -1;
  if (!keepSpeech || !speaking()) duckMusic(0);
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
  if (session.mode === Mode.ENDLESS && (session.sweep || session.score - session.sweepPoints >= session.nextClear)) return;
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

export function applyVolume() {
  if (effects) effects.gain.setTargetAtTime(options.effects / 100, ctx.currentTime, .02);
  if (!options.effects) {
    silenceGame();
    clearVoices('tap');
  }
  musicScene();
  prepareGameAudio();
  syncAmbience();
}
export function soundScene() {
  if (screen.page || session.paused || !enabled()) silenceGame();
  else if (session.dead) silenceGame(true);
  if (!enabled()) clearVoices('tap');
  musicScene();
  prepareGameAudio();
  syncAmbience();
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
    if (!button || button.id==='petActor' || button === toggle || button.disabled) return;
    unlock();
    tap();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release();
    update();
  });
}

// Short voiced squeaks, rounded chirps and mouth pops. Use the same effects
// bus as the board, but keep the pet independent of the slingshot oscillator.
const petCues = {
  hello:[[0,430,810,620,.19],[.19,480,940,790,.22]],
  tap:[[0,510,920,650,.16]],
  drag:[[0,285,510,730,.26]],
  pinch:[[0,655,390,540,.21]],
  release:[[0,620,890,550,.14],[.13,480,700,390,.15]],
  eat:[[0,320,530,155,.1],[.19,390,610,175,.12],[.43,350,480,410,.25],[.64,430,680,550,.2]],
  water:[[0,350,740,700,.09],[.09,425,910,845,.09],[.17,590,1150,995,.1]],
  pick:[[0,430,880,770,.11],[.1,670,1080,970,.13]]
};
let lastPet=-1;
export function petSound(cue) {
  if (!audible() || ctx.state!=='running') return;
  const now=ctx.currentTime;
  if (now-lastPet<.09 && cue!=='eat') return;
  lastPet=now;
  const pitch=.94+Math.random()*.12;
  for (const [delay,from,peak,to,len] of petCues[cue]) {
    const t=now+delay;
    for (const harmonic of [1,2]) {
      const voice=ctx.createOscillator(), gain=ctx.createGain();
      const f=voice.frequency, scale=pitch*harmonic;
      f.setValueAtTime(from*scale,t);
      f.exponentialRampToValueAtTime(peak*scale,t+len*.45);
      f.exponentialRampToValueAtTime(to*scale,t+len);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(harmonic===1 ? .092 : .016,t+.016);
      gain.gain.exponentialRampToValueAtTime(.0001,t+len);
      voice.connect(gain).connect(effects);
      voice.start(t);
      voice.stop(t+len);
    }
  }
}
