import { STEP, clamp, session, time } from '../core/state.js';
import { addScore, grantTool } from '../core/storage.js';
import { pruneRemoved, removeBlob, sync } from '../physics/blobs.js';
import { wakePile } from '../physics/pile.js';
import { cancel } from './input.js';
import { pal } from '../render/palette.js';
import { rewards } from '../render/rewards.js';
import { fxSound } from '../sound/audio.js';

function clearSmall() {
  if (session.mode || session.score < session.nextClear) return;
  const limit = session.nextClear >= 2 * STEP ? 8 : 4;
  session.nextClear += STEP;
  const queue = session.items.filter((j) => [2, 4, 8].includes(j.v) && j.v <= limit);
  queue.forEach(sync);
  queue.sort((a, b) => b.y - a.y || a.x - b.x);
  cancel();
  session.danger = 0;
  session.sweep = {
    queue,
    points: 0,
    index: 0,
    next: time.now + 0.14,
    delay: clamp(2.4 / queue.length, 0.055, 0.15),
    prize: grantTool(),
  };
  session.notice = 'Очистка · ' + (limit === 8 ? '2, 4, 8' : '2, 4');
  session.noticeUntil = Infinity;
  rewards.celebrate(180, 490, 55, limit === 8 ? 3 : 2);
  fxSound('new_best');
}
// Hold the pile during the wave so queued blobs cannot merge or trigger a loss.
function advanceSweep() {
  const s = session.sweep;
  if (time.now < s.next) return;
  if (s.index === s.queue.length) {
    session.notice = (s.points ? '+' + s.points + ' очков · ' : '') + s.prize;
    session.noticeUntil = time.now + 2.5;
    session.sweep = null;
    wakePile();
    session.dirty = true;
    return;
  }
  const j = s.queue[s.index++];
  removeBlob(j);
  pruneRemoved();
  addScore(j.v);
  s.points += j.v;
  rewards.burst(j.x, j.y, j.r, pal(j.v).base);
  session.effects.push({ k: 1, x: j.x, y: j.y, l: 1, txt: '+' + j.v, s: 1.2 });
  fxSound('bubble_pop_' + (1 + (s.index % 3)), 0.65, false, 0.85 + Math.min(1, s.index * 0.085));
  s.next += s.delay;
}

export { advanceSweep, clearSmall };
