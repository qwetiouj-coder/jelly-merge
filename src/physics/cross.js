import { SUBSTEPS, session } from '../core/state.js';
import { Bodies, Body } from './matter.js';

const cx = 180, cy = 420, arm = 115, halfWidth = 12, corner = 8;
const turn = 0.003; // radians per physics substep
const reach = Math.hypot(arm, halfWidth);

function createCross(options, angle) {
  return [angle, angle + Math.PI / 2].map((a) =>
    Bodies.rectangle(cx, cy, 2 * arm, 2 * halfWidth, {
      ...options, angle: a, chamfer: { radius: corner },
    }),
  );
}

function rotateCross(engine) {
  for (const p of engine.rotor) Body.setAngle(p, p.angle + turn, true);
}

// Fold both blades into one rounded rectangle in the rotor's local coordinates.
function nearBlade(x, y, radius, cos, sin) {
  const dx = x - cx, dy = y - cy;
  const u = Math.abs(dx * cos + dy * sin), v = Math.abs(dy * cos - dx * sin);
  const a = Math.max(0, Math.max(u, v) - arm + corner);
  const b = Math.max(0, Math.min(u, v) - halfWidth + corner);
  return a * a + b * b <= (radius + corner) ** 2;
}

function crossNearPile() {
  const angle = session.engine.rotor[0].angle;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  // Wake before either substep can touch even a deformed rim.
  const margin = 2 + reach * turn * SUBSTEPS;
  for (const p of session.engine.world.bodies) {
    if (!p.owner) continue;
    const r = p.circleRadius + margin;
    if (p.position.y > cy + reach + r) continue;
    if (nearBlade(p.position.x, p.position.y, r, cos, sin)) return true;
  }
  return false;
}

function hitsCross(x, y, radius, step) {
  if (y < cy - reach - radius) return false;
  const angle = session.engine.rotor[0].angle + step * turn;
  return nearBlade(x, y, radius, Math.cos(angle), Math.sin(angle));
}

export { createCross, crossNearPile, hitsCross, rotateCross };
