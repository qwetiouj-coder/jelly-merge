import { bonusSound, prizeSound } from '../sound/effects.js';
import { BONUS_INTERVAL, SPLIT_DELAY } from '../core/modes.js';
import { FPS, STEP, session, time } from '../core/state.js';
import { addScore, grantTool } from '../core/storage.js';
import { pruneRemoved, removeBlob } from '../physics/blobs.js';
import { settle, wakePile } from '../physics/pile.js';
import { cancel } from './input.js';
import { pal } from '../render/palette.js';
import { rewards } from '../render/rewards.js';

const popTicks = Math.round(BONUS_INTERVAL * FPS);

// Reserve the milestone once, but let falling blobs and new merges finish first.
function clearSmall() {
  if (session.mode || session.sweep || session.score < session.nextClear) return;
  cancel();
  session.danger = 0;
  session.sweep = {
    limit: session.nextClear >= 2 * STEP ? 8 : 4,
    start: time.now,
    lastMotion: time.now,
    queue: null,
    points: 0,
    index: 0,
    ticks: 0,
    prize: grantTool(),
  };
  session.nextClear += STEP;
  session.notice = 'Бонусная серия';
  session.noticeUntil = Infinity;
}

function advanceSweep() {
  const s = session.sweep;
  if (!s.queue) {
    settle();
    // A crowded soft pile can keep creeping without ever entering sleep.
    if (!session.resting) {
      if (session.items.some((j) => j.splitFrom && j.age <= SPLIT_DELAY)) return;
      if (session.items.some((j) => Math.hypot(j.vx, j.vy) > 1.15)) s.lastMotion = time.now;
      const quietFor = time.now - Math.max(s.start, session.lastMerge);
      if (quietFor < 1.5 || (time.now - s.lastMotion < 0.5 && quietFor < 6)) return;
    }
    s.queue = session.items
      .filter((j) => [2, 4, 8].includes(j.v) && j.v <= s.limit)
      .sort((a, b) => b.y - a.y || a.x - b.x);
  }
  if (s.ticks && --s.ticks) return;
  if (s.index === s.queue.length) {
    prizeSound();
    session.notice = (s.points ? 'Серия +' + s.points + '  ·  ' : '') + s.prize;
    session.noticeUntil = time.now + 2.5;
    session.sweep = null;
    wakePile();
    session.dirty = true;
    return;
  }
  const j = s.queue[s.index++];
  removeBlob(j);
  pruneRemoved();
  s.award = j.v * (s.index + 1);
  addScore(s.award);
  s.points += s.award;
  s.lastPop = time.now;
  bonusSound(s.index);
  s.ticks = popTicks;
  session.notice = 'За серию  +' + s.points;
  rewards.burst(j.x, j.y, j.r, pal(j.v).base, Math.min(3, s.index - 1));
}

export { advanceSweep, clearSmall };
