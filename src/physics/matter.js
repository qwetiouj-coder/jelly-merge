const { Engine, Bodies, Body, Composite, Events, Constraint } = globalThis.Matter;
export { Bodies, Body, Composite, Constraint, Engine, Events };

// Specialization of Matter.Constraint.solve (MIT, see vendor/matter.min.js).
// Jelly links join particle centers, so their lever arms and torques are zero.
// Retain Matter's order of operations, including damping on previous positions.
const solveGeneral = Constraint.solve;
Constraint.solve = function solveLink(link, scale) {
  if (!link.jellyLink) return solveGeneral(link, scale);
  const a = link.bodyA, b = link.bodyB;
  if (a.isStatic || b.isStatic) {
    if (a.isStatic && b.isStatic) return;
    return solveGeneral(link, scale);
  }
  const p = a.position, q = b.position, u = a.positionPrev, v = b.positionPrev;
  const dx = p.x - q.x, dy = p.y - q.y;
  const length = Math.max(Constraint._minLength, Math.sqrt(dx * dx + dy * dy));
  const stretch = ((length - link.length) / length) * (link.stiffness * scale * scale);
  const fx = dx * stretch, fy = dy * stretch;
  const nx = dx / length, ny = dy / length;
  const speed = nx * ((q.x - v.x) - (p.x - u.x)) + ny * ((q.y - v.y) - (p.y - u.y));
  const damp = link.damping * scale;
  const tx = damp * nx * speed, ty = damp * ny * speed;
  const sum = a.inverseMass + b.inverseMass;
  const wa = a.inverseMass / sum, wb = b.inverseMass / sum;
  a.constraintImpulse.x -= fx * wa;
  a.constraintImpulse.y -= fy * wa;
  p.x -= fx * wa;
  p.y -= fy * wa;
  u.x -= tx * wa;
  u.y -= ty * wa;
  b.constraintImpulse.x += fx * wb;
  b.constraintImpulse.y += fy * wb;
  q.x += fx * wb;
  q.y += fy * wb;
  v.x += tx * wb;
  v.y += ty * wb;
};

// Matter.Resolver fast path for dense, non-rotating particle contacts.
// Prepare invariant data once for all velocity iterations. Leave rotating
// obstacles, rigid balls, sensors and unrelated Matter worlds to Matter.
const { Resolver, Common } = globalThis.Matter;
const generalVelocity = Resolver.solveVelocity;
const prepareVelocity = Resolver.preSolveVelocity;
const denseWorlds = new WeakMap();
export function optimizeContacts(engine) {
  denseWorlds.set(engine.pairs.list, { rows: [], ready: false });
}
Resolver.preSolveVelocity = function prepare(pairs) {
  const cache = denseWorlds.get(pairs);
  if (!cache) return prepareVelocity(pairs);
  cache.ready = false;
  const rows = cache.rows;
  rows.length = pairs.length < 160 ? 0 : pairs.length;
  if (!rows.length) return prepareVelocity(pairs);
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i], c = pair.collision, a = c.parentA, b = c.parentB;
    if (!pair.isActive || pair.isSensor || a.inverseInertia || b.inverseInertia ||
        a.angle !== a.anglePrev || b.angle !== b.anglePrev || a.isSleeping || b.isSleeping) {
      rows.length = 0;
      return prepareVelocity(pairs);
    }
  }
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i], c = pair.collision, a = c.parentA, b = c.parentB;
    const r = rows[i] ??= {};
    r.p = a.position;
    r.q = b.position;
    r.u = a.positionPrev;
    r.v = b.positionPrev;
    r.ma = a.inverseMass;
    r.mb = b.inverseMass;
    r.nx = c.normal.x;
    r.ny = c.normal.y;
    r.tx = c.tangent.x;
    r.ty = c.tangent.y;
    r.contacts = pair.activeContacts;
    r.share = (1 / r.contacts.length) / (r.ma + r.mb);
    r.bounce = 1 + pair.restitution;
    r.separation = pair.separation;
    r.friction = pair.friction;
    r.grip = pair.friction * pair.frictionStatic;
    // Warm-start only translations here. All inverse inertias are zero.
    for (let k = 0; k < r.contacts.length; k++) {
      const contact = r.contacts[k];
      const n = contact.normalImpulse, t = contact.tangentImpulse;
      if (!n && !t) continue;
      const dx = r.nx * n + r.tx * t, dy = r.ny * n + r.ty * t;
      r.u.x += dx * r.ma;
      r.u.y += dy * r.ma;
      r.v.x -= dx * r.mb;
      r.v.y -= dy * r.mb;
    }
  }
  cache.ready = true;
};
Resolver.solveVelocity = function velocity(pairs, delta) {
  const cache = denseWorlds.get(pairs);
  if (!cache?.ready) return generalVelocity(pairs, delta);
  const rows = cache.rows;
  const t = delta / Common._baseDelta;
  const cube = t * t * t, normalLimit = -Resolver._restingThresh * t;
  const tangentLimit = Resolver._restingThreshTangent;
  const factor = Resolver._frictionNormalMultiplier * t;
  for (let i = 0; i < pairs.length; i++) {
    const r = rows[i];
    const x = (r.p.x - r.u.x) - (r.q.x - r.v.x);
    const y = (r.p.y - r.u.y) - (r.q.y - r.v.y);
    const vn = x * r.nx + y * r.ny, vt = x * r.tx + y * r.ty;
    const threshold = Math.min(1, Math.max(0, r.separation + vn)) * (r.grip * factor);
    const sliding = Math.abs(vt) > threshold;
    const limit = sliding ? Math.abs(vt) : Resolver._frictionMaxStatic;
    const friction = sliding ? Math.sign(vt) * Math.min(limit, r.friction * cube) : vt;
    for (let k = 0; k < r.contacts.length; k++) {
      const contact = r.contacts[k];
      let normal = r.bounce * vn * r.share, tangent = friction * r.share;
      if (vn < normalLimit) contact.normalImpulse = 0;
      else {
        const old = contact.normalImpulse;
        contact.normalImpulse = Math.min(0, old + normal);
        normal = contact.normalImpulse - old;
      }
      if (Math.abs(vt) > tangentLimit) contact.tangentImpulse = 0;
      else {
        const old = contact.tangentImpulse;
        contact.tangentImpulse = Math.max(-limit, Math.min(limit, old + tangent));
        tangent = contact.tangentImpulse - old;
      }
      const dx = r.nx * normal + r.tx * tangent, dy = r.ny * normal + r.ty * tangent;
      r.u.x += dx * r.ma;
      r.u.y += dy * r.ma;
      r.v.x -= dx * r.mb;
      r.v.y -= dy * r.mb;
    }
  }
};

// Matter projects each polygon onto each edge normal. The jelly particles
// are regular, non-rotating polygons with the same initial orientation.
// For matching side counts only the endpoints of the two opposite edges
// can be extrema. Test both endpoints to preserve rounding and tie order.
const { Collision } = globalThis.Matter;
const generalAxes = Collision._overlapAxes;
function project(p, axis) {
  return p.x * axis.x + p.y * axis.y;
}
Collision._overlapAxes = function particleAxes(out, a, b, axes) {
  const half = axes.length;
  if (a.length !== half * 2 || b.length !== a.length ||
      !a[0].body.jellyParticle || !b[0].body.jellyParticle || a[0].body.angle || b[0].body.angle)
    return generalAxes(out, a, b, axes);
  let min = Infinity, best;
  for (let i = 0; i < half; i++) {
    const axis = axes[i], j = i + half, k = j + 1 === a.length ? 0 : j + 1;
    const minA = Math.min(project(a[i], axis), project(a[i + 1], axis));
    const maxB = Math.max(project(b[j], axis), project(b[k], axis));
    const minB = Math.min(project(b[i], axis), project(b[i + 1], axis));
    const maxA = Math.max(project(a[j], axis), project(a[k], axis));
    const depth = Math.min(maxA - minB, maxB - minA);
    if (depth < min) {
      min = depth;
      best = axis;
      if (min <= 0) break;
    }
  }
  out.axis = best;
  out.overlap = min;
};

// Iterations use the same contacts and normals. Gather the inputs once so
// the inner solver only needs the impulses and the updated separation.
const generalPosition = Resolver.solvePosition;
const preparePosition = Resolver.preSolvePosition;
Resolver.preSolvePosition = function preparePositions(pairs) {
  preparePosition(pairs);
  const cache = denseWorlds.get(pairs);
  if (!cache) return;
  const rows = cache.positions ??= [];
  rows.length = pairs.length >= 96 ? pairs.length : 0;
  for (let i = 0; i < rows.length; i++) {
    const pair = pairs[i], c = pair.collision, a = c.parentA, b = c.parentB;
    if (!pair.isActive || pair.isSensor || a.isSleeping || b.isSleeping) {
      rows.length = 0;
      return;
    }
    const r = rows[i] ??= {};
    r.pair = pair;
    r.a = a.positionImpulse;
    r.b = b.positionImpulse;
    r.nx = c.normal.x;
    r.ny = c.normal.y;
    r.px = c.penetration.x;
    r.py = c.penetration.y;
    r.slop = pair.slop;
    r.ma = a.isStatic ? 0 : Resolver._positionDampen / a.totalContacts;
    r.mb = b.isStatic ? 0 : Resolver._positionDampen / b.totalContacts;
    r.factor = a.isStatic || b.isStatic ? 2 : 1;
  }
};
Resolver.solvePosition = function positions(pairs, delta, damping) {
  const rows = denseWorlds.get(pairs)?.positions;
  if (!rows?.length || damping !== 1) return generalPosition(pairs, delta, damping);
  const scale = Math.min(1, delta / Common._baseDelta);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    r.separation = r.nx * (r.b.x + r.px - r.a.x) + r.ny * (r.b.y + r.py - r.a.y);
  }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    r.pair.separation = r.separation;
    const d = (r.separation - r.slop * scale) * r.factor;
    const x = r.nx * d, y = r.ny * d;
    r.a.x += x * r.ma;
    r.a.y += y * r.ma;
    r.b.x -= x * r.mb;
    r.b.y -= y * r.mb;
  }
};
// Keep pair keys numeric while both ids fit in 16 bits. The ordered
// combination is unique and exactly representable even in a long run.
const { Pair, Pairs } = globalThis.Matter;
const originalId = Pair.id;
Pair.id = function pairId(a, b) {
  if (!a.jellyParticle || !b.jellyParticle || a.id >= 65536 || b.id >= 65536)
    return originalId(a, b);
  const larger = Math.max(a.id,b.id);
  return larger * larger + Math.min(a.id,b.id);
};

// Compact ended contacts once rather than splicing the middle of a large
// array for each disappearance. Keep list order and the three event queues.
const updatePairs = Pairs.update;
Pairs.update = function update(pairs, collisions, timestamp) {
  const { list, table, collisionStart, collisionEnd, collisionActive } = pairs;
  if (!denseWorlds.has(list) || list.length < 96) return updatePairs(pairs, collisions, timestamp);
  collisionStart.length = collisionEnd.length = collisionActive.length = 0;
  for (let i = 0; i < list.length; i++) list[i].confirmedActive = false;
  for (let i = 0; i < collisions.length; i++) {
    const collision = collisions[i];
    let pair = collision.pair;
    if (pair) {
      (pair.isActive ? collisionActive : collisionStart).push(pair);
      Pair.update(pair, collision, timestamp);
      pair.confirmedActive = true;
    } else {
      pair = Pair.create(collision, timestamp);
      table[pair.id] = pair;
      collisionStart.push(pair);
      list.push(pair);
    }
  }
  let live = 0;
  for (let i = 0; i < list.length; i++) {
    const pair = list[i];
    if (!pair.confirmedActive) {
      Pair.setActive(pair, false, timestamp);
      collisionEnd.push(pair);
      if (!pair.collision.bodyA.isSleeping && !pair.collision.bodyB.isSleeping) {
        delete table[pair.id];
        continue;
      }
    }
    list[live++] = pair;
  }
  list.length = live;
};

// A translated rim particle retains its extrema. Keep vertex references
// rather than adding the velocity to old bounds (which would accumulate
// rounding error). Rotating and compound bodies use Matter's full scan.
const { Bounds } = globalThis.Matter;
const updateBounds = Bounds.update;
Bounds.update = function particleBounds(bounds, vertices, velocity) {
  const body = vertices[0]?.body;
  if (!velocity || !body?.jellyParticle || body.angle || body.angularVelocity ||
      body.vertices !== vertices || body.parts.length !== 1) {
    if (body?.jellyParticle) body.extrema = null;
    return updateBounds(bounds, vertices, velocity);
  }
  let edges = body.extrema;
  if (!edges || edges.vertices !== vertices) {
    let left = vertices[0], right = left, top = left, bottom = left;
    for (const p of vertices) {
      if (p.x < left.x) left = p;
      if (p.x > right.x) right = p;
      if (p.y < top.y) top = p;
      if (p.y > bottom.y) bottom = p;
    }
    edges = body.extrema = { vertices, left, right, top, bottom };
  }
  bounds.min.x = edges.left.x + Math.min(0, velocity.x);
  bounds.max.x = edges.right.x + Math.max(0, velocity.x);
  bounds.min.y = edges.top.y + Math.min(0, velocity.y);
  bounds.max.y = edges.bottom.y + Math.max(0, velocity.y);
};
