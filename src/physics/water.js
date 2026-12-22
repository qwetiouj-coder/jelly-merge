import { clamp, session } from '../core/state.js';
import { FLOOR } from '../core/viewport.js';

// Halfway between the top rim and the floor. Surface waves are cosmetic.
export const WATER_Y = (82 + FLOOR) / 2;

// The equilibrium submerged fraction increases with radius. Blobs of 32
// and above displace too little water to balance their weight.
export function density(r) {
  const excess = Math.max(0, r - 41.4);
  // The knife can split a two into ones, which are even lighter.
  return Math.max(0.08, 0.16 + 0.031 * (r - 21.6) + 0.068 * excess);
}
export function submerged(y, r) {
  return clamp(0.5 + (y - WATER_Y) / (2 * r), 0, 1);
}
export const dragInWater = (depth) => Math.min(1, 2.6 * depth) * 0.00029;
export const liftInWater = (depth, rho) => Math.min(2.35, depth / rho);

function splash(x, speed) {
  for (let i = 0; i < 8; i++) {
    const dir = i % 2 ? 1 : -1;
    const spread = 0.6 + Math.floor(i / 2) * 0.38;
    session.effects.push({
      k: 0, x: x + dir * 7, y: WATER_Y, l: 0.8,
      vx: dir * spread, vy: -Math.min(4, speed * 0.38) * (1.3 - spread * 0.42),
      r: 1.5 + (i % 3) * 0.55, c: i % 3 ? '#93faff' : '#efffff',
    });
  }
}

export function buoyancy(j, preview) {
  const { position, velocity } = j.hub;
  const depth = submerged(position.y, j.r);
  if (!preview) {
    if (depth && j.wet === false && velocity.y > 3) splash(position.x, velocity.y);
    j.wet = depth > 0;
  }
  if (!depth) return;
  const resistance = dragInWater(depth);
  const ax = -velocity.x * resistance;
  const ay = -session.engine.gravity.scale * liftInWater(depth, density(j.r)) - velocity.y * resistance;
  // Accelerate the whole mesh uniformly so floating doesn't squash the rim.
  for (const p of j.parts) {
    p.force.x += p.mass * ax;
    p.force.y += p.mass * ay;
  }
  if (!j.hard) {
    j.hub.force.x += j.hub.mass * ax;
    j.hub.force.y += j.hub.mass * ay;
  }
}
