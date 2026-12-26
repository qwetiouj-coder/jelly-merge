import { locationFor, galaxy, kingdom, winter } from '../core/cloud.js';
import { forestTheme, screen, session } from '../core/state.js';
import { player, options } from '../core/storage.js';

// One streaming player keeps mobile autoplay permissions across scenes.
// Separate gain stages keep rewards independent of the player's slider.
let track, level, duck, context, scene, target = 0;

export function startMusic(ctx, master) {
  if (!track && typeof Audio !== 'undefined') {
    try {
      context = ctx;
      const audio = new Audio();
      audio.loop = true;
      level = ctx.createGain();
      level.gain.value = 0;
      duck = ctx.createGain();
      ctx.createMediaElementSource(audio).connect(level).connect(duck).connect(master);
      track = audio;
    } catch {
      return;
    }
  }
  musicScene();
}

export function duckMusic(seconds) {
  if (!track) return;
  const t = context.currentTime;
  const gain = duck.gain;
  gain.cancelScheduledValues(t);
  if (seconds > 0) gain.setTargetAtTime(.57, t, .026);
  gain.setTargetAtTime(1, t + seconds, seconds ? .16 : .04);
}

export function musicScene() {
  if (!track) return;
  const t = context.currentTime;
  if (document.hidden || player.muted || !options.music || (!screen.page && session.paused)) {
    track.pause();
    level.gain.cancelScheduledValues(t);
    level.gain.setValueAtTime(0, t);
    target = 0;
    return;
  }
  const region = locationFor(session.mode);
  const name = screen.page ? 'Menu' : region === kingdom || region === winter ? 'cloud_kingdom_loop'
    : region === galaxy ? 'space_theme_loop' : forestTheme() ? 'Jungle' : 'Ocean';
  if (scene !== name) {
    scene = name;
    track.src = new URL('../../assets/music/' + name + '.mp3', import.meta.url).href;
    level.gain.cancelScheduledValues(t);
    level.gain.setValueAtTime(0, t);
    target = 0;
  }
  const volume = screen.page ? .215 : session.dead ? .09 : .18;
  const next = volume * options.music / 100;
  if (target !== next) {
    level.gain.setTargetAtTime(next, t, target ? .035 : .12);
    target = next;
  }
  if (track.paused) track.play().catch(() => {}); // Retry on the next gesture.
}
