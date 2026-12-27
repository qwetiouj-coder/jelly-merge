import { Mode } from '../core/modes.js';
import { ground, inJungle, insetAt, radiusFor, randomShape } from '../core/rules.js';
import { clamp, input, session, time } from '../core/state.js';
import { player, saveStock, toolCount } from '../core/storage.js';
import { FLOOR, L, TOP, W, cv, pos, toolCenter } from '../core/viewport.js';
import { addBody, createBlob, pruneRemoved, removeBlob } from '../physics/blobs.js';
import { wakePile } from '../physics/pile.js';
import { inside, outline } from '../render/blobs.js';
import { rewards } from '../render/rewards.js';

import { move } from '../physics/wild.js';
import { Body, Composite } from '../physics/matter.js';
import { doMerges } from './merges.js';
import { tap } from '../sound/effects.js';

function toolHint(text) {
  session.toolHint = text;
  session.toolHintUntil = time.now + 2;
}

function beginTool(e, x, y) {
  for (let i = 0, count = toolCount(); i < count; i++)
    if (Math.hypot(x - toolCenter(i), y - 108) < 24) {
      input.press = { id: e.pointerId, i, x, y };
      cv.setPointerCapture(e.pointerId);
      return true;
    }
  if (input.tool < 0) return false;
  if (!onBoard(x, y)) {
    input.tool = -1;
    return true;
  }
  input.cut = { x, y, u: x, v: y, id: e.pointerId };
  cv.setPointerCapture(e.pointerId);
  return true;
}
function onBoard(x, y) {
  const edge = L + insetAt(session.elapsed);
  return x >= edge && x <= W - edge && y >= 138 && y <= FLOOR;
}
export function selectTool(e) {
  const { i, moved } = input.press;
  input.press = null;
  const [x, y] = pos(e);
  if (moved || Math.hypot(x - toolCenter(i), y - 108) >= 24) return;
  tap();
  session.toolHintUntil = 0;
  if (!player.stock[i]) toolHint('Бустеры закончились. Пройди новый уровень');
  input.tool = input.tool === i || !player.stock[i] ? -1 : i;
}
function finishTool(e) {
  const [u, v] = pos(e),
    { x, y, moved } = input.cut,
    dx = u - x,
    dy = v - y,
    len = Math.hypot(dx, dy);
  input.cut = null;
  if (!onBoard(u, v) || moved || (input.tool === 0 ? len < 16 : len > 22)) {
    input.tool = -1;
    return;
  }
  if (input.tool < 0 || input.tool >= toolCount() || !player.stock[input.tool]) return;
  if (input.tool === 2) {
    const focus = session.items.findLast(j => Math.hypot(u - j.x, v - j.y) < j.r * 0.55 || inside(outline(j), u, v));
    if (focus && startMagnet(focus)) consumeTool();
    else toolHint('Выбери блоб, у которого есть пара');
    return;
  }
  const hits = session.items.filter((j) => {
    if (j.gift || j.ice || j.gold || j.cursed) return false;
    if (input.tool === 1)
      return Math.hypot(j.x - u, j.y - v) < 52 + j.r * 0.55 || inside(outline(j), u, v);
    if (j.v < 2) return false;
    const h = outline(j);
    if (inside(h, x, y) || inside(h, u, v)) return true;
    return h.some(([a, b], i) => {
      const [c, d] = h[(i + 1) % h.length],
        p = c - a,
        q = d - b,
        k = dx * q - dy * p;
      if (!k) return false;
      const f = ((a - x) * q - (b - y) * p) / k,
        g = ((a - x) * dy - (b - y) * dx) / k;
      return f >= 0 && f <= 1 && g >= 0 && g <= 1;
    });
  });
  if (!hits.length) return toolHint(input.tool === 0 ?
    'Проведи через блоб с числом от 2' : 'Коснись блоба, который хочешь разбить');
  const focus = hits[Math.floor(hits.length / 2)];
  rewards.celebrate(
    input.tool ? u : focus.x,
    input.tool ? v : focus.y,
    input.tool ? 52 : focus.r,
    Math.min(3, hits.length - 1),
  );
  for (const j of hits) {
    removeBlob(j);
    rewards.burst(j.x, j.y, j.r, input.tool ? '#ffc13a' : '#66edff');
    session.effects.push({ k: 2, x: j.x, y: j.y, r: j.r, c: '#afffff', l: 1 });
    if (input.tool === 0)
      for (const sign of [-1, 1]) {
        const r = radiusFor(j.v / 2),
          nx = (-dy * sign) / len,
          ny = (dx * sign) / len;
        const edge = L + insetAt(session.elapsed) + r;
        const cx = clamp(j.x + nx * r, edge, W - edge);
        const child = createBlob(cx, clamp(j.y + ny * r, TOP, ground(cx) - r), j.v / 2, true);
        if (session.mode === Mode.DIVIDER) {
          child.side = j.side;
          child.x = j.side < 0 ? Math.min(child.x, 175 - r) : Math.max(child.x, 185 + r);
        }
        child.shape = inJungle() ? randomShape() : j.shape === 'cane' && child.v < 2 ? 'circle' : j.shape;
        child.gray = j.gray;
        child.hard = j.hard;
        child.splitFrom = j.id;
        addBody(child, nx * 4, ny * 4 - 3);
      }
  }
  pruneRemoved();
  wakePile();
  session.dirty = true;
  consumeTool();
}
function consumeTool() {
  session.toolHintUntil = 0;
  if (session.boostersUsed !== null) session.boostersUsed++;
  player.stock[input.tool]--;
  saveStock();
  input.tool = -1;
}

export { beginTool, finishTool };

// Freeze the rest of the pile during the pull, as during a jungle swap.
function startMagnet(focus) {
  const eligible = j => !j.gift && !j.ice && !j.gold && !j.cursed && !j.gray && !j.rain && !j.wild &&
    !j.gone && j.v < 16384 && (session.mode !== Mode.DIVIDER || j.side === focus.side);
  if (!eligible(focus)) return false;
  const group = [focus, ...session.items.filter(j => j !== focus && j.v === focus.v && eligible(j))];
  if (group.length < 2) return false;
  const cx = session.mode === Mode.DIVIDER ? 180 + focus.side * 90 : 180;
  const cy = session.winter?.man ? 290 : 380;
  if (session.winter?.sticky) {
    // A booster must release the pulled bodies before teleporting them.
    const hubs = new Set(group.map(j => j.hub));
    session.winter.links = session.winter.links.filter(link => {
      if (!hubs.has(link.bodyA.owner.hub) && !hubs.has(link.bodyB.owner.hub)) return true;
      Composite.remove(session.engine.world, link);
      return false;
    });
  }
  const paths = group.map((j, i) => {
    if (j.stuck) {
      for (const body of new Set([...j.parts, j.hub])) Body.setStatic(body, false);
      j.stuck = false;
    }
    if (j.suspended) {
      const world = session.engine.world;
      for (const link of world.constraints.slice())
        if (link.bodyA === j.hub && !link.bodyB) Composite.remove(world, link);
      j.suspended = null;
    }
    j.caught = j.rope = null;
    j.poke = null;
    return { j, x: j.x, y: j.y, delay: i ? 19 + Math.floor(12 * i / group.length) : 0 };
  });
  session.magnet = { paths, cx, cy, tick: 0 };
  wakePile();
  return true;
}

export function advanceMagnet() {
  const m = session.magnet;
  const { paths, cx, cy } = m;
  m.tick++;
  for (const { j, x, y, delay } of paths) {
    const t = clamp((m.tick - delay) / 23, 0, 1);
    const k = t * t * (3 - 2 * t);
    const bend = 0.13 * Math.sin(Math.PI * t);
    move(j, x + (cx - x) * k - (cy - y) * bend, y + (cy - y) * k + (cx - x) * bend, 0, 0);
    j.skin = null;
  }
  if (m.tick < paths.at(-1).delay + 23) return;
  // Resolve each pair once before Matter sees overlapping bodies.
  const pairs = Math.floor(paths.length / 2);
  for (let i = 0; i < pairs; i++)
    session.merges.push([paths[2 * i].j, paths[2 * i + 1].j]);
  const firstId = session.nextId;
  doMerges();
  const results = session.items.filter(j => j.id > firstId);
  if (paths.length % 2) results.push(paths.at(-1).j);
  if (results.length > 1) results.forEach((j, i) => {
    const angle = 2 * Math.PI * i / results.length;
    const dx = Math.sin(angle), dy = Math.cos(angle);
    const r = Math.min(115, results[0].r / Math.sin(Math.PI / results.length));
    const span = (session.mode === Mode.DIVIDER ? 85 : W / 2 - L - insetAt(session.elapsed)) - j.r;
    move(j, cx + Math.min(r, Math.max(0, span)) * dx, cy + r * dy, dx * 2, dy * 2);
  });
  session.magnet = null;
  session.dirty = true;
  wakePile();
}

