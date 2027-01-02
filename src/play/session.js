import { checkVessels } from '../physics/vessels.js';
import { advanceChain } from '../core/jungle-puzzles.js';
import { matched } from '../core/puzzles.js';
import { meteorContact, resetSpace, spaceTick } from '../physics/space.js';
import { cloudContact, cloudForces } from '../physics/cloud.js';
import { startGuide } from '../core/guide.js';
import { addScore, bestFor, selectedSkin, selectedEffects, recordKey } from '../core/storage.js';
import { Mode, MOVE_LIMIT } from '../core/modes.js';
import { fanLevel, goalReached, movingLevel } from '../core/rules.js';
import { FPS, LOSS_TICKS, SUBSTEPS, createSession, screen, session, time } from '../core/state.js';
import { anim, sync } from '../physics/blobs.js';
import { bounce, fan, glue, keepSide, pulse, seedLevel, spring, unsafe } from '../physics/challenges.js';
import { crossNearPile, rotateCross } from '../physics/cross.js';
import { gearsNearPile, turnGears } from '../physics/finale.js';
import { advanceSwap, wildTick, startWild } from '../physics/wild.js';
import { rainFall, updateStructure } from '../physics/obstacles.js';
import { Composite, Engine, Events } from '../physics/matter.js';
import { releaseTrapped, settle, softenPile, wakePile } from '../physics/pile.js';
import { build, stepWorld, updateMotion } from '../physics/world.js';
import { advanceMagnet } from './boosters.js';
import { advanceSweep, clearSmall, beginUltra, advanceUltra } from './endless.js';
import { cancel } from './input.js';
import { doMerges, touch } from './merges.js';
import { applyForces, spawn, syncOnesStage } from './shots.js';
import { trackFall } from '../render/sparkles.js';
import { smoothSkin } from '../render/blobs.js';
import { rewards } from '../render/rewards.js';

import { winterTick, stick } from '../physics/winter.js';
import { impactSound, mergeSound } from '../sound/effects.js';

// Pause already owns a separate snapshot. Detach the live world when
// leaving the game so its collision tables and forecast can be collected.
// Don't clear the body arrays: old browsers may still share them with a save.
export function releaseWorld() {
  if (!session.engine) return;
  session.daily = null;
  Events.off(session.engine);
  Engine.clear(session.engine);
  session.engine = session.forecast = session.twinForecast = null;
  session.items = [];
  session.merges = [];
  session.meals = [];
  session.sweep = session.ultra = session.magnet = session.bubble = session.winter = null;
  session.current = session.twin = session.preview = session.previewB = null;
}

function reset(blitz = false, daily = null, fieldScale = 1, puzzle = null) {
  cancel();
  if (session.engine) {
    Events.off(session.engine);
    Composite.clear(session.engine.world, false, true);
    Engine.clear(session.engine);
  }
  Object.assign(session, createSession(session.mode));
  session.daily = daily;
  session.puzzle = puzzle;
  const outfit = session.candy ? 'candy' : session.cosmic ? 'cosmic' : session.faces ? 'live' : selectedSkin();
  session.outfit = outfit;
  session.candy = outfit === 'candy';
  session.cosmic = outfit === 'cosmic';
  session.faces = outfit === 'live' || outfit === 'kittens';
  session.effectPool = selectedEffects();
  session.blitz = blitz && session.mode === Mode.ENDLESS;
  if (!session.mode && !session.blitz) {
    session.fieldScale = fieldScale;
    session.gemRun = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + performance.now();
  }
  if (session.blitz) {
    // Same sequence for each attempt, including the preview and resumed runs.
    session.deck = [8, 8, 16, 4, 4, 8, 32, 16, 64, 32, 32, 8, 8, 16, 32, 64, 16, 16, 32, 64];
    session.nextValue = session.deck[0];
    session.mixedShapes = session.endlessForest = false;
  }
  session.previousBest = bestFor(recordKey());
  startGuide();
  if (session.blitz || daily || puzzle) session.learning = false;
  rewards.reset();
  session.engine = build();
  resetSpace();
  Events.on(session.engine, 'collisionStart', (e) => {
    if (session.mode >= Mode.SLEEPY && session.mode <= Mode.HUNGRY) for (const p of e.pairs) cloudContact(p);
    if (session.winter?.sticky) for (const p of e.pairs) stick(p.bodyA.owner, p.bodyB.owner);
    if (session.mode === Mode.METEORS) for (const p of e.pairs) meteorContact(p);
    for (const p of e.pairs) touch(p);
    impactSound(e.pairs);
  });
  Events.on(session.engine, 'collisionActive', (e) => {
    for (const p of e.pairs) touch(p);
  });

  Events.on(session.engine, 'collisionStart', spring);
  if (puzzle) {
    if (puzzle.targets) session.score = matched(puzzle);
    return;
  }
  if (!session.vessels) seedLevel();
  if (session.engine.wild) startWild();
  spawn();
}
function stepPhysics() {
  updateMotion();
  if (session.winter) winterTick();
  if (session.portal || session.vortex) spaceTick();
  if (session.engine.wild) wildTick();
  if (session.rainDelay > 0 && !--session.rainDelay) {
    wakePile();
    rainFall();
  }
  if (session.resting) {
    const gears = session.engine.wild?.gears;
    if (gears) {
      if (!gearsNearPile(gears)) {
        for (let i = 0; i < SUBSTEPS; i++) turnGears(gears);
        return;
      }
    } else if (!session.engine.rotor) return;
    else if (!crossNearPile()) {
      for (let s = 0; s < SUBSTEPS; s++) rotateCross(session.engine);
      return;
    }
    wakePile();
  }
  for (let s = 0; s < SUBSTEPS; s++) {
    releaseTrapped();
    if (session.mode === Mode.BRIDGE || session.mode === Mode.PYRAMID) updateStructure();
    if (!s) softenPile();
    if (session.mode >= Mode.SLEEPY && session.mode <= Mode.HUNGRY) cloudForces();
    for (const j of session.items) applyForces(j);
    stepWorld(session.engine, session.elapsed - (SUBSTEPS - 1 - s) / (FPS * SUBSTEPS));
    if (session.mode === Mode.TRAMPOLINE || session.engine.wild?.tip) bounce();
    if (session.mode === Mode.STICKY) glue();
    if (session.mode === Mode.DIVIDER) session.items.forEach(keepSide);
    doMerges();
    if (session.vessels) checkVessels();
  }
}
function tick(canRevive) {
  if (screen.page || session.paused || session.dead) return;
  time.now += 1 / FPS;
  ageEffects();
  const result = advanceSession(canRevive);
  // Resolve simultaneous bonuses after both physics substeps, even when
  // several ticks share one paint or the simulation runs without a canvas.
  rewards.advance(!!session.sweep?.index);
  return result;
}

function advanceSession(canRevive) {
  if (session.puzzle) {
    if (session.finishing) {
      if (time.now - session.puzzle.finishAt >= .85) return advanceUltra();
      return;
    }
    session.playTicks++;
    const p=session.puzzle;
    if (p.kind==='chain') {
      const result=advanceChain(p,1/FPS);
      if (result?.bursts?.length) {
        p.burst={start:time.now,items:result.bursts};
        mergeSound(result.bursts[0].value,1);
        addScore(result.bursts.length*10);
      }
      if (result?.stuck) session.outOfMoves=true;
    }
    if (session.outOfMoves || goalReached()) {
      session.puzzle.finishAt = time.now;
      beginUltra();
    }
    return;
  }
  if (session.finishing) {
    if (session.vessels && session.won && time.now-Math.max(...session.vessels)<.85) return;
    if (session.engine.wild?.drop?.flights.length) {
      wildTick();
      return;
    }
    return advanceUltra();
  }
  if (session.mode) session.playTicks++;
  if (session.magnet) return advanceMagnet();
  if (session.sweep?.queue) {
    advanceSweep();
    return;
  }
  if (session.mode === Mode.SWAP && advanceSwap()) return;
  stepPhysics();
  if (session.mode === Mode.ONES) syncOnesStage();
  clearSmall();
  let danger = false;
  for (const j of session.items) {
    if (!session.resting) sync(j);
    anim(j);
    smoothSkin(j);
    if (!session.resting) trackFall(j);
    if (unsafe(j)) danger = true;
  }

  if (session.sweep) {
    advanceSweep();
    return;
  }
  const limit = session.daily?.limit ?? (session.blitz || session.mode === Mode.TARGET ? MOVE_LIMIT : Infinity);
  if (goalReached()) return beginUltra();
  session.spin += session.gust ? 0.44 : 0.044;
  if (session.gust) session.gust--;
  if (session.mode === Mode.TRAMPOLINE && session.score >= session.fanAt) pulse();
  if (fanLevel() && session.score >= session.fanAt && !session.gust) fan();
  if (session.mode === Mode.CROSS) {
    settle();
    session.dirty = true;
  } else if (!movingLevel()) settle();
  else {
    if (session.mode === Mode.GEARS) settle();
    if (Math.round(session.elapsed * FPS) % 5 === 0) session.motionDirty = true;
  }
  session.danger = danger ? session.danger + 1 : Math.max(0, session.danger - 3);
  if (session.danger >= LOSS_TICKS) {
    // The finale converts the pile into points, so leave it intact until
    // the player chooses whether to continue this run.
    if (!session.mode && !session.blitz && !session.daily && !session.revived && canRevive?.()) return 'chance';
    return beginUltra();
  }
  if (session.shots >= limit) {
    // The last throw and all resulting chain merges still count.
    session.finalTicks++;
    if (session.resting || (session.finalTicks > 360 && time.now - session.lastMerge > 2)) {
      session.outOfMoves = true;
      return beginUltra();
    }
  } else if (session.cooldown > 0 && !--session.cooldown) spawn();
}
function ageEffects() {
  let alive = 0;
  for (const p of session.effects) {
    p.l -= p.k === 2 ? 0.045 : 0.03;
    if (p.k === 0) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.vx *= 0.98;
    }
    if (p.l > 0) session.effects[alive++] = p;
  }
  session.effects.length = alive;
}

export { reset, stepPhysics, tick };

