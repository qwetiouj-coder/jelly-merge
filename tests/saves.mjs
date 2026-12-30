// Run with Node 22+. Real Matter simulation and structured cloning, in-memory
// browser APIs so the suite never touches a player's actual data.
import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

const { node, values } = setupBrowser();
const runs = new Map();
const runCount = () => ['preview.v2','preview.v2.backup'].filter(key=>runs.has(key)).length;
let abort = false;
const db = {
  transaction() {
    const tx = { objectStore: () => ({
      get(key) {
        const request = { result: structuredClone(runs.get(key)) };
        queueMicrotask(() => request.onsuccess?.());
        return request;
      },
      delete(key) { runs.delete(key); },
      put(data,key) {
        if (abort) return queueMicrotask(() => tx.onabort());
        runs.set(key,structuredClone(data));
      },
    }) };
    queueMicrotask(() => tx.oncomplete?.());
    return tx;
  },
};
globalThis.indexedDB = {
  open() {
    const req = { result: db };
    queueMicrotask(() => req.onsuccess());
    return req;
  },
};
// The release page also cleans old preview records, even if the player
// never opens another test build. Neither profile may inherit the other.
for (const key of ['preview','preview.backup','preview.profile','release','release.backup'])
  runs.set(key, {revision: 99, values: { wins: '[1,2]' }});
values.set('jelly.preview.wins','[1,2]');
values.set('jelly.preview.jelly.endless.gems.backup','{"total":60,"run":"old","paid":30}');
values.set('jelly.campaign.v1','3');
values.set('jelly.endless.gems','{"total":2,"run":"real","paid":1}');
node.dataset.openLevels = undefined;
const real = await import('../src/core/storage.js?migration');
assert.equal(real.player.completed,3);
assert.equal(real.diamonds(),32);
assert.ok(![...values.keys()].some(key=>key.startsWith('jelly.preview.')));
assert.ok(![...runs.keys()].some(key=>key.startsWith('preview')));
assert.ok(runs.has('release') && runs.has('release.backup'));
assert.equal(values.get('jelly.test.v2.migrated'),'1');
node.dataset.openLevels = 'all';
const cp = await import('../src/play/checkpoint.js');
const {session:s, screen, time} = await import('../src/core/state.js');
const {releaseWorld,reset,tick} = await import('../src/play/session.js');
const {launch} = await import('../src/play/shots.js');
const {winterTurn} = await import('../src/physics/winter.js');
const storage = await import('../src/core/storage.js');
const {lastLevel} = await import('../src/core/cloud.js');
assert.equal(storage.player.completed,0);
assert.equal(storage.diamonds(),0);
assert.equal(storage.campaignStats().total,0);
screen.page = '';
async function load(){
  cp.loadCheckpoint(()=>{});
  await cp.pendingCheckpoint();
}
await load();
function start(mode){
  s.mode=mode;
  reset();
  cp.discardCheckpoint();
}
function shot(){
  const a=launch(s.engine.world,s.current);
  const b=s.twin && launch(s.engine.world,s.twin);
  s.shots++;
  if(s.winter) winterTurn(a,b);
  s.current=null;
  s.cooldown=34;
}
function state(){
  return [s.mode,s.score,s.shots,s.playTicks,s.boostersUsed,s.nextValue,s.items.map(j=>[j.v,j.x,j.y]),
    s.engine.world.bodies.length,s.engine.world.constraints.length,time.now];
}
for(let mode=0;mode<=lastLevel;mode++){
  start(mode);
  shot();
  if (mode !== 0) for(let i=0;i<36;i++) tick();
  if (mode === 7) s.boostersUsed = 1;
  const expected=state();
  cp.autoSave(performance.now());
  assert.equal(runCount(),1,'first throw '+mode);
  await load();
  assert.ok(cp.restoreCheckpoint(),'restore '+mode);
  assert.deepEqual(state(),expected,'world '+mode);
  assert.equal(runCount(),1);
  for(let i=0;i<6;i++) tick();
  cp.saveCheckpoint();
  releaseWorld();
  assert.equal(s.engine,null);
  assert.equal(runCount(),2,'pause '+mode);
  await load();
  assert.ok(cp.restoreCheckpoint(),'second restore '+mode);
  tick();
}
console.log('Resume passed for endless and',lastLevel,'levels');
// Legacy single-slot snapshots have no revision.
const old = [...runs.values()].find(row=>row.state);
delete old.revision;
delete old.state.playTicks;
delete old.state.boostersUsed;
runs.clear();
runs.set('preview.v2',old);
await load();
assert.ok(cp.restoreCheckpoint());
assert.equal(s.mode,lastLevel);
assert.equal(s.boostersUsed,null);
assert.ok(s.playTicks > 0);
start(1);
shot();
for(let i=0;i<37;i++) tick();
cp.autoSave(performance.now());
s.score=30;
cp.autoSave(performance.now()+1000);
assert.equal(runCount(),1);
cp.autoSave(performance.now()+13000);
assert.equal(runCount(),2);
await load();
assert.equal(cp.checkpoint().score,30);
assert.ok(cp.restoreCheckpoint());
await load();
assert.equal(cp.checkpoint().score,30);
const newest = [...runs.values()].filter(row=>row.state).sort((a,b)=>b.revision-a.revision)[0];
newest.state.items=[null];
await load();
assert.equal(cp.checkpoint().score,0);
assert.ok(cp.restoreCheckpoint());
s.score=50;
storage.saveStock();
cp.autoSave(performance.now());
await load();
assert.equal(cp.checkpoint().score,50);
assert.ok(cp.restoreCheckpoint());
abort=true;
s.score=100;
cp.saveCheckpoint();
await load();
assert.equal(cp.checkpoint().score,50);
abort=false;
s.finishing=true;
cp.autoSave(performance.now());
assert.equal(runCount(),0);
storage.completeLevel(1);
values.set('jelly.test.v2.wins','{');
assert.deepEqual(storage.readValue('wins',[]),[1]);
values.set('jelly.test.v2.jtools','[]');
assert.deepEqual(storage.readValue('jtools',[]),storage.player.stock);
assert.ok(!values.has('jtools'));
// The release profile must never pick up an arbitrary preview victory.
node.dataset.openLevels=undefined;
values.set('jelly.campaign.v1','4');
const release=await import('../src/core/storage.js?release');
assert.equal(release.player.completed,4);
assert.ok(!release.cleared(5));
assert.equal(values.get('jelly.campaign.v1.backup'),'4');
assert.equal(values.get('jelly.test.v2.wins'),'[1]');
const {createBlob,addBody}=await import('../src/physics/blobs.js');
const {updateGuide}=await import('../src/play/shots.js');
for(const mode of [0,7,51,66,70]){
  start(mode);
  for(let i=0;i<30;i++){
    const j=createBlob(40+40*(i%8),545-40*Math.floor(i/8),2,false);
    j.gray=true;
    addBody(j);
  }
  if(mode===66) s.vortex=120;
  for(let i=0;i<3;i++){ tick(); updateGuide(); }
  const expected=state();
  cp.saveCheckpoint();
  releaseWorld();
  assert.ok(cp.restoreCheckpoint());
  assert.deepEqual(state(),expected);
  tick();
}
console.log('Dense saves after returning to menu passed');
console.log('Rotation, recovery, failed transaction, end and progress checks passed');

// Pause with the second patterned value visible in the preview.
start(14);
for (let i=0;i<13;i++) {
  shot();
  for(let t=0;t<34;t++) tick();
}
assert.equal(s.patternLeft,4);
const pending = [s.current.v, s.preview.v, ...s.bag.slice(0,s.patternLeft)];
const gap = s.plainBags;
cp.saveCheckpoint();
releaseWorld();
await load();
assert.ok(cp.restoreCheckpoint());
assert.equal(s.plainBags,gap);
assert.equal(s.patternLeft,4);
for (const value of pending) {
  assert.equal(s.current.v,value);
  const preview = s.preview.v;
  shot();
  for(let t=0;t<34;t++) tick();
  assert.equal(s.current.v,preview);
}
console.log('In-flight pattern and committed preview survived reload');
