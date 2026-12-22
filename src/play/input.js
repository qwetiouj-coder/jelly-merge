import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { insetAt, launchBound, switchGravity } from '../core/rules.js';
import { clamp, input, screen, session } from '../core/state.js';
import { L, TOP, W, cv, pos } from '../core/viewport.js';
import { Body } from '../physics/matter.js';
import { wakePile } from '../physics/pile.js';
import { inside, outline, poke } from '../render/blobs.js';
import { beginTool, finishTool } from './boosters.js';
import { launch } from './shots.js';
import { AC, audioInit, fxSound, layer, stopPull, updatePull } from '../sound/audio.js';
import { JellyAudio } from '../sound/synth.js';

function cancel() {
  JellyAudio.stretchRelease();
  input.cut = null;
  input.tool = -1;
  stopPull();
  input.drag = null;
  session.forecast = session.twinForecast = null;
  input.aim = false;
  input.power = input.dx = 0;
  input.dy = 1;
  session.dirty = true;
}

function startAim(id, x, y) {
  input.drag = { id, x, y, level: 0 };
  input.aim = true;
  if (session.mode !== Mode.DIVIDER) {
    const bound = launchBound(session.current);
    session.current.x = clamp(x, bound, W - bound);
    if (session.bonus)
      session.twin.x = session.current.x < 180 ? W - L - session.twin.r - 5 : L + session.twin.r + 5;
  }
  session.dirty = true;
}
function move(e) {
  if (input.cut?.id === e.pointerId) {
    [input.cut.u, input.cut.v] = pos(e);
    return;
  }
  if (!input.drag || input.drag.id !== e.pointerId) return;
  const [x, y] = pos(e);
  if (input.drag.poke) {
    const d = input.drag;
    if (!session.current || Math.hypot(x - d.x, y - d.y) < 8) return;
    startAim(d.id, d.x, d.y);
  }
  const u = x - input.drag.x,
    v = Math.max(0, y - input.drag.y),
    d = Math.hypot(u, v);
  const power = clamp((d - 5) / 115, 0, 1);
  const edge = (u < 0 ? session.current.x : W - session.current.x) - L - insetAt(session.elapsed),
    limit = Math.min(1.29, Math.asin(Math.min(1, edge / (session.current.r + 25 + power * 72))));
  const angle = clamp(Math.atan2(u, v), -limit, limit);
  const dx = Math.sin(angle), dy = Math.cos(angle);
  if (power === input.power && dx === input.dx && dy === input.dy) return;
  input.power = power;
  input.dx = dx;
  input.dy = dy;
  session.dirty = true;
  const level = Math.floor(input.power * 4);
  if (session.mode % 2 === 0 && AC) {
    if (input.power > 0.05) {
      JellyAudio.stretchStart();
      JellyAudio.stretchSet(input.power);
    } else JellyAudio.stretchRelease();
  } else {
    if (level > input.drag.level) fxSound('stretch_' + level);
    updatePull(input.power);
  }
  input.drag.level = level;
}
function bindInput() {
  cv.onpointerdown = (e) => {
    if (
      session.sweep ||
      session.finishing ||
      (session.mode === Mode.TARGET && session.shots >= MOVE_LIMIT) ||
      screen.page ||
      input.cut ||
      session.dead ||
      session.paused ||
      input.drag ||
      e.button !== 0
    )
      return;
    audioInit();
    const [x, y] = pos(e);
    if (beginTool(e, x, y)) return;
    const hit = session.items.findLast(
      (j) =>
        !j.ice &&
        (j.suspended || Math.hypot(j.vx, j.vy) < 1.15) &&
        Math.hypot(j.x - x, j.y - y) < j.r * 2 &&
        inside(j.displayOutline ?? outline(j), x, y),
    );
    if (hit) {
      poke(hit, x, y);
      if (hit.suspended) {
        wakePile();
        const push = x <= hit.x ? 1.8 : -1.8;
        for (const p of [...hit.parts, hit.hub])
          Body.setVelocity(p, { x: clamp(p.velocity.x + push, -4, 4), y: p.velocity.y });
        session.dirty = true;
      }
      layer('squish', 4);
      input.drag = { id: e.pointerId, x, y, poke: true };
    } else {
      if (!session.current) return;
      layer('smack', 6);
      startAim(e.pointerId, x, y);
    }
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = move;
  cv.onpointerup = (e) => {
    if (input.cut?.id === e.pointerId) {
      finishTool(e);
      return;
    }
    if (!input.drag || input.drag.id !== e.pointerId) return;
    move(e);
    if (input.drag.poke) {
      input.drag = null;
      return;
    }
    wakePile();
    if (session.mode === Mode.GRAVITY) {
      switchGravity(session.engine, session.shots + 1);
      if ((session.shots + 1) % 5 === 0) session.danger = 0;
    }
    launch(session.engine.world, session.current);
    if (session.twin) launch(session.engine.world, session.twin);
    session.shots++;
    if (session.mode === Mode.RAIN && session.shots % 5 === 0) session.rainDelay = 12;
    if (session.mode % 2 || input.power <= 0.05)
      fxSound('release_' + (input.power < 0.3 ? 'soft' : input.power < 0.7 ? 'mid' : 'hard'));
    session.effects.push({
      k: 2,
      x: session.current.x,
      y: TOP,
      r: session.current.r,
      c: '#afffff',
      l: 1,
    });
    session.current = null;
    session.cooldown = 34;
    cancel();
  };
  cv.onlostpointercapture = cv.onpointercancel = (e) => {
    if (input.cut?.id === e.pointerId || input.drag?.id === e.pointerId) cancel();
  };
  cv.oncontextmenu = (e) => e.preventDefault();
}

export { bindInput, cancel };
