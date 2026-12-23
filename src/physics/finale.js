import { addScore } from '../core/storage.js';
import { Mode } from '../core/modes.js';
import { FPS, SUBSTEPS, clamp, session as s } from '../core/state.js';
import { L, W, LINE, FLOOR } from '../core/viewport.js';
import { Bodies, Body, Composite } from './matter.js';
import { wakePile } from './pile.js';

export const teeth = 8;
export const gearScale = 4 / 3;
export const gearRadius = Math.ceil(42 * gearScale);
export const flightTicks = 26;
function gearAt(x, y, dir, options, source) {
  const g = { x, y, tx: x, ty: y, angle: 0, dir };
  if (source) {
    g.x = source.x; g.y = source.y;
    g.tx = source.tx; g.ty = source.ty;
    g.angle = source.angle;
  }
  const parts = [Bodies.circle(0, 0, 30.5 * gearScale, options)];
  for (let i = 0; i < teeth; i++) {
    const angle = i * 2 * Math.PI / teeth;
    parts.push(Bodies.rectangle(34 * gearScale * Math.cos(angle), 34 * gearScale * Math.sin(angle),
      15 * gearScale, 18 * gearScale,
      { ...options, angle, chamfer: { radius: 3 * gearScale } }));
  }
  g.body = Body.create({ parts, isStatic: true });
  Body.setPosition(g.body, { x: g.x, y: g.y });
  Body.setAngle(g.body, g.angle);
  return g;
}

export function installFinale(e, options, preview) {
  const live = preview ? s.engine.wild : null;
  const wall = { ...options, jungleWall: true };
  if (s.mode === Mode.GOLD && live) {
    const gold = s.items.find(j => j.gold);
    if (gold) Composite.add(e.world, Bodies.circle(gold.x, gold.y, gold.r, wall, 40));
  }
  if (s.mode === Mode.GEARS) {
    const gears = e.wild.gears = [
      gearAt(93, 355, 1, wall, live?.gears[0]),
      gearAt(267, 478, -1, wall, live?.gears[1]),
    ];
    Composite.add(e.world, gears.map(g => g.body));
  } else if (s.mode === Mode.COLLECTOR) {
    const body = Bodies.circle(180, FLOOR - 17, 17, { ...wall, collector: true }, 32);
    e.wild.drop = { body, total: live?.drop.total ?? 0, pending: [], flights: [], pulse: 0 };
    if (live) growDrop(e.wild.drop);
    Composite.add(e.world, body);
  }
}

// Drag targets can jump across the screen between pointer events. Move the
// collider continuously and keep both wheels inside the playable region.
export function turnGears(gears) {
  for (const g of gears) {
    const other = g === gears[0] ? gears[1] : gears[0];
    const dx = clamp(g.tx, L + gearRadius + 2, W - L - gearRadius - 2) - g.x;
    const dy = clamp(g.ty, LINE + gearRadius + 10, FLOOR - gearRadius - 3) - g.y;
    const step = Math.min(1, (5 / SUBSTEPS) / (Math.hypot(dx, dy) || 1));
    const x = g.x + dx * step, y = g.y + dy * step;
    if (Math.hypot(x - other.x, y - other.y) >= gearRadius * 2 + 2) {
      g.x = x;
      g.y = y;
    } else {
      g.tx = g.x;
      g.ty = g.y;
    }
    g.angle += g.dir * 1.25 / (FPS * SUBSTEPS);
    Body.setPosition(g.body, { x: g.x, y: g.y }, true);
    Body.setAngle(g.body, g.angle, true);
  }
}

// Even at rest the gears keep turning. Wake the soft bodies before
// the teeth can reach a particle on the next frame of a drag.
export function gearsNearPile(gears) {
  for (const g of gears) {
    for (const p of s.engine.world.bodies) {
      if (!p.owner) continue;
      const r = gearRadius + 7 + p.circleRadius;
      const dx = g.x - p.position.x, dy = g.y - p.position.y;
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}

function growDrop(drop) {
  const radius = 17 + 0.72 * Math.sqrt(drop.total);
  const factor = radius / drop.body.circleRadius;
  Body.scale(drop.body, factor, factor);
  Body.setPosition(drop.body, { x: 180, y: FLOOR - radius });
}

// A batch stores the launch schedule for one burst. Each point has its own
// flight, without allocating a particle object for every point of a big blob.
export function sendPoints(drop, j) {
  const duration = Math.min(72, Math.ceil(4 * Math.sqrt(j.v)));
  drop.flights.push({ x: j.x, y: j.y, r: j.r, count: j.v, age: 0, arrived: 0, duration });
}

function collect(drop) {
  if (drop.pulse) drop.pulse--;
  if (!drop.flights.length) return;
  let points = 0, active = 0;
  for (const f of drop.flights) {
    const elapsed = ++f.age - flightTicks;
    const arrived = clamp(Math.ceil((elapsed + 1) * f.count / f.duration), 0, f.count);
    points += arrived - f.arrived;
    f.arrived = arrived;
    if (arrived < f.count) drop.flights[active++] = f;
  }
  drop.flights.length = active;
  if (!points) return;
  if (!drop.pulse) drop.pulse = 18;
  drop.total += points;
  addScore(points);
  growDrop(drop);
  if (s.resting) wakePile();
  if (!active || drop.pulse % 5 === 0) s.dirty = true;
}

// All carriers pass the curse simultaneously. A healed carrier cannot
// receive it back in the same wave, and each target is picked only once.
function spread() {
  const carriers = s.items.filter(j => j.cursed);
  const available = s.items.filter(j => !j.cursed && !j.gone);
  for (const j of carriers) {
    const distance = b => Math.hypot(b.x - j.x, b.y - j.y) - b.r;
    available.sort((a, b) => distance(a) - distance(b));
    for (const b of available.splice(0, 2)) b.cursed = true;
    j.cursed = false;
  }
  wakePile();
}

export function finaleTick(thrown) {
  if (s.mode === Mode.CURSE && thrown && s.shots % 5 === 0) spread();
  if (s.mode === Mode.COLLECTOR) collect(s.engine.wild.drop);
  if (s.mode !== Mode.GOLD || s.resting) return;
  for (const j of s.items) {
    if (j.gold || j.y + j.r < FLOOR - 12) continue;
    const drift = Math.min(0.10, 0.95 - j.vx);
    if (drift <= 0) continue;
    for (const p of [...j.parts, j.hub])
      Body.setVelocity(p, { x: p.velocity.x + drift, y: p.velocity.y });
  }
}
