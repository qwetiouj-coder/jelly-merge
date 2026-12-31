import { bounceSound, fanSound } from '../sound/effects.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { ground, radiusFor, randomShape } from '../core/rules.js';
import { FPS, session, time } from '../core/state.js';
import { FLOOR, LINE, W } from '../core/viewport.js';
import { addBody, createBlob } from './blobs.js';
import { hang } from './obstacles.js';
import { Body } from './matter.js';
import { wakePile } from './pile.js';

function seedChallenge() {
  if (session.mode === Mode.DROUGHT) session.nextValue = 256;
  if (session.mode === Mode.GOLD) session.bestBlob = 512;
  if (session.mode === Mode.COLLECTOR || session.mode === Mode.CURSE) session.nextValue = 64;
  if (session.mode === Mode.MONKEY) session.nextValue = 32;
  if (session.mode === Mode.HOVER) {
    for (const [x, y, vx] of [[81, 346, 1.5], [279, 346, -1.5], [180, 478, -1.2]]) {
      const j = createBlob(x, y, 2, false, randomShape());
      addBody(j, vx);
      hang(j, { x, y: 82, length: y - 82 });
    }
  }
  if (session.mode === Mode.TARGET) {
    // Every ten throws supply 1408 total value. Shuffle without replacement.
    while (session.deck.length < MOVE_LIMIT) {
      const bag = [64, 64, 64, 64, 128, 128, 128, 256, 256, 256];
      while (bag.length) session.deck.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]);
    }
    session.nextValue = session.deck[0];
    session.bestBlob = 512;
  }
  if (session.mode === Mode.TOWER) {
    let y = FLOOR;
    for (let v = 256; v >= 2; v /= 2) {
      const r = radiusFor(v);
      addBody(createBlob(180, y - r, v));
      y -= 2 * r;
    }
  }
  if (session.mode === Mode.BLOCKERS)
    for (const [x, y, v] of [
      [76, 598, 128],
      [205, 598, 128],
      [301, 530, 64],
      [48, 455, 8],
      [143, 465, 4],
      [223, 470, 2],
    ]) {
      const j = createBlob(x, y, v);
      j.gray = true;
      addBody(j);
    }
  if (session.mode === Mode.ICE)
    for (const [x, y, v] of [
      [66, 500, 8],
      [180, 470, 16],
      [288, 537, 4],
      [84, 333, 64],
      [265, 316, 128],
    ]) {
      const j = createBlob(x, y, v);
      j.ice = true;
      addBody(j);
      for (const p of [...j.parts, j.hub]) Body.setStatic(p, true);
    }
}
function thaw(n) {
  for (const j of session.items)
    if (j.ice && Math.hypot(j.x - n.x, j.y - n.y) < j.r + n.r + 50) {
      for (const p of [...j.parts, j.hub]) Body.setStatic(p, false);
      j.ice = false;
      session.effects.push({ k: 2, x: j.x, y: j.y, l: 1, r: j.r, c: '#9effff' });
    }
}

// Apply one impulse per impact, not one per perimeter particle.
function spring(e) {
  const tip = session.engine.wild?.tip;
  if (!tip && session.mode !== Mode.TRAMPOLINE) return;
  for (const p of e.pairs) {
    const { bodyA: a, bodyB: b } = p;
    const surface = tip || (a.mat ? a : b.mat ? b : null);
    const j = a === surface ? b.owner : b === surface ? a.owner : null;
    if (!j || j.vy < 2 || time.now - (j.lastJump ?? -1) < 0.25) continue;
    if (tip && j.y >= tip.position.y) continue;
    j.lastJump = time.now;
    if (tip) {
      session.engine.wild.pulse = 20;
      j.jump = -Math.min(10, j.vy * 0.78);
      continue;
    }
    session.impactX = j.x;
    session.impactTime = time.now;
    const speed = Math.min(
      19,
      j.vy * 0.94,
      j.previousBounce == null ? Infinity : j.previousBounce * 0.84,
    );
    j.previousBounce = speed;
    j.jump = speed > 1.3 ? -speed : 0;
    if (j.jump) bounceSound(speed);
  }
}
function bounce() {
  for (const j of session.items)
    if (j.jump) {
      for (const p of [...j.parts, j.hub]) Body.setVelocity(p, { x: p.velocity.x, y: j.jump });
      j.jump = 0;
    }
}

function pulse() {
  // One impulse consumes every threshold crossed by this score jump.
  session.fanAt = (Math.floor(session.score / 1000) + 1) * 1000;
  if (session.gust) return; // Do not queue another impulse during this launch.
  session.gust = 45;
  bounceSound(17, true);
  wakePile();
  session.impactX = 180;
  session.impactTime = time.now;
  for (const j of session.items) {
    j.previousBounce = null;
    const v = Math.min(17, Math.sqrt(Math.max(0, j.y - 205) * 0.68));
    if (!v) continue;
    for (const p of [...j.parts, j.hub]) Body.setVelocity(p, { x: p.velocity.x * 0.6, y: -v });
  }
}
function sticky(pair) {
  const { bodyA: a, bodyB: b } = pair;
  const wall = a.isStatic && !a.owner ? a : b.isStatic && !b.owner ? b : null;
  const j = a.owner || b.owner;
  if (!wall || !j || j.stuck || (wall.position.x >= 0 && wall.position.x <= W)) return false;
  const hit = a.owner ? a : b;
  if (hit.position.y < LINE) return false;
  j.glue = true;
  return true;
}
function glue() {
  for (const j of session.items)
    if (j.glue && !j.gone) {
      j.glue = false;
      j.stuck = true;
      for (const p of [...j.parts, j.hub]) {
        Body.setVelocity(p, { x: 0, y: 0 });
        Body.setStatic(p, true);
      }
    }
}
function keepSide(j) {
  for (const p of [...j.parts, j.hub]) {
    const edge = j.side < 0 ? 175 - p.circleRadius : 185 + p.circleRadius;
    if ((p.position.x - edge) * j.side < 0) {
      Body.setPosition(p, { x: edge, y: p.position.y });
      Body.setVelocity(p, { x: j.side * Math.abs(p.velocity.x) * 0.3, y: p.velocity.y });
    }
  }
}

function fan() {
  session.fanAt += 1000;
  session.gust = 48;
  fanSound();
  wakePile();
  for (const j of session.items) {
    const vy =
        (session.mode === Mode.MOON_FAN ? -0.47 : -1) *
        Math.min(14, Math.sqrt(Math.max(0, j.y - 235) * 0.44)),
      vx = (180 - j.x) * 0.052 + (j.id % 2 ? 2 : -2);
    for (const p of new Set([...j.parts, j.hub])) Body.setVelocity(p, { x: vx, y: vy });
  }
}

function row() {
  const values = [2, 4, 8, 16, 32, 64, 128];
  let x = 180 - values.reduce((a, v) => a + radiusFor(v), 0) - 6;
  return values.map((v) => {
    const c = x + radiusFor(v);
    x += radiusFor(v) * 2 + 2;
    return [c, v];
  });
}

function lossBoundary() {
  const dir = session.mode === Mode.GRAVITY ? session.engine.gravity.x : 0;
  const x = dir < 0 ? W - 58 : 58;
  return { dir, x };
}
function unsafe(j) {
  if (session.mode === Mode.TARGET) return false;
  if (j.age <= FPS || Math.hypot(j.vx, j.vy) >= 0.7) return false;
  const { dir, x } = lossBoundary();
  if (!dir) return j.top < LINE;
  return j.parts.some((p) => (x - p.position.x) * dir + p.circleRadius > 0);
}

function startingRow(mode) {
  switch (mode) {
    case Mode.ORBIT:
      return [[52, 4], [180, 8], [308, 2]];
    case Mode.ATTRACTION:
      return [[55, 16], [132, 8], [228, 8], [305, 16]];
    case Mode.SOLAR_WIND:
      return [[48, 4], [113, 8], [210, 32], [301, 16]];
    case Mode.METEORS:
      return [[78, 64], [180, 2], [282, 32]];
    case Mode.PORTALS:
      return [[49, 16], [311, 8]];
    case Mode.BLACK_HOLE:
      return [[65, 64], [180, 128], [295, 64]];
    case Mode.SLEEPY:
      return [[43, 4], [102, 8], [180, 2], [245, 16], [313, 4]];
    case Mode.LOVE:
      return [[47, 2], [178, 8], [312, 4]];
    case Mode.SHY:
      return [[56, 16], [174, 8], [291, 32]];
    case Mode.GRUMPY:
      return [[50, 8], [110, 4], [180, 2], [250, 4], [310, 8]];
    case Mode.FLOAT:
      return [[61, 8], [179, 2], [293, 16]];
    case Mode.HUNGRY:
      return [[76, 64], [180, 8], [284, 64]];
    case Mode.GOLD:
      return [[180, 512]];
    case Mode.SPROUT:
    case Mode.COLLECTOR:
      return [[32, 4], [77, 2], [121, 8], [252, 16], [324, 4]];
    case Mode.CURSE:
      return [[46, 16], [106, 32], [180, 64], [254, 32], [314, 16]];
    case Mode.DROUGHT:
      return [[63, 128], [180, 512], [297, 256]];
    case Mode.MONKEY:
      return [[48, 16], [125, 32], [212, 64], [300, 16]];
    case Mode.TARGET:
      return [[70, 512], [186, 256], [292, 128]];
    case Mode.BUTTON:
      return [[36, 4], [91, 2], [270, 8], [324, 4]];
    case Mode.MAGNET:
      return [[111, 8], [180, 16], [180, 2, 562], [242, 4]];
    case Mode.CHRISTMAS:
      return [[97,2,450],[180,8,508],[258,4,450]];
    case Mode.BOWL:
      return [[90, 2, 500], [180, 8, 560], [270, 4, 500]];
    case Mode.BRIDGE:
      return [[62, 256], [180, 256], [298, 256]];
    case Mode.PYRAMID:
      return [];
    case Mode.WATER:
      return [[34, 2, 478], [91, 4, 516], [155, 8, 491], [229, 16, 462], [308, 32, 530]];
    case Mode.HOVER:
    case Mode.ONES:
    case Mode.BLOCKERS:
    case Mode.ICE:
    case Mode.TOWER:
      return [];
    case Mode.DIVIDER:
      return [
        [55, 4],
        [130, 8],
        [230, 2],
        [305, 16],
      ];
    case Mode.ROW:
      return row();
    case Mode.GIANT:
      return [[180, 2048]];
    default:
      return [
        [45, 4],
        [97, 2],
        [156, 8],
        [232, 16],
        [300, 4],
      ];
  }
}
function seedLevel() {
  if (session.daily) session.nextValue = session.daily.deck[0];
  else seedChallenge();
  for (const [x, v, y] of startingRow(session.daily ? Mode.CURSE : session.mode)) {
    const j = createBlob(x, y ?? ground(x) - radiusFor(v), v, false, randomShape());
    if (session.winter?.man && (x===156 || x===232)) continue;
    if (session.winter && x === 97) j.shape = 'cane';
    if (session.mode === Mode.SLEEPY) j.asleep = true;
    if (session.mode === Mode.GOLD) {
      j.gold = j.hard = true;
      j.shape = 'circle';
    }
    addBody(j);
    if (j.gold) Body.setStatic(j.hub, true);
  }

  if (session.mode === Mode.TOWER) session.resting = true;
}

export { bounce, fan, glue, keepSide, lossBoundary, pulse, seedLevel, spring, sticky, thaw, unsafe };
