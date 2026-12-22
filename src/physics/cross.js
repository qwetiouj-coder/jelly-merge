import { FPS, SUBSTEPS, input, session } from '../core/state.js';
import { FLOOR, L, TOP, W } from '../core/viewport.js';
import { AIR_DRAG } from './blobs.js';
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

// Until first impact all particles share the same free flight. Integrate their
// center at Matter's timestep, testing against the future angle at each step.
function predictCross(pj, speed) {
  const { gravity, rotor } = session.engine;
  const dt = 1000 / (FPS * SUBSTEPS);
  const scale = dt / globalThis.Matter.Common._baseDelta;
  const drag = 1 - AIR_DRAG * scale;
  const fall = gravity.y * gravity.scale * dt * dt;
  const points = [];
  let x = pj.x, y = TOP, vx = input.dx * speed * scale, vy = input.dy * speed * scale;
  const r = pj.r;
  for (let i = 0; i < 350; i++) {
    vx *= drag;
    vy = vy * drag + fall;
    x += vx;
    y += vy;
    const angle = rotor[0].angle + (i + 1) * turn;
    const hit = x <= L + r || x >= W - L - r || y >= FLOOR - r ||
      (y >= cy - reach - r && nearBlade(x, y, r, Math.cos(angle), Math.sin(angle)));
    if (i % SUBSTEPS === 0 || hit) points.push([x, y]);
    if (hit) break;
  }
  return points;
}

export { createCross, crossNearPile, predictCross, rotateCross };
