import assert from 'node:assert/strict';
import { setupBrowser } from './helpers/browser.mjs';
import { connectYandex } from '../src/platform/yandex.js';

const { node, values } = setupBrowser({preview:false});
const button = {}, status = {}, label = {};
document.getElementById = id => ({doubleReward:button,videoStatus:status,videoLabel:label})[id] ?? node;
const { offerVideo } = await import('../src/ui/reward-video.js');
const { session } = await import('../src/core/state.js');
const { saveVictory, diamonds, videoBonus } = await import('../src/core/storage.js');
const hooks = {}, pauses = [];
let callbacks, requests = 0;
const sdk = {
  on(event, handler) { hooks[event] = handler; },
  adv: { showRewardedVideo(request) { requests++; callbacks = request.callbacks; } },
};
const platform = connectYandex({init:()=>sdk},()=>pauses.push('pause'),()=>pauses.push('resume'));
assert.equal(platform.canReward(),false);
await platform.ready();
function win(mode, shots = 1000) {
  Object.assign(session,{mode,shots,ultra:{}});
  saveVictory();
  return session.ultra;
}
for (let mode=1;mode<=3;mode++) {
  offerVideo(platform,mode,win(mode),mode);
  assert.ok(button.hidden);
}
const one = win(4);
assert.equal(diamonds(),40);
offerVideo(connectYandex(),4,one,4);
assert.ok(button.hidden);
offerVideo(platform,4,one,4);
assert.ok(!button.hidden && label.textContent.includes('+10'));
assert.equal(requests,0);
let result = button.onclick();
await button.onclick();
assert.equal(requests,1);
assert.equal(await platform.rewarded(assert.fail),'unavailable');
callbacks.onOpen();
callbacks.onClose();
callbacks.onRewarded();
await result;
assert.equal(diamonds(),40);
assert.ok(!button.hidden && !button.disabled);
assert.deepEqual(pauses,['pause','resume']);
result = button.onclick();
hooks.game_api_pause();
callbacks.onError();
await result;
assert.equal(pauses.at(-1),'pause');
hooks.game_api_resume();
assert.equal(pauses.at(-1),'resume');
assert.equal(diamonds(),40);
result = button.onclick();
callbacks.onOpen();
hooks.game_api_pause();
hooks.game_api_resume();
assert.equal(pauses.at(-1),'pause');
callbacks.onRewarded();
callbacks.onRewarded();
assert.equal(diamonds(),50);
callbacks.onClose();
callbacks.onError();
await result;
assert.equal(pauses.at(-1),'resume');
assert.ok(button.hidden && !status.hidden);
assert.equal(videoBonus(4,one),undefined);
offerVideo(platform,4,win(4,1),4);
assert.ok(button.hidden,'no video on a better replay');
for (let mode=5;mode<=7;mode++) {
  offerVideo(platform,mode,win(mode),mode);
  assert.ok(button.hidden);
}
const two = win(8);
const base = diamonds();
const stale = videoBonus(8,two);
offerVideo(platform,8,two,8);
result = button.onclick();
const save = localStorage.setItem;
localStorage.setItem = () => { throw Error('full'); };
callbacks.onRewarded();
callbacks.onClose();
await result;
localStorage.setItem = save;
assert.equal(diamonds(),base);
assert.equal(label.textContent,'Сохранить бонус');
await button.onclick();
assert.equal(requests,4,'retry only the save');
assert.equal(diamonds(),base + two.diamonds);
stale.credit();
assert.equal(diamonds(),base + two.diamonds);
values.set('jelly.player.v3.jelly.video.gems','{"1":8}');
const reload = await import('../src/core/storage.js?video');
assert.equal(reload.diamonds(),base + two.diamonds);
assert.equal(reload.videoBonus(8,two),undefined);
sdk.adv.showRewardedVideo = () => { throw Error('missing'); };
assert.equal(await platform.rewarded(assert.fail),'error');
sdk.adv.showRewardedVideo = () => Promise.reject(Error('offline'));
assert.equal(await platform.rewarded(assert.fail),'error');
assert.ok(platform.canReward());
console.log('Opt-in video, pause overlap, errors, skipped and duplicate rewards, retries and recovery passed');
