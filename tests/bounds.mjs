import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';

setupBrowser();
const { Bounds } = globalThis.Matter;
const original = Bounds.update;
const { Body, Bodies } = await import('../src/physics/matter.js');
for (const radius of [5, 11, 25, 72]) {
  const bead = Bodies.circle(80, 200, radius, {jellyParticle:true});
  const reference = Bounds.create();
  for (let i=0; i<500; i++) {
    if (i===180) Body.setAngle(bead, .5);
    if (i===240) Body.setAngle(bead, 0);
    Body.setVelocity(bead, {x:Math.cos(i)*8, y:Math.sin(i)*6});
    Body.translate(bead, bead.velocity);
    original(reference, bead.vertices, bead.velocity);
    assert.deepEqual(bead.bounds, reference);
  }
}
console.log('Translated and rotating particle bounds matched Matter');
