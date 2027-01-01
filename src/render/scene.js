import { drawVessels } from './vessels.js';
import { drawPuzzle } from './puzzles.js';
import { syncTiles } from './tiles.js';
import { motif } from './cosmetics.js';
import { spaceArt } from './space.js';
import { facePhase } from './faces.js';
import { swapPoint } from '../physics/wild.js';
import { shakeField } from './hazards.js';
import { Mode } from '../core/modes.js';
import { drawWild, wildOverlay } from './wild.js';
import { reflections } from './jungle.js';
import { activeGoal, places, progressValue } from '../core/rules.js';
import { input, screen, session } from '../core/state.js';
import { bestFor, toolCount, reduced } from '../core/storage.js';
import { resetAutoQuality, particleBudget, adaptQuality, L, W, beginFrame, ctx, cv, H, viewWidth, extra } from '../core/viewport.js';
import { drawHome } from '../ui/home.js';
import { ice, jellyBar, jellyImage } from './art.js';
import { beginSupports, endSupports, draw } from './blobs.js';
import { C, label, withContext } from './drawing.js';
import { decor, lossClock, motionArt, sea, terrain } from './field.js';
import { buttons, panel, trajectory, tutorial } from './hud.js';
import { trails, afterglow, drawHeart } from './sparkles.js';
import { rewards, drawUltra } from './rewards.js';

function scenery() {
  resetAutoQuality();
  syncTiles(null);
  // Drop the previous world's meshes when leaving play, even if the
  // next scene never draws a pile (e.g. returning to the level map).
  if (layer) {
    layer.width = layer.height = 0;
    layer = cachedItems = null;
    quietFrames = 0;
  }
  beginFrame();
  sea();
  if (screen.page === 'map') {
    C.save();
    try {
      C.strokeStyle = '#99e7ff99';
      C.lineWidth = 4;
      C.beginPath();
      for (const p of places) C.lineTo(...p);
      C.stroke();
    } finally {
      C.restore();
    }
  } else {
    drawHome();
    const record = String(bestFor(Mode.ENDLESS));
    const offset = (record.length - 1) * 4.5;
    jellyImage('crown', 161 - offset, 638, 23, 22);
    label(record, 194, 649, 17, '#fff');
  }
}

function paintPile() {
  beginSupports();
  try { paintItems(); } finally { endSupports(); }
}
function paintItems() {
  const swap = session.engine.wild?.swap;
  if (swap) {
    const color = swap.pair ? '#8beaff' : '#ff8bdf';
    for (const j of session.items) if (!swap.paths.some(path => path.j === j)) draw(j);
    C.save();
    C.strokeStyle = color;
    C.lineWidth = 2.5;
    C.setLineDash([5, 6]);
    C.lineDashOffset = -swap.tick;
    for (const path of swap.paths) {
      C.beginPath();
      for (let i = 0; i <= 24; i++) C.lineTo(...swapPoint(path, i / 24));
      C.stroke();
    }
    C.setLineDash([]);
    for (const { j } of swap.paths) {
      C.beginPath();
      C.arc(j.x, j.y, j.r + 4, 0, Math.PI * 2);
      C.stroke();
      draw(j);
    }
    C.restore();
    return;
  }
  for (const j of session.items) {
    draw(j);
    if (j.ice) ice(j);
  }
}

// One reusable transparent layer at the original pixel density. The animated
// background, guide and rewards stay outside it. Let labels settle first.
let layer, cachedItems, cachedPhase, quietFrames = 0;
document.fonts?.addEventListener('loadingdone', () => { cachedItems = null; });
function drawPile() {
  syncTiles(session.items);
  const items = session.items;
  // Between two endless bonus pops the pile is frozen. Removing a blob
  // replaces the items array, which invalidates the layer automatically.
  const frozen = !!session.sweep?.queue || (session.finishing && !session.ultra?.fast);
  if ((!session.resting && !frozen) || items.length < 8 ||
      items.some((j) => j.poke || (!frozen && (!j.skinSettled || j.sc !== 1)))) {
    cachedItems = null;
    quietFrames = 0;
    paintPile();
    return;
  }
  if (!frozen && quietFrames < 24) {
    quietFrames++;
    paintPile();
    return;
  }
  layer ??= document.createElement('canvas');
  const phase = facePhase();
  if (cachedPhase !== phase || cachedItems !== items || layer.width !== cv.width || layer.height !== cv.height) {
    if (layer.width !== cv.width) layer.width = cv.width;
    if (layer.height !== cv.height) layer.height = cv.height;
    const target = layer.getContext('2d');
    if (!target) return paintPile();
    target.resetTransform();
    target.clearRect(0, 0, layer.width, layer.height);
    target.setTransform(cv.width / viewWidth, 0, 0, cv.height / H, extra * cv.width / viewWidth, 0);
    withContext(target, paintPile);
    cachedPhase = phase;
    cachedItems = items;
  }
  C.drawImage(layer, -extra, 0, viewWidth, H);
}

function render() {
  adaptQuality(session.items, session.vortex);
  beginFrame();
  if (session.puzzle) {
    sea();
    panel();
    drawPuzzle();
    return;
  }
  C.save();
  shakeField(session.engine.wild);
  sea();
  panel();
  if (session.mode) {
    label(session.daily ? 'Уровень дня' : 'Ур. ' + (session.winter ? session.mode - Mode.SNOW + 1 : session.mode >= Mode.ORBIT ? session.mode - Mode.ORBIT + 1 : (session.mode - 1) % 27 + 1), toolCount() === 3 ? 196 : 180, 106, 13);
    jellyBar(20, 54, 320, 18, progressValue() / (session.daily?.target ?? activeGoal()));
  }
  if (session.current && !session.finishing && !session.magnet && !session.sweep && !session.dead && input.tool < 0) {
    if (!session.vortex) trajectory(session.winter?.center ?? session.current, session.guide);
    draw(session.current);
    if (session.twin) {
      if (!session.winter?.sticky) trajectory(session.twin, session.secondGuide);
      draw(session.twin);
    }
  }
  C.save();
  C.beginPath();
  C.roundRect(L - 1, 82, W - 2 * L + 2, 582, 26);
  C.clip();

  terrain();
  if (session.vessels) drawVessels();
  if (session.engine.wild) drawWild();
  motionArt();
  decor();
  rewards.field();
  spaceArt();
  trails();
  afterglow();
  if (session.magnet) {
    const { cx, cy, tick, paths } = session.magnet;
    C.save();
    C.lineWidth = 2.5;
    C.strokeStyle = '#b5ffffbb';
    C.setLineDash([6, 8]);
    C.lineDashOffset = -tick * 2;
    for (const { j } of paths) {
      C.beginPath();
      C.moveTo(j.x, j.y);
      C.lineTo(cx, cy);
      C.stroke();
    }
    C.beginPath();
    C.arc(cx, cy, paths[0].j.r + 10 + Math.sin(tick * 0.36) * 6, 0, Math.PI * 2);
    C.stroke();
    C.restore();
  }
  drawPile();
  drawHeart();
  if (session.engine.wild) wildOverlay();
  if (session.mode === Mode.WATER) reflections();
  C.restore();
  C.restore();
  if (input.tool < 0 && !session.finishing && !rewards.active()) tutorial();
  buttons();
  if (!session.finishing) lossClock();
  // Particles and expanding rings
  // Cull only decorative sparks. Keep RNG consumption and all merge
  // rings independent of display resolution.
  const budget = particleBudget();
  let sparks = 0;
  if (!reduced.matches) for (const p of session.effects) {
    if (p.k === 0 && p.variant !== undefined && ++sparks > budget) continue;
    ctx.globalAlpha = Math.max(0, p.l);
    if (p.k === 2) {
      ctx.strokeStyle = p.c;
      ctx.lineWidth = 4 * p.l;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 + (1 - p.l) * 1.2), 0, 7);
      ctx.stroke();
    } else if (p.variant !== undefined && p.style && p.style !== 'standard') {
      const t = 1 - p.l;
      const spin = p.style === 'paws' ? .6 : p.style === 'party' ? 5 : 2;
      ctx.globalAlpha = Math.min(1, p.l*2.6);
      motif(p.style, p.x, p.y, (p.r + 4.8) * Math.sin(Math.PI * (.12 + .85*t)),
        p.variant, (p.variant%2 ? 1 : -1) * (t * spin + .3));
    } else {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * p.l + 0.5, 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  rewards.overlay(!!session.sweep?.index);
  if (session.ultra) drawUltra(session.ultra);
  if (session.sweep?.index) rewards.bonus(session.sweep);
}

export { render, scenery };

