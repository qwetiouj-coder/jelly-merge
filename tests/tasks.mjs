import assert from 'node:assert/strict';
import Matter from '../vendor/matter.min.js';
const node = { dataset: {openLevels:'all'}, style:{setProperty(){}}, append(){},
  setAttribute(){}, getContext(){return node}, parentElement:{style:{setProperty(){}}}, addEventListener(){} };
const values = new Map();
Object.assign(globalThis, {
  Matter, innerHeight:800, innerWidth:390, devicePixelRatio:1,
  document: {documentElement:node, body:node, getElementById:()=>node, createElement:()=>node},
  getComputedStyle:()=>({paddingTop:'0',paddingBottom:'0'}), addEventListener(){},
  Image:class {}, Path2D:class {}, matchMedia:()=>({matches:false}),
});
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v)
}});
let offset=0;
globalThis.Date=class extends Date {constructor(){super(2026,11,27+offset,12)}};
values.set('jelly.preview.jtools','[2,1,0]');
const {taskBoard,trackMerge,trackWin,claimTask}=await import('../src/core/tasks.js');
const {player,saveStock}=await import('../src/core/storage.js');
const {day}=taskBoard();
assert.deepEqual(player.stock,[2,1,0]);
assert.ok(claimTask(day,false,1));
assert.ok(!claimTask(day,false,1));
assert.deepEqual(player.stock,[3,1,0]);
assert.ok(!claimTask(day,false,16));
for(let i=0;i<49;i++) trackMerge(4,1);
trackWin(1);trackWin(1);trackWin(0);trackWin(2);
assert.deepEqual(taskBoard().daily.map(x=>x.ready),[false,false,false,false]);
assert.deepEqual(taskBoard().daily.map(x=>[x.value,x.target]), [[49,50],[4,512],[2,3],[0,3]]);
trackMerge(512,8);trackWin(3);
for(const row of taskBoard().daily){
  assert.ok(row.ready);
  assert.ok(claimTask(day,false,row.bit));
  assert.ok(!claimTask(day,false,row.bit));
}
assert.deepEqual(player.stock,[5,3,2]);
assert.equal(taskBoard().daily.at(-1).value,3,'Claiming a reward preserves quest progress');
assert.ok(claimTask(day,true,1));
assert.ok(taskBoard().medals[1].ready);
player.stock[0]--;
saveStock();
const reloaded=await import('../src/core/storage.js?reloaded');
assert.deepEqual(reloaded.player.stock,[5,3,2]);
assert.equal(reloaded.rewardHistory().claims,31);
offset=3;
assert.ok(!claimTask(day,false,1));
assert.ok(!taskBoard().daily.some(x=>x.ready||x.claimed));
assert.ok(taskBoard().medals[0].claimed);
for(let i=1;i<7;i++,offset++){
  const board=taskBoard();
  assert.equal(board.index,i);
  assert.ok(claimTask(board.day,false,1));
  assert.equal(taskBoard().index,i);
}
assert.deepEqual(player.stock,[9,8,7]);
assert.equal(taskBoard().index,0);
assert.ok(taskBoard().gift.ready);
console.log('Daily reset, distinct wins, duplicate claims, stock, medals and 7-day cycle passed');
