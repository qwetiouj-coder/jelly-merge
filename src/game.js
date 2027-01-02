import { connectYandex } from './platform/yandex.js';
import { autoSave, pendingCheckpoint, saveCheckpoint } from './play/checkpoint.js';
import { FPS, input, screen, session, time } from './core/state.js';
import { observeFrame } from './core/viewport.js';
import { bindInput, cancel } from './play/input.js';
import { tick } from './play/session.js';
import { updateGuide } from './play/shots.js';
import { rewards } from './render/rewards.js';
import { render, scenery } from './render/scene.js';
import { bindNavigation, finish, openStartPage } from './ui/navigation.js';
import { bindHome, homeInteracting } from './ui/home.js';

import { bindSparkles } from './render/sparkles.js';
import { bindSound, soundScene } from './sound/effects.js';

const platform = connectYandex(globalThis.YaGames, () => {
  screen.platformPaused = true;
  document.body.inert = true;
  cancel();
  soundScene();
  if (!screen.page && !session.paused && !session.dead && !session.finishing) saveCheckpoint(true);
}, () => {
  document.body.inert = false;
  screen.platformPaused = false;
  prev = performance.now();
  acc = 0;
  soundScene();
});

const stepMs = 1000 / FPS;
let lastMenu = null, menuFrame = 0;
let lastPaint = 0;
let prev = 0,
  acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  platform.gameplay(!screen.page && !session.paused && !session.dead && !session.finishing && !document.hidden);
  if (!screen.page) {
    const active = !document.hidden && !screen.platformPaused && !session.paused &&
      !session.dead && !session.finishing && !session.resting;
    observeFrame(active && prev ? now - prev : 0);
  }
  if (document.hidden || screen.platformPaused) {
    prev = now;
    acc = 0;
    lastMenu = null;
    return;
  }
  acc += Math.min(66, now - prev);
  prev = now;
  if (screen.page === 'pet') {
    acc = 0;
    lastMenu = null;
    return;
  }
  if (screen.page) {
    time.now += acc / 1000;
    acc = 0;
    // Slow ambient motion doesn't need a full redraw at 90/120 Hz.
    // Keep gestures responsive and always paint on a scene change.
    const interval = homeInteracting() ? stepMs : 2 * stepMs;
    if (lastMenu !== screen.page || now - menuFrame >= interval - 0.6) {
      lastMenu = screen.page;
      menuFrame = now;
      scenery();
    }
    return;
  }
  lastMenu = null;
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
    const result = tick(platform.canReward);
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
  // Only throttle idle endless scenery. Simulation, saves and input still
  // run at their normal cadence, even while the pile is sleeping.
  if (!session.mode && session.resting && session.current && !session.danger &&
      !session.finishing && !session.sweep && !session.magnet && !session.effects.length &&
      !input.aim && !input.cut && input.tool < 0 && !updatingGuide && !rewards.active() &&
      now - lastPaint < 2 * stepMs - .6 && !session.items.some(j => j.poke)) return;
  lastPaint = now;
  render();
}

// Changing the canvas backing store also clears a paused frame.
addEventListener('resize', () => {
  if (!screen.page && (session.paused || session.dead)) render();
});
if (globalThis.YaGames) document.documentElement.lang = await platform.language();
bindNavigation(platform);
bindSparkles();
bindSound();
bindInput();
bindHome();
openStartPage();
requestAnimationFrame(loop);
// The menu is interactive once the saved run has been read and the first frame painted.
if (globalThis.YaGames) Promise.resolve(pendingCheckpoint()).then(() =>
  requestAnimationFrame(() => requestAnimationFrame(() => platform.ready())));
