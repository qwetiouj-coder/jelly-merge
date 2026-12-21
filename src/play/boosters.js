import { Mode } from '../core/modes.js';
import { ground, inJungle, insetAt, radiusFor, randomShape } from '../core/rules.js';
import { clamp, input, session } from '../core/state.js';
import { player, saveStock } from '../core/storage.js';
import { L, TOP, W, cv, pos } from '../core/viewport.js';
import { addBody, createBlob, pruneRemoved, removeBlob } from '../physics/blobs.js';
import { wakePile } from '../physics/pile.js';
import { outline, path } from '../render/blobs.js';
import { C } from '../render/drawing.js';
import { rewards } from '../render/rewards.js';
import { AC, fxSound } from '../sound/audio.js';
import { JellyAudio } from '../sound/synth.js';

function beginTool(e, x, y) {
  for (let i = 0; i < 2; i++)
    if (Math.hypot(x - 47 - 51 * i, y - 108) < 24) {
      input.tool = input.tool === i || !player.stock[i] ? -1 : i;
      fxSound('ui_click');
      return true;
    }
  if (input.tool < 0) return false;
  input.cut = { x, y, u: x, v: y, id: e.pointerId };
  cv.setPointerCapture(e.pointerId);
  return true;
}
function inside(h, x, y) {
  C.save();
  C.resetTransform();
  path(h);
  const hit = C.isPointInPath(x, y);
  C.restore();
  return hit;
}
function finishTool(e) {
  const [u, v] = pos(e),
    { x, y } = input.cut,
    dx = u - x,
    dy = v - y,
    len = Math.hypot(dx, dy);
  input.cut = null;
  const hits = session.items.filter((j) => {
    if (j.ice) return false;
    if (input.tool === 1)
      return Math.hypot(j.x - u, j.y - v) < 52 + j.r * 0.55 || inside(outline(j), u, v);
    if (len < 8 || j.v < 2) return false;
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
  if (!hits.length) return;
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
        child.shape = inJungle() ? randomShape() : j.shape;
        child.gray = j.gray;
        child.hard = j.hard;
        child.splitFrom = j.id;
        addBody(child, nx * 4, ny * 4 - 3);
      }
  }
  pruneRemoved();
  wakePile();
  session.dirty = true;
  if (AC) input.tool ? JellyAudio.hammer() : JellyAudio.cut();
  player.stock[input.tool]--;
  saveStock();
  input.tool = -1;
}

export { beginTool, finishTool };
