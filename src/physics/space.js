import { Mode } from '../core/modes.js';
import { FPS, SUBSTEPS, clamp, session as s } from '../core/state.js';
import { FLOOR, L, W } from '../core/viewport.js';
import { Body } from './matter.js';
import { move } from './wild.js';
import { wakePile } from './pile.js';

export const hole = { x: W / 2, y: 430, duration: 132, period: 5 };
export function resetSpace() {
  s.vortex = 0;
  s.portal = s.mode === Mode.PORTALS ? {
    floor: 112 + Math.random() * 136, left: Math.random() < .5,
    height: 324 + Math.random() * 164, ready: 0,
  } : null;
}

// Move by at least one opening radius, preserving the teleport cooldown.
export function relocatePortals(p) {
  const offset = (v, min, span) => min + (v - min + 54 + Math.random() * (span - 108)) % span;
  p.slide = {tick:0, x:p.floor, y:p.height,
    targetX:offset(p.floor,112,136), targetY:offset(p.height,324,164)};
}

function slidePortals(p) {
  const move = p.slide;
  if (!move) return;
  const t = Math.min(1, ++move.tick / (FPS * .5));
  const ease = t*t*(3-2*t);
  p.floor = move.x + (move.targetX - move.x)*ease;
  p.height = move.y + (move.targetY - move.y)*ease;
  if (t === 1) p.slide = null;
}

// Used by both the shot preview and the actual simulation. Pull the whole
// mesh evenly, tapering at the edge of the field and near contact.
export function attract(j) {
  const { x, y } = j.hub.position;
  let target, best = Infinity;
  for (const other of s.items) {
    if (other.gone || other.v <= j.v) continue;
    const d2 = (other.x - x) ** 2 + (other.y - y) ** 2;
    if (d2 < best) { best = d2; target = other; }
  }
  if (!target) return;
  const d = Math.sqrt(best), gap = d - j.r - target.r;
  if (gap <= 0 || gap >= 220) return;
  const pull = .00135 * (1 - gap / 220) * Math.min(1, gap / 20) / d;
  impulse(j, (target.x - x) * pull * (1000 / FPS) * (1000 / 60) / SUBSTEPS,
    (target.y - y) * pull * (1000 / FPS) * (1000 / 60) / SUBSTEPS);
}

function impulse(j, x, y) {
  function push(p) {
    Body.setVelocity(p, { x: p.velocity.x + x, y: p.velocity.y + y });
  }
  for (const p of j.parts) push(p);
  if (!j.hard) push(j.hub);
}

function flash(x, y, r, c) {
  s.effects.push({ k: 2, l: 1, x, y, r, c });
}

// Only the first impact of a launched meteor counts, even when several
// particles of the same jelly contact the floor in one solver step.
export function meteorContact({bodyA, bodyB}) {
  const a = bodyA.owner, b = bodyB.owner;
  if (a === b) return;
  for (const j of [a, b]) {
    if (!j?.meteor) continue;
    j.meteor = false;
    const { x, y } = j.hub.position;
    flash(x, y, j.r + 15, '#ffdc82');
    for (const other of s.items) {
      if (other === j || other.gone) continue;
      const dx = other.x - x, dy = other.y - y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const strength = 2.7 * (1 - d / (145 + j.r));
      if (strength > 0) impulse(other, dx / d * strength, (dy / d - .38) * strength);
    }
  }
}

function portals(p) {
  if (s.elapsed < p.ready || !s.shots) return;
  const wall = p.left ? L : W - L, sign = p.left ? 1 : -1;
  for (const j of s.items) {
    if (j.gone || s.elapsed < j.portalUntil) continue;
    const floorHit = Math.abs(j.x - p.floor) < 39 && j.y + j.r >= FLOOR - 3;
    const wallHit = Math.abs(j.y - p.height) < 39 && Math.abs(j.x - wall) <= j.r + 3;
    if (!floorHit && !wallHit) continue;
    const x = floorHit ? wall + sign * (j.r + 7) : p.floor;
    const y = floorHit ? p.height : FLOOR - j.r - 7;
    // A blocked exit waits until there is room for the entire mesh.
    if (s.items.some(k => k !== j && Math.hypot(k.x - x, k.y - y) < (k.r + j.r) * .94)) continue;
    flash(j.x, j.y, j.r, '#76ffff');
    wakePile();
    move(j, x, y, floorHit ? sign * 6 : -sign * 1.8, floorHit ? -1.6 : -6.5);
    j.skin = j.textPose = j.trail = null;
    flash(x, y, j.r, '#ffa6ff');
    j.portalUntil = s.elapsed + 2.5;
    p.ready = s.elapsed + .24;
    break;
  }
}

export function spaceTick() {
  if (s.portal) {
    slidePortals(s.portal);
    portals(s.portal);
  }
  if (!s.vortex) return;
  if (s.resting) wakePile();
  const elapsed = hole.duration - s.vortex;
  s.vortex--;
  if (elapsed < 12) return;
  for (const j of s.items) {
    const dx = j.x - hole.x, dy = j.y - hole.y;
    const d = Math.max(1, Math.hypot(dx, dy)), nx = dx / d, ny = dy / d;
    if (!s.vortex) {
      impulse(j, 4.5 * nx - .6 * j.vx, 3.8 * ny - .6 * j.vy + 1);
      continue;
    }
    // Steer the centre of mass toward a rotating orbit without hard
    // constraints, so contacts, deformation and merges remain physical.
    const inward = clamp((d - 32 - j.r) * .084, -3, 8);
    const spin = Math.min(5.4, d * .064) * Math.min(1, elapsed / 48);
    impulse(j, .16 * (-nx * inward - ny * spin - j.vx),
      .16 * (-ny * inward + nx * spin - j.vy) - .105);
  }
  if (!s.vortex) flash(hole.x, hole.y, 52, '#ffb8ff');
}
