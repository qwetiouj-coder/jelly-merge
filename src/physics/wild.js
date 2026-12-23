import { installFinale, finaleTick } from './finale.js';
import { hazardTick } from './hazards.js';
import { Mode } from '../core/modes.js';
import { randomShape, radiusFor } from '../core/rules.js';
import { session as s, clamp } from '../core/state.js';
import { FLOOR, W, L } from '../core/viewport.js';
import { Bodies, Body, Composite } from './matter.js';
import { createBlob, addBody, sync, removeBlob, pruneRemoved } from './blobs.js';
import { rainBlob } from './obstacles.js';
import { wakePile } from './pile.js';

export const magnets = [
  { x: L + 46, y: FLOOR - 48, v: 2, radius: 130 },
  { x: 180, y: 409, v: 4, radius: 116 },
];
export const sides = [L + 63, W - L - 63];
export const ropes = [93, 267];
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Both the outline and collision segments follow the same ellipse.
export const arc = Array.from({ length: 51 }, (_, i) => {
  const a = (i - 25) * Math.PI / 32;
  return { x: 180 + (177 - L) * Math.sin(a), y: 404 + 254 * Math.cos(a) };
});

function addStem(e, x, y) {
  const body = Bodies.rectangle(x, y + 100, 34, 200, {
    isStatic: true, jungleWall: true, chamfer: { radius: 14 },
  });
  e.wild.stem = body;
  Composite.add(e.world, body);
}

export function installWild(e, options, preview) {
  const w = e.wild = { shots: 0, threshold: 1000, burst: 0, jet: 0, waiting: [], cargo: [] };
  if (s.mode >= Mode.GEARS) return installFinale(e, options, preview);
  if (s.mode === Mode.SPROUT && preview && s.engine.wild.stem) {
    const p = s.engine.wild.stem.position;
    addStem(e, p.x, p.y - 100);
  }
  if (s.mode === Mode.BOWL) {
    // Continue the entrance up to the launcher so a sideways shot cannot
    // land behind the curved wall.
    const border = [{ x: arc[0].x, y: 80 }, ...arc, { x: arc.at(-1).x, y: 80 }];
    for (let i = 1; i < border.length; i++) {
      const a = border[i - 1], b = border[i], dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const wall = Bodies.rectangle((a.x + b.x) / 2 - 12 * dy / len,
        (a.y + b.y) / 2 + 12 * dx / len, len + 5, 24,
        { ...options, angle: Math.atan2(dy, dx), jungleWall: true });
      // Matter resets material properties when switching to static.
      wall.friction = wall.frictionStatic = 0;
      wall.restitution = 0.48;
      Composite.add(e.world, wall);
    }
  }
  if (s.mode === Mode.BUTTON) {
    w.pad = Bodies.rectangle(180, FLOOR - 3, 92, 14, { ...options, jungleWall: true, chamfer: { radius: 5 } });
    Composite.add(e.world, w.pad);
  }
}

function mark(w) {
  w.mark = pick(s.items.filter(j => !j.rain && !j.gone));
  w.deadline = s.shots + 5;
  w.grace = 0;
}
export function startWild() {
  if (s.mode === Mode.CURSE) pick(s.items).cursed = true;
  if (s.mode === Mode.MARK) mark(s.engine.wild);
  if (s.mode === Mode.DARK) s.items.forEach((j, i) => { j.lit = i === 1 || i === 4; });
}

// Move the full soft body so the perimeter springs keep their rest lengths.
function move(j, x, y, vx, vy) {
  const delta = { x: x - j.x, y: y - j.y };
  for (const p of [...j.parts, j.hub]) {
    Body.translate(p, delta);
    Body.setVelocity(p, { x: vx, y: vy });
  }
  sync(j);
  j.displayOutline = null;
  s.dirty = true;
}

function sparkle(j, c = '#ffdb69') {
  s.effects.push({ k: 2, x: j.x, y: j.y, l: 1, r: j.r, c });
}

export function wildForce(j) {
  let ax, ay;
  if (s.mode === Mode.MAGNET) {
    const m = magnets.find(m => m.v === j.v);
    if (!m) return;
    const dx = m.x - j.x, dy = m.y - j.y;
    if (!j.caught && dx * dx + dy * dy > m.radius ** 2) return;
    j.caught = true;
    ax = clamp(dx * 0.036 - j.vx * 0.32, -3, 3);
    ay = clamp(dy * 0.036 - j.vy * 0.32, -3, 3);
  } else {
    if (j.y < 255 || j.y > 552) return;
    j.rope ??= ropes.find(x => Math.abs(x - j.x) < j.r + 6);
    if (!j.rope) return;
    ax = clamp((j.rope - j.x) * 0.035 - j.vx * 0.34, -3, 3);
    ay = (0.54 - j.vy) * 0.34;
  }
  for (const p of [...j.parts, j.hub]) {
    p.force.x += p.mass * ax / 277.778;
    p.force.y += p.mass * (ay / 277.778 - 0.001);
  }
}

function swap() {
  const pool = s.items.slice(), selected = [];
  while (selected.length < 4) selected.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const positions = selected.map(j => [j.x, j.y]);
  selected.forEach((j, i) => {
    const [x, y] = positions[i ^ 1];
    move(j, clamp(x, L + j.r, W - L - j.r), Math.min(y, FLOOR - j.r), 0, -1);
    sparkle(j, i < 2 ? '#ff8bdf' : '#8beaff');
  });
  wakePile();
}

function pipes(w, thrown) {
  // Blobs stay intact in transit. Each outlet releases its queue in order.
  for (const j of s.items) {
    if (j.v > 8 || j.age < 2 || j.y < 214 || j.y > 358) continue;
    const x = sides.find(x => Math.abs(x - j.x) < 63);
    if (x === undefined) continue;
    const dx = x - j.x, dy = 286 - j.y;
    if (Math.hypot(dx, dy) < 23) {
      sparkle(j, '#85faff');
      removeBlob(j);
      w.waiting.push({ x, v: j.v, shape: j.shape });
    } else {
      for (const p of [...j.parts, j.hub])
        Body.setVelocity(p, { x: dx * 0.19, y: dy * 0.19 });
    }
  }
  if (s.items.some(j => j.gone)) pruneRemoved();
  if (thrown && s.shots % 5 === 0) w.cargo.push(...w.waiting.splice(0));
  if (w.cargo.length && !(w.delay > 0)) {
    const { x, v, shape } = w.cargo.shift();
    const j = createBlob(x, FLOOR - radiusFor(v) - 7, v, true, shape);
    addBody(j, x < 180 ? 3 : -3, -9);
    sparkle(j, '#85faff');
    w.delay = 9;
    wakePile();
  }
  if (w.delay > 0) w.delay--;
}

function sprout(w) {
  if (!w.stem && s.score >= w.threshold) {
    w.threshold += 1000;
    w.growth = 0;
    addStem(s.engine, pick([78, 180, 282]), FLOOR + 1);
    wakePile();
  }
  if (!w.stem) return;
  const t = ++w.growth, x = w.stem.position.x;
  const height = Math.min(1, t / 62, (185 - t) / 74) * 150;
  Body.setPosition(w.stem, { x, y: FLOOR + 100 - height }, true);
  if (t % 8 === 0) s.dirty = true;
  if (t >= 185) {
    Composite.remove(s.engine.world, w.stem);
    w.stem = null;
    s.dirty = true;
  } else if (s.resting && (t < 64 || t >= 110)) wakePile();
}

export function wildTick() {
  const w = s.engine.wild, thrown = w.shots !== s.shots;
  w.shots = s.shots;
  if (s.mode >= Mode.GEARS) return finaleTick(thrown);
  if (s.mode >= Mode.QUAKE) return hazardTick(w, thrown);
  switch (s.mode) {
    case Mode.GEYSER:
      if (thrown && s.shots % 4 === 0) w.jet = 30;
      if (w.jet > 0) {
        w.jet--;
        for (const j of s.items) {
          if (j.y < 440 || !sides.some(x => Math.abs(x - j.x) < 22 + j.r)) continue;
          if (j.vy > -9) move(j, j.x, j.y, j.vx * 0.95, Math.max(-9, j.vy - 1.65));
        }
      }
      break;
    case Mode.BUTTON: {
      const pressed = s.items.some(j => j.v >= 256 && Math.abs(j.x - 180) <= 46 + j.r * 0.5 &&
        j.parts.some(p => Math.abs(p.position.x - 180) <= 48 && p.position.y + p.circleRadius >= FLOOR - 14));
      if (pressed && !w.latched && !w.burst) {
        w.burst = 10 + Math.floor(Math.random() * 11);
        w.latched = true;
        w.delay = 0;
      }
      if (!pressed && !w.burst) w.latched = false;
      if (w.burst && w.delay-- <= 0) {
        const dir = w.burst % 2 ? 1 : -1;
        const j = createBlob(dir > 0 ? L + 32 : W - L - 32, 402, pick([2, 4, 8]), true, randomShape());
        addBody(j, dir * (4 + Math.random() * 3), -2);
        sparkle(j);
        w.burst--;
        w.delay = 7;
        wakePile();
      }
      break;
    }
    case Mode.DARK:
      if (s.items.length && !s.items.some(j => j.lit)) pick(s.items).lit = true;
      break;
    case Mode.MARK:
      if (!w.mark || w.mark.gone) mark(w);
      if (w.mark && s.shots >= w.deadline) {
        // Leave the fifth throw time to reach the marked blob and chain.
        if (!w.grace) s.cooldown = Math.max(s.cooldown, 76);
        if (++w.grace >= 75) {
          const j = w.mark;
          removeBlob(j);
          pruneRemoved();
          addBody(rainBlob(j.x, j.y));
          sparkle(j, '#65e2ff');
          wakePile();
          mark(w);
        }
      }
      break;
    case Mode.SWAP:
      if (w.delay > 0) w.delay--;
      else if (s.score >= w.threshold && s.items.length >= 4) {
        swap();
        w.threshold += 1000;
        w.delay = 32;
      }
      break;
    case Mode.PIPES:
      pipes(w, thrown);
      break;
    case Mode.SPROUT:
      sprout(w);
      break;
  }
}
