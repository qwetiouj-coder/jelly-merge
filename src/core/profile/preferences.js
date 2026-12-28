import { isExtraSkin } from '../catalog.js';

export function createPreferences({ readValue, saveValue }) {
  const settings = readValue('jelly.options', {});
  const volume = n => Number.isInteger(n) && n >= 0 && n <= 100 ? n : 100;
  const options = {
    ...(isExtraSkin(settings.skin) && {skin: settings.skin}),
    effectIds: Array.isArray(settings.effectIds) ? settings.effectIds : settings.effect ? [settings.effect] : [],
    faces: settings?.faces === true,
    cosmic: settings?.cosmic === true,
    candy: settings?.candy === true,
    music: volume(settings?.music), effects: volume(settings?.effects),
    musicLast: volume(settings?.musicLast) || 100, effectsLast: volume(settings?.effectsLast) || 100,
    vibration: settings?.vibration !== false,
    lessEffects: settings?.lessEffects === true,
    quality: [0, 1, 2, 3].includes(settings?.quality) ? settings.quality : 0,
  };
  const saveOptions = () => saveValue('jelly.options', options);

  // One live preference for all canvas renderers. Respect OS accessibility
  // changes even when they happen in the middle of a run.
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = {
    get matches() { return options.lessEffects || systemMotion.matches; },
  };
  function syncMotion() {
    document.documentElement.dataset.motion = reduced.matches ? 'reduced' : 'full';
  }
  syncMotion();
  systemMotion.addEventListener?.('change', syncMotion);

  return { options, saveOptions, reduced, syncMotion };
}
