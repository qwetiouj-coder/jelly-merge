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
  prepareVelocity(pairs);
  const cache = denseWorlds.get(pairs);
  if (!cache) return;
  cache.ready = false;
  const rows = cache.rows;
  rows.length = pairs.length < 160 ? 0 : pairs.length;
  if (!rows.length) return;
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i], c = pair.collision, a = c.parentA, b = c.parentB;
    if (!pair.isActive || pair.isSensor || a.inverseInertia || b.inverseInertia ||
        a.angle !== a.anglePrev || b.angle !== b.anglePrev || a.isSleeping || b.isSleeping) {
      rows.length = 0;
      return;
    }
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
