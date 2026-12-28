import { Mode, SPLIT_DELAY } from '../core/modes.js';
import { ground, insetAt } from '../core/rules.js';
import { clamp, session } from '../core/state.js';
import { L, W } from '../core/viewport.js';
import { sync } from './blobs.js';
import { crossNearPile } from './cross.js';
import { Body } from './matter.js';

function wakePile() {
  session.resting = false;
  session.quiet = 0;
  for (const j of session.items) {
    j.anchor = null;
    j.displayOutline = null;
  }
}
// Track net motion instead of contact velocities, which oscillate under load.
function settle() {
  if (session.resting) return;
  let active = false;
  for (const j of session.items) {
    if (!j.anchor) {
      j.anchor = true;
      j.anchorX = j.x;
      j.anchorY = j.y;
    }
    const dx = j.x - j.anchorX, dy = j.y - j.anchorY;
    // Sleeping during the split cooldown can suppress the next contact forever.
    if ((j.splitFrom && j.age <= SPLIT_DELAY) || j.age < 24 || dx*dx + dy*dy > 2.25 || j.vx*j.vx + j.vy*j.vy > 1.15**2) {
      active = true;
      break;
    }
  }
  if (active) {
    wakePile();
    return;
  }
  if (++session.quiet >= 26) {
    if (session.engine.rotor && crossNearPile()) return;
    session.resting = true;
    for (const j of session.items) {
      j.vx = j.vy = j.wind = 0;
      for (const p of [...j.parts, j.hub]) {
        Body.setVelocity(p, { x: 0, y: 0 });
        p.constraintImpulse.x = p.constraintImpulse.y = p.constraintImpulse.angle = 0;
        p.positionImpulse.x = p.positionImpulse.y = 0;
      }
    }
  }
}

// A merge or split can create a small body entirely inside a larger one.
// Move the whole particle mesh together, preserving its velocity and shape.
const candidates = [];
function releaseTrapped() {
  let largest = 0, smallest = Infinity;
  for (const j of session.items) {
    sync(j);
    largest = Math.max(largest, j.r);
    smallest = Math.min(smallest, j.r);
  }
  // No possible containment if all radii are similar.
  if (smallest >= largest * .82) return;
  const containers = session.items.length >= 16 ? candidates : session.items;
  if (containers === candidates) {
    for (const j of session.items) if (smallest < j.r * .82) candidates.push(j);
  }
  let walls;
  for (const small of session.items) {
    if (small.ice || small.gold || small.suspended || small.stuck || small.r >= largest * 0.82) continue;
    for (const big of containers) {
      if (small.r >= big.r * 0.82 || (session.mode === Mode.DIVIDER && small.side !== big.side))
        continue;
      const dx = small.x - big.x,
        dy = small.y - big.y;
      if (dx * dx + dy * dy >= (big.r * 0.61) ** 2) continue;
      const start = dx || dy ? Math.atan2(dy, dx) : -Math.PI / 2;
      let best = Infinity,
        dest;
      for (let i = 0; i < 24; i++) {
        const a = start + (Math.ceil(i / 2) * (i % 2 ? -1 : 1) * Math.PI) / 12;
        const d = big.r + small.r,
          x = big.x + Math.cos(a) * d,
          y = big.y + Math.sin(a) * d;
        const r = small.r,
          edge = L + insetAt(session.elapsed) + r;
        if (x < edge || x > W - edge || y < 75 + r || y > ground(x) - r) continue;
        if (session.mode === Mode.DIVIDER && (x - 180) * small.side < 5 + r) continue;
        let cost = i * 0.2;
        if (cost >= best) break;
        for (const other of session.items) {
          if (other === big || other === small) continue;
          const range = other.r + r, dx = x - other.x, dy = y - other.y;
          if (dx*dx + dy*dy < range*range) cost += range - Math.hypot(dx, dy);
          if (cost >= best) break;
        }
        if (cost >= best) continue;
        walls ??= session.engine.world.bodies.filter(p => p.isStatic && !p.owner);
        for (const wall of walls) {
          const { min, max } = wall.bounds;
          if (x + r > min.x && x - r < max.x && y + r > min.y && y - r < max.y) cost += 100;
        }
        if (cost < best) {
          best = cost;
          dest = { x, y };
        }
        if (cost === 0) break;
      }
      if (!dest) continue;
      const delta = { x: dest.x - small.x, y: dest.y - small.y };
      for (const p of new Set([...small.parts, small.hub])) Body.translate(p, delta);
      small.skin = small.textPose = null;
      sync(small);
      break;
    }
  }
  candidates.length = 0;
}
// Compressed spokes push the free rim outwards. Keep the hub solid and
// relax the mesh back to its original shape when the load is removed.
function softenPile() {
  for (const j of session.items) {
    if (j.shape === 'cane' || j.hard || j.ice || j.stuck || j.age < 6) continue;
    const { x, y } = j.hub.position;
    let squeeze = 0;
    for (const c of j.spokes) {
      const p = c.bodyA.position;
      squeeze += Math.max(0, c.rest - Math.hypot(p.x - x, p.y - y));
    }
    const strain = clamp(squeeze / (j.r * j.spokes.length), 0, 0.1);
    const target = Math.min(0.32, strain * 3.2);
    j.pressure += (target - j.pressure) * 0.12;
    const resistance = 1 + 12 * j.pressure + j.compliance;
    for (const c of j.cons) {
      c.length = c.rest * (1 + j.pressure * (c.bodyB === j.hub ? 1 : 0.48));
      c.stiffness = c.base / resistance;
    }
  }
}

export { releaseTrapped, settle, softenPile, wakePile };

