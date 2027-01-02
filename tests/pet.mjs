import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
import { day, initialLook, condition, petAction, plantStage, validPet, migrateGarden, retireRooms, items, hairNames, costumes, costumePrice, unicornSet, unicornPrice } from '../src/core/pet.js';

import { visiblePieces } from '../src/core/room.js';
import { portrait } from '../src/render/pet.js';

const start = 1736000000000;
const create = {type:'create', look:initialLook};
let p = petAction(null,create,start).pet;
assert.ok(validPet(p));
const lessonCarrot={type:'seed',index:0};
for (const [phase,action] of [
  ['seed',lessonCarrot], ['dress',{type:'wear',key:'hat',index:1}],
  ['room',{type:'decor',key:'bed'}], ['walls',{type:'decor',key:'wall1'}],
  ['floor',{type:'decor',key:'floor1'}],
]) {
  assert.ok(petAction(p,action,start).cost>0);
  assert.equal(petAction(p,action,start,phase).cost,0);
}
assert.ok(petAction(p,{type:'decor',key:'daisyBed'},start,'room').cost>0);
assert.ok(petAction(p,{type:'wear',key:'hat',index:2},start,'dress').cost>0);
const firstSeed=petAction({...p,seeds:[0,0,0]},lessonCarrot,start,'care');
assert.equal(firstSeed.cost,0);
assert.ok(petAction(firstSeed.pet,lessonCarrot,start,'seed').cost>0);
const roomRefund=retireRooms({spent:95,pet:{...p,owned:['place1','place2','place3','hat2'],place:2}});
assert.equal(roomRefund.spent,15);
assert.deepEqual(roomRefund.pet.owned,['hat2']);
assert.equal(roomRefund.pet.place,0);
assert.equal(retireRooms(roomRefund),roomRefund);
assert.equal(p.rows,1);
assert.equal(p.pots.length,9);
assert.equal(petAction(p,{type:'plant',index:3,crop:0}),undefined);
for (let hair=0;hair<hairNames.length;hair++) {
  for (let shape=0;shape<4;shape++) assert.ok(validPet(petAction(p,{type:'edit',look:{...p,hair,shape}}).pet));
}
// A mixed wardrobe must only pay for missing parts, in a single transaction.
const book = petAction(p,{type:'wear',key:'hand',index:2});
const bundle = petAction(book.pet,{type:'unicorn'});
assert.equal(bundle.cost+book.cost,unicornPrice(p));
assert.equal(bundle.cost,items.hat[16][1]+items.outfit[13][1]);
assert.ok(validPet(bundle.pet));
assert.equal(book.pet.owned.length,1);
for (const [key,index] of Object.entries(unicornSet)) assert.equal(bundle.pet[key],index);
const againUnicorn = petAction(bundle.pet,{type:'unicorn'});
assert.equal(againUnicorn.cost,0);
assert.deepEqual(againUnicorn.pet,bundle.pet);
for (const hat of [4,5,6,7,8,9,10,13,14,15,16,17]) {
  const look = {...bundle.pet,hat,hair:2};
  assert.ok(portrait(look).includes('pet-details.webp'));
  assert.ok(!portrait({...look,hair:0}).includes('pet-details.webp'));
}
// A wave should use the free arm, even during shop previews.
for (let hand=1;hand<items.hand.length;hand++) {
  const view=portrait({...bundle.pet,hand});
  assert.match(view,/petArm left"><g class="petWave"/);
  assert.match(view,/petArm right holding/);
  assert.equal(view.match(/petWave/g).length,1);
}
// Every set can be bought in parts, previewed on every shape and re-equipped.
for (const type of ['fire','police','doctor','vampire','clown','sun','sea','leaf','moon','wizard','knight','donut']) {
  const {parts}=costumes[type];
  const one=petAction(p,{type:'wear',key:'hat',index:parts.hat});
  const rest=petAction(one.pet,{type});
  assert.equal(one.cost+rest.cost,costumePrice(p,type));
  assert.equal(rest.pet.owned.length,Object.keys(parts).length);
  assert.ok(validPet(rest.pet));
  assert.equal(petAction(rest.pet,{type}).cost,0);
  for (const [slot,i] of Object.entries(parts)) assert.equal(rest.pet[slot],i);
  for(let shape=0;shape<4;shape++) {
    const svg=portrait({...rest.pet,shape,hair:2});
    for (const part of ['suit','hat']) assert.ok(svg.includes('pet-'+type+'-'+part+'.webp'));
    assert.ok(svg.includes('petArm right holding'));
  }
}
// One wand serves all four schools. A portrait does not change the live pet.
const academy=petAction(p,{type:'sun'}).pet;
for (const type of ['sea','leaf','moon']) {
  assert.equal(costumePrice(academy,type),costumePrice(p,type)-items.hand[10][1]);
  const {pet}=petAction(academy,{type});
  assert.equal(pet.owned.filter(i=>i==='hand10').length,1);
}
const ice=petAction(academy,{type:'wear',key:'hand',index:14}).pet;
const selfie=portrait(ice,false,true);
assert.match(selfie,/pet-ice-cream.webp/);
assert.match(selfie,/pet-sun-suit.webp/);
assert.ok(!selfie.includes('petWave'));
assert.equal(ice.hand,14);
assert.equal(academy.hand,10);
const clown=petAction(p,{type:'clown'}).pet;
assert.equal(clown.face,6);
assert.equal(petAction(clown,{type:'fire'}).pet.face,0);
assert.equal(petAction(petAction(clown,{type:'fire'}).pet,{type:'clown'}).cost,0);
// Retired pieces remain readable in old saves, but cannot be bought or drawn.
const legacyRoom={wall:0,floor:0,pieces:{rug:{x:53,y:88},sofa:{x:-52,y:45}}};
assert.ok(validPet({...p,owned:['room:rug','room:sofa'],room:legacyRoom}));
assert.deepEqual(visiblePieces(legacyRoom.pieces),[]);
for (const key of Object.keys(legacyRoom.pieces)) assert.equal(petAction(p,{type:'decor',key}),undefined);

const cozy={wall:0,floor:0,pieces:{}};
let owner=p;
for (const [key,x,y] of [
  ['woodSeat',20,20],['hangingShelf',-90,24],['plantRack',40,30],
  ['honeySofa',0,30],['pendulum',40,51],['desk',60,40],
  ['bookcase',-20,40],['pleatedLamp',20,40],['bigTeddy',80,50],
]) {
  cozy.pieces[key]={x,y};
  const save={type:'layout',room:cozy,index:0};
  assert.equal(petAction(owner,save),undefined);
  const purchased=petAction(owner,{type:'decor',key});
  assert.ok(purchased.cost>0);
  owner=petAction(purchased.pet,save).pet;
  assert.ok(validPet(owner));
}
let dressed = p;
for (const [key,list] of Object.entries(items)) {
  for (const [index,[,cost]] of list.entries()) {
    const action = {type:'wear',key,index};
    if (cost===null) {
      assert.equal(petAction(dressed,action),undefined);
      dressed={...dressed,owned:[...dressed.owned,key+index]};
    }
    const result = petAction(dressed,action);
    assert.equal(result.cost,cost ?? 0);
    dressed = result.pet;
    assert.ok(validPet(dressed));
    assert.equal(petAction(dressed,action).cost,0);
  }
  assert.equal(petAction(dressed,{type:'wear',key,index:list.length}),undefined);
}
for (const key of Object.keys(items)) assert.equal(dressed[key],items[key].length-1);
assert.equal(petAction(p,{type:'dragon'}),undefined);
const complete=petAction({...p,owned:['wings4','hat15','outfit11']},{type:'dragon'});
assert.equal(complete.cost,0);
assert.deepEqual([complete.pet.wings,complete.pet.hat,complete.pet.outfit],[4,15,11]);
assert.ok(validPet(complete.pet));
const old = {...p, rows:4, pots:Array.from({length:16},(_,i)=>({crop:i%3,water:i%2 ? start : 0}))};
for (const k of ['face','wings','hand']) delete old[k];
assert.ok(validPet(old));
const raw = {spent:95,owned:[],pet:old};
const converted = migrateGarden(raw);
assert.ok(validPet(converted.pet));
assert.equal(converted.spent,45);
assert.equal(converted.pet.rows,3);
assert.equal(converted.pet.pots.length,9);
assert.equal(migrateGarden(converted),converted);
for (let i=0;i<3;i++) {
  const count = v => v.pots.filter(c=>c?.crop===i).length+v.seeds[i]+v.food[i];
  assert.equal(count(converted.pet),count(old));
}
const sparse={...old,rows:1,pots:Array(16).fill(null)};
sparse.pots[3]=old.pots[3];
const kept=migrateGarden({...raw,spent:0,pet:sparse});
assert.deepEqual(kept.pet.pots[0],old.pots[3]);
assert.equal(kept.spent,0);
assert.equal(petAction(p,create),undefined);
assert.equal(petAction(p,{type:'plant',index:4,crop:0}),undefined);
assert.equal(petAction(p,{type:'row',index:2}),undefined);
assert.equal(petAction(p,{type:'feed',index:0}),undefined);
for (let i=0;i<3;i++) {
  p = petAction(p,{type:'plant',index:i,crop:i},start).pet;
  assert.equal(plantStage(p.pots[i],start+day),0);
  p = petAction(p,{type:'water',index:i},start).pet;
  assert.equal(plantStage(p.pots[i],start+9999),1);
  assert.equal(plantStage(p.pots[i],start+10000),2);
  assert.equal(petAction(p,{type:'pick',index:i},start+19999),undefined);
  assert.equal(plantStage(p.pots[i],start+20000),3);
  p = petAction(p,{type:'pick',index:i},start+20000).pet;
  assert.equal(petAction(p,{type:'pick',index:i},start+20001),undefined);
}
assert.deepEqual(p.food,[1,1,1]);
assert.deepEqual(p.seeds,[1,0,0]);
const afternoon=condition(p,start+day/2);
assert.equal(afternoon.full,Math.max(0,p.full-69));
assert.equal(afternoon.happy,10);
const played=petAction(p,{type:'play'},start+day/2).pet;
assert.equal(condition(played,start+day/2).happy,12);
assert.equal(condition(played,start+day/2).full,afternoon.full);
assert.equal(condition(petAction(p,{type:'feed',index:0},start+day/2).pet,start+day/2).happy,10);
assert.ok(condition(p,start+day).hungry);
assert.equal(condition(p,start+day*5).days,1);
assert.ok(condition(p,start+day*5).paused);
p=petAction(p,{type:'feed',index:2},start+day*5).pet;
assert.ok(!condition(p,start+day*5).paused);
p=petAction(p,{type:'feed',index:1},start+day*5.5).pet;
assert.equal(condition(p,start+day*6).days,2);
assert.equal(condition(p,start+day*9).days,2);

const {values} = setupBrowser({preview:false});
const shop = await import('../src/core/storage.js');
assert.equal(shop.updatePet(create),false);
shop.completeLevel(1);
assert.ok(shop.updatePet(create));
assert.equal(shop.updatePet({type:'row',index:1}),false);
assert.equal(shop.getPet().rows,1);
assert.equal(shop.diamonds(),10);
for (let i=2;i<=20;i++) shop.completeLevel(i);
for (let i=1;i<3;i++) assert.ok(shop.updatePet({type:'row',index:i}));
assert.equal(shop.getPet().rows,3);
assert.equal(shop.updatePet({type:'row',index:3}),false);
assert.equal(shop.updatePet({type:'plant',index:9,crop:0}),false);
assert.ok(shop.updatePet({type:'seed',index:2}));
assert.ok(shop.updatePet({type:'wear',key:'hat',index:2}));
assert.ok(shop.updatePet({type:'wear',key:'hat',index:0}));
assert.ok(shop.updatePet({type:'wear',key:'hat',index:2}));
assert.equal(shop.diamonds(),145);
assert.ok(shop.purchase('reactions'));
assert.equal(shop.diamonds(),85);
values.set('jelly.player.v3.jelly.shop.v1','{');
const again = await import('../src/core/storage.js?restorePet');
assert.ok(again.owns('reactions'));
assert.deepEqual(again.getPet(),shop.getPet());
assert.equal(again.diamonds(),85);
assert.equal(again.getPet().hat,2);
assert.equal(again.getPet().seeds[2],2);
// The same wallet write grants a room item. Position changes cost nothing.
const furnitureOrder={type:'decor',key:'bed'};
const room={wall:0, floor:0, pieces:{bed:{x:45,y:58}}};
const layout={type:'layout',index:0,room};
assert.equal(again.updatePet(layout),false);
assert.equal(again.updatePet({type:'decor',key:'floor99'}),false);
assert.equal(again.updatePet(furnitureOrder),true);
assert.equal(again.updatePet(furnitureOrder),false);
assert.equal(again.diamonds(),69); // 85 - 16 for the bed
assert.equal(again.updatePet(layout),true);
assert.equal(again.updatePet({...layout,index:1}),false);
assert.equal(again.updatePet({...layout,room:{...room,wall:1}}),false);
assert.equal(again.updatePet({...layout,room:{...room,pieces:{bed:{x:-102,y:100}}}}),false);
assert.equal(again.updatePet({...layout,room:{...room,pieces:{bed:{x:45,y:NaN}}}}),false);
for (const key of ['floor2','wall1','woodSeat','pendulum']) assert.ok(again.updatePet({type:'decor',key}));
const furnished={wall:1,floor:2,pieces:{...room.pieces,woodSeat:{x:40,y:30},pendulum:{x:-11,y:24}}};
assert.ok(again.updatePet({...layout,room:furnished}));
const restored=await import('../src/core/storage.js?furnished');
assert.deepEqual(restored.getPet().room,furnished);
assert.equal(restored.diamonds(),29);
assert.ok(restored.updatePet(layout));
assert.ok(restored.updatePet({...layout,room:furnished}));
assert.equal(restored.diamonds(),29);
values.set('jelly.player.v3.jelly.shop.v1', JSON.stringify(raw));
const migrated = await import('../src/core/storage.js?legacyPet');
assert.equal(migrated.diamonds(),155);
assert.deepEqual(migrated.getPet(),converted.pet);
const reloaded = await import('../src/core/storage.js?migratedPet');
assert.equal(reloaded.diamonds(),155);
assert.deepEqual(reloaded.getPet(),converted.pet);
console.log('Pet growth, meals, crops, wallet and backup recovery passed');
