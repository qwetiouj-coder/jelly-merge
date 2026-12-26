import { Mode } from '../core/modes.js';
import { session as s, clamp, time } from '../core/state.js';
import { addScore } from '../core/storage.js';
import { Body } from './matter.js';
import { rewards } from '../render/rewards.js';
import { cloudSound } from '../sound/effects.js';

// Kick the whole jelly, keeping relative velocities within the mesh.
function kick(j, x, y) {
  function push(p) {
    Body.setVelocity(p, { x: clamp(p.velocity.x + x, -12, 12), y: clamp(p.velocity.y + y, -13, 14) });
  }
  for (const p of j.parts) push(p);
  push(j.hub);
}
function ping(j, c) {
  j.emoteUntil = time.now + .48;
  s.effects.push({ k: 2, l: 1, r: j.r, x: j.x, y: j.y, c });
  cloudSound();
}

// Called on new contacts only. A single contact can involve many particles.
export function cloudContact(pair) {
  const a = pair.bodyA.owner, b = pair.bodyB.owner;
  if (s.mode === Mode.FLOAT) {
    const j = a || b;
    if (j && (a && b || pair.bodyA.mat || pair.bodyB.mat)) {
      for (const item of [a, b]) if (item && item.v <= 4 && !item.floating) {
        item.floating = true;
        ping(item, '#aaffff');
      }
    }
    return;
  }
  if (!a || !b || a === b || a.gone || b.gone) return;
  if (s.mode === Mode.SLEEPY && a.asleep !== b.asleep) {
    const sleepy = a.asleep ? a : b, other = a.asleep ? b : a;
    if (sleepy.asleep && (other.thrown || Math.hypot(other.vx, other.vy) > 1.4)) {
      sleepy.asleep = false;
      sleepy.sv = .11;
      ping(sleepy, '#fff3a0');
    }
  }
  const small = a.v < b.v ? a : b, big = small === a ? b : a;
  if (small.v > 4) return;
  if (s.mode === Mode.SHY && big.v >= 16 && small.age >= (small.shyUntil || 0)) {
    small.shyUntil = small.age + 75;
    small.jump = small.x < big.x ? -1 : 1;
  }
  if (s.mode === Mode.HUNGRY && big.v >= 64 && small.age > 1) {
    // Defer removal until after Matter has processed all contact pairs.
    small.gone = true;
    s.meals.push([big, small]);
  }
}
export function eatMeals() {
  for (const [big, small] of s.meals) {
    addScore(small.v * 10);
    rewards.merge(small.x, small.y, small.r, small.v, 1, small.v * 10);
    big.sv = .12;
    ping(big, '#ffde6e');
  }
  s.meals.length = 0;
}
export function scatter(n) {
  ping(n, '#ffe0ad');
  for (const j of s.items) {
    if (j === n || j.gone) continue;
    const dx = j.x - n.x, dy = j.y - n.y, distance = Math.hypot(dx, dy);
    if (distance > 158) continue;
    const strength = 5 * (1 - distance / 158);
    kick(j, strength * dx / Math.max(distance, 1), -strength * .85);
  }
}
function accelerate(j, x, y) {
  for (const p of j.parts) {
    p.force.x += x * p.mass;
    p.force.y += y * p.mass;
  }
  j.hub.force.x += x * j.hub.mass;
  j.hub.force.y += y * j.hub.mass;
}
export function cloudForces() {
  if (s.mode === Mode.LOVE) {
    // Only landed or low-flying blobs take part, so the launch guide stays useful.
    for (const a of s.items) {
      if (a.y < 340 || a.age < 12) continue;
      let target, best = 174 ** 2;
      for (const b of s.items) {
        if (b === a || b.v !== a.v || b.y < 340 || b.age < 12) continue;
        const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
        if (d < best) { best = d; target = b; }
      }
      if (!target) continue;
      const f = .00055 / Math.max(1, Math.sqrt(best));
      accelerate(a, (target.x - a.x) * f, (target.y - a.y) * f);
    }
  } else if (s.mode === Mode.SHY) {
    for (const j of s.items) if (j.jump) {
      kick(j, j.jump * 4.1, -6.5);
      j.jump = 0;
      ping(j, '#ffb9f4');
    }
  } else if (s.mode === Mode.FLOAT) {
    for (const j of s.items) if (j.floating) {
      // Counter gravity and ease into two bands safely below the loss line.
      const band = j.v === 2 ? 326 : 421;
      const lift = clamp((band - j.y) * .000004 - j.vy * .00024, -.00024, .0007);
      accelerate(j, 0, -.001 + lift);
    }
  }
}
