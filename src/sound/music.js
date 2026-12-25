import { Mode } from '../core/modes.js';
import { screen, session } from '../core/state.js';
import { player, options } from '../core/storage.js';

// Stream only the active scene. Keep a single media element for mobile
// autoplay permissions and route it through Web Audio for reliable volume.
let track, level, context, scene;
const volume = 0.215;

export function startMusic(ctx, master) {
  if (!track && typeof Audio !== 'undefined') {
    try {
      context = ctx;
      const audio = new Audio();
      audio.loop = true;
      level = ctx.createGain();
      level.gain.value = 0;
      ctx.createMediaElementSource(audio).connect(level).connect(master);
      track = audio;
    } catch {
      return;
    }
  }
  musicScene();
}

export function musicScene() {
  if (!track) return;
  if (document.hidden || player.muted || (!screen.page && session.paused)) {
    track.pause();
    level.gain.value = 0;
    return;
  }
  const name = screen.page ? 'Menu' : session.mode >= Mode.JUNGLE ? 'Jungle' : 'Ocean';
  const t = context.currentTime;
  if (scene !== name) {
    scene = name;
    track.src = new URL('../../assets/music/' + name + '.mp3', import.meta.url).href;
    level.gain.cancelScheduledValues(t);
    level.gain.setValueAtTime(0, t);
  }
  const target = !screen.page && session.dead ? volume * 0.48 : volume;
  level.gain.setTargetAtTime(target * options.music / 100, t, 0.15);
  if (track.paused) track.play().catch(() => {}); // Retry on the next gesture.
}
