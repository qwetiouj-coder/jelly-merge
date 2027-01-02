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
  denseWorlds.set(engine.pairs.list, { engine, rows: [], positions: [], ready: false });
}
Resolver.preSolveVelocity = function prepare(pairs) {
  const cache = denseWorlds.get(pairs);
  if (!cache?.ready) return prepareVelocity(pairs);
  const rows = cache.rows;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    r.separation = pairs[i].separation;
    warm(r, r.first);
    if (r.second) warm(r, r.second);
  }
};
function warm(r, contact) {
  const n = contact.normalImpulse, t = contact.tangentImpulse;
  if (!n && !t) return;
  const dx = r.nx * n - r.ny * t, dy = r.ny * n + r.nx * t;
  r.u.x += dx * r.ma;
  r.u.y += dy * r.ma;
  r.v.x -= dx * r.mb;
  r.v.y -= dy * r.mb;
}
function applyImpulse(r, contact, normal, tangent, limit, fast, slip) {
  if (fast) contact.normalImpulse = 0;
  else {
    const old = contact.normalImpulse;
    contact.normalImpulse = Math.min(0, old + normal);
    normal = contact.normalImpulse - old;
  }
  if (slip) contact.tangentImpulse = 0;
  else {
    const old = contact.tangentImpulse;
    contact.tangentImpulse = Math.max(-limit, Math.min(limit, old + tangent));
    tangent = contact.tangentImpulse - old;
  }
  const dx = r.nx * normal - r.ny * tangent, dy = r.ny * normal + r.nx * tangent;
  r.u.x += dx * r.ma;
  r.u.y += dy * r.ma;
  r.v.x -= dx * r.mb;
  r.v.y -= dy * r.mb;
}
Resolver.solveVelocity = function velocity(pairs, delta) {
  const cache = denseWorlds.get(pairs);
  if (!cache?.ready) return generalVelocity(pairs, delta);
  const rows = cache.rows;
  const t = delta / Common._baseDelta;
  const cube = t * t * t, normalLimit = -Resolver._restingThresh * t;
  const tangentLimit = Resolver._restingThreshTangent;
  const factor = Resolver._frictionNormalMultiplier * t;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const x = (r.p.x - r.u.x) - (r.q.x - r.v.x);
    const y = (r.p.y - r.u.y) - (r.q.y - r.v.y);
    const vn = x * r.nx + y * r.ny, vt = y * r.nx - x * r.ny;
    const threshold = Math.min(1, Math.max(0, r.separation + vn)) * (r.grip * factor);
    const sliding = Math.abs(vt) > threshold;
    const limit = sliding ? Math.abs(vt) : Resolver._frictionMaxStatic;
    const friction = sliding ? Math.sign(vt) * Math.min(limit, r.friction * cube) : vt;
    const normal = r.bounce * vn * r.share, tangent = friction * r.share;
    const fast = vn < normalLimit, slip = Math.abs(vt) > tangentLimit;
    applyImpulse(r, r.first, normal, tangent, limit, fast, slip);
    if (r.second) applyImpulse(r, r.second, normal, tangent, limit, fast, slip);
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
      out.index = i;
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
  const rows = cache.positions, velocities = cache.rows;
  cache.ready = pairs.length >= 160;
  cache.remaining = cache.engine.positionIterations;
  rows.length = pairs.length >= 96 ? pairs.length : 0;
  velocities.length = cache.ready ? pairs.length : 0;
  for (let i = 0; i < rows.length; i++) {
    const pair = pairs[i], c = pair.collision, a = c.parentA, b = c.parentB;
    if (!pair.isActive || pair.isSensor || a.isSleeping || b.isSleeping) {
      cache.ready = false;
      rows.length = velocities.length = 0;
      return;
    }
    const r = rows[i] ??= { a:null, b:null, nx:0, ny:0, px:0, py:0,
      slop:0, ma:0, mb:0, factor:0, separation:0 };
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
    if (!cache.ready) continue;
    if (a.inverseInertia || b.inverseInertia || a.angle !== a.anglePrev || b.angle !== b.anglePrev ||
        !pair.activeContacts.length || pair.activeContacts.length > 2) {
      cache.ready = false;
      velocities.length = 0;
      continue;
    }
    // Position vectors are mutated in place by the constraint solver.
    // Read their coordinates only after that pass, in preSolveVelocity.
    const v = velocities[i] ??= { p:null, q:null, u:null, v:null, first:null, second:null,
      ma:0, mb:0, nx:0, ny:0, share:0, bounce:0, separation:0, friction:0, grip:0 };
    v.p = a.position;
    v.q = b.position;
    v.u = a.positionPrev;
    v.v = b.positionPrev;
    v.ma = a.inverseMass;
    v.mb = b.inverseMass;
    v.nx = r.nx;
    v.ny = r.ny;
    v.first = pair.activeContacts[0];
    v.second = pair.activeContacts[1];
    v.share = (1 / pair.activeContacts.length) / (v.ma + v.mb);
    v.bounce = 1 + pair.restitution;
    v.friction = pair.friction;
    v.grip = pair.friction * pair.frictionStatic;
  }
};
Resolver.solvePosition = function positions(pairs, delta, damping) {
  const cache = denseWorlds.get(pairs);
  const rows = cache?.positions;
  if (!rows?.length || damping !== 1) return generalPosition(pairs, delta, damping);
  const scale = Math.min(1, delta / Common._baseDelta);
  // No code observes intermediate separation values between Matter's
  // position iterations. Only the last one feeds the velocity solver.
  const last = --cache.remaining === 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    r.separation = r.nx * (r.b.x + r.px - r.a.x) + r.ny * (r.b.y + r.py - r.a.y);
  }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (last) pairs[i].separation = r.separation;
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

// Keep Matter's impulses when the supporting vertices stay the same.
// An active pair already owns its collision and contact objects. Refresh
// material properties too, since a previously frozen particle can thaw.
function refreshPair(pair, collision, timestamp) {
  const contacts = pair.activeContacts, supports = collision.supports;
  if (!pair.isActive || pair.collision !== collision || !contacts.length ||
      contacts.length !== supports.length || contacts[0].vertex !== supports[0] ||
      (contacts.length === 2 && contacts[1].vertex !== supports[1]))
    return Pair.update(pair, collision, timestamp);
  const a = collision.parentA, b = collision.parentB;
  pair.timeUpdated = timestamp;
  pair.separation = collision.depth;
  pair.inverseMass = a.inverseMass + b.inverseMass;
  pair.friction = Math.min(a.friction, b.friction);
  pair.frictionStatic = Math.max(a.frictionStatic, b.frictionStatic);
  pair.restitution = Math.max(a.restitution, b.restitution);
  pair.slop = Math.max(a.slop, b.slop);
}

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
      refreshPair(pair, collision, timestamp);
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
const projections = Symbol('projections');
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
  if (edges[projections]) edges[projections][0]=0;
  bounds.min.x = edges.left.x + Math.min(0, velocity.x);
  bounds.max.x = edges.right.x + Math.max(0, velocity.x);
  bounds.min.y = edges.top.y + Math.min(0, velocity.y);
  bounds.max.y = edges.bottom.y + Math.max(0, velocity.y);
};

// For matching, unrotated particle polygons Matter's two SAT passes test
// the same axes in the same order. Share a pass only when the axes match
// exactly. Different radii, walls and rigid shapes retain the full solver.
const collide = Collision.collides;
const { Vertices } = globalThis.Matter;
const overlap = {};

// Share projections between neighbours until the next movement. Bounds
// are updated whenever Matter translates the vertices. A symbol keeps
// these derived values out of both checkpoint formats.
function intervals(body) {
  const edges = body.extrema;
  const v = body.vertices, axes = body.axes, half = axes.length;
  // Slot zero is the validity flag, followed by min/max pairs.
  const ranges = edges[projections] ??= new Float64Array(half*2 + 1);
  if (ranges[0]) return ranges;
  for (let i=0; i<half; i++) {
    const axis=axes[i], j=i+half, k=j+1===v.length ? 0 : j+1;
    ranges[2*i+1]=Math.min(project(v[i],axis),project(v[i+1],axis));
    ranges[2*i+2]=Math.max(project(v[j],axis),project(v[k],axis));
  }
  ranges[0]=1;
  return ranges;
}
function sharedOverlap(out,a,b) {
  const u=intervals(a), v=intervals(b);
  let min=Infinity, best=0;
  for (let i=1; i<u.length; i+=2) {
    const d=Math.min(u[i+1]-v[i],v[i+1]-u[i]);
    if (d<min) {
      min=d;
      best=(i-1)/2;
      if (min<=0) break;
    }
  }
  out.overlap=min;
  out.index=best;
  out.axis=a.axes[best];
}

// For identical polygons the separating normal belongs to an edge on
// both bodies. The extremal vertex and its closest neighbour are the two
// endpoints. Use Matter's distance expression and lowest-index tie break.
function facingEdge(body, vertices, index, nx, ny) {
  const next = index + 1 === vertices.length ? 0 : index + 1;
  const a = vertices[index], b = vertices[next], p = body.position;
  const da = nx * (p.x - a.x) + ny * (p.y - a.y);
  const db = nx * (p.x - b.x) + ny * (p.y - b.y);
  return db < da || (db === da && next === 0) ? next : index;
}
function collectEdge(c, count, a, b, index, sign) {
  const vertices = b.vertices, supports = c.supports, n = c.normal;
  const next = index + 1 === vertices.length ? 0 : index + 1;
  const first = facingEdge(a, vertices, index, n.x * sign, n.y * sign);
  const second = first === index ? next : index;
  if (Vertices.contains(a.vertices, vertices[first])) supports[count++] = vertices[first];
  if (count < 2 && Vertices.contains(a.vertices, vertices[second])) supports[count++] = vertices[second];
  // When neither polygon contains a vertex, Matter uses the last search.
  if (!count && sign === -1) supports[count++] = vertices[first];
  return count;
}
Collision.collides = function collideBeads(a, b, pairs) {
  if (!pairs || !a.jellyParticle || !b.jellyParticle || !a.circleRadius || !b.circleRadius)
    return collide(a, b, pairs);
  // Matter expands bounds by velocity. Reject disjoint circumcircles before
  // projecting the polygons. Circle vertices are rounded to 0.001 units.
  const dx = a.position.x-b.position.x, dy = a.position.y-b.position.y;
  const reach = a.circleRadius+b.circleRadius+.002;
  if (dx*dx+dy*dy > reach*reach) return null;
  if (a.circleRadius !== b.circleRadius || a.angle || b.angle ||
      a.axes.length !== b.axes.length || a.vertices.length !== a.axes.length * 2 ||
      b.vertices.length !== a.vertices.length) return collide(a, b, pairs);
  for (let i = 0; i < a.axes.length; i++) {
    const u = a.axes[i], v = b.axes[i];
    if (u.x !== v.x || u.y !== v.y) return collide(a, b, pairs);
  }
  // On equal depths Matter chooses the second body's axis.
  if (a.extrema && b.extrema) sharedOverlap(overlap,b,a);
  else Collision._overlapAxes(overlap, b.vertices, a.vertices, b.axes);
  if (overlap.overlap <= 0) return null;
  if (a.id > b.id) { const other = a; a = b; b = other; }
  const pair = pairs.table[Pair.id(a,b)];
  const c = pair ? pair.collision : Collision.create(a,b);
  c.collided = true;
  const axis = overlap.axis, n = c.normal;
  const sign = axis.x * (b.position.x-a.position.x) + axis.y * (b.position.y-a.position.y) < 0 ? 1 : -1;
  n.x = axis.x * sign;
  n.y = axis.y * sign;
  c.tangent.x = -n.y;
  c.tangent.y = n.x;
  c.depth = overlap.overlap;
  c.penetration.x = n.x * c.depth;
  c.penetration.y = n.y * c.depth;
  const half = a.axes.length;
  const i = overlap.index;
  let count = collectEdge(c, 0, a, b, sign > 0 ? i + half : i, 1);
  if (count < 2) count = collectEdge(c, count, b, a, sign > 0 ? i : i + half, -1);
  c.supports.length = count;
  return c;
};
