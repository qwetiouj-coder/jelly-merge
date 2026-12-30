import { session as s, clamp, FPS } from '../core/state.js';
import { L, W, FLOOR, TOP } from '../core/viewport.js';
import { Body, Composite, Constraint } from './matter.js';
import { addBody, createBlob, removeBlob, pruneRemoved } from './blobs.js';
import { wakePile } from './pile.js';

export const gustTicks = Math.round(FPS * 1.5);
export const snowman = [[180, -78, 33], [180, -38, 40]];
export const isIce = () => s.winter?.ice;
export const iceRadius = () => Math.min(171-L,211);
export function iceContour() {
  const r = iceRadius();
  const arc = Array.from({length:51}, (_,i) => {
    const angle = (i-25)*Math.PI/32;
    return {x:180+r*Math.sin(angle), y:418+r*Math.cos(angle)};
  });
  return [{x:arc[0].x,y:201}, ...arc, {x:arc.at(-1).x,y:201}];
}
const pick = values => values[Math.floor(Math.random() * values.length)];

export function aimPair(x) {
  const a = s.current, b = s.twin;
  const span = a.r + b.r;
  a.x = clamp(x - span / 2, L + a.r + 6, W - L - b.r - span - 6);
  b.x = a.x + span;
  s.winter.center = {x:(a.x+b.x)/2, y:TOP, r:Math.max(a.r,b.r)};
}

export function winterSpawn() {
  const w = s.winter;
  if (s.preview) {
    // Roll the next present once, so the preview survives pausing and aiming.
    s.current.gift = !!w.nextGift;
    if (s.current.gift) s.current.shape = 'square';
    w.nextGift = w.gifts && !s.current.gift && (w.giftWait >= 4 || Math.random() < .24);
    w.giftWait = w.nextGift ? 0 : w.giftWait + 1;
    s.preview.gift = w.nextGift;
    if (w.nextGift) s.preview.shape = 'square';
  }
  if (w.sticky) {
    const partner = j => pick([2,4,8,16].filter(n => n !== j.v));
    const shape = v => v <= 4 && Math.random() < .23 ? 'cane' : 'circle';
    const v = s.previewB?.v ?? partner(s.current), next = partner(s.preview);
    s.twin = createBlob(180, TOP, v, false, s.previewB?.shape ?? shape(v));
    s.preview.x = 296;
    s.previewB = createBlob(322, 106, next, false, shape(next));
    aimPair(180);
  }
}

// Bond the two touching surface particles. Their contact stays attached
// even as the bodies flatten, roll or get lifted by the pile.
// Group particle contacts by owner. A link removal always replaces the
// links array, including during magnet use, pruning and save restoration.
const neighbours = new WeakMap();
function linked(links, a, b) {
  let index = neighbours.get(links);
  if (!index) {
    index = { size: 0, owners: new Map() };
    neighbours.set(links, index);
  }
  while (index.size < links.length) {
    const { bodyA, bodyB } = links[index.size++];
    const x = bodyA.owner, y = bodyB.owner;
    if (!index.owners.has(x)) index.owners.set(x, new Set());
    index.owners.get(x).add(y);
  }
  return index.owners.get(a)?.has(b) || index.owners.get(b)?.has(a);
}

// Do not trap a new candy inside its neighbour at the depth of the impact.
// A cane is a compound body, so allow its hook to sit closer to the centre.
function tuneBond(link) {
  const a=link.bodyA.owner, b=link.bodyB.owner;
  const radius=j=>j.r*(j.shape==='cane' ? .8 : 1);
  link.length=clamp(link.length,radius(a)+radius(b),a.r+b.r);
  link.stiffness=.22;
  link.damping=.45;
}

export function stick(a,b) {
  if (!a || !b || a===b || a.gone || b.gone || (a.v===b.v && !a.gift && !b.gift)) return;
  const links = s.winter.links;
  if (linked(links, a, b)) return;
  let bodyA,bodyB,best=Infinity;
  for (const x of a.parts) for (const y of b.parts) {
    const d=(x.position.x-y.position.x)**2+(x.position.y-y.position.y)**2;
    if (d<best) { best=d; bodyA=x; bodyB=y; }
  }
  const link=Constraint.create({bodyA,bodyB,
    length:a.hard && b.hard ? Math.min(Math.sqrt(best),a.r+b.r) : (bodyA.circleRadius+bodyB.circleRadius)*.82, stiffness:.62,damping:.22});
  if (a.hard && b.hard) tuneBond(link);
  links.push(link);
  Composite.add(s.engine.world,link);
}

// The launched pair shares a midpoint and a common initial velocity.
// Keep its span as well as the surface contact until either half merges.
function bindPair(a,b) {
  stick(a,b);
  if (a.hard && b.hard) return;
  const joint = Constraint.create({bodyA:a.hub,bodyB:b.hub,stiffness:.38,damping:.22});
  s.winter.links.push(joint);
  Composite.add(s.engine.world,joint);
}

export function winterTurn(a, b) {
  const w = s.winter;
  if (a.gift) a.openAt = s.shots + 3;
  if (b) bindPair(a, b);
  const due = s.items.filter(j => j.gift && j.openAt <= s.shots);
  for (const j of due) {
    const next = createBlob(j.x, j.y, pick([2,4,8,16,32]), true);
    next.x = clamp(next.x, L + next.r, W - L - next.r);
    next.y = Math.min(next.y, FLOOR - w.snow - next.r);
    removeBlob(j);
    addBody(next, j.vx, Math.min(j.vy, -1.6));
    s.effects.push({ k:2, l:1, x:j.x, y:j.y, r:j.r+12, c:'#ffea87' });
  }
  if (due.length) pruneRemoved();
  if (w.wind && s.shots % 3 === 0) {
    w.gust = gustTicks;
    w.direction = Math.random() < .5 ? 1 : -1;
  }
}

export function winterTick() {
  const w = s.winter;
  // Dissipate rolling and rebound energy only after the pair lands.
  // Before contact the launch must follow the same path as the aim preview.
  if (w.sticky && !s.resting) {
    for (const j of s.items) {
      if (j.firstHit===undefined && j.shotId) continue;
      j.hub.frictionAir=.075;
      j.hub.restitution=.12;
    }
  }
  if (w.dropDelay > 0) w.dropDelay--;
  if (w.pendingGifts && !w.dropDelay) {
    wakePile();
    const gift = createBlob(180 + (Math.random()-.5)*iceRadius()*.72, TOP, 8, false, 'square');
    gift.gift = true;
    gift.openAt = s.shots + 3;
    addBody(gift, 0, 3);
    w.pendingGifts--;
    w.dropDelay = Math.round(FPS*.25);
  }
  if (w.gust) {
    if (s.resting) wakePile();
    w.gust--;
    const sign = w.direction || 1;
    for (const j of s.items) {
      const dv = sign * clamp((14 - sign*j.vx)*.13,0,1.35);
      for (const p of j.parts) Body.setVelocity(p,{x:p.velocity.x+dv,y:p.velocity.y});
      if (!j.hard) Body.setVelocity(j.hub,{x:j.hub.velocity.x+dv,y:j.hub.velocity.y});
    }
  }
  if (!w.drift || w.snow >= 150) return;
  w.snow = Math.min(150, w.snow + 1.15 / FPS);
  // Move the existing collision floor, including after a checkpoint restore.
  const floor = s.engine.world.bodies.find(p => p.mat);
  Body.setPosition(floor, { x: W/2, y: FLOOR + 30 - w.snow });
  if (w.man) for (const p of s.engine.world.bodies) {
    if (p.snowman) Body.setPosition(p, {x:180,y:FLOOR-w.snow+p.offsetY});
  }
  if (s.resting && w.snow - (w.lastWake || 0) > .45) {
    wakePile();
    w.lastWake = w.snow;
  }
}

// Old checkpoints keep the original static collision shapes and centre
// tethers. Upgrade those in place without resetting score or turn counters.
export function restoreWinter() {
  const w = s.winter;
  if (!w) return;
  const world = s.engine.world;
  let i=0;
  for (const p of world.bodies) {
    if (p.snowman && p.offsetY == null) {
      const [x,y,r] = snowman[i++];
      Body.scale(p,r/p.circleRadius,r/p.circleRadius);
      p.offsetY = y;
      Body.setPosition(p,{x,y:FLOOR-w.snow+y});
    }
  }
  for (const j of [s.current,s.preview,s.twin,s.previewB,...s.items]) {
    if (j?.shape==='cane' && j.v>4) j.shape='circle';
  }
  for (const j of [s.current,s.preview,s.twin,s.previewB]) if (j) j.hard = true;
  // Old saves contain soft rims. Keep the game objects and their turn data,
  // replacing only the physics bodies and reattaching sticky pairs.
  if (s.items.some(j => !j.hard)) {
    const pairs = w.links.map(l => [l.bodyA.owner,l.bodyB.owner]);
    const old = s.items;
    s.items = [];
    w.links = [];
    for (const link of [...world.constraints]) {
      if (link.bodyA?.owner || link.bodyB?.owner) Composite.remove(world,link);
    }
    for (const body of [...world.bodies]) if (body.owner) Composite.remove(world,body);
    for (const j of old) {
      const id = j.id;
      Object.assign(j,{hard:true, skin:null, displayOutline:null, anchor:null, cons:[], spokes:[]});
      addBody(j,j.vx,j.vy);
      j.id = id;
    }
    for (const [a,b] of pairs) stick(a,b);
    s.resting = false;
    if (s.current && s.twin) aimPair((s.current.x+s.twin.x)/2);
  }
  if (w.sticky && !w.center) {
    const old = w.links;
    w.links = [];
    for (const link of old) Composite.remove(world,link);
    for (const link of old) stick(link.bodyA.owner,link.bodyB.owner);
    if (s.current && s.twin) aimPair((s.current.x+s.twin.x)/2);
  }
  if (w.sticky) for (const link of w.links) tuneBond(link);
}
