import { winterSpawn } from '../physics/winter.js';
import { relocatePortals, attract } from '../physics/space.js';
import { specialLevel } from '../core/cloud.js';
import { drawValue } from '../core/balance.js';
import { dryOut, quakeGravity } from '../physics/hazards.js';
import { arrivalSound } from '../sound/effects.js';
import { Mode } from '../core/modes.js';
import { floorY, launchBound, onesStage, randomShape } from '../core/rules.js';
import { FPS, SUBSTEPS, clamp, input, session } from '../core/state.js';
import { L, TOP, W } from '../core/viewport.js';
import { addBody, createBlob, sync } from '../physics/blobs.js';
import { freeFlight } from '../physics/flight.js';
import { sticky } from '../physics/challenges.js';
import { Body, Engine, Events } from '../physics/matter.js';
import { buoyancy } from '../physics/water.js';
import { build, stepWorld } from '../physics/world.js';

import { wildForce, pipeIntake } from '../physics/wild.js';

// Even a tap launches a meteor. Full draws have twice the normal velocity.
function speed() {
  const normal = 11 * input.power;
  return session.mode === Mode.METEORS ? 2 * (normal || 5) : normal;
}

function nextShotValue() {
  if (session.mode === Mode.DROUGHT) {
    const values = [512, 256, 128, 256, 128, 64];
    return values[(session.shots + 1) % values.length];
  }
  if (session.mode === Mode.COLLECTOR || session.mode === Mode.CURSE)
    return [16, 32, 32, 64, 64, 128][Math.floor(Math.random() * 6)];
  if (session.mode === Mode.MONKEY) return [16, 16, 32, 32, 64, 128][Math.floor(Math.random() * 6)];
  if (session.blitz || session.mode === Mode.TARGET) return session.deck[session.shots + 1] ?? 16;
  if (session.mode === Mode.BRIDGE && session.engine.bridge)
    return [4, 8, 8, 16, 16, 32][Math.floor(Math.random() * 6)];
  if (session.mode === Mode.ONES) return onesStage().value ?? (Math.random() < 0.9 ? 1 : 2);
  if (session.mode !== Mode.TUTORIAL) return drawValue(session);
  if (!session.shots) return 4;
  const values = [4, 8, 16, 32, 32, 64];
  return values[Math.floor(Math.random() * values.length)];
}
// A chain can change the stage while aiming or waiting for the next shot.
// Only unlaunched blobs change. Keep the gesture and clamp the larger radius.
function syncOnesStage() {
  const value = onesStage().value;
  if (!value) return;
  if (session.nextValue !== value) {
    session.nextValue = value;
    session.preview = createBlob(314, 106, value);
  }
  if (session.current && session.current.v !== value) {
    const j = createBlob(session.current.x, TOP, value);
    const bound = launchBound(j);
    j.x = clamp(j.x, bound, W - bound);
    session.current = j;
    session.dirty = true;
  }
}
function spawn() {
  if (session.portal && session.shots) relocatePortals(session.portal);
  if (session.mode === Mode.ONES) session.nextValue = onesStage().value ?? session.nextValue;
  const level = specialLevel(session.mode);
  session.wind =
    session.mode === Mode.WIND
      ? (Math.random() < 0.5 ? -1 : 1) * (10 + Math.floor(Math.random() * 6))
      : (level?.wind ?? 0) * (session.shots % 2 ? -1 : 1);
  session.current = createBlob(
    session.mode === Mode.DIVIDER ? 94.5 : 180,
    TOP,
    session.nextValue,
    false,
    session.preview?.shape ?? randomShape(),
  );
  if (session.mode === Mode.DIVIDER) {
    session.twin = createBlob(265.5, TOP, session.rightNext);
    session.rightNext = drawValue(session, session.secondaryBag);
    session.previewB = createBlob(322, 106, session.rightNext);
  }
  session.current.masked = session.mode === Mode.MYSTERY;
  if (!session.current.masked) {
    const largest = session.shots ? session.current.v :
      session.items.reduce((v, j) => Math.max(v, j.v), session.current.v);
    arrivalSound(largest);
  }
  if (session.current.masked) session.current.r = 31;
  session.bonus = session.mode === Mode.EXTRA_SHOT && Math.random() < 0.5;
  if (session.mode === Mode.EXTRA_SHOT)
    session.twin = session.bonus ? createBlob(270, TOP, drawValue(session, session.secondaryBag)) : null;
  if (session.bonus) session.current.x = 105;
  session.current.wild = session.wildNext;
  session.wildNext = session.mode === Mode.RAINBOW && (session.shots === 0 || Math.random() < 0.14);
  session.current.hard = session.nextHard;
  session.nextHard = session.mode === Mode.DENSE && Math.random() < 0.33;

  session.nextValue = nextShotValue();
  session.preview = createBlob(
    session.mode === Mode.DIVIDER ? 296 : 314,
    106,
    session.nextValue,
    false,
    randomShape(),
  );
  session.preview.wild = session.wildNext;
  session.preview.masked = session.mode === Mode.MYSTERY;
  session.preview.hard = session.nextHard;
  if (session.winter) winterSpawn();
  session.dirty = true;
}
function launch(world, pj) {
  if (session.mode === Mode.DROUGHT && world === session.engine.world) dryOut();
  const j = createBlob(pj.x, TOP, pj.v, false, pj.shape);
  if (session.mode === Mode.DARK && world === session.engine.world)
    j.lit = session.shots % 3 === 0 || Math.random() < 0.25;
  if (session.mode === Mode.SLEEPY) j.thrown = true;
  if (session.mode === Mode.METEORS) j.meteor = true;
  if (pj.gift) j.gift = true;
  j.wild = pj.wild;
  j.wind = session.wind;
  j.hard = pj.hard;
  addBody(
    j,
    input.dx * speed(),
    input.dy * speed() + (session.mode === Mode.GRAVITY ? 2 : 0),
    world,
  );
  return j;
}
function applyForces(j, preview = false) {
  if (session.mode === Mode.WATER) return buoyancy(j, preview);
  if (session.mode === Mode.MAGNET || session.mode === Mode.RESIN) wildForce(j, preview);
  if (session.mode === Mode.ATTRACTION) attract(j);
  if (!j.wind) return;
  const force = j.wind * 0.000055 * (1.17 - j.r * 0.007);
  for (const p of j.parts) {
    const x = p.position.x,
      dist = j.wind > 0 ? W - L - x : x - L;
    Body.applyForce(p, p.position, {
      x: p.mass * force * clamp((dist - p.circleRadius) / 32, 0, 1),
      y: 0,
    });
  }
}
function contact(pair) {
  const a = pair.bodyA,
    b = pair.bodyB;
  if ((a.owner && b.owner) || a.position.y > floorY() || b.position.y > floorY()) {
    if (a.owner) a.owner.wind = 0;
    if (b.owner) b.owner.wind = 0;
    return true;
  }
}
// The common case needs no preview world. For ricochets and special forces
// keep the full solver, including wall contact, wind and obstacle motion.
function* forecast(pj, batch) {
  const limit = session.mode === Mode.MOON ? 950 : 350;
  const direct = freeFlight(pj, speed(), limit);
  if (direct) return direct;
  const sim = build(true), j = launch(sim.world, pj), points = [];
  const start = session.elapsed;
  const startTick = session.engine.wild?.tick || 0;
  let stop = false;
  let deadline = performance.now() + 2;
  Events.on(sim, 'collisionStart', (e) => {
    for (const p of e.pairs) if (p.bodyA.iceWall || p.bodyB.iceWall || p.bodyA.jungleWall || p.bodyB.jungleWall || contact(p) || (session.mode === Mode.STICKY && sticky(p))) stop = true;
  });
  for (let i = 0; i < limit && !stop; i++) {
    if (session.mode === Mode.QUAKE)
      sim.gravity.x = quakeGravity(startTick + 1 + Math.floor(i / SUBSTEPS));
    applyForces(j, true);
    stepWorld(sim, start + (i + 1) / (FPS * SUBSTEPS));
    if (session.mode === Mode.WATER && j.hub.velocity.y < 0) stop = true;
    if (j.caught || j.rope) stop = true;
    if (i % SUBSTEPS === 0 || stop) {
      sync(j);
      points.push([j.x, j.y]);
      if (session.mode === Mode.PIPES) {
        const x = pipeIntake(j);
        if (x !== undefined) {
          for (let k = 1; k < 10; k++)
            points.push([j.x + (x - j.x) * k / 10, j.y + (286 - j.y) * k / 10]);
          points.push([x, 286]);
          stop = true;
        }
      }
    }
    // A gear or a long rebound can cost many times more than a free throw.
    // Yield even on a periodic refresh, without shortening the prediction.
    if (!stop && batch !== Infinity && i + 1 < limit &&
        ((i + 1) % batch === 0 || (i % 8 === 7 && performance.now() >= deadline))) {
      yield points;
      deadline = performance.now() + 2;
    }
  }
  Events.off(sim);
  Engine.clear(sim);
  return points;
}

function predict(pj) {
  return forecast(pj, Infinity).next().value;
}

let refreshing = false;
function updateGuide() {
  if (session.finishing || session.magnet || session.sweep || !session.current || input.tool >= 0) return;
  if (session.dirty || (session.motionDirty && !session.forecast && !session.twinForecast)) {
    // Let gestures supersede long rebounds immediately. Periodic refreshes
    // of moving obstacles update the whole line at once to avoid flicker.
    refreshing = !session.dirty;
    const batch = session.twin ? 32 : 64;
    const center = session.winter?.center;
    session.forecast = forecast(center ? {...session.current,x:center.x,shape:'circle'} : session.current, batch);
    session.twinForecast = session.twin && !session.winter?.sticky ? forecast(session.twin, batch) : null;
    session.dirty = session.motionDirty = false;
  }
  if (session.forecast) {
    const { value, done } = session.forecast.next();
    if (!refreshing || done) session.guide = value;
    if (done) session.forecast = null;
  }
  if (session.twinForecast) {
    const { value, done } = session.twinForecast.next();
    if (!refreshing || done) session.secondGuide = value;
    if (done) session.twinForecast = null;
  }
}

export { applyForces, contact, launch, predict, spawn, syncOnesStage, updateGuide };
