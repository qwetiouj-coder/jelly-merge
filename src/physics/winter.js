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
  const span = (a.r + b.r) * .84;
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
    length:(bodyA.circleRadius+bodyB.circleRadius)*.82, stiffness:.62,damping:.22});
  links.push(link);
  Composite.add(s.engine.world,link);
}

// The launched pair shares a midpoint and a common initial velocity.
// Keep its span as well as the surface contact until either half merges.
function bindPair(a,b) {
  stick(a,b);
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
  if (w.gust) {
    if (s.resting) wakePile();
    w.gust--;
    const sign = w.direction || 1;
    for (const j of s.items) {
      const dv = sign * clamp((14 - sign*j.vx)*.13,0,1.35);
      for (const p of j.parts) Body.setVelocity(p,{x:p.velocity.x+dv,y:p.velocity.y});
      Body.setVelocity(j.hub,{x:j.hub.velocity.x+dv,y:j.hub.velocity.y});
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
  if (w.sticky && !w.center) {
    const old = w.links;
    w.links = [];
    for (const link of old) Composite.remove(world,link);
    for (const link of old) stick(link.bodyA.owner,link.bodyB.owner);
    if (s.current && s.twin) aimPair((s.current.x+s.twin.x)/2);
  }
}
