import { fanLevel } from '../core/rules.js';
import { clamp, screen, session, time } from '../core/state.js';
import { player, saveValue } from '../core/storage.js';
import { $ } from '../core/viewport.js';
import { JellyAudio } from './synth.js';

const bank = {
  stretch_1: [0.5, 'assets/audio/stretch_1.wav'],
  stretch_2: [0.5, 'assets/audio/stretch_2.wav'],
  stretch_3: [0.5, 'assets/audio/stretch_3.wav'],
  stretch_4: [0.5, 'assets/audio/stretch_4.wav'],
  stretch_loop: [0.35, 'assets/audio/stretch_loop.wav'],
  release_soft: [0.8, 'assets/audio/release_soft.wav'],
  release_mid: [0.8, 'assets/audio/release_mid.wav'],
  release_hard: [0.8, 'assets/audio/release_hard.wav'],
  spawn: [0.5, 'assets/audio/spawn.wav'],
  land_s1: [0.7, 'assets/audio/land_s1.wav'],
  land_s2: [0.7, 'assets/audio/land_s2.wav'],
  land_m1: [0.7, 'assets/audio/land_m1.wav'],
  land_m2: [0.7, 'assets/audio/land_m2.wav'],
  land_l1: [0.7, 'assets/audio/land_l1.wav'],
  land_l2: [0.7, 'assets/audio/land_l2.wav'],
  smack_1: [0.6, 'assets/audio/smack_1.wav'],
  smack_2: [0.6, 'assets/audio/smack_2.wav'],
  smack_3: [0.6, 'assets/audio/smack_3.wav'],
  smack_4: [0.6, 'assets/audio/smack_4.wav'],
  smack_5: [0.6, 'assets/audio/smack_5.wav'],
  smack_6: [0.6, 'assets/audio/smack_6.wav'],
  slurp_1: [0.5, 'assets/audio/slurp_1.wav'],
  slurp_2: [0.5, 'assets/audio/slurp_2.wav'],
  squish_1: [0.5, 'assets/audio/squish_1.wav'],
  squish_2: [0.5, 'assets/audio/squish_2.wav'],
  squish_3: [0.5, 'assets/audio/squish_3.wav'],
  squish_4: [0.5, 'assets/audio/squish_4.wav'],
  bubble_pop_1: [0.4, 'assets/audio/bubble_pop_1.wav'],
  bubble_pop_2: [0.4, 'assets/audio/bubble_pop_2.wav'],
  bubble_pop_3: [0.4, 'assets/audio/bubble_pop_3.wav'],
  wobble_1: [0.45, 'assets/audio/wobble_1.wav'],
  wobble_2: [0.45, 'assets/audio/wobble_2.wav'],
  merge_1: [0.8, 'assets/audio/merge_1.wav'],
  merge_2: [0.8, 'assets/audio/merge_2.wav'],
  merge_3: [0.8, 'assets/audio/merge_3.wav'],
  merge_4: [0.8, 'assets/audio/merge_4.wav'],
  merge_5: [0.8, 'assets/audio/merge_5.wav'],
  merge_6: [0.8, 'assets/audio/merge_6.wav'],
  merge_7: [0.8, 'assets/audio/merge_7.wav'],
  merge_8: [0.8, 'assets/audio/merge_8.wav'],
  merge_9: [0.8, 'assets/audio/merge_9.wav'],
  combo_2: [0.6, 'assets/audio/combo_2.wav'],
  combo_3: [0.6, 'assets/audio/combo_3.wav'],
  combo_4: [0.6, 'assets/audio/combo_4.wav'],
  combo_5: [0.6, 'assets/audio/combo_5.wav'],
  new_best: [0.7, 'assets/audio/new_best.wav'],
  game_over: [0.8, 'assets/audio/game_over.wav'],
  danger: [0.35, 'assets/audio/danger.wav'],
  ui_click: [0.5, 'assets/audio/ui_click.wav'],
  ui_pause: [0.5, 'assets/audio/ui_pause.wav'],
  ui_resume: [0.5, 'assets/audio/ui_resume.wav'],
  mute_on: [0.5, 'assets/audio/mute_on.wav'],
  mute_off: [0.5, 'assets/audio/mute_off.wav'],
  ui_restart: [0.6, 'assets/audio/ui_restart.wav'],
  bg: [0.25, 'assets/audio/bg.mp3'],
};

let music,
  pull,
  variant = 0,
  lastL = -1,
  AC = null,
  mix;
const buffers = {};
function audioInit() {
  if (AC) {
    if (AC.state === 'suspended') AC.resume().catch(() => {});
    return;
  }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  JellyAudio.init(AC);
  mix = AC.createGain();
  mix.gain.value = player.muted ? 0 : 0.8;
  mix.connect(AC.createDynamicsCompressor()).connect(AC.destination);
  // Decode on demand. Share concurrent loads and retry after network failures.

  fxSound('bg', 1, true);
  soundScene();
}
function fxSound(key, vol = 1, loop = false, rate = 1) {
  if (AC && session.mode && !player.muted && key.startsWith('release_'))
    JellyAudio.drop(key === 'release_hard' ? 1 : key === 'release_mid' ? 0.5 : 0);
  if (!AC || !bank[key] || (player.muted && key !== 'bg')) return;
  const src = AC.createBufferSource(),
    g = AC.createGain();
  src.loop = loop;
  src.playbackRate.value = rate;
  g.gain.value = vol * bank[key][0];
  src.connect(g).connect(mix);
  if (key === 'bg') music = g;
  buffers[key] ??= fetch(bank[key][1])
    .then((r) => {
      if (!r.ok) throw Error(r.statusText);
      return r.arrayBuffer();
    })
    .then((raw) => AC.decodeAudioData(raw))
    .catch(() => {
      delete buffers[key];
      return null;
    });
  const started = AC.currentTime;
  buffers[key].then((b) => {
    if (!b || src.cancelled || (!loop && (document.hidden || AC.currentTime - started > 0.6))) return;
    src.buffer = b;
    src.start();
  });
  return src;
}
function stopPull() {
  if (pull) {
    pull.cancelled = true;
    if (pull.buffer) pull.stop();
    pull = null;
  }
}
function layer(name, count) {
  fxSound(name + '_' + (1 + Math.floor(Math.random() * count)), 0.33, false, 0.95 + Math.random() * 0.1);
}
function sfxMerge(v, c) {
  if (session.mode) {
    if (AC && !player.muted) JellyAudio.chime(v, c);
    return;
  }
  fxSound('merge_' + Math.min(9, Math.log2(v) + c - 1), 0.85);
  if (c > 1) fxSound('combo_' + Math.min(5, c), 0.55);
  else if (v >= 128) layer('slurp', 2);
  else if (v <= 8) layer('bubble_pop', 3);
}
function sfxOver() {
  fxSound(session.recorded ? 'new_best' : 'game_over');
}
function landSfx(p) {
  const a = p.bodyA,
    b = p.bodyB,
    j = a.owner || b.owner;
  if (!j || j.gone || time.now - lastL < 0.09) return;
  const n = p.collision.normal,
    sp = Math.abs((a.velocity.x - b.velocity.x) * n.x + (a.velocity.y - b.velocity.y) * n.y);
  if (sp < 1.6) return;
  lastL = time.now;
  fxSound(
    'land_' + (j.r < 30 ? 's' : j.r < 48 ? 'm' : 'l') + (1 + (variant++ % 2)),
    clamp(sp * 0.09, 0.2, 0.9),
  );
  if (sp > 11) layer('wobble', 2);
}
const mu = $('mu');
function soundState() {
  mu.classList.toggle('off', player.muted);
  mu.setAttribute('aria-pressed', String(!player.muted));
}
soundState();
mu.onclick = () => {
  audioInit();
  if (!player.muted) fxSound('mute_on');
  player.muted = !player.muted;
  soundState();
  soundScene();
  if (mix) {
    mix.gain.cancelScheduledValues(AC.currentTime);
    mix.gain.setTargetAtTime(player.muted ? 0 : 0.8, AC.currentTime + (player.muted ? 0.06 : 0), 0.015);
  }
  if (!player.muted) fxSound('mute_off');
  saveValue('jmute', +player.muted);
};

function soundScene() {
  if (!AC) return;
  const active = !screen.page && !session.paused && !session.dead && !document.hidden;
  const menu = !!screen.page && !document.hidden;
  if (music) music.gain.setTargetAtTime(menu ? 0.25 : 0, AC.currentTime, 0.08);
  JellyAudio.setVolume('master', player.muted || document.hidden ? 0 : 0.68);
  if (active && !player.muted) JellyAudio.musicStart();
  else JellyAudio.musicStop();
  if (active && fanLevel() && !player.muted) {
    JellyAudio.fanStart();
    JellyAudio.fanSpeed(session.gust ? 1 : 0.1);
  } else JellyAudio.fanStop();
}
document.addEventListener('visibilitychange', soundScene);
document.addEventListener(
  'pointerdown',
  () => {
    audioInit();
    soundScene();
  },
  { once: true, capture: true },
);

function updatePull(power) {
  if (power > 0.05) {
    if (!pull) pull = fxSound('stretch_loop', 0.6, true);
    if (pull) pull.playbackRate.setTargetAtTime(0.8 + 0.7 * power, AC.currentTime, 0.03);
  } else stopPull();
}

export { AC, audioInit, fxSound, landSfx, layer, sfxMerge, sfxOver, soundScene, stopPull, updatePull };
