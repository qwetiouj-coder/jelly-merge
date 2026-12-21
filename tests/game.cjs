// Run from the repository root with Node 22.13+ (native ESM, no npm dependencies).
const assert = require('node:assert/strict');
const storage = new Map([
  ['jbest', '10482'],
  ['jtools', '[0,2]'],
]);
const noop = () => {};
const drawing = new Proxy(() => drawing, {
  get: (_, key) =>
    key === 'isPointInPath'
      ? () => false
      : ['width', 'height', 'actualBoundingBoxAscent', 'actualBoundingBoxDescent'].includes(key)
        ? 42
        : drawing,
});
const nodes = new Map();
function element() {
  return {
    children: [],
    style: { setProperty: noop },
    dataset: {},
    append(child) {
      this.children.push(child);
    },
    classList: {
      add: noop,
      remove: noop,
      toggle(key, on) {
        this[key] = on;
      },
      contains(key) {
        return !!this[key];
      },
    },
    cloneNode: element,
    focus: noop,
    before: noop,
    addEventListener: noop,
    setAttribute: noop,
    getContext: () => drawing,
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width: parseFloat(get('c').style.width),
      height: parseFloat(get('c').parentElement.style.height),
    }),
  };
}
function get(id) {
  if (!nodes.has(id)) nodes.set(id, element());
  return nodes.get(id);
}
get('c').parentElement = element();
Object.assign(globalThis, {
  Matter: require('../vendor/matter.min.js'),
  window: {},
  location: { search: '' },
  innerWidth: 390,
  innerHeight: 740,
  devicePixelRatio: 2,
  getComputedStyle: () => ({ paddingTop: '0', paddingBottom: '0' }),
  addEventListener: noop,
  requestAnimationFrame: noop,
  matchMedia: () => ({ matches: false }),
  Image: class {},
  Path2D: class {},
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, v) => storage.set(key, String(v)),
  },
  document: {
    getElementById: get,
    createElement: element,
    documentElement: element(),
    body: element(),
    querySelector: element,
    addEventListener: noop,
  },
});
async function run() {
  const random = Math.random;
  let seed = 812;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  await import('../src/game.js');
  const { session: s, screen, input } = await import('../src/core/state.js');
  const { player } = await import('../src/core/storage.js');
  const { play, page, finish, show } = await import('../src/ui/navigation.js');
  const { tick, reset } = await import('../src/play/session.js');
  const { spawn, launch, predict } = await import('../src/play/shots.js');
  const { W, L, S, extra } = await import('../src/core/viewport.js');
  const { goal, canMerge, launchBound, radiusFor } = await import('../src/core/rules.js');
  const { addBody, createBlob } = await import('../src/physics/blobs.js');
  const { build } = await import('../src/physics/world.js');
  const { wakePile } = await import('../src/physics/pile.js');
  const { touch, doMerges } = await import('../src/play/merges.js');
  const { finishTool } = await import('../src/play/boosters.js');
  const { render } = await import('../src/render/scene.js');
  const { rewards } = await import('../src/render/rewards.js');
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      const result = tick();
      if (result) finish(result);
    }
  };
  const empty = () => {
    s.items = [];
    s.engine = build();
    wakePile();
  };
  const total = () => player.stock[0] + player.stock[1];
  const available = () => get('nodes').children.filter((b) => !b.disabled).length;
  assert.equal(player.best, 10482);
  assert.deepEqual(player.stock, [0, 2]);
  assert.ok(Math.abs((innerWidth - (W - 2 * (L - 2)) * S) / 2 - 4) < 0.001);
  page('map');
  assert.equal(available(), 1);
  get('chapterUp').onclick();
  assert.ok(get('jungle').classList.locked);
  get('chapterDown').onclick();
  get('nodes').children[18].onclick();
  play(19);
  assert.equal(screen.selected, 1);
  assert.equal(screen.page, 'map');
  for (const level of [1, ...Array.from({ length: 27 }, (_, i) => i + 1)]) {
    play(level);
    s.score = goal(level);
    const stock = total();
    step();
    assert.ok(s.won);
    finish('win');
    assert.equal(total(), stock + 1);
    assert.equal(storage.get('jelly.campaign.v1'), String(level));
    if (level < 27) {
      page('map');
      assert.equal(available(), level + 1);
      assert.equal(screen.selected, level + 1);
      if (level === 26) {
        get('chapterUp').onclick();
        assert.ok(get('jungle').classList.locked);
      }
    }
  }
  get('advance').onclick();
  assert.equal(screen.page, 'map');
  assert.equal(get('jungle').classList.locked, false);
  play(28);
  assert.equal(screen.page, '');
  assert.equal(s.mode, 28);
  render();
  s.score = 10000;
  step();
  assert.equal(storage.get('jelly.jungle.1'), '1');
  play(29);
  assert.equal(s.mode, 28);
  const seeded = Math.random;
  Math.random = () => 0.8;
  play(0);
  Math.random = () => 0.1;
  spawn();
  assert.ok([...s.items, s.current, s.preview].every((j) => j.shape === 'circle'));
  reset();
  assert.ok([...s.items, s.current, s.preview].every((j) => j.shape === 'triangle'));
  Math.random = seeded;
  reset();
  const before = total();
  s.score = 9999;
  step();
  assert.equal(total(), before);
  s.score = 10000;
  step();
  assert.equal(s.items.length, 5);
  assert.equal(total(), before + 1);
  show(false);
  step(100);
  assert.equal(s.items.length, 5);
  get('resume').onclick();
  for (let i = 0; i < 80; i++) {
    const count = s.items.length;
    step();
    assert.ok(count - s.items.length <= 1);
  }
  assert.equal(s.score, 10010);
  assert.deepEqual(
    s.items.map((j) => j.v),
    [8, 16],
  );
  s.score = 30000;
  step(100);
  assert.equal(s.nextClear, 40000);
  assert.equal(total(), before + 3);
  assert.deepEqual(
    s.items.map((j) => j.v),
    [16],
  );
  assert.equal(s.score, 30008);
  reset();
  assert.equal(s.nextClear, 10000);
  assert.equal(s.sweep, null);
  for (const shape of ['circle', 'triangle', 'star', 'square']) {
    s.preview.shape = shape;
    spawn();
    assert.equal(s.current.shape, shape);
    assert.equal(launch(build().world, s.current).shape, shape);
    empty();
    const a = createBlob(180, 530, 4096, false, shape),
      b = createBlob(180, 530, 2);
    addBody(a);
    addBody(b);
    step(150);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r * 0.8, shape);
  }
  reset();
  for (let i = 0; i < 24; i++) {
    s.current.x = 45 + ((i * 83) % 270);
    launch(s.engine.world, s.current);
    wakePile();
    spawn();
    step(36);
    assert.ok(s.items.every((j) => Number.isFinite(j.x + j.y)));
  }
  for (let mode = 1; mode <= 28; mode++) {
    play(mode);
    const id = s.nextId,
      count = s.engine.world.bodies.length;
    assert.ok(predict(s.current).length);
    assert.equal(s.nextId, id);
    assert.equal(s.engine.world.bodies.length, count);
    launch(s.engine.world, s.current);
    wakePile();
    step(10);
    render();
    for (const j of [...s.items, s.preview, s.current]) {
      if (mode <= 27) assert.equal(j.shape, 'circle');
      assert.ok(Number.isFinite(j.x + j.y));
    }
    s.score = 10000;
    step();
    assert.equal(s.nextClear, 10000);
  }
  play(22);
  s.nextValue = 32;
  spawn();
  assert.ok(launchBound(s.current) >= L + radiusFor(32));
  play(17);
  s.shots = 4;
  assert.equal(build(true).gravity.x, -1);
  assert.equal(s.engine.gravity.x, 0);
  play(16);
  empty();
  let j = createBlob(160, 520, 16);
  addBody(j);
  function tool(id, x, y, u, v) {
    input.tool = id;
    input.cut = { x, y };
    finishTool({ clientX: (u + extra) * S, clientY: v * S });
  }
  let inventory = total();
  tool(0, 160, 400, 160, 600);
  assert.equal(total(), inventory - 1);
  assert.equal(s.items.length, 2);
  assert.ok(s.items.every((j) => j.side === -1 && j.x + j.r <= 175));
  s.items.forEach((j) => (j.age = 90));
  assert.equal(canMerge(...s.items), false);
  s.items.forEach((j) => (j.age = 111));
  assert.equal(canMerge(...s.items), true);
  tool(1, 270, 400, 270, 400);
  assert.equal(total(), inventory - 1);
  tool(1, 145, 520, 145, 520);
  assert.equal(s.items.length, 0);
  assert.equal(total(), inventory - 2);
  for (const value of [512, 1024, 2048]) {
    play(1);
    empty();
    const a = createBlob(100, 480, value / 2),
      b = createBlob(260, 480, value / 2);
    for (const blob of [a, b]) {
      addBody(blob);
      blob.age = 10;
    }
    const pair = { bodyA: a.hub, bodyB: b.hub };
    touch(pair);
    touch(pair);
    doMerges();
    assert.equal(s.items.length, 1);
    assert.equal(s.score, value);
    assert.ok(rewards.active());
    assert.equal(s.engine.world.constraints.length, s.items[0].cons.length);
    s.score = 10000;
    step();
    assert.ok(s.finishing && !s.dead);
    step(80);
    assert.ok(s.won);
  }
  play(0);
  s.score = 10000;
  step();
  reset();
  step(60);
  assert.equal(s.score, 0);
  assert.equal(s.nextClear, 10000);

  play(0);
  empty();
  const high = createBlob(100, 190, 2);
  addBody(high);
  s.resting = true;
  high.age = 65;
  s.danger = 149;
  step();
  assert.equal(s.dead, true);
  assert.equal(s.won, false);
  assert.equal(get('over').dataset.state, 'loss');
  get('rb').onclick();
  assert.equal(s.dead, false);
  assert.equal(s.danger, 0);
  play(1);
  s.score = 9999;
  step();
  assert.equal(s.won, false);
  play(18);
  s.score = 10000;
  step();
  assert.equal(s.won, false);
  s.score = 14000;
  step();
  assert.equal(s.won, true);
  const previous = localStorage.getItem;
  localStorage.getItem = (key) =>
    ({ jtools: '{}', jbest: '"Infinity"', 'jelly.campaign.v1': '65535' })[key];
  const fallback = await import('../src/core/storage.js?invalid');
  assert.equal(fallback.player.best, 0);
  assert.deepEqual(fallback.player.stock, [3, 3]);
  assert.equal(fallback.player.completed, 0);
  localStorage.getItem = previous;
  Math.random = random;
  console.log(
    'Passed campaign, unlocks, storage, endless sweeps, restarts, physics, previews, tools, milestones and all level starts',
  );
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
