import { Mode } from '../core/modes.js';
import { FPS, clamp, session as s } from '../core/state.js';
import { radiusFor, randomShape } from '../core/rules.js';
import { FLOOR, L, W, TOP } from '../core/viewport.js';
import { addBody, createBlob, pruneRemoved, removeBlob } from './blobs.js';
import { Body } from './matter.js';
import { wakePile } from './pile.js';

export const quakePeriod = 7 * FPS, stormPeriod = 8 * FPS;

// Applied before adding the new projectile, never during trajectory previews.
export function dryOut() {
  const changed = s.items.filter(j => j.v > 1);
  if (!changed.length) return;
  for (const j of changed) {
    removeBlob(j);
    const smaller = createBlob(j.x, j.y, j.v / 2, false, j.shape);
    smaller.sc = j.r / smaller.r;
    smaller.age = j.age;
    smaller.splitFrom = j.splitFrom;
    addBody(smaller, j.vx, j.vy);
    s.effects.push({ k: 2, x: j.x, y: j.y, r: j.r, c: '#ffcb68', l: 0.57 });
  }
  pruneRemoved();
  wakePile();
}

export function quakeGravity(tick) {
  const t = tick % quakePeriod;
  return tick < quakePeriod || t >= FPS ? 0 : 5 * Math.sin(t * 0.57) * (1 - t / FPS);
}

function quake(w) {
  const t = w.tick % quakePeriod;
  if (w.tick < quakePeriod || t > FPS) return;
  const power = 1 - t / FPS;
  w.shake = power;
  s.engine.gravity.x = quakeGravity(w.tick);
  if (t % 15 === 0 && power > 0) {
    wakePile();
    for (const j of s.items) {
      const dx = (Math.random() - 0.5) * 5 * power;
      const dy = (3 + Math.random() * 4) * power;
      for (const p of [...j.parts, j.hub])
        Body.setVelocity(p, { x: p.velocity.x + dx, y: Math.max(-9, p.velocity.y - dy) });
    }
  }
  if (t % 6 === 0) s.motionDirty = true;
}

function touchesBolt(j, points) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (b.y < j.y - j.r * 1.6 || a.y > j.y + j.r * 1.6) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    for (const p of [j.hub, ...j.parts]) {
      const x = p.position.x - a.x, y = p.position.y - a.y;
      const u = clamp((x * dx + y * dy) / (dx * dx + dy * dy), 0, 1);
      if ((x - u * dx) ** 2 + (y - u * dy) ** 2 <= (p.circleRadius + 2) ** 2) return true;
    }
  }
  return false;
}

function lightning(w) {
  const t = w.tick % stormPeriod;
  if (t === stormPeriod - FPS) {
    const x = L + 19 + Math.random() * (W - 2 * L - 38);
    w.bolt = Array.from({ length: 25 }, (_, i) => ({
      x: x + (i % 2 ? -1 : 1) * (2 + Math.random() * 12),
      y: TOP + (FLOOR - TOP) * i / 24,
    }));
  }
  if (!w.bolt) return;
  if (t === 23) w.bolt = null;
  if (t !== 0) return;
  const hits = s.items.filter(j => j.v >= 2 && touchesBolt(j, w.bolt));
  if (!hits.length) return;
  for (const j of hits) {
    removeBlob(j);
    const r = radiusFor(j.v / 2);
    const cx = clamp(j.x, L + 2 * r, W - L - 2 * r);
    for (const sign of [-1, 1]) {
      const child = createBlob(cx + sign * r, Math.min(j.y, FLOOR - r), j.v / 2, true, randomShape());
      child.splitFrom = j.id;
      addBody(child, sign * 3.8, -3);
    }
    s.effects.push({ k: 2, x: j.x, y: j.y, r: j.r, l: 1, c: '#cffbff' });
  }
  pruneRemoved();
  wakePile();
  s.dirty = true;
}

function steal(w, thrown) {
  if (thrown && s.shots % 5 === 0) {
    w.visit = { frame: 0 };
    // Finish this visit before accepting the next throw.
    s.cooldown = 2;
  }
  const visit = w.visit;
  if (!visit) return;
  s.cooldown = 2;
  if (++visit.frame < 48) return;
  if (!visit.loot) {
    const largest = s.items.reduce((a, j) => !a || j.v > a.v ? j : a, null);
    if (!largest) { w.visit = null; return; }
    if (!visit.target) {
      if (visit.frame < 95 && s.items.some(j => Math.abs(j.vy) > 2.5)) return;
      visit.start = visit.frame;
    }
    // A chain or a tool can change the largest value during descent.
    visit.target = largest;
    const u = Math.min(1, (visit.frame - visit.start) / 42);
    visit.x = clamp(largest.x, L + 34, W - L - 34);
    visit.y = 42 + (largest.y - largest.r - 29 - 42) * (1 - (1 - u) ** 2);
    if (u < 1) return;
    visit.loot = createBlob(largest.x, largest.y, largest.v, false, largest.shape);
    visit.bottom = visit.y;
    removeBlob(largest);
    pruneRemoved();
    wakePile();
    s.dirty = true;
  } else {
    const u = (visit.frame - visit.start - 42) / 39;
    visit.y = visit.bottom - (visit.bottom + 110) * u * u;
    if (u >= 1) { w.visit = null; s.cooldown = 1; }
  }
}

export function hazardTick(w, thrown) {
  w.tick = (w.tick || 0) + 1;
  if (s.mode === Mode.QUAKE) quake(w);
  if (s.mode === Mode.LIGHTNING) lightning(w);
  if (s.mode === Mode.MONKEY) steal(w, thrown);
}
