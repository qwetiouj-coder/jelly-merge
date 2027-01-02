import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
setupBrowser();
const events = {}, images = [], requests = [];
let running = 0, peak = 0;
document.addEventListener = (name,fn) => { events[name] = fn; };
globalThis.Image = class { set src(path) { images.push(path); } };
const channel = () => ({
  connect(target) { return target; }, gain: { setTargetAtTime() {} }, frequency: {},
});
globalThis.window = {AudioContext: class {
  createGain = channel;
  createBiquadFilter = channel;
  createWaveShaper = channel;
  async decodeAudioData(bytes) {
    await new Promise(resolve => setImmediate(resolve));
    running--;
    return bytes;
  }
}};
globalThis.fetch = async path => {
  requests.push(path);
  peak = Math.max(peak,++running);
  return {ok:true, arrayBuffer:async()=>path};
};
const { screen, session } = await import('../src/core/state.js');
const { options } = await import('../src/core/storage.js');
const { rewards } = await import('../src/render/rewards.js');
const { bindSound, soundScene } = await import('../src/sound/effects.js');
const { loadEffect, effectsReady, bank } = await import('../src/sound/mixer.js');
const banners = () => images.filter(path=>path.includes('/rewards/') || path.endsWith('/ultra.webp'));
bindSound();
events.pointerdown();
assert.equal(requests.length,0);
assert.equal(banners().length,0);
screen.page = '';
session.mode = 1;
rewards.reset();
rewards.reset();
assert.equal(banners().length,7);
options.effects = 0;
soundScene();
assert.equal(requests.length,0);
options.effects = 80;
soundScene();
assert.equal(requests.length,3);
loadEffect('launch');
await effectsReady();
assert.equal(peak,3);
assert.equal(requests.length,20);
assert.equal(bank.size,20);
session.mode = 0;
soundScene();
await effectsReady();
assert.equal(requests.length,30);
assert.equal(bank.size,30);
assert.equal(peak,3);
console.log('Deferred banners, menu, muted effects, bounded decoding, deduplication and endless sounds passed');
