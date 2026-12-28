import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
const { values } = setupBrowser();
const { skins, effects, isExtraSkin, isEffect } = await import('../src/core/catalog.js');
const { collectionLength, collectionIndex, collectionColors } = await import('../src/render/collections.js');
const { skinColors } = await import('../src/render/cosmetics.js');
const { purchase, equip, owns, selectedSkin, selectedEffects, diamonds } = await import('../src/core/storage.js');
for (const [id,count] of [['emoji',10],['sport',10],['harvest',12]]) {
  assert.ok(isExtraSkin(id));
  assert.equal(collectionLength(id),count);
  for(let i=0;i<count;i++) {
    assert.equal(collectionIndex(id,2**(i+1)),i);
    assert.deepEqual(skinColors(id,2**(i+1)), collectionColors(id,2**(i+1)));
  }
  assert.ok(skinColors(id,2**30));
  assert.ok(!equip(id) && !purchase(id));
}
assert.equal(collectionIndex('sport',4096),9);
for (const id of ['reactions','sportBurst','gardenBurst']) assert.ok(isEffect(id));
assert.deepEqual(skins.map(s=>s.id),['emoji','sport','harvest','sakura','bakery','kittens']);
assert.ok(skins.every((s,i)=>i===0||s.price>skins[i-1].price));
// Seed an existing wallet, then reload the profile just as after a restart.
values.set('jelly.preview.jelly.endless.gems',JSON.stringify({total:1200,run:'test',paid:600}));
const store=await import('../src/core/storage.js?collections');
let balance=store.diamonds();
for (const item of [...skins.slice(0,3),...effects.slice(0,3)]) {
  assert.ok(store.purchase(item.id) && store.owns(item.id) && store.equip(item.id));
  balance-=item.price;
  assert.equal(store.diamonds(),balance);
  assert.ok(!store.purchase(item.id));
}
assert.equal(store.selectedSkin(),'harvest');
assert.deepEqual(store.selectedEffects(),['reactions','sportBurst','gardenBurst']);
const reload=await import('../src/core/storage.js?collectionsReload');
assert.equal(reload.selectedSkin(),'harvest');
assert.deepEqual(reload.selectedEffects(),store.selectedEffects());
assert.equal(reload.diamonds(),balance);
console.log('New collection tiers, price order, purchase, equip, and reload passed');

const { silhouette } = await import('../src/render/cosmetics.js');
const tiers = Array.from({length:8},(_,i)=>2**(i+1));
assert.deepEqual(tiers.map(v=>silhouette('bakery',v)),['donut','eclair','cake','donut','eclair','cake','donut','eclair']);
assert.equal(new Set(tiers.map(v=>skinColors('sakura',v)[1])).size,8);
for (const v of [...tiers,512,1024,2048]) {
  assert.equal(silhouette('sport',v),v===128?'rugby':null);
}
console.log('Pastry silhouettes, oval rugby tier and eight distinct flower colours passed');

// Identical physical body in free flight, on the ground, and next to a
// removable neighbour. These checks do not require a physics tick.
const { session } = await import('../src/core/state.js');
const { fittedOutline } = await import('../src/render/blobs.js');
const { Bodies } = globalThis.Matter;
const disk = Array.from({length: 32}, (_,i) => {
  const angle = Math.PI*i/16;
  return [100 + 50*Math.cos(angle), 100 + 50*Math.sin(angle)];
});
const copy = structuredClone(disk);
const j = { shape: 'circle' };
const own = Bodies.circle(100,100,50);
own.owner = j;
const floor = Bodies.rectangle(100,160,230,20);
const wall = Bodies.rectangle(40,100,20,180);
const support = Bodies.circle(100,170,20);
support.owner = {};
session.engine = {world: {bodies: [own]}};
const fit = shape => fittedOutline(j,shape,disk,100,100,100,100);
const lastY = edge => Math.max(...edge.map(p=>p[1]));
assert.equal(fit('donut'),disk);
for (const shape of ['rugby','eclair','cake']) {
  const free = fit(shape);
  assert.ok(lastY(free)<147, shape+' preserves free silhouette');
  for (const body of [floor,support]) {
    session.engine.world.bodies.push(body,wall);
    const edge = fit(shape);
    assert.equal(lastY(edge),150,shape+' meets support');
    assert.equal(Math.min(...edge.map(p=>p[0])),50,shape+' meets wall');
    assert.ok(edge.every(([x,y])=>Math.hypot(x-100,y-100)<=50.001));
    session.engine.world.bodies.length=1;
  }
  support.owner.gone = true;
  session.engine.world.bodies.push(support);
  assert.deepEqual(fit(shape),free,shape+' releases removed support');
  session.engine.world.bodies.pop();
  support.owner.gone = false;
}
assert.deepEqual(disk,copy);
console.log('Free silhouettes, wall, floor and neighbour support without modifying the physical outline passed');
