// The archive loads /sdk.js from the platform. Standalone builds need no SDK.
export function connectYandex(api, onPause, onResume) {
  let sdk, last = false, paused = false, loaded = false;
  const call = (feature, method) => {
    try {
      const result = sdk?.features?.[feature]?.[method]?.();
      result?.catch?.(error => console.warn('Yandex Games:', error));
    } catch (error) { console.warn('Yandex Games:', error); }
  };
  const connection = api ? Promise.resolve().then(() => api.init()).then(instance => {
    sdk = instance;
    sdk.on?.('game_api_pause', () => {
      if (paused) return;
      paused = true;
      onPause();
    });
    sdk.on?.('game_api_resume', () => {
      if (!paused) return;
      paused = false;
      onResume();
    });
  }).catch(error => console.warn('Yandex Games initialization:', error)) : Promise.resolve();
  return {
    async ready() {
      await connection;
      if (!sdk || loaded) return;
      loaded = true;
      call('LoadingAPI', 'ready');
    },
    gameplay(active) {
      // The SDK handles its own automatic stop/start around platform events.
      if (!loaded || paused || last === active) return;
      last = active;
      call('GameplayAPI', active ? 'start' : 'stop');
    },
  };
}
