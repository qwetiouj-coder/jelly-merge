import { installFinale, finaleTick } from './finale.js';
import { hazardTick } from './hazards.js';
import { Mode } from '../core/modes.js';
import { goal, randomShape, radiusFor } from '../core/rules.js';
import { session as s, input, clamp } from '../core/state.js';
import { FLOOR, W, L, TOP } from '../core/viewport.js';
import { Bodies, Body, Composite } from './matter.js';
import { createBlob, addBody, sync, removeBlob, pruneRemoved } from './blobs.js';
import { rainBlob } from './obstacles.js';
import { wakePile } from './pile.js';

export const magnets = [
  { x: L + 46, y: FLOOR - 48, v: 2, radius: 130 },
  { x: 180, y: 409, v: 4, radius: 116 },
  { x: W - L - 46, y: FLOOR - 48, v: 2, radius: 130 },
];
export const sides = [L + 63, W - L - 63];
export const ropeTop = 132;
export const pipeReach = 75;
const maxGrowth = 330;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Both the outline and collision segments follow the same ellipse.
const makeArc = () => Array.from({ length: 51 }, (_, i) => {
  const a = (i - 25) * Math.PI / 32;
  return { x: 180 + (177 - L) * Math.sin(a), y: 404 + 254 * Math.cos(a) };
});

export let arc = makeArc();
export function refreshLayout() {
  sides[0] = L + 63;
  sides[1] = W - L - 63;
  magnets[0].x = L + 46;
  magnets[2].x = W - L - 46;
  arc = makeArc();
}

function addStem(e, growth) {
  const w = e.wild, y = FLOOR - growth;
  w.growth = growth;
  w.pulse = 0;
  // The buried part keeps the divider solid all the way down to the floor.
  const wall = { isStatic: true, jungleWall: true };
  w.stem = Bodies.rectangle(180, y + maxGrowth / 2 - 7, 24, maxGrowth, wall);
  w.tip = Bodies.rectangle(180, y - 10, 58, 20, { ...wall, chamfer: { radius: 9 } });
  Composite.add(e.world, [w.stem, w.tip]);
}

export function installWild(e, options, preview) {
  const w = e.wild = { shots: 0, threshold: 1000, burst: 0, jet: 0, waiting: [], cargo: [] };
  if (s.mode >= Mode.GEARS) return installFinale(e, options, preview);
  if (s.mode === Mode.SPROUT) addStem(e, preview ? s.engine.wild.growth : 0);
  if (s.mode === Mode.RESIN)
    w.ropes = [93, 267].map(x => ({ x, angle: 0, speed: 0 }));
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
  if (s.mode === Mode.CURSE) (s.daily ? s.items[s.daily.carrier] : pick(s.items)).cursed = true;
  if (s.mode === Mode.MARK) mark(s.engine.wild);
  if (s.mode === Mode.DARK) s.items.forEach((j, i) => { j.lit = i === 1 || i === 4; });
}

// Move the full soft body so the perimeter springs keep their rest lengths.
export function move(j, x, y, vx, vy) {
  const delta = { x: x - j.x, y: y - j.y };
  for (const p of j.hard ? j.parts : [...j.parts, j.hub]) {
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

function swing(w) {
  w.tick = (w.tick || 0) + 1;
  for (const rope of w.ropes) {
    rope.speed = (rope.speed - rope.angle * 0.011) * 0.966;
    rope.angle = clamp(rope.angle + rope.speed, -0.162, 0.162);
    if (Math.abs(rope.angle) >= 0.162) rope.speed *= -0.4;
    if (Math.abs(rope.angle) + Math.abs(rope.speed) < 0.00015) rope.angle = rope.speed = 0;
    if (Math.abs(rope.speed) > 0.0002 && w.tick % 5 === 0) s.motionDirty = true;
  }
}

export function wildForce(j, preview) {
  let ax, ay;
  if (s.mode === Mode.MAGNET) {
    if (!j.caught) {
      let best = Infinity;
      for (const m of magnets) {
        if (m.v !== j.v) continue;
        const distance = (m.x - j.x) ** 2 + (m.y - j.y) ** 2;
        if (distance <= m.radius ** 2 && distance < best) {
          j.caught = m;
          best = distance;
        }
      }
    }
    if (!j.caught) return;
    const dx = j.caught.x - j.x, dy = j.caught.y - j.y;
    ax = clamp(dx * 0.036 - j.vx * 0.32, -3, 3);
    ay = clamp(dy * 0.036 - j.vy * 0.32, -3, 3);
  } else {
    const dy = j.y - ropeTop;
    if (dy < 123 || dy > 420) {
      j.rope = null;
      return;
    }
    const offset = rope => rope.x + Math.tan(rope.angle) * dy - j.x;
    if (!j.rope) {
      const rope = s.engine.wild.ropes.find(r => Math.abs(offset(r)) < j.r + 6);
      if (!rope) return;
      j.rope = rope;
      if (!preview) {
        const side = Math.sign(offset(rope)) || (rope.x < 180 ? 1 : -1);
        const hit = j.vx + side * (1.4 + Math.abs(j.vy) * 0.36);
        rope.speed += clamp(hit * (0.0016 + j.r * 0.000036), -0.021, 0.021);
      }
    }
    const rope = j.rope;
    ax = clamp(offset(rope) * 0.062 + (rope.speed * dy - j.vx) * 0.34, -3, 3);
    ay = (0.54 - j.vy) * 0.34;
  }
  for (const p of [...j.parts, j.hub]) {
    p.force.x += p.mass * ax / 277.778;
    p.force.y += p.mass * (ay / 277.778 - 0.001);
  }
}

// Suspend the solver while the two pairs cross so flying blobs cannot
// merge mid-flight or lose their destinations to a falling neighbour.
export function swapPoint(path, u) {
  const { x, y, tx, ty, lift, bend } = path;
  const arc = Math.sin(Math.PI * u);
  return [x + (tx - x) * u + bend * arc, y + (ty - y) * u - lift * arc];
}

export function advanceSwap() {
  const w = s.engine.wild;
  if (!w.swap) {
    if (s.score < w.threshold || s.score >= goal(s.mode) || s.items.length < 4 || input.press || input.cut || input.drag) return false;
    const pool = s.items.slice(), selected = [];
    while (selected.length < 4) selected.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    w.swap = { selected, pair: 0, tick: 0 };
    w.threshold += 1000;
    wakePile();
  }
  const swap = w.swap;
  if (!swap.tick) {
    const [a, b] = swap.selected.slice(swap.pair * 2);
    // Nearly vertical pairs need a sideways arc to stay distinguishable.
    const vertical = Math.abs(b.x - a.x) < Math.abs(b.y - a.y);
    const mid = (a.x + b.x) / 2;
    const sign = mid < W / 2 ? 1 : -1;
    swap.paths = [a, b].map((j, i) => {
      const to = i ? a : b;
      const tx = clamp(to.x, L + j.r, W - L - j.r), ty = Math.min(to.y, FLOOR - j.r);
      const room = Math.max(0, Math.min(j.y, ty) - TOP - j.r);
      const lift = Math.min(room, vertical || i ? 15 : a.r + b.r + 32);
      const bend = vertical && !i ? sign * Math.min(a.r + b.r + 15,
        sign > 0 ? W - L - j.r - Math.max(j.x, tx) : Math.min(j.x, tx) - L - j.r) : 0;
      return { j, x: j.x, y: j.y, tx, ty, lift, bend };
    });
  }
  const t = clamp((++swap.tick - 7) / 32, 0, 1);
  const u = t * t * (3 - 2 * t);
  for (const path of swap.paths) {
    move(path.j, ...swapPoint(path, u), 0, 0);
    path.j.skin = path.j.textPose = null;
  }
  if (t === 1) {
    for (const { j } of swap.paths) sparkle(j, swap.pair ? '#8beaff' : '#ff8bdf');
    swap.tick = 0;
    if (++swap.pair === 2) w.swap = null;
  }
  return true;
}

export function pipeIntake(j) {
  if (j.v > 8 || Math.abs(j.y - 286) > pipeReach + 9) return;
  return sides.find(x => Math.abs(x - j.x) < pipeReach);
}

function pipes(w, thrown) {
  // Blobs stay intact in transit. Each outlet releases its queue in order.
  for (const j of s.items) {
    if (j.age < 2) continue;
    const x = pipeIntake(j);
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
  if (w.pulse) w.pulse--;
  const target = maxGrowth * Math.min(1, s.score / goal(s.mode));
  if (w.growth >= target) return;
  w.growth = Math.min(target, w.growth + 0.85);
  const y = FLOOR - w.growth;
  Body.setPosition(w.stem, { x: 180, y: y + maxGrowth / 2 - 7 });
  Body.setPosition(w.tip, { x: 180, y: y - 10 });
  if (s.resting) wakePile();
  if (w.growth === target || Math.floor(w.growth / 4) !== w.lastGuide) {
    w.lastGuide = Math.floor(w.growth / 4);
    s.dirty = true;
  }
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
    case Mode.RESIN:
      swing(w);
      break;
    case Mode.PIPES:
      pipes(w, thrown);
      break;
    case Mode.SPROUT:
      sprout(w);
      break;
  }
}

