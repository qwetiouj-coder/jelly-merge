import assert from 'node:assert/strict';
import { connectYandex } from '../src/platform/yandex.js';
const events = {}, calls = [];
const sdk = {
  on(name, handler) { events[name] = handler; },
  features: {
    LoadingAPI: { ready: () => calls.push('ready') },
    GameplayAPI: { start: () => calls.push('start'), stop: () => calls.push('stop') },
  },
};
const platform = connectYandex({ init: async () => sdk }, () => calls.push('pause'), () => calls.push('resume'));
platform.gameplay(true);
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
await local.ready();
local.gameplay(true);
console.log('SDK readiness, gameplay transitions, platform pause and local fallback passed');
