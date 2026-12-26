import { iceRadius, restoreWinter } from '../physics/winter.js';
import { Mode } from '../core/modes.js';
import { STEP, session, time } from '../core/state.js';
import { testMap } from '../core/storage.js';
import { extra, useWidth, L, W } from '../core/viewport.js';
import { spaceFirst, lastLevel } from '../core/cloud.js';
import { ledges } from '../core/rules.js';
import { Body, Composite } from '../physics/matter.js';
import { refreshLayout } from '../physics/wild.js';
import { reset } from './session.js';

// IndexedDB preserves the shared references between particles, soft links,
// suspended blobs and level mechanisms. Recreate listeners and caches on load.
const slot = testMap ? 'preview' : 'release';
let db, current, generation = 0;
const mechanisms = ['rotor','shelves','sides','float','stones','wedges','bridge','snapTime','wild'];
function valid(data) {
  const s = data?.state;
  return data?.version === 1 && Number.isInteger(s?.mode) && s.mode >= 0 && s.mode <= lastLevel &&
    Number.isSafeInteger(s.score) && s.score >= 0 && !s.dead && !s.finishing &&
    data.width >= 0 && data.width <= 60 && Array.isArray(data.bodies) &&
    Array.isArray(data.constraints) && Array.isArray(s.items) &&
    s.items.every(j => j.hub?.owner === j && Number.isFinite(j.x + j.y));
}
export function loadCheckpoint(refresh) {
  if (!globalThis.indexedDB) return;
  try {
    const open = indexedDB.open('jelly.runs', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('runs');
    open.onsuccess = () => {
      db = open.result;
      if (generation) return write();
      const request = db.transaction('runs').objectStore('runs').get(slot);
      request.onsuccess = () => {
        if (generation || !valid(request.result)) return;
        current = request.result;
        refresh();
      };
    };
  } catch { /* Private browsing can restrict storage. */ }
}
function write() {
  if (!db) return;
  try {
    const runs = db.transaction('runs', 'readwrite').objectStore('runs');
    if (current) runs.put(current, slot);
    else runs.delete(slot);
  } catch { /* The in-memory copy remains usable. */ }
}
export function discardCheckpoint() {
  generation++;
  current = null;
  write();
}
export const checkpoint = () => current?.state;
export function saveCheckpoint() {
  const s = session, e = s.engine;
  if (!e || s.dead) return;
  if (s.finishing) return discardCheckpoint();
  const state = { ...s, engine: null, forecast: null, twinForecast: null,
    guide: [], secondGuide: [], dirty: true, effects: [], paused: false };
  const geometry = Object.fromEntries(mechanisms.map(k => [k, e[k]]));
  const data = { version: 1, state, geometry, width: extra, clock: time.now,
    gravity: e.gravity, timestamp: e.timing.timestamp,
    bodies: e.world.bodies, constraints: e.world.constraints };
  generation++;
  // Paused worlds never advance before resume, so old browsers can keep
  // a direct reference until the next game starts.
  try { current = structuredClone(data); } catch { current = data; }
  write();
}
export function boardWidth(value) {
  if (!useWidth(value)) return;
  ledges[0][0] = L;
  ledges[1][0] = W - L - 76;
  refreshLayout();
}
export function restoreCheckpoint() {
  if (!valid(current)) return false;
  const data = current;
  boardWidth(data.width);
  session.mode = data.state.mode;
  reset(data.state.blitz);
  const { engine: e, faces, cosmic, candy } = session;
  // Convert the former combined finale to the round cup on first resume.
  if (session.winter?.ice && !data.state.winter?.ice) {
    const old = data.state;
    const ties = new Set(old.winter?.links);
    data.constraints = data.constraints.filter(link => !ties.has(link));
    data.bodies = [...e.world.bodies.filter(b=>b.isStatic), ...data.bodies.filter(b=>b.owner)];
    old.winter = session.winter;
    old.twin = old.previewB = null;
    old.resting = false;
    for (const j of [...old.items,old.current,old.preview]) {
      if (!j) continue;
      j.gift = false;
      if (!j.hub) { j.x = j===old.current ? 180 : 314; continue; }
      const dx=j.x-180, dy=j.y-418;
      const scale=Math.min(1,(iceRadius()-j.r-6)/Math.max(1,Math.hypot(dx,dy)));
      const delta={x:dx*(scale-1),y:dy*(scale-1)};
      for (const p of [...j.parts,j.hub]) Body.translate(p,delta);
      j.x+=delta.x;
      j.y+=delta.y;
      j.skin=j.displayOutline=j.anchor=null;
    }
  }
  Object.assign(session, { endlessForest: false }, data.state, { engine: e, faces, cosmic, candy });
  // Older saves reserved flat 10k milestones, including the active sweep.
  // Place the next target above the last paid score, keeping the queue intact.
  if (!session.mode && !data.state.clearStep) {
    const paid = session.nextClear - STEP;
    session.nextClear = session.clearStep = STEP;
    while (session.nextClear <= paid && Number.isSafeInteger(paid)) {
      session.clearStep += 5000;
      session.nextClear += session.clearStep;
    }
  }
  Object.assign(e, data.geometry);
  if (session.mode < spaceFirst) Object.assign(e.gravity, data.gravity);
  else if (data.state.vortex === undefined) {
    // Pre-planet saves may have a pending rainbow or a removed wind rule.
    session.wind = session.mode === Mode.SOLAR_WIND ? session.wind : 0;
    session.wildNext = false;
    if (session.preview) session.preview.wild = false;
  }
  e.timing.timestamp = data.timestamp;
  time.now = data.clock;
  // A fresh tab starts Matter's allocator at zero. Avoid duplicate pair IDs.
  const nextId = globalThis.Matter.Common.nextId;
  for (const body of data.bodies) for (const part of body.parts) part.id = nextId();
  for (const link of data.constraints) link.id = nextId();
  Composite.clear(e.world, false, true);
  Composite.add(e.world, [...data.bodies, ...data.constraints]);
  restoreWinter();
  discardCheckpoint();
  return true;
}
