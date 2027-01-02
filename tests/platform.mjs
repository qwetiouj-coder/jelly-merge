import assert from 'node:assert/strict';
import { connectYandex } from '../src/platform/yandex.js';
const events = {}, calls = [];
let reads = 0;
const sdk = {
  environment: { i18n: { get lang() { reads++; return 'ru-RU'; } } },
  on(name, handler) { events[name] = handler; },
  features: {
    LoadingAPI: { ready: () => calls.push('ready') },
    GameplayAPI: { start: () => calls.push('start'), stop: () => calls.push('stop') },
  },
};
const platform = connectYandex({ init: async () => sdk }, () => calls.push('pause'), () => calls.push('resume'));
platform.gameplay(true);
assert.equal(await platform.language(), 'ru');
assert.equal(reads, 1);
assert.deepEqual(calls, []);
await platform.ready();
await platform.ready();
platform.gameplay(false);
platform.gameplay(true);
platform.gameplay(true);
events.game_api_pause();
events.game_api_pause();
platform.gameplay(false);
events.game_api_resume();
events.game_api_resume();
platform.gameplay(true);
platform.gameplay(false);
assert.deepEqual(calls, ['ready','start','pause','resume','stop']);
const local = connectYandex(undefined);
assert.equal(await local.language(), 'ru');
await local.ready();
local.gameplay(true);
for (const lang of ['en', 'TR', null, 42, '']) {
  const other = connectYandex({init: () => ({environment: {i18n: {lang}}})});
  assert.equal(await other.language(), 'ru');
}
const failed = connectYandex({init() { throw new Error('test: SDK unavailable'); }});
assert.equal(await failed.language(), 'ru');
await failed.ready();
let finish;
const late = connectYandex({init: () => new Promise(resolve => { finish = resolve; })});
assert.equal(await late.language(1), 'ru');
const ready = late.ready();
finish(sdk);
await ready;
assert.equal(reads, 2);
assert.equal(calls.at(-1), 'ready');
console.log('Language detection, fallback, SDK readiness, gameplay transitions, platform pause and local fallback passed');
