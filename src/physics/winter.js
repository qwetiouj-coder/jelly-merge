import { session as s, clamp, FPS } from '../core/state.js';
import { L, W, FLOOR, TOP } from '../core/viewport.js';
import { Body, Composite, Constraint } from './matter.js';
import { addBody, createBlob, removeBlob, pruneRemoved } from './blobs.js';
import { wakePile } from './pile.js';

export const snowman = [[180, 388, 29], [180, 439, 40]];
const pick = values => values[Math.floor(Math.random() * values.length)];

export function aimPair(x) {
  const a = s.current, b = s.twin;
  const span = (a.r + b.r) * .96;
  a.x = clamp(x - span / 2, L + a.r + 6, W - L - b.r - span - 6);
  b.x = a.x + span;
}

export function winterSpawn() {
  const w = s.winter;
  if (s.preview) {
    // Roll the next present once, so the preview survives pausing and aiming.
    s.current.gift = !!w.nextGift;
    if (s.current.gift) s.current.shape = 'square';
    w.nextGift = w.gifts && !s.current.gift && (w.giftWait >= 4 || Math.random() < .24);
    w.giftWait = w.nextGift ? 0 : w.giftWait + 1;
    s.preview.gift = w.nextGift;
    if (w.nextGift) s.preview.shape = 'square';
  }
  if (w.sticky) {
    const partner = j => pick([2,4,8,16].filter(n => n !== j.v));
    const shape = () => Math.random() < .23 ? 'cane' : 'circle';
    s.twin = createBlob(180, TOP, s.previewB?.v ?? partner(s.current), false, s.previewB?.shape ?? shape());
    s.preview.x = 296;
    s.previewB = createBlob(322, 106, partner(s.preview), false, shape());
    aimPair(180);
  }
}

// A single flexible link per contact, independent of the number of beads.
export function stick(a, b) {
  if (!a || !b || a === b || a.gone || b.gone || (a.v === b.v && !a.gift && !b.gift)) return;
  const links = s.winter.links;
  if (links.some(l => (l.bodyA === a.hub && l.bodyB === b.hub) || (l.bodyA === b.hub && l.bodyB === a.hub))) return;
  const link = Constraint.create({ bodyA:a.hub, bodyB:b.hub, stiffness:.12, damping:.19 });
  links.push(link);
  Composite.add(s.engine.world, link);
}

export function winterTurn(a, b) {
  const w = s.winter;
  if (a.gift) a.openAt = s.shots + 3;
  if (b) stick(a, b);
  const due = s.items.filter(j => j.gift && j.openAt <= s.shots);
  for (const j of due) {
    const next = createBlob(j.x, j.y, pick([2,4,8,16,32]), true);
    next.x = clamp(next.x, L + next.r, W - L - next.r);
    next.y = Math.min(next.y, FLOOR - w.snow - next.r);
    removeBlob(j);
    addBody(next, j.vx, Math.min(j.vy, -1.6));
    s.effects.push({ k:2, l:1, x:j.x, y:j.y, r:j.r+12, c:'#ffea87' });
  }
  if (due.length) pruneRemoved();
  if (w.wind && s.shots % 3 === 0) {
    w.gust = 42;
    const sign = Math.random() < .5 ? 1 : -1;
    let i = 0;
    for (const j of s.items) {
      const dx = (i++ % 2 ? -sign : sign) * (5.5 + Math.random() * 4);
      const dy = j.y > 300 ? -2 - Math.random() * 4 : 1;
      for (const p of [...j.parts, j.hub])
        Body.setVelocity(p, { x: p.velocity.x * .38 + dx, y: p.velocity.y * .55 + dy });
    }
  }
}

export function winterTick() {
  const w = s.winter;
  if (w.gust) w.gust--;
  if (!w.drift || w.snow >= 150) return;
  w.snow = Math.min(150, w.snow + 1.15 / FPS);
  // Move the existing collision floor, including after a checkpoint restore.
  const floor = s.engine.world.bodies.find(p => p.mat);
  Body.setPosition(floor, { x: W/2, y: FLOOR + 30 - w.snow });
  if (s.resting && w.snow - (w.lastWake || 0) > .45) {
    wakePile();
    w.lastWake = w.snow;
  }
}
