import { packMesh, unpackMesh } from './mesh-save.js';
import { restoreStacks } from '../physics/vessels.js';
import { calendarDay } from '../core/daily.js';
import { iceRadius, restoreWinter } from '../physics/winter.js';
import { advanceMilestone } from '../core/balance.js';
import { Mode } from '../core/modes.js';
import { FPS, STEP, session, time } from '../core/state.js';
import { saveNotice, saveWarning } from '../core/save-status.js';
import { addScore, flushProfile, runDB, stockChanges, slot } from '../core/storage.js';
import { extra, useWidth, L, W } from '../core/viewport.js';
import { spaceFirst, lastLevel } from '../core/cloud.js';
import { ledges } from '../core/rules.js';
import { Body, Composite } from '../physics/matter.js';
import { refreshLayout } from '../physics/wild.js';
import { reset } from './session.js';

// IndexedDB preserves the shared references between particles, soft links,
// suspended blobs and level mechanisms. Recreate listeners and caches on load.
const backup = slot + '.backup';
const mechanisms = ['rotor','shelves','sides','float','stones','wedges','bridge','snapTime','wild'];
let db = runDB, current, previous, revision = 0, latest = backup;
let nextSave = 0, finished = false, stockVersion = 0;
const interval = 12000;
let savedShots = 0, savedGems = 0, nextThrowSave = 0;
const count = n => Number.isSafeInteger(n) && n >= 0;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

function valid(data) {
  const s = data?.state;
  if (data?.version !== 1 || !count(data.revision ?? 0) || !count(s?.mode) || s.mode > lastLevel ||
      !count(s.score) || !count(s.shots) || s.dead || s.finishing ||
      !Number.isFinite(data.width) || data.width < 0 || data.width > 60 ||
      !Number.isFinite(data.clock) || !Number.isFinite(data.timestamp) || !point(data.gravity) ||
      !data.geometry || !Array.isArray(data.bodies) || data.bodies.length < 3 ||
      !Array.isArray(data.constraints) || !Array.isArray(s.items) || !Array.isArray(s.merges)) return false;
  const bodies = new Set(data.bodies);
  return data.bodies.every(b => b?.type === 'body' && point(b.position) &&
      Array.isArray(b.parts) && b.parts[0] === b && b.parts.every(p => point(p?.position))) &&
    data.constraints.every(c => c?.type === 'constraint') &&
    s.items.every(j => j && point(j) && bodies.has(j.hub) && j.hub?.owner === j &&
      Array.isArray(j.parts) && j.parts.every(p => bodies.has(p)));
}

// Resolve before allowing a menu action to replace a run. IndexedDB may still
// be loading a large world when the player first taps "new game".
let loaded;
export function loadCheckpoint(refresh) {
  loaded = new Promise(resolve => {
    let settled = false;
    const timeout = setTimeout(() => finish(true), 8000);
    const finish = (error = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) {
        db?.close();
        db = null;
        saveWarning();
      }
      resolve();
      refresh();
    };
    try {
      if (!db) return finish(true);
      const tx = db.transaction('runs');
      const runs = tx.objectStore('runs');
      const a = runs.get(slot), b = runs.get(backup);
      // A single unreadable record should not abort its sibling request.
      const skip = event => { event.preventDefault(); saveWarning(); };
      a.onerror = b.onerror = skip;
      tx.onabort = () => finish(true);
      tx.oncomplete = () => {
        if (settled) return;
        const rows = [[slot,a.result],[backup,b.result]].filter(([,data]) => data !== undefined);
        const good = rows.filter(([,data]) => {
          try { return valid(unpackMesh(data)); } catch { return false; }
        })
          .sort((a,b) => (b[1].revision ?? 0) - (a[1].revision ?? 0));
        if (good.length) {
          [latest,current] = good[0];
          revision = current.revision ?? 0;
          previous = good[1]?.[1];
        }
        if (rows.length > good.length) saveNotice(current
          ? 'Партия восстановлена из резервной копии.' : 'Сохранённая партия повреждена. Начни новую игру.');
        finish();
      };
    } catch { finish(true); }
  });
  loaded.then(() => { loaded = null; });
}
export const pendingCheckpoint = () => loaded;
export function checkpoint() {
  const state = current?.state;
  if (state?.daily && state.daily.day !== calendarDay()) return;
  return state;
}

// Alternate two independent records. put() snapshots the entire graph
// synchronously. An aborted transaction leaves the committed record intact.
function write(data, both = false) {
  if (!db) return saveWarning();
  try {
    const tx = db.transaction('runs', 'readwrite', { durability: 'strict' });
    const runs = tx.objectStore('runs');
    const prior = latest;
    tx.onabort = () => {
      if (data && revision === data.revision) {
        latest = prior;
        nextSave = performance.now() + 3000;
      }
      saveWarning();
    };
    if (data) {
      const target = latest === slot ? backup : slot;
      data.revision = ++revision;
      runs.put(data, target);
      if (both) runs.put(data, prior);
      latest = target;
    } else {
      runs.delete(slot);
      runs.delete(backup);
    }
    flushProfile(runs);
  } catch { saveWarning(); }
}
export function discardCheckpoint() {
  current = previous = null;
  savedShots = savedGems = nextThrowSave = nextSave = 0;
  stockVersion = stockChanges();
  finished = session.finishing;
  write(null);
}

export function autoSave(now) {
  if (session.finishing) {
    if (!finished) discardCheckpoint();
    return;
  }
  if (session.paused || session.dead || !session.engine || !db) return;
  const inventoryChanged = stockVersion !== stockChanges();
  // Capture the first throw in flight. Limit subsequent full physics copies
  // on dense boards and always checkpoint an endless currency payout.
  const newThrow = session.shots !== savedShots && now >= nextThrowSave;
  if (!inventoryChanged && session.runGems === savedGems && !newThrow &&
      (!session.shots || now < nextSave)) return;
  saveCheckpoint(true);
}

function rememberProgress() {
  const now = performance.now();
  savedShots = session.shots;
  savedGems = session.runGems;
  nextThrowSave = now + (session.items.length >= 40 ? 4000 : 2000);
  nextSave = session.shots ? now + interval : 0;
  stockVersion = stockChanges();
}

export function saveCheckpoint(automatic = false, { both = false } = {}) {
  const s = session, e = s.engine;
  if (!e || s.dead) return;
  if (s.finishing) return discardCheckpoint();
  rememberProgress();
  const state = { ...s, engine: null, forecast: null, twinForecast: null,
    guide: [], secondGuide: [], dirty: true, effects: [], paused: false };
  const geometry = Object.fromEntries(mechanisms.map(k => [k, e[k]]));
  const data = { version: 1, state, geometry, width: extra, clock: time.now,
    gravity: e.gravity, timestamp: e.timing.timestamp,
    bodies: e.world.bodies, constraints: e.world.constraints };
  if (!valid(data)) return saveWarning();
  let snapshot;
  try { snapshot = packMesh(data); } catch { snapshot = data; }
  // Only paused worlds are exposed by the home screen. Never clone the
  // physics graph twice during a live frame.
  if (!automatic) {
    try { current = snapshot === data ? structuredClone(data) : snapshot; } catch { current = data; }
    previous = null;
  }
  write(snapshot, both);
}
export function boardWidth(value) {
  if (!useWidth(value)) return;
  ledges[0][0] = L;
  ledges[1][0] = W - L - 76;
  refreshLayout();
}
export function restoreCheckpoint() {
  for (const data of [current, previous]) {
    try {
      if (!valid(unpackMesh(data))) continue;
      rebuild(data);
      if (data === previous) saveNotice('Партия восстановлена из резервной копии.');
      if (data === previous) latest = latest === slot ? backup : slot;
      // The persisted snapshot stays available until a replacement commits.
      current = previous = null;
      finished = false;
      rememberProgress();
      return true;
    } catch { /* Try the other snapshot if a mechanism cannot be rebuilt. */ }
  }
  saveNotice('Не удалось восстановить партию. Начни новую игру.');
  return false;
}
function rebuild(data) {
  boardWidth(data.width);
  session.mode = data.state.mode;
  if (session.mode===Mode.VESSELS && data.state.puzzle?.jars) {
    reset();
    time.now=data.clock;
    session.shots=data.state.shots;
    session.playTicks=data.state.playTicks;
    session.mergesMade=data.state.mergesMade;
    restoreStacks(data.state.puzzle);
    return;
  }
  reset(data.state.blitz, data.state.daily, 1, data.state.puzzle);
  const { engine: e, faces, cosmic, candy, outfit, effectPool } = session;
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
  for (const j of data.state.items) {
    if (j.trail && !effectPool.includes(j.trailStyle)) j.trail = null;
  }
  Object.assign(session, { endlessForest: false }, data.state, { engine: e, faces, cosmic, candy, outfit, effectPool });
  if (!Number.isSafeInteger(data.state.playTicks))
    session.playTicks = Math.round((session.elapsed || 0) * FPS);
  if (!Number.isSafeInteger(data.state.boostersUsed)) session.boostersUsed = null;
  // Legacy runs retain the existing bodies, scale and committed preview.
  // Skip already paid milestones, including any sweep still animating.
  if (!session.mode && !session.blitz && (data.state.clearIndex == null || !data.state.clearStep)) {
    if (!data.state.gemRun) session.gemRun = 'legacy-' + data.timestamp + '-' + data.clock;
    const paid = session.nextClear - (data.state.clearStep || STEP);
    session.nextClear = session.clearStep = STEP;
    session.clearIndex = 0;
    while (session.nextClear <= paid && Number.isSafeInteger(paid)) advanceMilestone(session);
    session.bag = session.bag.filter(v => v <= 32);
  }
  if (session.mode === Mode.VESSELS && data.geometry.sides) {
    session.vessels=null;
    session.learning=false;
  }
  if (session.mode === Mode.PULSE && !data.geometry.sides) {
    session.legacyFan = true;
    session.learning = false;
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
  // The saved score may have reached disk before its localStorage record.
  // With a zero delta no currency threshold can be crossed.
  addScore(0);
}
