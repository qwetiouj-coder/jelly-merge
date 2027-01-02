import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

const { node } = setupBrowser();
const loaded = [], canvases = [];
let labels = 0, paints = 0, blits = 0;
document.fonts = { addEventListener(_, fn) { loaded.push(fn); } };
document.createElement = () => {
  const g = {
    setTransform() {}, resetTransform() {}, clearRect() {},
    strokeText() { labels++; }, fillText() {},
  };
  const canvas = { getContext: () => g };
  canvases.push(canvas);
  return canvas;
};
node.drawImage = () => { blits++; };
const { session: s, input, time } = await import('../src/core/state.js');
const { syncTiles, paintTile, outlinedNumber } = await import('../src/render/tiles.js');
const { face, facePhase, blinking } = await import('../src/render/faces.js');
const { setQuality } = await import('../src/core/viewport.js');

// The cloud 128 portrait must have a mirrored pair of brows above the eyes.
const { withContext } = await import('../src/render/drawing.js');
const { Mode } = await import('../src/core/modes.js');
const brows = [];
let from;
const trace = new Proxy({
  moveTo(x,y) { from = [x,y]; },
  lineTo(x,y) { if (y < 0 && from[1] < 0) brows.push([...from,x,y]); },
}, {get: (target,key) => target[key] ?? (()=>{})});
withContext(trace,()=>face({v:128,portraitMode:Mode.SHY},0,0,100));
assert.deepEqual(brows,[[-11,-6,-23,-11],[11,-6,23,-11]]);

const j = {
  id: 1, v: 16384, parts: [{}], skin: [{ x: 10, y: 30 }],
  textPose: { x: 60, y: 66, sx: 1, sy: 1 },
};
s.items = [j];
s.outfit = 'kittens';
s.faces = true;
syncTiles(s.items);
function paint() {
  paintTile(j, s.outfit, 60, 60, 100, 100, () => { paints++; });
}
paint();
paint();
assert.equal(paints, 1);
assert.equal(blits, 2);
j.skin[0].x += .5;
paint();
assert.equal(paints, 1);
j.skin[0].x += .5;
paint();
assert.equal(paints, 2, 'compare deformation with the last painted mesh');
const original = facePhase();
input.aim = true;
input.dx = 1;
paint();
assert.notEqual(facePhase(), original);
assert.equal(paints, 3);
const blink = blinking(j);
for (let i = 0; i < 30 && blinking(j) === blink; i++) time.now += 1/6;
paint();
assert.equal(paints, 4, 'blink');
j.emoteUntil = time.now + 1;
paint();
assert.equal(paints, 5, 'reaction');
s.outfit = 'sakura';
paint();
j.textPose.sx += .1;
paint();
assert.equal(paints, 7);
globalThis.devicePixelRatio = 2;
setQuality(2);
paint();
assert.equal(paints, 8, 'resize');
assert.deepEqual(structuredClone(j), j);
syncTiles([]);
assert.ok(canvases.every(c => c.width === 0 && c.height === 0));

function number() {
  assert.ok(outlinedNumber('16384', { width: 100 }, 15, 'white'));
}
number();
number();
assert.equal(labels, 1);
node.strokeStyle = '#abcdef';
number();
assert.equal(labels, 2);
for (const fn of loaded) fn();
number();
assert.equal(labels, 3, 'font change');
console.log('Shape, gaze, blink, emote, outfit, label, resize and cleanup passed');

const { adaptQuality, resetAutoQuality, observeFrame, cv, particleBudget } = await import('../src/core/viewport.js');
globalThis.devicePixelRatio = 3;
setQuality(0);
const full = cv.width;
const pile = Array.from({length: 30}, () => ({r:20}));
adaptQuality(pile, false);
assert.ok(cv.width < full);
const medium = cv.width;
adaptQuality(pile, true);
const low = cv.width;
assert.ok(low < medium);
assert.equal(particleBudget(),64);
for (let i=0;i<119;i++) adaptQuality([],false);
assert.equal(cv.width,low);
adaptQuality([],false);
assert.equal(cv.width,full);
adaptQuality(Array(5).fill({r:85}),false);
assert.equal(cv.width,medium);
resetAutoQuality();
assert.equal(cv.width,full);
function sample(count, ms) {
  for (let i=0;i<count;i++) {
    observeFrame(ms);
    adaptQuality([],false);
  }
}
sample(1,90);
sample(35,16);
assert.equal(cv.width,full);
sample(18,33);
sample(1,0);
sample(18,33);
assert.equal(cv.width,full,'ignore interrupted samples');
sample(18,33);
assert.equal(cv.width,medium);
sample(36,33);
assert.equal(cv.width,low);
sample(120,16);
assert.equal(cv.width,low,'delay recovery');
sample(150,16);
assert.equal(cv.width,medium);
sample(150,16);
assert.equal(cv.width,full);
setQuality(3);
sample(72,33);
adaptQuality(pile,true);
assert.ok(cv.width > full);
assert.equal(particleBudget(),200);
syncTiles([j]);
paint();
const initial = paints;
s.vortex = 120;
paint();
assert.equal(paints,initial,'vortex can reuse a matching tile');
j.skin[0].y += 4;
paint();
assert.equal(paints,initial+1,'vortex deformation remains visible');
console.log('Auto resolution, recovery, manual override and vortex cache passed');

// A neighbour can arrive or disappear while this blob's mesh stays still.
s.vortex = 0;
s.outfit = 'bakery';
const edge = [[10,66],[60,22],[110,66],[60,116]];
function paintCake() {
  paintTile(j,s.outfit,60,66,100,100,()=>{ paints++; },edge);
}
paintCake();
const supported = paints;
paintCake();
assert.equal(paints,supported,'unchanged contact shape reuses its tile');
edge[3][1] -= 8;
paintCake();
assert.equal(paints,supported+1,'repaint after losing support');
console.log('Contact-dependent tile invalidation passed');

// A live draw may reuse its vertex buffer, but an afterglow, a hit-test
// outline or a sleeping blob must not change when the next blob is drawn.
const { outline } = await import('../src/render/blobs.js');
const { createBlob, addBody } = await import('../src/physics/blobs.js');
const { reset } = await import('../src/play/session.js');
s.mode = 0;
reset();
const snapshots = [];
for (const shape of ['circle','square','triangle','circle']) {
  for (const value of [2, 8, 64, 4096, 16384]) {
    const blob = createBlob(130+value%57, 300, value, false, shape);
    addBody(blob);
    const saved = outline(blob, 1, 1.2);
    snapshots.push([saved, structuredClone(saved)]);
    assert.deepEqual(outline(blob, 1, 1.2, true), saved);
  }
}
for (const [saved, expected] of snapshots) assert.deepEqual(saved, expected);
console.log('Transient drawing buffers preserve independent outline snapshots');
