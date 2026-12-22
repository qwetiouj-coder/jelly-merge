import { Mode } from '../core/modes.js';
import { floorY, launchBound, onesStage, randomShape } from '../core/rules.js';
import { FPS, SUBSTEPS, clamp, input, randomValue, session } from '../core/state.js';
import { L, TOP, W } from '../core/viewport.js';
import { addBody, createBlob, sync } from '../physics/blobs.js';
import { predictCross } from '../physics/cross.js';
import { sticky } from '../physics/challenges.js';
import { Body, Engine, Events } from '../physics/matter.js';
import { build, stepWorld } from '../physics/world.js';
import { fxSound } from '../sound/audio.js';

const SHOT_SPEED = 11;

function nextShotValue() {
  if (session.mode === Mode.ONES) return onesStage().value ?? (Math.random() < 0.9 ? 1 : 2);
  if (session.mode !== Mode.TUTORIAL) return randomValue();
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
  if (session.mode === Mode.ONES) session.nextValue = onesStage().value ?? session.nextValue;
  if (session.shots) fxSound('spawn', 0.55);
  session.wind =
    session.mode === Mode.WIND
      ? (Math.random() < 0.5 ? -1 : 1) * (10 + Math.floor(Math.random() * 6))
      : 0;
  session.current = createBlob(
    session.mode === Mode.DIVIDER ? 94.5 : 180,
    TOP,
    session.nextValue,
    false,
    session.preview?.shape ?? randomShape(),
  );
  if (session.mode === Mode.DIVIDER) {
    session.twin = createBlob(265.5, TOP, session.rightNext);
    session.rightNext = randomValue();
    session.previewB = createBlob(322, 106, session.rightNext);
  }
  session.current.masked = session.mode === Mode.MYSTERY;
  if (session.current.masked) session.current.r = 31;
  session.bonus = session.mode === Mode.EXTRA_SHOT && Math.random() < 0.5;
  if (session.mode === Mode.EXTRA_SHOT)
    session.twin = session.bonus ? createBlob(270, TOP, randomValue()) : null;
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
  session.dirty = true;
}
function launch(world, pj) {
  const j = createBlob(pj.x, TOP, pj.v, false, pj.shape);
  j.wild = pj.wild;
  j.wind = session.wind;
  j.hard = pj.hard;
  addBody(
    j,
    input.dx * input.power * SHOT_SPEED,
    input.dy * input.power * SHOT_SPEED + (session.mode === Mode.GRAVITY ? 2 : 0),
    world,
  );
  return j;
}
function blow(j) {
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
function predict(pj) {
  if (session.mode === Mode.CROSS) return predictCross(pj, input.power * SHOT_SPEED);
  // Other modes use an isolated simulation with the same walls and timestep.
  const sim = build(true),
    j = launch(sim.world, pj),
    points = [];
  let stop = false;
  Events.on(sim, 'collisionStart', (e) => {
    for (const p of e.pairs) if (contact(p) || (session.mode === Mode.STICKY && sticky(p))) stop = true;
  });
  for (let i = 0; i < (session.mode === Mode.MOON ? 950 : 350) && !stop; i++) {
    blow(j);
    stepWorld(sim, session.elapsed + (i + 1) / (FPS * SUBSTEPS));
    if (i % 2 === 0 || stop) {
      sync(j);
      points.push([j.x, j.y]);
    }
  }
  Events.off(sim);
  Engine.clear(sim);
  return points;
}

function updateGuide() {
  if (session.sweep || !session.current || input.tool >= 0 || !session.dirty) return;
  session.guide = predict(session.current);
  if (session.twin) session.secondGuide = predict(session.twin);
  session.dirty = false;
}

export { blow, contact, launch, predict, spawn, syncOnesStage, updateGuide };
