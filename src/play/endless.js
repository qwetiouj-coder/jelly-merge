import { trackWin } from '../core/tasks.js';
import { recordAttempt } from '../core/attempts.js';
import { bonusSound, sweepSound, syncAmbience } from '../sound/effects.js';
import { BONUS_INTERVAL, SPLIT_DELAY } from '../core/modes.js';
import { FPS, STEP, session, time } from '../core/state.js';
import { goalReached } from '../core/rules.js';
import { addScore, saveVictory, grantTool } from '../core/storage.js';
import { Body } from '../physics/matter.js';
import { pruneRemoved, removeBlob, sync } from '../physics/blobs.js';
import { settle, wakePile } from '../physics/pile.js';
import { cancel } from './input.js';
import { pal } from '../render/palette.js';
import { rewards } from '../render/rewards.js';

const popTicks = Math.round(BONUS_INTERVAL * FPS);

// A large sweep gets up to speed sooner. Keep the final award readable.
function sweepDelay(index, count) {
  if (index === count) return count === 1 ? popTicks : Math.round(.42 * FPS);
  const pace = Math.min(1, count / 20);
  return Math.round(6 + (popTicks - 6) * Math.exp(-(.24 + .22 * pace) * (index - 1 + pace)));
}

// Shrink in place, keeping body identities, velocities and contacts intact.
// Store progress in the run so a mid-transition save resumes at the same size.
export function expandField() {
  if (session.mode || session.blitz || session.score < 100000 || session.fieldScale <= .8) return;
  const frame = ++session.zoomTicks;
  if (frame % 3) return;
  const u = Math.min(1, frame / 45);
  const next = 1 - .2 * u * u * (3 - 2 * u);
  const ratio = next / session.fieldScale;
  session.fieldScale = next;
  wakePile();
  for (const j of session.items) {
    j.r *= ratio;
    j.compliance = Math.max(0, Math.min(1.8, (j.r - 25) / 24));
    for (const p of j.hard ? j.parts : [...j.parts, j.hub]) {
      const {x,y} = p.position;
      Body.scale(p, ratio, ratio);
      Body.setPosition(p, {x:j.x + (x-j.x)*ratio, y:j.y + (y-j.y)*ratio});
      if (!j.hard) {
        Body.setInertia(p, Infinity);
        p.restitution = .12 + .005 * j.r;
      }
    }
    for (const c of j.cons) {
      c.rest *= ratio;
      c.length *= ratio;
      c.base = .052 + j.r * .00065;
    }
    sync(j);
  }
  if (session.current) session.current.r *= ratio;
  if (session.preview) session.preview.r *= ratio;
  session.dirty = true;
}

// Reserve the milestone once, but let falling blobs and new merges finish first.
function clearSmall() {
  if (session.blitz || session.mode || session.sweep || session.score < session.nextClear) return;
  cancel();
  session.danger = 0;
  const number = 1 + (session.clearStep - STEP) / 5000;
  const gift = grantTool();
  session.sweep = {
    number,
    limit: number >= 5 ? 16 : number >= 3 ? 8 : 4,
    start: time.now,
    lastMotion: time.now,
    queue: null,
    points: 0,
    index: 0,
    ticks: 0,
    prize: gift ? '+1 ' + gift.name : '',
  };
  session.clearStep += 5000;
  session.nextClear += session.clearStep;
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
      .filter((j) => [2, 4, 8, 16].includes(j.v) && j.v <= s.limit)
      .sort((a, b) => b.y - a.y || a.x - b.x);
  }
  if (s.ticks && --s.ticks) return;
  if (s.index === s.queue.length) {
    sweepSound(s.index, true);
    session.notice = (s.points ? 'Серия +' + s.points + (s.prize ? '  ·  ' : '') : '') + s.prize;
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
  sweepSound(s.index);
  s.ticks = sweepDelay(s.index, s.queue.length);
  s.duration = s.ticks / FPS;
  rewards.burst(j.x, j.y, j.r, pal(j.v).base, Math.min(3, s.index - 1));
}

export { advanceSweep, clearSmall };

// Persist as soon as the goal is met, even if the player leaves during the animation.
function checkVictory() {
  if (!session.won && goalReached()) {
    session.won = true;
    saveVictory();
    trackWin(session.mode);
    recordAttempt(session, 'win');
  }
}

export function beginUltra() {
  cancel();
  session.finishing = true;
  syncAmbience();
  session.danger = 0;
  session.ultra = { queue: null, points: 0, index: 0, wait: 12, hearts: [], gifts: null };
  checkVictory();
}

export function advanceUltra() {
  const u = session.ultra;
  if (!u.queue) {
    // Pending collector flights may have arrived after the loss line triggered.
    checkVictory();
    if (!u.fast && rewards.active()) return;
    rewards.reset();
    u.queue = session.items.slice().sort((a, b) => b.r - a.r || b.v - a.v);
    u.start = time.now;
    if (!u.queue.length) return session.won ? 'win' : 'loss';
  }
  // The second tap settles the unplayed tail in a single score write.
  // Collector flights have already landed before advanceUltra is called.
  if (u.skip) {
    let extra = 0;
    while (u.index < u.queue.length) {
      const j = u.queue[u.index++];
      if (!j.rain) extra += j.v;
      removeBlob(j);
    }
    u.points += extra;
    addScore(extra);
    pruneRemoved();
    checkVictory();
    return session.won ? 'win' : 'loss';
  }
  u.hearts = u.hearts.filter(h => time.now - h.start < 0.72);
  u.wait -= u.fast ? 5 : 1;
  if (u.wait > 0) return;
  if (u.index === u.queue.length) return session.won ? 'win' : 'loss';
  const j = u.queue[u.index++];
  u.lastPop = time.now;
  u.award = j.rain ? 0 : j.v;
  u.points += u.award;
  addScore(u.award);
  checkVictory();
  u.hearts.push({ x: j.x, y: j.y, start: time.now, sign: u.index % 2 ? 1 : -1 });
  removeBlob(j);
  // Physics never resumes after the finale. Shrink the drawing list on
  // each pop, then prune the particle and constraint arrays just once.
  if (u.index === u.queue.length) pruneRemoved();
  else session.items = session.items.filter(item => item !== j);
  rewards.burst(j.x, j.y, j.r, pal(j.v).base);
  const remaining = 1 - u.index / u.queue.length;
  // Preserve the slow opening, then shorten the tail on crowded boards.
  const gap = u.queue.length > 20 ? 2 : 3;
  u.wait = remaining ? gap + Math.round(22 * remaining ** 2 * Math.exp(-0.27 * (u.index - 1))) : 44;
  bonusSound(u.index, Math.ceil(u.wait / (u.fast ? 5 : 1)) / FPS, !remaining);
}

