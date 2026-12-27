import { autoSave } from './play/checkpoint.js';
import { FPS, input, screen, session, time } from './core/state.js';
import { bindInput } from './play/input.js';
import { tick } from './play/session.js';
import { updateGuide } from './play/shots.js';
import { render, scenery } from './render/scene.js';
import { finish, openStartPage } from './ui/navigation.js';
import { bindHome } from './ui/home.js';

import { bindSparkles } from './render/sparkles.js';
import { bindSound } from './sound/effects.js';

const stepMs = 1000 / FPS;
let prev = 0,
  acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  acc += Math.min(66, now - prev);
  prev = now;
  if (screen.page) {
    time.now += acc / 1000;
    acc = 0;
    scenery();
    return;
  }
  if (session.dead || session.paused) {
    acc = 0;
    return;
  }
  // A 90/120 Hz display can request the same physics frame twice. Still
  // respond between ticks to a new aim or an unfinished guide.
  const updatingGuide = !session.finishing && !session.magnet && session.current && !session.sweep && input.tool < 0 &&
    (session.dirty || session.forecast || session.twinForecast);
  if (acc < stepMs && !input.cut && !updatingGuide) return;
  const start = performance.now();
  while (!session.dead && acc >= stepMs) {
    const result = tick();
    acc -= stepMs;
    if (result) finish(result);
    // Avoid chaining multiple expensive ticks into a single long frame.
    // Keep at most one overdue step and leave time for drawing and input.
    if (acc >= stepMs && performance.now() - start >= stepMs * 0.7) {
      acc = stepMs;
      break;
    }
  }
  autoSave(now);
  updateGuide();
  render();
}

// Changing the canvas backing store also clears a paused frame.
addEventListener('resize', () => {
  if (!screen.page && (session.paused || session.dead)) render();
});
bindSparkles();
bindSound();
bindInput();
bindHome();
openStartPage();
requestAnimationFrame(loop);
