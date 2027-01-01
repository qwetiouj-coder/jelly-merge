import { movePuzzle } from '../core/puzzles.js';
import { qualifyEndless } from '../core/endless-cycle.js';
import { getPet, updatePet, addScore, readValue, saveValue } from '../core/storage.js';
import { aimPair, winterTurn } from '../physics/winter.js';
import { hole, relocatePortals } from '../physics/space.js';
import { guideThrow } from '../core/guide.js';
import { gearRadius } from '../physics/finale.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { goalReached, insetAt, launchBound, switchGravity } from '../core/rules.js';
import { clamp, input, screen, session, time } from '../core/state.js';
import { L, TOP, W, cv, pos } from '../core/viewport.js';
import { Body } from '../physics/matter.js';
import { wakePile } from '../physics/pile.js';
import { inside, outline, poke } from '../render/blobs.js';
import { beginTool, finishTool, selectTool } from './boosters.js';
import { launch } from './shots.js';

import { launchSound, mergeSound, petSound, release, stretch } from '../sound/effects.js';

function cancel() {
  release();
  input.cut = null;
  input.press = null;
  input.tool = -1;
  input.drag = null;
  session.forecast = session.twinForecast = null;
  input.aim = false;
  input.power = input.dx = 0;
  input.dy = 1;
  session.dirty = true;
}

function startAim(id, x, y) {
  input.drag = { id, x, y };
  input.aim = true;
  if (session.mode !== Mode.DIVIDER) {
    const bound = launchBound(session.current);
    session.current.x = clamp(x, bound, W - bound);
    if (session.winter?.sticky) aimPair(x);
    if (session.bonus)
      session.twin.x = session.current.x < 180 ? W - L - session.twin.r - 5 : L + session.twin.r + 5;
  }
  session.dirty = true;
}
function puzzleGesture(d,x,y) {
  const p = session.puzzle;
  if (p.kind==='grid' && p.animation && time.now-p.animation.start<.42) return;
  const result = movePuzzle(p,d.x,d.y,x-d.x,y-d.y);
  if (p.kind==='tower' && p.hint) p.hintStart=session.playTicks;
  if (!result) return;
  session.shots++;
  if (getPet()) updatePet({type:'play'});
  p.animation.start = time.now;
  const points = result.matched == null ? result.points : result.matched-session.score;
  if (points) addScore(points);
  if (p.kind==='grid' && points) mergeSound(p.animation.value,1);
  else if (result.merges) {
    session.mergesMade += result.merges;
    mergeSound(Math.max(...p.animation.merges.map(to=>p.cells[to])),1);
  } else petSound(points>0 ? 'pick' : 'tap');
  session.outOfMoves = !!result.stuck;
}
function move(e) {
  if (session.puzzle) {
    const d = input.drag;
    if (session.puzzle.kind && d?.id===e.pointerId) {
      [d.u,d.v]=pos(e);
    }
    if (session.puzzle.targets && d?.id === e.pointerId) {
      // Preview only a legal destination. A cancelled gesture never changes the save.
      const [x,y] = pos(e);
      const test = {...session.puzzle,cells:session.puzzle.cells.slice()};
      d.preview = Math.hypot(x-d.x,y-d.y)>=10 && movePuzzle(test,d.x,d.y,x-d.x,y-d.y)
        ? test.animation : null;
    }
    return;
  }
  if (input.press?.id === e.pointerId) {
    const [x, y] = pos(e);
    const p = input.press;
    if (Math.hypot(x - p.x, y - p.y) > 16) p.moved = true;
    return;
  }
  if (input.cut?.id === e.pointerId) {
    [input.cut.u, input.cut.v] = pos(e);
    const c = input.cut;
    if (input.tool !== 0 && Math.hypot(c.x - c.u, c.y - c.v) > 22) c.moved = true;
    return;
  }
  if (!input.drag || input.drag.id !== e.pointerId) return;
  const [x, y] = pos(e);
  if (input.drag.gear) {
    const { gear, dx, dy } = input.drag;
    gear.tx = x - dx;
    gear.ty = y - dy;
    session.dirty = true;
    return;
  }
  if (input.drag.poke) {
    const d = input.drag;
    if (!session.current || Math.hypot(x - d.x, y - d.y) < 6) return;
    startAim(d.id, d.x, d.y);
  }
  const u = x - input.drag.x,
    // A thumb near the bottom can build power without leaving the screen.
    v = input.drag.y >= 430 ? Math.abs(y - input.drag.y) : Math.max(0, y - input.drag.y),
    d = Math.hypot(u, v);
  const power = clamp((d - 3) / 110, 0, 1);
  const origin = session.winter?.center ?? session.current;
  const edge = (u < 0 ? origin.x : W - origin.x) - L - insetAt(session.elapsed),
    limit = Math.min(1.29, Math.asin(Math.min(1, edge / (origin.r + 25 + power * 72))));
  const angle = power ? clamp(Math.atan2(u, v), -limit, limit) : 0;
  const dx = Math.sin(angle), dy = Math.cos(angle);
  if (power === input.power && dx === input.dx && dy === input.dy) return;
  if (power !== input.power) stretch(power);
  input.power = power;
  input.dx = dx;
  input.dy = dy;
  session.dirty = true;
}
function bindInput() {
  cv.onpointerdown = (e) => {
    if (session.finishing && !session.paused && !session.dead && !screen.page &&
        e.button === 0 && e.isPrimary !== false) {
      if (session.ultra.fast) session.ultra.skip = true;
      else session.ultra.fast = true;
      return;
    }
    if (
      performance.now() < input.guardUntil ||
      session.magnet ||
      session.sweep ||
      session.engine?.wild?.swap ||
      session.finishing ||
      (session.daily ? session.shots >= session.daily.limit : (session.blitz || session.mode === Mode.TARGET) && session.shots >= MOVE_LIMIT) ||
      screen.page ||
      input.press ||
      input.cut ||
      session.dead ||
      session.paused ||
      input.drag ||
      e.isPrimary === false ||
      e.button !== 0
    )
      return;
    const [x, y] = pos(e);
    if (session.puzzle) {
      if (session.outOfMoves || goalReached()) return;
      input.drag = { id:e.pointerId,x,y };
      cv.setPointerCapture(e.pointerId);
      return;
    }
    if (beginTool(e, x, y) || y < 138) return;
    const gear = session.engine.wild?.gears?.find(g => Math.hypot(x - g.x, y - g.y) <= gearRadius + 2);
    if (gear) {
      input.drag = { id: e.pointerId, gear, dx: x - gear.x, dy: y - gear.y };
      cv.setPointerCapture(e.pointerId);
      return;
    }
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
      input.drag = { id: e.pointerId, x, y, poke: true };
    } else {
      if (!session.current) return;
      startAim(e.pointerId, x, y);
    }
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = move;
  cv.onpointerup = (e) => {
    if (session.dead || session.finishing || session.paused || screen.page || session.sweep ||
        session.magnet || session.engine?.wild?.swap) return;
    if (input.press?.id === e.pointerId) {
      move(e);
      selectTool(e);
      return;
    }
    if (input.cut?.id === e.pointerId) {
      finishTool(e);
      return;
    }
    if (!input.drag || input.drag.id !== e.pointerId) return;
    if (session.puzzle) {
      const d = input.drag;
      cancel();
      puzzleGesture(d,...pos(e));
      return;
    }
    move(e);
    if (input.drag.gear || input.drag.poke) {
      input.drag = null;
      return;
    }
    wakePile();
    if (session.mode === Mode.GRAVITY) {
      switchGravity(session.engine, session.shots + 1);
      if ((session.shots + 1) % 5 === 0) session.danger = 0;
    }
    const launched = launch(session.engine.world, session.current);
    const partner = session.twin && launch(session.engine.world, session.twin);
    launchSound(input.power);
    session.shots++;
    if (getPet()) updatePet({type:'play'});
    if (session.cycleIndex != null) qualifyEndless(session, readValue, saveValue);
    if (session.portal && session.shots % 3 === 0) relocatePortals(session.portal);
    if (session.winter) winterTurn(launched, partner);
    if (session.mode === Mode.BLACK_HOLE && session.shots % hole.period === 0) session.vortex = hole.duration;
    guideThrow(input.power);
    if (!session.mode) session.bestBlob = Math.max(session.bestBlob, session.current.v);
    if (session.mode === Mode.RAIN && session.shots % 5 === 0) session.rainDelay = 12;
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
    if (input.press?.id === e.pointerId || input.cut?.id === e.pointerId || input.drag?.id === e.pointerId) cancel();
  };
  cv.oncontextmenu = (e) => e.preventDefault();
}

export { bindInput, cancel };

