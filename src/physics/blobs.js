import { endlessCore } from '../core/balance.js';
import { radiusFor } from '../core/rules.js';
import { clamp, session } from '../core/state.js';
import { Bodies, Body, Composite, Constraint } from './matter.js';

export const AIR_DRAG = 0.009;

// Normalized centers of the soft perimeter particles, in winding order.
const rings = new Map();
// Only new small circles on crowded boards use a lighter rim. Never
// remesh a live body or a saved one. Free flight uses this same profile.
function profile(shape, v) {
  if (shape !== 'square' && shape !== 'star' && shape !== 'triangle' && shape !== 'cane') {
    const count = rimCount(v);
    const n = session.items.length >= 18 && v <= 32 ? Math.max(6, count - 2) : count;
    if (!rings.has(n)) rings.set(n, makeProfile(shape,n));
    return rings.get(n);
  }
  if (!rings.has(shape)) rings.set(shape,makeProfile(shape));
  return rings.get(shape);
}
function makeProfile(shape, n) {
  if (shape === 'cane') return [
    [-.56,-.1],[-.52,-.41],[-.3,-.64],[.02,-.7],[.32,-.57],[.45,-.29],
    [.45,.02],[.45,.36],[.45,.7],
  ];
  const ring = (n, r, start = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = start + (2 * Math.PI * i) / n,
        d = typeof r === 'function' ? r(i) : r;
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
  if (shape === 'star') return ring(10, (i) => (i % 2 ? 0.39 : 0.82), -Math.PI / 2);
  if (shape === 'square' || shape === 'triangle') {
    const square = shape === 'square',
      corners = ring(square ? 4 : 3, square ? 0.78 : 0.8, square ? -Math.PI / 4 : -Math.PI / 2);
    return corners.flatMap(([x, y], i) => {
      const [u, w] = corners[(i + 1) % corners.length];
      return [0, 1 / 3, 2 / 3].map((f) => [x + (u - x) * f, y + (w - y) * f]);
    });
  }
  return ring(n, .55);
}
const rimCount = v => clamp(Math.round(7 + Math.log2(v)), 3, 14);
const bead = (shape) => shape === 'cane' ? .34 : (shape === 'circle' ? 0.42 : shape === 'star' ? 0.245 : 0.29);
function createBlob(x, y, v, pop, shape = 'circle') {
  if (shape === 'cane' && v !== 2 && v !== 4) shape = 'circle';
  return {
    shape,
    hard: !!session.winter,
    side: x < 180 ? -1 : 1,
    id: 0,
    v,
    r: radiusFor(v),
    x,
    y,
    vx: 0,
    vy: 0,
    top: y,
    sc: pop ? 0.7 : 1,
    sv: 0,
    gone: false,
    age: 0,
    parts: [],
    hub: null,
    cons: [],
  };
}
// Связанные частицы контура и упругое ядро не сталкиваются внутри одной фигуры.
function addBody(j, vx = 0, vy = 0, world = session.engine.world) {
  j.id = world === session.engine.world ? ++session.nextId : 1;
  if (j.hard) {
    const cane = j.shape === 'cane';
    const p = cane ? Body.create({
      parts: profile('cane').map(([x,y]) => Bodies.circle(j.x+x*j.r,j.y+y*j.r,j.r*.34,
        {density:.0008})), restitution:.52, friction:.08, frictionAir:AIR_DRAG,
    }) : Bodies.circle(
      j.x,
      j.y,
      j.r,
      { restitution: 0.52, friction: 0.08, frictionAir: AIR_DRAG, density: 0.0008 },
      40,
    );
    if (cane) {
      Body.setPosition(p, {x:j.x,y:j.y});
      for (const part of p.parts) part.owner = j;
    }
    p.owner = j;
    j.hub = p;
    j.parts = [p];
    Body.setVelocity(p, { x: vx, y: vy });
    Composite.add(world, p);
    if (world === session.engine.world) session.items.push(j);
    return;
  }
  const offsets = profile(j.shape, j.v),
    k = offsets.length,
    pr = j.r * bead(j.shape),
    g = -j.id;
  const o = {
    jellyParticle: true,
    restitution: 0.12 + 0.005 * j.r,
    friction: 0.025,
    frictionStatic: 0.02,
    frictionAir: AIR_DRAG,
    // Keep total rim mass independent of the number of particles.
    density: j.shape === 'circle' ? .0006 * (rimCount(j.v) / k) : .0006,
    slop: 0.5,
  };
  for (const [u, v] of offsets) {
    const p = Bodies.circle(j.x + u * j.r, j.y + v * j.r, pr, o);
    p.collisionFilter.group = g;
    Body.setInertia(p, Infinity);
    Body.setVelocity(p, { x: vx, y: vy });
    p.owner = j;
    j.parts.push(p);
  }
  // A larger solid core limits flattening while the rim stays elastic.
  // Compensate for area so stiffness does not also multiply the core mass.
  const core = j.shape === 'cane' ? .18 : !session.mode && !session.blitz ? endlessCore(j.v) : .44;
  const density = core > .44 ? .00025 * (.44 / core) ** 2 : .00025;
  const h = Bodies.circle(j.x, j.y, j.r * core, { ...o, density });
  h.collisionFilter.group = g;
  h.owner = j;
  Body.setInertia(h, Infinity);
  Body.setVelocity(h, { x: vx, y: vy });
  j.hub = h;
  const C = (a, b) =>
    j.cons.push(
      Constraint.create({ bodyA: a, bodyB: b, stiffness: 0.052 + j.r * 0.00065, damping: 0.14 }),
    );
  for (let i = 0; i < k; i++) {
    C(j.parts[i], j.parts[(i + 1) % k]);
    C(j.parts[i], h);
    if (j.shape !== 'circle') C(j.parts[i], j.parts[(i + 2) % k]);
    C(j.parts[i], j.parts[(i + Math.floor(k / 2)) % k]);
  }
  j.spokes = j.cons.filter((c) => c.bodyB === h);
  j.pressure = 0;
  j.compliance = clamp((j.r - 25) / 24, 0, 1.8);
  for (const c of j.cons) {
    if (j.shape === 'cane') c.stiffness = .28;
    c.jellyLink = true;
    c.rest = c.length;
    c.base = c.stiffness;
  }
  if (world === session.engine.world) session.items.push(j);
  Composite.add(world, [...j.parts, h, ...j.cons]);
}
// центр, скорость и верхняя точка тела — по частицам
function sync(j) {
  let sx = 0,
    sy = 0,
    vx = 0,
    vy = 0,
    tp = 1e9;
  const n = j.parts.length;
  for (const p of j.parts) {
    sx += p.position.x;
    sy += p.position.y;
    vx += p.velocity.x;
    vy += p.velocity.y;
    tp = Math.min(tp, p.position.y - (p.circleRadius || j.r));
  }
  j.x = sx / n;
  j.y = sy / n;
  j.vx = vx / n;
  j.vy = vy / n;
  j.top = tp;
}
function anim(j) {
  j.sv += (1 - j.sc) * 0.2;
  j.sv *= 0.8;
  j.sc += j.sv;
  if (Math.abs(j.sc - 1) + Math.abs(j.sv) < 0.00001) {
    j.sc = 1;
    j.sv = 0;
  }
  j.age++;
} // sc-всплеск при слиянии (только визуальный)

function removeBlob(j) {
  j.gone = true;
}
function pruneRemoved() {
  // Commit one batch between physics steps. Retain the order of survivors
  // and all level geometry; Matter rebuilds its detector on the next update.
  const world = session.engine.world;
  world.bodies = world.bodies.filter((body) => !body.owner?.gone);
  world.constraints = world.constraints.filter((link) => !link.bodyA?.owner?.gone && !link.bodyB?.owner?.gone);
  if (session.winter) session.winter.links = session.winter.links.filter(l => !l.bodyA.owner.gone && !l.bodyB.owner.gone);
  Composite.setModified(world, true, true, false);
  session.items = session.items.filter((j) => !j.gone);
}

export { addBody, anim, bead, createBlob, profile, pruneRemoved, removeBlob, sync };

