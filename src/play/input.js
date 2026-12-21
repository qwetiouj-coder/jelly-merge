import { Mode } from '../core/modes.js';
import { insetAt, launchBound, switchGravity } from '../core/rules.js';
import { clamp, input, screen, session } from '../core/state.js';
import { L, TOP, W, cv, pos } from '../core/viewport.js';
import { wakePile } from '../physics/pile.js';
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
  input.aim = false;
  input.power = input.dx = 0;
  input.dy = 1;
  session.dirty = true;
}

function move(e) {
  if (input.cut?.id === e.pointerId) {
    [input.cut.u, input.cut.v] = pos(e);
    return;
  }
  if (!input.drag || input.drag.id !== e.pointerId) return;
  const [x, y] = pos(e),
    u = x - input.drag.x,
    v = Math.max(0, y - input.drag.y),
    d = Math.hypot(u, v);
  input.power = clamp((d - 5) / 115, 0, 1);
  const edge = (u < 0 ? session.current.x : W - session.current.x) - L - insetAt(session.elapsed),
    limit = Math.min(1.29, Math.asin(Math.min(1, edge / (session.current.r + 25 + input.power * 72))));
  const angle = clamp(Math.atan2(u, v), -limit, limit);
  input.dx = Math.sin(angle);
  input.dy = Math.cos(angle);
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
    if (beginTool(e, x, y) || !session.current) return;
    if (session.items.some((j) => Math.hypot(j.x - x, j.y - y) < j.r)) layer('squish', 4);
    else layer('smack', 6);
    input.drag = { id: e.pointerId, x, y, level: 0 };
    input.aim = true;
    cv.setPointerCapture(e.pointerId);
    if (session.mode !== Mode.DIVIDER) {
      const bound = launchBound(session.current);
      session.current.x = clamp(x, bound, W - bound);
      if (session.bonus)
        session.twin.x = session.current.x < 180 ? W - L - session.twin.r - 5 : L + session.twin.r + 5;
    }
    session.dirty = true;
  };
  cv.onpointermove = move;
  cv.onpointerup = (e) => {
    if (input.cut?.id === e.pointerId) {
      finishTool(e);
      return;
    }
    if (!input.drag || input.drag.id !== e.pointerId) return;
    move(e);
    wakePile();
    if (session.mode === Mode.GRAVITY) {
      switchGravity(session.engine, session.shots + 1);
      if ((session.shots + 1) % 5 === 0) session.danger = 0;
    }
    launch(session.engine.world, session.current);
    if (session.twin) launch(session.engine.world, session.twin);
    session.shots++;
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
