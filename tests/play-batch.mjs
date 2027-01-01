import assert from 'node:assert/strict';
import { initialLook, petAction } from '../src/core/pet.js';
import { createShop } from '../src/core/profile/shop.js';

const key = 'jelly.shop.v1';
let now = 1700000000000;
const clock = Date.now;
Date.now = () => now;
let writes = 0, writable = true;
const base = petAction(null,{type:'create',look:initialLook},now).pet;
let saved = {owned:[],spent:0,pet:base};
const store = {
  storageKey:k=>k,
  readValue:(k,fallback)=>k===key ? structuredClone(saved) : fallback,
  saveValue(k,v) {
    assert.equal(k,key);
    if (!writable) return false;
    writes++;
    saved = structuredClone(v);
    return true;
  },
};
const shop = createShop(store,{}, {},()=>({dailyGems:50}),()=>1);
let expected = base;
for (let i=0;i<10;i++) {
  now += 200;
  shop.recordPlay();
  expected = petAction(expected,{type:'play'},now).pet;
  assert.deepEqual(shop.getPet(),expected);
}
assert.equal(writes,0);
// A second tab made a purchase while this one was playing.
saved.spent = 5;
saved.pet = {...saved.pet, name:'Бу'};
shop.flushPlays();
assert.equal(writes,1);
assert.deepEqual(saved.pet,{...expected,name:'Бу'});
assert.equal(saved.spent,5);
now += 500;
shop.recordPlay();
writable = false;
assert.equal(shop.flushPlays(),false);
writable = true;
assert.ok(shop.updatePet({type:'seed',index:0}));
assert.equal(saved.pet.played,now);
assert.equal(saved.spent,6);
assert.equal(saved.pet.seeds[0],base.seeds[0]+1);
shop.flushPlays();
assert.equal(writes,3);
Date.now = clock;
console.log('Play batching, retry, shop and concurrent changes passed');
