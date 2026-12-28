import { rollEffect } from '../core/catalog.js';
import { trackMerge } from '../core/tasks.js';
import { eatMeals, scatter } from '../physics/cloud.js';
import { COMBO_WINDOW, ONES_BONUS, maxCombo } from '../core/balance.js';
import { sendPoints } from '../physics/finale.js';
import { Mode } from '../core/modes.js';
import { canMerge, randomShape } from '../core/rules.js';
import { session, time } from '../core/state.js';
import { addScore, options, reduced } from '../core/storage.js';
import { addBody, createBlob, pruneRemoved, removeBlob, sync } from '../physics/blobs.js';
import { damageStones, hang, rainBlob } from '../physics/obstacles.js';
import { sticky, thaw } from '../physics/challenges.js';
import { contact } from './shots.js';
import { rememberPair } from '../render/sparkles.js';
import { pal } from '../render/palette.js';
import { rewards } from '../render/rewards.js';

import { mergeSound } from '../sound/effects.js';

// Ignore contacts inside a paired projectile. Walls, obstacles and other
// blobs consume the shot's one opportunity, even if they do not merge.
function firstContact(j, other) {
  if (!j?.shotId || j.firstHit !== undefined || other?.shotId === j.shotId) return;
  j.firstHit = other && !session.vortex && !j.portalUntil ? other.id : 0;
  j.hitAge = j.age;
}
function direct(j, other) {
  // canMerge waits for newborn bodies to clear their first two frames.
  return j.firstHit === other.id && j.age <= Math.max(2,j.hitAge);
}
function touch(p) {
  contact(p);
  if (session.mode === Mode.STICKY) sticky(p);
  const a = p.bodyA.owner,
    b = p.bodyB.owner;

  if (a !== b) {
    firstContact(a,b);
    firstContact(b,a);
  }
  if (p.bodyA.collector || p.bodyB.collector) {
    const j = a || b;
    if (j && !j.gone) {
      removeBlob(j);
      session.engine.wild.drop.pending.push(j);
    }
    return;
  }
  if (session.engine.bridge && (p.bodyA.vine || p.bodyB.vine)) {
    const j = a || b;
    if (j?.v >= 256 && j.y < (p.bodyA.vine ? p.bodyA : p.bodyB).position.y)
      session.engine.bridge.snap = true;
  }
  if (canMerge(a, b)) {
    a.gone = b.gone = true;
    session.merges.push([a, b, direct(a,b) || direct(b,a)]);
  }
}
function awardGift() {
  const w = session.winter;
  w.pendingGifts = (w.pendingGifts || 0) + 1;
}

function mergeEffects(n, award, precise) {
  const { x, y, v } = n;
  const P = pal(session.mode === Mode.RED ? 'red' : v);

  mergeSound(v, session.combo);
  rewards.merge(x, y, n.r, v, session.combo, award, precise,
    session.mode === Mode.CHRISTMAS ? awardGift : null);
  session.effects.push({ k: 2, x, y, l: 1, r: n.r, c: P.base });
  // Keep the rings and score feedback on every merge. Limit only the
  // decorative spray when several large chains happen at once.
  const budget = reduced.matches ? 0 : options.quality === 1 ? 64 : options.quality === 2 ? 128 : 200;
  const count = Math.min(12 + Math.min(session.combo * 3, 12), budget - session.effects.length);
  const style = rollEffect(session.effectPool);
  for (let k = 0; k < count; k++) {
    const an = Math.random() * 6.28,
      sp = 1 + Math.random() * 2.6;
    session.effects.push({
      k: 0,
      style, variant: k + session.mergesMade,
      x: x + Math.cos(an) * n.r * 0.6,
      y: y + Math.sin(an) * n.r * 0.6,
      vx: Math.cos(an) * sp,
      vy: Math.sin(an) * sp - 1.2,
      l: 1,
      r: 2 + Math.random() * 3.2,
      c: P.base,
    });
  }
  if (options.vibration && session.combo === 1 && v < 256)
    try {
      navigator.vibrate && navigator.vibrate(8);
    } catch (e) {}
}
function doMerges() {
  const drop = session.engine.wild?.drop;
  const feeding = drop?.pending.length;
  if (!session.merges.length && !feeding && !session.meals.length) return;
  if (session.meals.length) eatMeals();
  // Resolve only once per blob, after Matter finishes all perimeter contacts.
  if (feeding) {
    for (const j of drop.pending) {
      sync(j);
      sendPoints(drop, j);
      mergeSound(j.v, 1);
      session.effects.push(
        { k: 2, x: j.x, y: j.y, r: j.r, l: 1, c: '#62efff' },
      );
      rewards.burst(j.x, j.y, j.r, '#69f8ff');
    }
    drop.pending.length = 0;
  }
  for (const [a, b, precise] of session.merges) {
    sync(a);
    sync(b);
    const ma = a.r * a.r,
      mb = b.r * b.r,
      m = ma + mb,
      x = (a.x * ma + b.x * mb) / m,
      y = (a.y * ma + b.y * mb) / m,
      v = (a.wild ? b.v : a.v) * 2;
    const vx = (a.vx * ma + b.vx * mb) / m,
      vy = (a.vy * ma + b.vy * mb) / m - 0.8; // средневзвешенная скорость, лёгкий подброс вверх

    if (a.gold || b.gold) session.dirty = true;
    rememberPair(a, b);
    removeBlob(a);
    removeBlob(b);
    if (a.rain && b.rain) {
      mergeSound(1, 1);
      addBody(rainBlob(x, y, a.rain + b.rain), vx, vy);
      session.effects.push({ k: 2, x, y, l: 1, r: 12, c: '#9feaff' });
      continue;
    }
    const vine = a.suspended || b.suspended;
    const n = createBlob(x, y, v, true, randomShape());
    if (session.mode === Mode.DARK) n.lit = Math.random() < 0.35 || !!((a.lit || b.lit) && Math.random() < 0.55);
    if (session.mode === Mode.DENSE) n.hard = Math.random() < 0.42;
    n.sc = 0.5;
    n.sv = 0;
    addBody(n, vx, vy); // всплеск при слиянии
    if (vine && v < 32) hang(n, vine);
    if (session.faces) n.emoteUntil = time.now + .55;
    if (session.mode === Mode.GRUMPY) scatter(n);
    thaw(n);
    session.combo = time.now - session.lastMerge < COMBO_WINDOW
      ? Math.min(maxCombo(session.mode), session.combo + 1) : 1;
    session.lastMerge = time.now;
    session.mergesMade++;
    trackMerge(v, session.combo);
    session.peakCombo = Math.max(session.peakCombo, session.combo);
    const base = v * session.combo + (session.mode === Mode.ONES ? ONES_BONUS : 0);
    const award = precise ? base * 1.5 : base;
    addScore(award);
    session.bestBlob = Math.max(session.bestBlob, v);
    damageStones(n);

    mergeEffects(n, award, precise);
  }
  session.merges.length = 0;
  pruneRemoved();
}

export { doMerges, touch };
