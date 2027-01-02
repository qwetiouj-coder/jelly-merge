// The archive loads /sdk.js from the platform. Standalone builds need no SDK.
const supportedLanguages = ['ru'];
const fallbackLanguage = 'ru';

function interfaceLanguage(sdk) {
  try {
    const lang = sdk?.environment?.i18n?.lang;
    const code = typeof lang === 'string' ? lang.trim().toLowerCase().split(/[-_]/)[0] : '';
    return supportedLanguages.includes(code) ? code : fallbackLanguage;
  } catch (error) {
    console.warn('Yandex Games language:', error);
    return fallbackLanguage;
  }
}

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
    const language = interfaceLanguage(sdk);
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
    return language;
  }).catch(error => {
    console.warn('Yandex Games initialization:', error);
    return fallbackLanguage;
  }) : Promise.resolve(fallbackLanguage);
  return {
    // A stalled SDK must not prevent local play. Keep the connection alive
    // so a late initialization can still receive Game Ready.
    async language(timeoutMs = 3000) {
      let timer;
      try {
        return await Promise.race([connection, new Promise(resolve => {
          timer = setTimeout(resolve, timeoutMs, fallbackLanguage);
        })]);
      } finally {
        clearTimeout(timer);
      }
    },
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
