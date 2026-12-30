import Matter from '../../vendor/matter.min.js';

// Install before importing game modules. Each test process has a private profile.
export function setupBrowser({ width = 390, height = 800, preview = true } = {}) {
  const node = {
    dataset: preview ? { openLevels: 'all' } : {},
    style: { setProperty() {} },
    parentElement: { style: { setProperty() {} } },
    append() {}, setAttribute() {}, addEventListener() {},
    getContext() { return node; },
  };
  const motion = { matches: false };
  const values = new Map();
  Object.assign(globalThis, {
    Matter, innerHeight: height, innerWidth: width, devicePixelRatio: 1,
    document: { documentElement: node, body: node, getElementById: () => node, createElement: () => node },
    getComputedStyle: () => ({ paddingTop: '0', paddingBottom: '0' }),
    addEventListener() {}, Image: class {}, Path2D: class {}, matchMedia: () => motion,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      get length() { return values.size; },
      key: i => [...values.keys()][i] ?? null,
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key),
    },
  });
  return { node, values, motion };
}
