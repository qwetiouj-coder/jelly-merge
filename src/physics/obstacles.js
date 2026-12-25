import { Mode } from '../core/modes.js';
import { session, time } from '../core/state.js';
import { FLOOR, L, W, TOP } from '../core/viewport.js';
import { addBody, createBlob } from './blobs.js';
import { Bodies, Body, Composite, Constraint } from './matter.js';

export function hang(j, vine) {
  j.suspended = vine;
  // The blob owns the first endpoint so pruning a merge also drops its link.
  Composite.add(session.engine.world, Constraint.create({
    bodyA: j.hub, pointB: { x: vine.x, y: vine.y },
    length: vine.length, stiffness: 0.94, damping: 0.08,
  }));
}

const spans = 14;

const bridgeTop = 392;
export function vineY(sag, x) {
  const u = (x - L) / (W - 2 * L);
  return bridgeTop + sag * 4 * u * (1 - u);
}

function bend(bridge) {
  const span = (W - 2 * L) / spans;
  bridge.parts.forEach((p, i) => {
    const x = L + span * i;
    const a = vineY(bridge.sag, x), b = vineY(bridge.sag, x + span);
    Body.setPosition(p, { x: x + span / 2, y: (a + b) / 2 }, true);
    Body.setAngle(p, Math.atan2(b - a, span), true);
  });
}

export function installJungle(e, options, preview) {
  const wall = { ...options, jungleWall: true };
  const live = preview ? session.engine : null;
  if (session.mode === Mode.HOURGLASS) {
    e.wedges = [L - 4, W - L + 4].map((x) => {
      const tip = x < W / 2 ? 111 : W - 111;
      const points = [{ x, y: 229 }, { x: tip, y: 437 }, { x, y: 645 }];
      return Bodies.fromVertices((2 * x + tip) / 3, 437, points, wall);
    });
    Composite.add(e.world, e.wedges);
  }
  if (session.mode === Mode.RUINS || session.mode === Mode.PYRAMID) {
    const layout = live ? live.stones : session.mode === Mode.RUINS
      ? [[70, 394], [290, 394], [180, 524]].map(([x, y]) => ({ x, y, w: 76, h: 76 }))
      : [250, 198, 146, 94].map((w, i) => ({ x: 180, y: FLOOR - 22 - i * 44, w, h: 44 }));
    e.stones = layout.map(({ x, y, w, h }) => {
      const body = Bodies.rectangle(x, y, w, h, { ...wall, chamfer: { radius: 7 } });
      Composite.add(e.world, body);
      return { x, y, w, h, body, hits: 0 };
    });
  }
  if (session.mode === Mode.BRIDGE && (!live || live.bridge)) {
    e.bridge = { sag: live?.bridge.sag ?? 5, speed: 0, parts: Array.from({ length: spans }, () =>
      Bodies.rectangle(0, 0, (W - 2 * L) / spans * 1.19, 10, { ...wall, vine: true })) };
    bend(e.bridge);
    for (const part of e.bridge.parts) Body.setVelocity(part, { x: 0, y: 0 });
    Composite.add(e.world, e.bridge.parts);
  }
}

function debris(x, y, width, count) {
  for (let i = 0; i < count; i++) {
    session.effects.push({
      k: 0, x: x + (Math.random() - 0.5) * width, y, l: 1,
      vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4,
      r: 2 + Math.random() * 3, c: ['#9bed68', '#798291', '#d2daaa'][i % 3],
    });
  }
  session.dirty = true;
}

function crumble(stone) {
  const e = session.engine;
  Composite.remove(e.world, stone.body);
  e.stones.splice(e.stones.indexOf(stone), 1);
  debris(stone.x, stone.y, stone.w, 24);
}

export function damageStones(n) {
  const { mode, engine, score } = session;
  if (mode === Mode.RUINS) {
    for (const s of [...engine.stones]) {
      const dx = Math.max(0, Math.abs(n.x - s.x) - s.w / 2);
      const dy = Math.max(0, Math.abs(n.y - s.y) - s.h / 2);
      if (dx * dx + dy * dy > (n.r + 58) ** 2) continue;
      s.flash = time.now;
      if (++s.hits === 5) crumble(s);
    }
  }
  if (mode === Mode.PYRAMID) {
    while (engine.stones.length && score >= (5 - engine.stones.length) * 2000)
      crumble(engine.stones[0]);
  }
}

export function updateStructure() {
  const e = session.engine;
  if (session.mode === Mode.PYRAMID) {
    e.stones.forEach((s, i) => {
      const y = FLOOR - 22 - i * 44;
      if (s.y === y && !s.body.velocity.y) return;
      s.y = Math.min(y, s.y + 2.2);
      Body.setPosition(s.body, { x: s.x, y: s.y }, true);
      if (s.y === y) session.dirty = true;
    });
  }
  const b = e.bridge;
  if (!b) return;
  let load = 0;
  for (const j of session.items) {
    const gap = vineY(b.sag, j.x) - j.y;
    if (gap < 0 || gap > j.r + 12) continue;
    if (j.v >= 256) b.snap = true;
    load += 0.6 + j.r / 25;
  }
  if (b.snap) {
    Composite.remove(e.world, b.parts);
    e.snapTime = time.now;
    e.bridge = null;
    debris(180, bridgeTop + b.sag, W - 2 * L, 30);
    return;
  }
  const target = 5 + Math.min(54, load * 7);
  b.speed = (b.speed + (target - b.sag) * 0.013) * 0.82;
  b.sag += b.speed;
  bend(b);
  if (Math.abs(b.sag - (b.lastGuide ?? 5)) > 6) {
    b.lastGuide = b.sag;
    session.dirty = true;
  }
}

export function rainBlob(x, y, amount = 1) {
  const drop = createBlob(x, y, 1, true);
  drop.rain = amount;
  drop.r = Math.min(42, 13 * Math.sqrt(amount));
  return drop;
}

export function rainFall() {
  const x = L + 23 + Math.random() * (W - 2 * L - 46);
  addBody(rainBlob(x, TOP - 31), 0, 3);
}
