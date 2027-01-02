// Run with Node 22+. Real Matter simulation and structured cloning, in-memory
// browser APIs so the suite never touches a player's actual data.
import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

const { node, values } = setupBrowser();
const runs = new Map();
const runCount = () => ['preview.v3','preview.v3.backup'].filter(key=>runs.has(key)).length;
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
// Upgrade a completed Ocean profile and both old test layouts. Even a
// newer IndexedDB journal or a stale tab must not resurrect old balances.
for (const prefix of ['', 'jelly.preview.', 'jelly.test.v2.']) {
  for (const suffix of ['', '.backup']) {
    values.set(prefix+'jelly.campaign.v1'+suffix,'27');
    values.set(prefix+'jelly.endless.gems'+suffix,'{"total":60,"run":"old","paid":30}');
    values.set(prefix+'jtools'+suffix,'[50,60,70]');
  }
}
for (const old of ['preview','preview.v2','release'])
  for (const suffix of ['', '.backup', '.profile'])
    runs.set(old+suffix,{revision:99, values:{'jelly.campaign.v1':'27'}});
values.set('jelly.test.v2.migrated','1');
values.set('other.game','keep');
node.dataset.openLevels = undefined;
const real = await import('../src/core/storage.js?migration');
assert.equal(real.player.completed,0);
assert.equal(real.campaignStats().total,0);
assert.equal(real.diamonds(),0);
assert.deepEqual(real.player.stock,[3,3,3]);
assert.ok(real.unlocked(1) && !real.unlocked(2));
assert.equal(values.get('other.game'),'keep');
assert.equal(values.get('jelly.reset.v3'),'1');
assert.ok(![...values.keys()].some(k=>k !== 'other.game' && k !== 'jelly.reset.v3' && !k.startsWith('jelly.player.v3.')));
assert.ok(![...runs.keys()].some(k=>!k.startsWith('release.v3')));
const {session} = await import('../src/core/state.js');
Object.assign(session,{mode:1,shots:20,ultra:{}});
real.saveVictory();
values.set('jelly.campaign.v1','27');
runs.set('release.profile',{revision:999,values:{'jelly.campaign.v1':'27'}});
const reopened = await import('../src/core/storage.js?afterReset');
assert.equal(reopened.player.completed,1);
assert.equal(reopened.diamonds(),20);
assert.equal(reopened.chapterStars(1),3);
assert.ok(reopened.unlocked(2) && !reopened.unlocked(3));
console.log('One-time reset, stale-tab isolation and new victory persistence passed');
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
const {createPuzzle,movePuzzle}=await import('../src/core/puzzles.js');
await load();
function start(mode){
  s.mode=mode;
  reset(false,null,1,createPuzzle(mode));
  cp.discardCheckpoint();
}
function shot(){
  if (s.puzzle) {
    const p=s.puzzle;
    if (p.n===4) p.cells=[2,2,...Array(14).fill(0)];
    const result=p.kind==='grid'?movePuzzle(p,29,243,0,0):
      p.kind==='chain'?movePuzzle(p,110,203,0,0):
      p.kind==='tower'?movePuzzle(p,70,300,110,0):p.n===3?movePuzzle(p,180,460,0,0):p.n===4?movePuzzle(p,180,350,-80,0):movePuzzle(p,310,480,-64,0);
    assert.ok(result);
    p.animation.start=time.now;
    s.score=result.matched??result.points;
    s.shots++;
    return;
  }
  const a=launch(s.engine.world,s.current);
  const b=s.twin && launch(s.engine.world,s.twin);
  s.shots++;
  if(s.winter) winterTurn(a,b);
  s.current=null;
  s.cooldown=34;
}
function state(){
  return [s.puzzle,s.vessels,s.mode,s.score,s.shots,s.playTicks,s.boostersUsed,s.nextValue,s.items.map(j=>[j.v,j.x,j.y]),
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
runs.set('preview.v3',old);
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
values.set('jelly.test.v3.wins','{');
assert.deepEqual(storage.readValue('wins',[]),[1]);
values.set('jelly.test.v3.jtools','[]');
assert.deepEqual(storage.readValue('jtools',[]),storage.player.stock);
assert.ok(!values.has('jelly.player.v3.jtools'));
// The release profile must never pick up an arbitrary preview victory.
node.dataset.openLevels=undefined;
reopened.saveValue('jelly.campaign.v1',4);
const release=await import('../src/core/storage.js?release');
assert.equal(release.player.completed,4);
assert.ok(!release.cleared(5));
assert.equal(values.get('jelly.player.v3.jelly.campaign.v1.backup'),'4');
assert.equal(values.get('jelly.test.v3.wins'),'[1]');
const {createBlob,addBody}=await import('../src/physics/blobs.js');
const {updateGuide}=await import('../src/play/shots.js');
for(const mode of [0,8,51,66,70]){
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

// Compare full precision and graph identity after a real IDB-style copy.
// The first record is still v1 so a damaged compact record must fall back.
start(0);
shot();
cp.saveCheckpoint(true);
const first = [...runs.values()].find(row=>row.state);
assert.equal(first.version,1);
for (let i=0;i<24;i++) {
  const shape=['circle','square','triangle','star'][i%4];
  const j=createBlob(40+40*(i%8),545-40*Math.floor(i/8),2,false,shape);
  j.gray=true;
  addBody(j);
}
for (let i=0;i<8;i++) tick();
const meshState=()=>s.items.map(j=>[
  [...j.parts,j.hub].map(b=>[b.position.x,b.position.y,b.positionPrev.x,b.positionPrev.y,
    b.velocity.x,b.velocity.y,b.constraintImpulse.x,b.constraintImpulse.y,b.mass,b.inverseInertia,
    ...b.vertices.flatMap(v=>[v.x,v.y]),...b.axes.flatMap(v=>[v.x,v.y])]),
  j.cons.map(c=>[c.length,c.stiffness,c.rest,c.base]),
]);
// Compare the scalar fields too. Their order is part of the v2 disk format.
const scalarsOf=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>typeof v==='number'));
const meshFields=()=>s.items.map(j=>[
  [...j.parts,j.hub].map(b=>[scalarsOf(b),b.force,b.positionImpulse,b.constraintImpulse,b.collisionFilter,b.bounds]),
  j.cons.map(scalarsOf),
]);
const fields=structuredClone(meshFields());
const before=meshState();
s.score=123;
cp.saveCheckpoint(true);
const compact=[...runs.values()].find(row=>row.version===2);
assert.ok(compact.mesh.bodyData instanceof Float64Array);
assert.deepEqual(meshState(),before);
tick();
releaseWorld();
await load();
assert.ok(cp.restoreCheckpoint());
assert.equal(s.score,123);
assert.deepEqual(meshState(),before);
// Matter assigns fresh IDs on restore.
const restoredFields=meshFields();
for (const list of [fields,restoredFields]) for (const [bodies,links] of list) {
  for (const [body] of bodies) delete body.id;
  for (const link of links) delete link.id;
}
assert.deepEqual(restoredFields,fields);
for (const j of s.items) {
  assert.ok(j.parts.every(b=>b.owner===j && b.parent===b && b.vertices.every(v=>v.body===b)));
  assert.ok(j.spokes.every(c=>j.cons.includes(c) && c.bodyB===j.hub && j.parts.includes(c.bodyA)));
}
tick();
compact.mesh.bodyData=compact.mesh.bodyData.slice(1);
await load();
assert.ok(cp.restoreCheckpoint());
assert.equal(s.items.length,first.state.items.length);
console.log('Compact mesh precision, shared references and fallback to v1 passed');
console.log('Rotation, recovery, failed transaction, end and progress checks passed');

// Pause with the second patterned value visible in the preview.
start(15);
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

// Migrate an interrupted three-column vessel board to a physical throw.
start(27);
cp.saveCheckpoint();
const savedBoard=[...runs.values()].find(row=>row.state?.mode===27);
delete savedBoard.state.vessels;
savedBoard.state.puzzle={jars:[null,[[8],[],[4]],null,[[],[],[]],[[],[],[]]],current:4,next:2};
savedBoard.state.shots=42;
savedBoard.bodies=savedBoard.bodies.filter(b=>b.vessel==null);
releaseWorld();
await load();
assert.ok(cp.restoreCheckpoint());
assert.equal(s.shots,42);
assert.equal(s.puzzle,null);
assert.deepEqual([s.current.v,s.preview.v],[4,2]);
assert.deepEqual(s.items.map(j=>j.v),[8,4]);
assert.equal(s.vessels.filter(t=>t!==null).length,2);
assert.equal(s.engine.world.bodies.filter(b=>b.vessel!=null).length,9);
shot();
for(let i=0;i<60;i++) tick();
const restoredBoard=structuredClone(state());
cp.saveCheckpoint();
releaseWorld();
await load();
assert.ok(cp.restoreCheckpoint());
assert.deepEqual(state(),restoredBoard);
assert.equal(s.engine.world.bodies.filter(b=>b.vessel!=null).length,9);
console.log('Vessel positions, collected targets and upcoming shots survived migration and reload');

start(0);
shot();
cp.saveCheckpoint(true);
s.revived = true;
cp.saveCheckpoint(true,{both:true});
for (const key of ['preview.v3','preview.v3.backup']) assert.equal(runs.get(key).state.revived,true);
runs.delete('preview.v3');
releaseWorld();
await load();
assert.ok(cp.restoreCheckpoint() && s.revived);
console.log('A revived endless run keeps its spent chance even after fallback to the backup');
