import { Mode } from '../core/modes.js';
import { FPS, screen, session } from '../core/state.js';
import { audible, bank, ctx, effects, loadEffect } from './mixer.js';

const loops = {
  [Mode.FAN]: ['fan', 0.106],
  [Mode.MOON_FAN]: ['fan', 0.093],
  [Mode.WIND]: ['wind', 0.12],
  [Mode.CROSS]: ['rotor', 0.092],
};
let ambience, loading;

function activeLoop() {
  if (!audible() || session.puzzle || screen.page || session.paused || session.dead || session.finishing) return;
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
