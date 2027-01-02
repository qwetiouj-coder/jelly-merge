import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

setupBrowser();
const { Body, Bodies, Collision, Engine, Pairs, Resolver, Composite } = globalThis.Matter;
const original = {
  collides: Collision.collides, axes: Collision._overlapAxes, update: Pairs.update,
  prePosition: Resolver.preSolvePosition, position: Resolver.solvePosition,
  preVelocity: Resolver.preSolveVelocity, velocity: Resolver.solveVelocity,
};
const { optimizeContacts } = await import('../src/physics/matter.js');
const { PHYSICS_MS } = await import('../src/core/state.js');

// Compare both orders, exact edge alignments, ties, different sizes and
// rotations against the unmodified polygon test in the shipped Matter build.
const pairs = Pairs.create();
function snapshot(c) {
  if (!c) return null;
  return [c.depth, c.normal.x, c.normal.y, c.penetration.x, c.penetration.y,
    ...c.supports.map(p => [p.body.id, p.index])];
}
for (const radius of [2.4, 5, 6.72, 10, 11, 12.5, 16, 20, 25, 42]) {
  const a = Bodies.circle(80, 320, radius, { jellyParticle: true });
  // Populate both extrema caches. Reuse an unchanged particle across
  // neighbours, then translate the other one to invalidate its projections.
  Body.translate(a, {x:0, y:0});
  for (const dr of [0, .35]) {
    const b = Bodies.circle(80, 320, radius+dr, { jellyParticle: true });
    const fastAxes = Collision._overlapAxes;
    for (let i=0; i<180; i++) {
      const t = i*Math.PI/45, d = (i%13)*radius*.18;
      Body.setPosition(b, {x:80+Math.cos(t)*d, y:320+Math.sin(t)*d});
      if (i===165) Body.setAngle(b, .43);
      const left = i%2 ? b : a, right = i%2 ? a : b;
      Collision._overlapAxes = original.axes;
      const expected = snapshot(original.collides(left, right, pairs));
      Collision._overlapAxes = fastAxes;
      assert.deepEqual(snapshot(Collision.collides(left, right, pairs)), expected, 'radius '+radius+' step '+i);
      assert.deepEqual(snapshot(Collision.collides(left, right, pairs)), expected, 'repeat '+radius+' step '+i);
    }
  }
}

// Two independent worlds with identical geometry. Run the stock contact
// pipeline and the optimized pipeline in turn. Compare every substep.
function build(fast) {
  const e = Engine.create({ positionIterations:7, velocityIterations:6, constraintIterations:3 });
  if (fast) optimizeContacts(e);
  const items = [Bodies.rectangle(180, 640, 500, 60, {isStatic:true})];
  for (let i=0; i<180; i++) {
    const b = Bodies.circle(50+12*(i%18), 605-12*Math.floor(i/18), i%7 ? 7 : 7.5,
      { jellyParticle:true, friction:.025, restitution:.21 });
    Body.setInertia(b, Infinity);
    items.push(b);
  }
  Composite.add(e.world,items);
  return e;
}
const a = build(false), b = build(true);
const optimized = { collides:Collision.collides, axes:Collision._overlapAxes, update:Pairs.update,
  prePosition:Resolver.preSolvePosition, position:Resolver.solvePosition,
  preVelocity:Resolver.preSolveVelocity, velocity:Resolver.solveVelocity };
function step(e, f, frame) {
  Collision.collides = f.collides;
  Collision._overlapAxes = f.axes;
  Pairs.update = f.update;
  Resolver.preSolvePosition = f.prePosition;
  Resolver.solvePosition = f.position;
  Resolver.preSolveVelocity = f.preVelocity;
  Resolver.solveVelocity = f.velocity;
  const items = e.world.bodies;
  if (frame===8 || frame===16) Body.setStatic(items[6], frame===8);
  if (frame===20) Body.setVelocity(items[25],{x:3,y:-5});
  if (frame===30) Composite.remove(e.world,items.slice(20));
  Engine.update(e,PHYSICS_MS);
  return [items.map(p=>[p.position.x,p.position.y,p.positionPrev.x,p.positionPrev.y]),
    e.pairs.list.map(p=>[p.separation,...p.activeContacts.flatMap(c=>[c.normalImpulse,c.tangentImpulse])]),
    e.pairs.collisionStart.length, e.pairs.collisionActive.length, e.pairs.collisionEnd.length];
}
for(let i=0;i<36;i++) {
  const expected = step(a,original,i);
  const actual = step(b,optimized,i);
  if (!i) assert.ok(b.pairs.list.length>=160);
  assert.deepEqual(actual,expected,'dense contacts, step '+i);
}
console.log('Particle supports, dense contact impulses, freeze, thaw and removal matched Matter');
