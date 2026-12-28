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
const {player,saveStock,diamonds,owns,purchase,equip,saveVictory}=await import('../src/core/storage.js');
const {session}=await import('../src/core/state.js');
const {day}=taskBoard();
assert.deepEqual(player.stock,[2,1,0]);
assert.ok(claimTask(day,false,1));
assert.ok(!claimTask(day,false,1));
assert.deepEqual(player.stock,[2,1,0]);
assert.equal(diamonds(),10);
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
assert.deepEqual(player.stock,[4,3,2]);
assert.equal(taskBoard().daily.at(-1).value,3,'Claiming a reward preserves quest progress');
assert.ok(claimTask(day,true,1));
assert.ok(taskBoard().medals[1].ready);
player.stock[0]--;
saveStock();
const reloaded=await import('../src/core/storage.js?reloaded');
assert.deepEqual(reloaded.player.stock,[4,3,2]);
assert.equal(reloaded.diamonds(),10);
assert.equal(reloaded.rewardHistory().claims,31);
offset=3;
assert.ok(!claimTask(day,false,1));
assert.ok(!taskBoard().daily.some(x=>x.ready||x.claimed));
assert.ok(taskBoard().medals[0].claimed);
for(let i=1;i<7;i++,offset++){
  const board=taskBoard();
  assert.equal(board.index,i);
  assert.ok(!owns('jewels') && !owns('glitter'));
  assert.ok(claimTask(board.day,false,1));
  assert.equal(diamonds(), [10,30,60,100,150,210,210][i]);
  assert.deepEqual(player.stock,i<5?[4,3,2]:[5,4,3]);
  assert.equal(taskBoard().index,i);
}
assert.ok(owns('jewels') && owns('glitter'));
assert.ok(equip('jewels') && equip('glitter'));
assert.ok(!purchase('jewels') && !purchase('kittens') && !equip('kittens'));
assert.equal(taskBoard().index,0);
assert.ok(taskBoard().gift.ready);
for(let i=0;i<7;i++,offset++){
  const board=taskBoard();
  assert.equal(board.week[6].gems,100);
  assert.ok(claimTask(board.day,false,1));
  assert.ok(!claimTask(board.day,false,1));
}
assert.equal(diamonds(),520);
assert.ok(purchase('kittens'));
assert.ok(!purchase('kittens') && !purchase('bakery'));
assert.ok(purchase('paws'));
assert.equal(diamonds(),10);
assert.ok(equip('kittens') && equip('paws'));
const saved=await import('../src/core/storage.js?shop');
assert.equal(saved.diamonds(),10);
assert.equal(saved.selectedSkin(),'kittens');
assert.deepEqual(saved.selectedEffects(),['glitter','paws']);
const {rollEffect}=await import('../src/core/catalog.js');
const pool=saved.selectedEffects();
assert.deepEqual(new Set(Array.from({length:100},()=>rollEffect(pool))),new Set(pool));
assert.ok(saved.equip('classic'));
assert.deepEqual(saved.selectedEffects(),pool);
assert.ok(saved.equip('glitter') && saved.selectedSkin()==='classic');
assert.deepEqual(saved.selectedEffects(),['paws']);
assert.ok(saved.equip('standard'));
assert.deepEqual(saved.selectedEffects(),['paws','standard']);
saved.equip('standard');
saved.equip('paws');
assert.deepEqual(saved.selectedEffects(),['standard']);
values.set('jelly.preview.jelly.options',JSON.stringify({effect:'paws'}));
const migrated=await import('../src/core/storage.js?oneEffect');
assert.deepEqual(migrated.selectedEffects(),['paws']);
assert.ok(!values.has('jelly.shop.v1'));
for(const [shots,delta,balance] of [[100,10,20],[50,0,20],[38,5,25],[30,5,30],[4,0,30]]) {
  Object.assign(session,{mode:1,shots,ultra:{}});
  saveVictory();
  assert.equal(session.ultra.diamonds,delta);
  assert.equal(diamonds(),balance);
}
trackMerge(8192,1);
const medals=taskBoard().medals;
assert.ok(medals.every(m=>m.amounts.reduce((a,b)=>a+b,0)+Number(m.gems>0)===1));
const balanceBefore=diamonds(), stockBefore=player.stock.slice();
assert.ok(claimTask(taskBoard().day,true,8));
assert.ok(!claimTask(taskBoard().day,true,8));
assert.equal(diamonds(),balanceBefore+50);
assert.deepEqual(stockBefore,player.stock);
assert.equal((await import('../src/core/storage.js?medal')).diamonds(),diamonds());
node.dataset.openLevels=undefined;
values.set('jelly.campaign.v1','3');
values.set('jelly.throws.v1','[10,60,null]');
const legacy=await import('../src/core/storage.js?legacy');
assert.equal(legacy.diamonds(),45);
assert.ok(!legacy.owns('paws') && !legacy.owns('glitter'));
console.log('Daily quests, week cycles, diamond rewards, purchases, saved selections and old results passed');
