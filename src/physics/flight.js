import { quakeGravity } from './hazards.js';
import { Mode } from '../core/modes.js';
import { floorY, insetAt, radiusFor } from '../core/rules.js';
import { FPS, PHYSICS_MS, SUBSTEPS, input, session } from '../core/state.js';
import { L, TOP, W } from '../core/viewport.js';
import { AIR_DRAG, bead, profile } from './blobs.js';
import { density, dragInWater, liftInWater, submerged } from './water.js';
import { hitsCross } from './cross.js';

// Without external contacts each particle experiences the same acceleration.
// Mirror Matter's integration until the floor. Return null if a side rebound,
// non-uniform force or obstacle requires the full deformable simulation.
function freeFlight(pj, speed, limit) {
  const { mode, engine, elapsed } = session;
  if ((mode === Mode.MAGNET && pj.v <= 4) || mode === Mode.RESIN || mode === Mode.BOWL || mode === Mode.BUTTON || engine.wild?.gears || engine.wild?.drop || engine.wild?.stem) return null;
  if (session.winter?.ice || session.winter?.man || pj.shape === 'cane') return null;
  if (mode === Mode.ATTRACTION) return null;
  if (mode === Mode.PIPES && pj.v <= 8) return null;
  if (mode === Mode.GOLD && session.items.some(j => j.gold)) return null;
  if (session.vessels || engine.wedges || engine.bridge || engine.stones?.length) return null;
  if (session.wind || engine.shelves || engine.float || mode === Mode.LEDGES ||
      mode === Mode.SLOPE || mode === Mode.GRAVITY) return null;
  const gravity = engine.gravity;
  const dt = PHYSICS_MS;
  const scale = dt / globalThis.Matter.Common._baseDelta;
  const drag = 1 - AIR_DRAG * scale;
  const fall = gravity.y * gravity.scale * dt * dt;
  const r = radiusFor(pj.v);
  let bottom = r, width = r;
  if (!pj.hard && !engine.rotor) {
    const pr = bead(pj.shape) * r;
    bottom = width = r * 0.44;
    for (const [u, v] of profile(pj.shape, pj.v)) {
      bottom = Math.max(bottom, v * r + pr);
      width = Math.max(width, Math.abs(u) * r + pr);
    }
  }
  const rho = mode === Mode.WATER ? density(r) : 0;
  const floor = floorY() - bottom;
  const left = mode === Mode.DIVIDER && pj.x > 180 ? 185 : L;
  const right = mode === Mode.DIVIDER && pj.x < 180 ? 175 : W - L;
  const points = [];
  let x = pj.x, y = TOP, vx = input.dx * speed * scale, vy = input.dy * speed * scale;
  for (let i = 0; i < limit; i++) {
    const depth = rho ? submerged(y, r) : 0;
    const friction = depth ? dragInWater(depth) * dt * dt / scale : 0;
    vx *= drag - friction;
    if (mode === Mode.QUAKE)
      vx += quakeGravity((engine.wild.tick || 0) + 1 + Math.floor(i / SUBSTEPS)) * gravity.scale * dt * dt;
    vy = vy * (drag - friction) + fall * (depth ? 1 - liftInWater(depth, rho) : 1);
    x += vx;
    y += vy;
    const inset = engine.sides ? insetAt(elapsed + (i + 1) / (FPS * SUBSTEPS)) : 0;
    const wall = x <= left + width + inset || x >= right - width - inset;
    if (wall && !engine.rotor) return null;
    const hit = wall || y >= floor || (depth && vy <= 0) || (engine.rotor && hitsCross(x, y, r, i + 1));
    if ((i + 1) % SUBSTEPS === 0 || hit) points.push([x, y]);
    if (hit) break;
  }
  return points;
}

export { freeFlight };
