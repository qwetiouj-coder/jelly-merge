import { locationFor, galaxy, kingdom, winter } from '../core/cloud.js';
import { forestTheme, screen, session } from '../core/state.js';
import { player, options } from '../core/storage.js';

// One streaming player keeps mobile autoplay permissions across scenes.
// Separate gain stages keep rewards independent of the player's slider.
let track, level, duck, context, scene, target = 0;

// Measure the existing stream before the volume slider and reward ducking.
// A slow per-track estimate ignores silence and retains the dynamics of a cue.
const levels = new Map();
let meter, samples, trim;
function balanceMusic() {
  if (!meter || !scene || track.paused || document.hidden || !target || track.currentTime < .25) return;
  meter.getFloatTimeDomainData(samples);
  let energy = 0;
  for (const x of samples) energy += x * x;
  energy /= samples.length;
  if (energy < .0004) return;
  const entry = levels.get(scene) || { power: 0, count: 0, gain: 1 };
  entry.count++;
  entry.power += (energy - entry.power) / Math.min(60, entry.count);
  if (entry.count >= 8) {
    const next = Math.max(.55, Math.min(1.35, .145 / Math.sqrt(entry.power)));
    if (Math.abs(entry.gain - next) > .02) {
      entry.gain = next;
      trim.gain.setTargetAtTime(next, context.currentTime, 1.5);
    }
  }
  levels.set(scene, entry);
}

export function startMusic(ctx, master) {
  if (!track && typeof Audio !== 'undefined') {
    try {
      context = ctx;
      const audio = new Audio();
      audio.loop = true;
      level = ctx.createGain();
      level.gain.value = 0;
      duck = ctx.createGain();
      trim = ctx.createGain();
      const stream = ctx.createMediaElementSource(audio);
      stream.connect(trim).connect(level).connect(duck).connect(master);
      if (ctx.createAnalyser) {
        meter = ctx.createAnalyser();
        meter.fftSize = 2048;
        samples = new Float32Array(meter.fftSize);
        stream.connect(meter);
        audio.addEventListener('timeupdate', balanceMusic);
      }
      track = audio;
    } catch {
      return;
    }
  }
  musicScene();
}

// A short sweep cue must not release the music under a longer spoken line.
let duckUntil = 0;
export function duckMusic(seconds) {
  if (!track) return;
  const t = context.currentTime;
  if (seconds > 0 && t + seconds <= duckUntil) return;
  duckUntil = t + seconds;
  const gain = duck.gain;
  gain.cancelScheduledValues(t);
  if (seconds > 0) gain.setTargetAtTime(.57, t, .026);
  gain.setTargetAtTime(1, duckUntil, seconds ? .16 : .04);
}

export function musicScene() {
  if (!track) return;
  const t = context.currentTime;
  if (screen.platformPaused || document.hidden || player.muted || !options.music || (!screen.page && session.paused)) {
    track.pause();
    level.gain.cancelScheduledValues(t);
    level.gain.setValueAtTime(0, t);
    target = 0;
    return;
  }
  const region = locationFor(session.mode);
  const name = screen.page ? 'Menu' : region === winter ? 'christmas_relax_loop' : region === kingdom ? 'cloud_kingdom_loop'
    : region === galaxy ? 'space_theme_loop' : forestTheme() ? 'Jungle' : 'Ocean';
  if (scene !== name) {
    scene = name;
    trim.gain.cancelScheduledValues(t);
    trim.gain.setValueAtTime(levels.get(name)?.gain ?? 1, t);
    track.src = new URL('../../assets/music/' + name + '.mp3', import.meta.url).href;
    level.gain.cancelScheduledValues(t);
    level.gain.setValueAtTime(0, t);
    target = 0;
  }
  const volume = !screen.page && session.dead ? .09 : .18;
  const next = volume * options.music / 100;
  if (target !== next) {
    level.gain.setTargetAtTime(next, t, target ? .035 : .12);
    target = next;
  }
  if (track.paused) track.play().catch(() => {}); // Retry on the next gesture.
}
