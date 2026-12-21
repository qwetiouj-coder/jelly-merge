import { FPS, screen, session, time } from './core/state.js';
import { bindInput } from './play/input.js';
import { tick } from './play/session.js';
import { updateGuide } from './play/shots.js';
import { render, scenery } from './render/scene.js';
import { finish, page } from './ui/navigation.js';
import { bindHome } from './ui/home.js';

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
  while (!session.dead && acc >= 1000 / FPS) {
    const result = tick();
    acc -= 1000 / FPS;
    if (result) finish(result);
  }
  updateGuide();
  render();
}

// Changing the canvas backing store also clears a paused frame.
addEventListener('resize', () => {
  if (!screen.page && (session.paused || session.dead)) render();
});
bindInput();
bindHome();
page('home');
requestAnimationFrame(loop);
