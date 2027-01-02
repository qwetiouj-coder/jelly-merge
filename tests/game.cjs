// Run from the repository root with Node 22.13+ (native ESM, no npm dependencies).
const assert = require('node:assert/strict');
const storage = new Map([
  ['jbest', '10482'],
  ['jelly.player.v3.jtools', '[0,2]'],
]);
const noop = () => {};
let hitPath = false;
let printed = null;
let dash = [];
const dashStack = [];
const drawing = new Proxy(() => drawing, {
  get: (_, key) =>
    key === 'setLineDash' ? value => { dash = value.slice(); }
      : key === 'save' ? () => dashStack.push(dash)
      : key === 'restore' ? () => { dash = dashStack.pop() ?? dash; }
      : key === 'globalAlpha' ? 1 : key === 'isPointInPath'
      ? () => hitPath
      : key === 'fillText'
        ? (text) => printed?.push(text)
        : ['width', 'height', 'actualBoundingBoxLeft', 'actualBoundingBoxRight', 'actualBoundingBoxAscent', 'actualBoundingBoxDescent'].includes(key)
          ? 42
          : drawing,
});
const nodes = new Map();
function element() {
  return {
    children: [],
    style: { setProperty: noop },
    dataset: {},
    prepend(...children) { this.children.unshift(...children); },
    append(...children) {
      this.children.push(...children);
    },
    classList: {
      add(...keys) { for (const key of keys) this[key] = true; },
      remove(...keys) { for (const key of keys) delete this[key]; },
      toggle(key, on) {
        this[key] = on;
      },
      contains(key) {
        return !!this[key];
      },
    },
    cloneNode: element,
    add(option) { this.children.push(option); },
    removeAttribute: noop,
    querySelector: element,
    replaceChildren(...nodes) { this.children = nodes; },
    focus: noop,
    showModal() { this.open = true; },
    close() { this.open = false; },
    before: noop,
    events: {},
    addEventListener(name, fn) {
      this.events[name] = fn;
    },
    setPointerCapture: noop,
    animate(frames, opts) {
      this.animation = { frames, opts, cancel: noop };
      return this.animation;
    },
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
const events = {};
Object.assign(globalThis, {
  Matter: require('../vendor/matter.min.js'),
  window: {},
  location: { search: '' },
  innerWidth: 390,
  innerHeight: 740,
  devicePixelRatio: 2,
  getComputedStyle: () => ({ paddingTop: '0', paddingBottom: '0' }),
  addEventListener(name, fn) { events[name] = fn; },
  requestAnimationFrame: noop,
  // This DOM has no layout engine or resize notifications.
  ResizeObserver: class { observe() {} disconnect() {} },
  Option: class { constructor(text, value) { Object.assign(this, { text, value }); } },
  // The recurring midnight refresh should not keep the Node process alive.
  setTimeout: ((timer) => (...args) => timer(...args).unref())(setTimeout),
  setInterval: ((timer) => (...args) => timer(...args).unref())(setInterval),
  matchMedia: () => ({ matches: false }),
  Image: class {
    set src(url) {
      if (url === 'assets/planets.webp') {
        this.naturalWidth = 800;
        this.complete = true;
      }
    }
  },
  Path2D: class {
    moveTo() {}
    lineTo() {}
  },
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
  if (process.argv.includes('--cloud') || process.argv.includes('--resume')) {
    storage.set('jelly.player.v3.jelly.campaign.v1', '27');
    storage.set('jelly.player.v3.jelly.jungle.completed', '27');
    // 27 perfect + 1 two-star + 26 one-star results.
    storage.set('jelly.player.v3.jelly.throws.v1', JSON.stringify([...Array(27).fill(10), 80, ...Array(26).fill(999)]));
  }
  if (process.argv.includes('--cloud')) {
    storage.set('jelly.player.v3.jelly.jungle.completed', '1');
    storage.set('jelly.player.v3.jelly.throws.v1', JSON.stringify([...Array(10).fill(10), ...Array(17).fill(999), 80]));
  }
  if (process.argv.includes('--special')) {
    storage.set('jelly.player.v3.jelly.campaign.v1', '27');
    storage.set('jelly.player.v3.jelly.throws.v1', JSON.stringify([...Array(26).fill(10), 999]));
  }
  if (process.argv.includes('--preview')) document.documentElement.dataset.openLevels = 'all';
  else location.search = '?unlock=all'; // Must not bypass the release locks.
  await import('../src/game.js');
  const { session: s, screen, input, time } = await import('../src/core/state.js');
  const { player, bestFor } = await import('../src/core/storage.js');
  const { play, page, finish, show } = await import('../src/ui/navigation.js');
  const { tick, reset } = await import('../src/play/session.js');
  const { spawn, launch, predict, updateGuide } = await import('../src/play/shots.js');
  const { W, H, L, S, extra, FLOOR } = await import('../src/core/viewport.js');
  const { goal, canMerge, launchBound, radiusFor } = await import('../src/core/rules.js');
  const { addBody, createBlob, removeBlob, pruneRemoved } = await import('../src/physics/blobs.js');
  const { build } = await import('../src/physics/world.js');
  const { wakePile } = await import('../src/physics/pile.js');
  const { touch, doMerges } = await import('../src/play/merges.js');
  const { finishTool } = await import('../src/play/boosters.js');
  const { render, scenery } = await import('../src/render/scene.js');
  const { rewards, drawUltra } = await import('../src/render/rewards.js');
  if (process.argv.includes('--chance')) {
    const { connectYandex } = await import('../src/platform/yandex.js');
    const { bindResults } = await import('../src/ui/results.js');
    const { LOSS_TICKS } = await import('../src/core/state.js');
    const { saveCheckpoint, restoreCheckpoint } = await import('../src/play/checkpoint.js');
    let ad, views = 0;
    const platform = connectYandex({init:()=>({adv:{showRewardedVideo({callbacks}) { views++; ad=callbacks; }}})});
    await platform.ready();
    bindResults(platform);
    function overflow() {
      const high = createBlob(130,200,4);
      addBody(high);
      high.age = 100;
      s.resting = true;
      s.danger = LOSS_TICKS - 1;
      return tick(platform.canReward);
    }
    play(0);
    s.items.forEach(removeBlob);
    pruneRemoved();
    const low = createBlob(130,550,8);
    addBody(low);
    s.shots = 15;
    s.score = 456;
    const run = s.gemRun, next = s.current;
    assert.equal(overflow(),'chance');
    finish('chance');
    assert.equal(views,0);
    assert.ok(s.dead && !s.finishing && !get('secondChance').hidden);
    const watch = get('watchChance');
    for (const event of ['onError','onClose']) {
      const pending = watch.onclick();
      ad[event]();
      await pending;
      assert.ok(s.dead && !s.revived && !watch.disabled && !get('endRun').disabled);
      assert.equal(s.items.length,2);
    }
    const pending = watch.onclick();
    await watch.onclick();
    assert.equal(views,3);
    ad.onRewarded();
    ad.onRewarded();
    ad.onClose();
    await pending;
    assert.ok(!s.dead && s.revived && !s.finishing && !s.resting && !s.danger);
    assert.equal(s.items.length,1);
    assert.equal(s.items[0],low);
    assert.ok(!s.engine.world.bodies.some(b=>b.owner?.gone));
    assert.ok(!s.engine.world.constraints.some(c=>c.bodyA?.owner?.gone || c.bodyB?.owner?.gone));
    assert.equal(s.current,next);
    assert.equal(s.score,456);
    assert.equal(s.gemRun,run);
    saveCheckpoint();
    assert.ok(restoreCheckpoint());
    assert.ok(s.revived);
    assert.equal(overflow(),undefined);
    assert.ok(s.finishing);
    play(0);
    s.items.forEach(removeBlob);
    pruneRemoved();
    assert.ok(!s.revived);
    assert.equal(overflow(),'chance');
    finish('chance');
    get('endRun').onclick();
    assert.ok(s.finishing && !s.dead);
    assert.equal(views,3);
    let result;
    for (let i=0;!result && i<300;i++) result=tick(platform.canReward);
    assert.equal(result,'loss');
    finish(result);
    assert.ok(get('secondChance').hidden && !get('runActions').hidden);
    assert.equal(s.score,4,'ordinary finale still credits the last blob');
    play(0);
    reset(true);
    assert.equal(overflow(),undefined);
    assert.ok(s.finishing,'no offer in blitz');
    console.log('Endless revive, upper pile cleanup, score, retry, save, second loss, decline and blitz passed');
    return;
  }
  // node tests/game.cjs --bench. Measure active physics and geometry separately.
  // Block merges to keep the workload constant. Canvas calls here are mocks.
  if (process.argv.includes('--bench')) {
    const { stepPhysics } = await import('../src/play/session.js');
    const { sync } = await import('../src/physics/blobs.js');
    const { outline, smoothSkin } = await import('../src/render/blobs.js');
    const { Mode } = await import('../src/core/modes.js');
    const median = (a) => a.sort((a, b) => a - b)[a.length >> 1].toFixed(3);
    screen.page = null;
    for (const count of [24, 60, 96]) {
      s.mode = Mode.ROW;
      reset();
      for (const j of s.items) removeBlob(j);
      pruneRemoved();
      for (let i = 0; i < count; i++) {
        const j = createBlob(26 + (i % 12) * 28, 578 - Math.floor(i / 12) * 29,
          2, false, i % 2 ? 'circle' : 'square');
        j.gray = true;
        addBody(j);
      }
      const physics = [], geometry = [];
      for (let frame = 0; frame < 160; frame++) {
        const t = performance.now();
        stepPhysics();
        for (const j of s.items) { sync(j); smoothSkin(j); j.age++; }
        const u = performance.now();
        for (const j of s.items) outline(j);
        const end = performance.now();
        if (frame >= 40) { physics.push(u - t); geometry.push(end - u); }
      }
      assert.equal(s.items.length, count);
      const checksum = s.items.reduce((v, j) => v + j.x + j.y, 0);
      assert.ok(Number.isFinite(checksum));
      if (process.env.JELLY_TRACE) {
        const positions = s.items.flatMap((j) => [...j.parts, j.hub].map((p) =>
          [p.position.x, p.position.y, p.velocity.x, p.velocity.y]));
        require('node:fs').writeFileSync(process.env.JELLY_TRACE + count, JSON.stringify(positions));
      }
      console.log(count, 'physics ms', median(physics), 'outlines ms', median(geometry), 'positions', checksum);
    }
    // Keep the rotor under load and vary aim every tick. Include the
    // predictor in the measurement, but exclude canvas and initial warmup.
    s.mode = Mode.CROSS;
    reset();
    for (let i = 0; i < 18; i++) {
      const j = createBlob(46 + (i % 6) * 53, 547 - Math.floor(i / 6) * 110, [2, 4, 8][i % 3]);
      j.gray = true;
      addBody(j);
    }
    const aiming = [];
    input.aim = true;
    input.power = 0.85;
    for (let i = 0; i < 310; i++) {
      const angle = 1.2 * Math.sin(i / 50);
      input.dx = Math.sin(angle);
      input.dy = Math.cos(angle);
      s.dirty = true;
      const t = performance.now();
      tick();
      updateGuide();
      if (i >= 70) aiming.push(performance.now() - t);
    }
    assert.equal(s.items.length, 23);
    assert.ok(s.guide.length && s.items.every((j) => Number.isFinite(j.x + j.y)));
    console.log('Cross, 23 blobs, tick + aim ms', median(aiming), 'p95', aiming[228].toFixed(3));
    // Time each fresh pointer update, including the first slice of a
    // ricochet. Subsequent frames finish it if the player holds still.
    for (const mode of [Mode.ENDLESS, Mode.MOON, Mode.DIVIDER, Mode.MOVING_LEDGES]) {
      s.mode = mode;
      reset();
      const samples = [];
      for (let i = 0; i < 85; i++) {
        const angle = Math.sin(i * 0.32) * 1.25;
        input.dx = Math.sin(angle);
        input.dy = Math.cos(angle);
        input.power = (i % 10) / 10;
        s.dirty = true;
        const t = performance.now();
        updateGuide();
        if (i >= 15) samples.push(performance.now() - t);
      }
      console.log('Mode', mode, 'aim mean ms',
        (samples.reduce((a, b) => a + b) / samples.length).toFixed(3));
    }
    return;
  }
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
  const finishSequence = () => {
    for (let i = 0; i < 1200 && !s.dead; i++) step();
    assert.ok(s.dead);
  };
  const { toolCount } = await import('../src/core/storage.js');
  const total = () => player.stock.reduce((sum, n) => sum + n, 0);
  const available = () => get('nodes').children.filter((b) => !b.disabled).length;
  assert.equal(bestFor(0), 0);
  assert.equal(storage.get('jbest'), '10482');
  assert.deepEqual(player.stock, process.argv.includes('--preview') ? [3, 3, 3] : [0, 2, 3]);
  assert.ok(Math.abs((innerWidth - (W - 2 * (L - 2)) * S) / 2 - 4) < 0.001);
  const canvas = get('c');
  function pointer(name, x, y) {
    const e = { pointerId: 7, button: 0, clientX: (x + extra) * S, clientY: y * S };
    canvas['onpointer' + name](e);
    canvas.events['pointer' + name](e);
  }
  if (process.argv.includes('--cycle')) {
    const { cycleKey, qualifyEndless } = await import('../src/core/endless-cycle.js');
    const { readValue, saveValue } = await import('../src/core/storage.js');
    const { setFlame } = await import('../src/ui/streak.js');
    for (const [days, tier] of [[0,0],[1,1],[2,1],[3,3],[6,3],[7,7],[13,7],[14,14],[29,14],[30,30],[99,30],[100,100],[1000,100]]) {
      const badge = setFlame(element(), days);
      assert.equal(Number(badge.dataset.tier), tier);
      assert.equal(badge.textContent, String(days));
      assert.ok(!badge.className.includes('flare'));
    }
    assert.ok(setFlame(element(), 100, true).className.includes('flare'));
    const attempt = () => {
      pointer('down', 165, 153);
      pointer('up', 165, 260);
    };
    get('infinite').onclick();
    assert.equal(s.fieldScale, 1.16);
    for (let i=0; i<9; i++) {
      attempt();
      step(36);
    }
    assert.equal(s.shots, 9);
    get('rb').onclick();
    assert.equal(s.fieldScale, 1.16);
    assert.equal(readValue(cycleKey, 0), 0);
    for (let i=0; i<10; i++) {
      const scale = (116 - i*2) / 100;
      assert.equal(s.fieldScale, scale);
      assert.equal(s.current.r, radiusFor(s.current.v));
      // Exercise the tenth throw through real input on every cycle step.
      s.shots = 9;
      if (i===0) {
        show(false);
        get('mainMenu').onclick();
        get('continueRun').onclick();
        input.guardUntil = 0;
        assert.equal(s.cycleIndex, i);
        assert.equal(s.fieldScale, scale);
      }
      const replay = {mode:0, shots:10, cycleIndex:i};
      attempt();
      assert.equal(s.shots,10);
      assert.equal(s.cycleIndex,null);
      assert.equal(s.fieldScale,scale);
      qualifyEndless(replay,readValue,saveValue);
      assert.equal(readValue(cycleKey,-1),(i+1)%10);
      get('rb').onclick();
    }
    assert.equal(s.fieldScale,1.16);
    assert.equal(s.cycleIndex,0);
    for (const other of [{mode:1},{mode:0,blitz:true},{mode:0,daily:{}},{mode:0,cycleIndex:undefined}]) {
      qualifyEndless({shots:10,cycleIndex:0,...other},readValue,saveValue);
      assert.equal(readValue(cycleKey,-1),0);
    }
    console.log('Streak stages, early restarts, saved runs, ten sizes and cycle wrap passed');
    return;
  }
  if (process.argv.includes('--winter')) {
    const { selectedSkin, candyUnlocked, chapterStars } = await import('../src/core/storage.js');
    get('special').onclick();
    get('winterMode').onclick();
    assert.equal(get('skyTitle').textContent, 'Сладкая зима');
    assert.ok(!get('skyStart').hidden);
    get('skyStart').onclick();
    for(let id=67; id<=72; id++) {
      assert.equal(s.mode,id);
      assert.ok(s.candy && !s.cosmic && !s.faces);
      assert.ok(s.items.some(j=>j.shape==='cane'));
      const w = s.winter;
      assert.equal(s.engine.world.bodies.filter(b=>b.snowman).length, w.man ? 2 : 0);
      if (id===72) {
        const ice=s.engine.world.bodies.filter(b=>b.iceWall);
        assert.ok(ice.length > 50);
        assert.ok(w.wind && !w.sticky && !w.man && !w.drift && !w.gifts && !s.twin);
        assert.ok(!s.engine.world.bodies.some(b=>b.snowman));
        assert.ok(ice.every(b=>b.friction===0 && b.frictionStatic===0));
      }
      if(w.man) assert.equal(Math.max(...s.engine.world.bodies.filter(p=>p.snowman).map(p=>p.position.y+p.circleRadius)),FLOOR+2);
      if (w.drift) {
        step(120);
        assert.ok(w.snow > 2);
        assert.ok(s.engine.world.bodies.find(b=>b.mat).position.y < FLOOR + 28);
      }
      let gift;
      for(let i=0;i<9;i++){
        assert.ok(s.current && !s.dead);
        if(w.sticky) assert.notEqual(s.current.v,s.twin.v);
        const x = [20,330,170,75,260,120,215,95,160][i];
        pointer('down', x, 266);
        updateGuide();
        render();
        if (w.sticky) assert.ok(s.current.x >= L+s.current.r && s.twin.x <= W-L-s.twin.r);
        assert.ok([...s.items,s.current,s.preview,s.twin,s.previewB].every(j=>j?.shape!=='cane'||[2,4].includes(j.v)));
        if(w.sticky) assert.equal(s.winter.center.x,(s.current.x+s.twin.x)/2);
        const expected = !!s.preview.gift;
        const partner = s.previewB?.v;
        pointer('up', x, 300);
        assert.equal(s.shots,i+1);
        if(w.sticky) assert.ok(s.winter.links.length > 0);
        if(w.wind && s.shots%3===0) assert.equal(s.winter.gust,90);
        if(w.gifts) {
          if (!gift) gift=s.items.find(j=>j.gift);
          if(gift) assert.equal(s.items.includes(gift),s.shots<gift.openAt);
        }
        step(45); render();
        if(w.wind && s.shots%3===0) assert.equal(s.winter.gust,45);
        assert.equal(!!s.current.gift,expected);
        if(w.sticky) assert.equal(s.twin.v, partner);
        assert.ok(s.items.every(j=>Number.isFinite(j.x+j.y)));
        for(const link of s.winter.links){
          assert.ok(!link.bodyA.owner.gone && !link.bodyB.owner.gone);
          assert.ok(s.engine.world.constraints.includes(link));
        }
        if(i===2) {
          show(false); get('mainMenu').onclick();
          assert.match(get('savedInfo').textContent,/Зима/);
          get('continueRun').onclick(); input.guardUntil=0;
          assert.equal(s.shots,3);
          assert.equal(s.winter.snow,w.snow);
          if(gift) gift=s.items.find(j=>j.gift);
        }
      }
      if(w.gifts) assert.ok(gift && gift.gone);
      s.score=goal(id);step();finishSequence();
      assert.equal(player.winterCompleted,id-66);
      assert.equal(candyUnlocked(),id===72);
      get('advance').onclick();
    }
    assert.equal(chapterStars(67),18);
    assert.equal(selectedSkin(),'candy');
    assert.equal(screen.page,'map');
    play(1); assert.ok(s.candy && !s.winter);
    console.log('Passed winter map, six mechanics, throws, previews, contacts, pause/resume and candy unlock');
    return;
  }
  if (process.argv.includes('--space')) {
    const { planetFor } = await import('../src/render/space.js');
    const { draw } = await import('../src/render/blobs.js');
    const { spaceTick, hole, meteorContact } = await import('../src/physics/space.js');
    const { move } = await import('../src/physics/wild.js');
    screen.page = '';
    const { startMusic, musicScene } = await import('../src/sound/music.js');
    let audio;
    globalThis.Audio = class { constructor() { audio = this; } };
    const gain = { cancelScheduledValues: noop, setValueAtTime: noop, setTargetAtTime: noop };
    const node = { gain, connect: () => node };
    startMusic({ currentTime: 0, createGain: () => node, createMediaElementSource: () => node }, node);
    const { paintRewardIcon } = await import('../src/render/sparkles.js');
    for (const [mode, track] of [[1,'Ocean'], [28,'Jungle'], [55,'cloud_kingdom_loop'], [61,'space_theme_loop']]) {
      s.mode = mode;
      musicScene();
      assert.ok(audio.loop && audio.src.endsWith('/' + track + '.mp3'));
      paintRewardIcon();
    }
    s.mode = 65; reset();
    const names = ['Луна','Меркурий','Марс','Венера','Земля','Нептун','Уран','Сатурн','Юпитер','Солнце','Чёрная дыра','Галактика'];
    names.forEach((name, i) => {
      const v = 2 ** (i+1);
      assert.equal(planetFor(v)[0], name);
      draw(createBlob(120, 400, v));
    });
    assert.equal(planetFor(8192), undefined);
    // Shared round sprites should rasterize the number once. A deformed
    // body must still draw its label separately and keep the exact hull.
    const moon = createBlob(180, 400, 2);
    addBody(moon);
    printed = [];
    draw(moon);
    draw(moon);
    assert.deepEqual(printed, ['2']);
    moon.sc = .7;
    draw(moon);
    assert.deepEqual(printed, ['2', '2']);
    printed = null;
    for (const left of [false, true]) {
      reset();
      s.portal.left = left;
      s.shots = 1;
      const j = s.items[0];
      move(j, s.portal.floor, FLOOR-j.r, 0, 0);
      spaceTick();
      assert.equal(Math.round(j.y), Math.round(s.portal.height));
      assert.ok(left ? j.vx > 0 : j.vx < 0);
      move(j, left ? L+j.r : W-L-j.r, s.portal.height, 0, 0);
      s.elapsed += .5;
      spaceTick();
      assert.ok(j.y < 500);
      s.elapsed += 3;
      spaceTick();
      assert.ok(j.vy < 0 && Math.abs(j.x-s.portal.floor)<1);
    }
    s.mode = 62; reset();
    const [large, small, equal, far] = s.items;
    const { attract } = await import('../src/physics/space.js');
    attract(small);
    attract(large);
    assert.ok(small.hub.velocity.x < 0);
    assert.equal(large.hub.velocity.x, 0);
    move(large, 55, 210, 0, 0);
    move(far, 305, 210, 0, 0);
    attract(equal);
    assert.equal(equal.hub.velocity.x, 0);
    s.mode = 64; reset();
    const [a,b] = s.items;
    a.meteor = true;
    const pair = {bodyA:a.hub,bodyB:b.hub};
    meteorContact(pair);
    const vx = b.hub.velocity.x;
    assert.ok(vx > 0 && vx < 3);
    meteorContact(pair);
    assert.equal(b.hub.velocity.x, vx);
    s.mode = 66; reset();
    s.vortex = hole.duration;
    step(54);
    const j = s.items[0];
    assert.ok(j.y < 540 && Math.hypot(j.vx, j.vy)>1);
    const angle = Math.atan2(j.y-hole.y,j.x-hole.x);
    step(30);
    assert.ok(Math.abs(Math.atan2(j.y-hole.y,j.x-hole.x)-angle) > .5);
    step(48);
    assert.equal(s.vortex,0);
    step(150);
    assert.ok(s.items.every(j => j.y > 490 && j.y < FLOOR));
    console.log('Passed attraction, planet skins, bidirectional portals, cooldown, meteor impulse and vortex release');
    return;
  }
  if (process.argv.includes('--special')) {
    const { selectedSkin, cosmicUnlocked, availableStars, chapterStars } = await import('../src/core/storage.js');
    const { galaxy } = await import('../src/core/cloud.js');
    assert.ok(get('mu').hidden && !get('skins').hidden);
    get('skins').onclick();
    assert.ok(get('cosmicSkin').disabled && get('liveSkin').disabled);
    get('closePanel').onclick();
    get('special').onclick();
    assert.equal(availableStars(galaxy), 79);
    get('spaceMode').onclick();
    assert.ok(get('skyStart').hidden && !get('skyLock').hidden);
    assert.equal(get('gateBar').max, 80);
    play(61);
    assert.equal(screen.page, 'map');
    get('back').onclick();
    get('cloudMode').onclick();
    get('skyStart').onclick();
    assert.equal(s.mode, 55);
    s.shots = 999;
    s.score = goal(55);
    step(); finishSequence();
    assert.ok(s.ultra.spaceUnlocked);
    assert.equal(availableStars(galaxy), 80);
    page('home'); get('special').onclick(); get('spaceMode').onclick();
    assert.equal(get('skyNodes').children.filter(n => !n.disabled).length, 1);
    play(62);
    assert.equal(screen.page, 'map');
    get('skyStart').onclick();
    for (let mode = 61; mode <= 66; mode++) {
      assert.equal(s.mode, mode);
      assert.ok(s.cosmic && !s.faces && !cosmicUnlocked());
      assert.equal(s.engine.gravity.y, .38);
      const before = s.portal && {...s.portal};
      const wind = s.wind;
      const count = mode === 66 ? 5 : mode === 65 ? 3 : 1;
      for (let i=0; i<count; i++) {
        assert.ok(!s.current.wild);
        pointer('down', 180, 285); pointer('up', 180, mode === 64 ? 410 : 285);
        if (mode === 64) {
          const meteor = s.items.at(-1);
          assert.equal(meteor.hub.velocity.y, 22);
          step(5); render();
          assert.ok(meteor.meteor && meteor.trail);
          step(20);
          assert.ok(!meteor.meteor && s.effects.some(p => p.c === '#ffdc82'));
          step(27);
        } else step(52);
        render();
        assert.equal(s.shots, i+1);
        if (mode === 65 && i < 2) {
          assert.equal(before.floor, s.portal.floor);
          assert.equal(before.height, s.portal.height);
        } else if (mode === 65) {
          assert.ok(Math.abs(before.floor - s.portal.floor) >= 53);
          assert.ok(Math.abs(before.height - s.portal.height) >= 53);
        }
        if (mode === 63) assert.ok(wind && s.wind === (i%2 ? wind : -wind));
      }
      if (mode === 66) assert.equal(s.vortex, 80);
      const portal = s.portal && {...s.portal};
      show(false); get('mainMenu').onclick();
      assert.match(get('savedInfo').textContent, /Архипелаг/);
      get('continueRun').onclick(); input.guardUntil = 0;
      assert.ok(s.cosmic && s.mode === mode && s.shots === count);
      assert.equal(s.engine.gravity.y, .38);
      assert.deepEqual(s.portal, portal);
      if (mode === 66) {
        assert.equal(s.vortex, 80);
        step(81);
        assert.equal(s.vortex, 0);
        assert.ok(s.items.every(j => Number.isFinite(j.x + j.y)));
      }
      s.score = goal(mode); step(); finishSequence();
      assert.equal(player.spaceCompleted, mode - 60);
      assert.equal(cosmicUnlocked(), mode === 66);
      get('advance').onclick();
    }
    assert.equal(screen.page, 'map');
    assert.equal(availableStars(galaxy), 80);
    assert.equal(chapterStars(61), 18);
    assert.equal(selectedSkin(), 'cosmic');
    const reloaded = await import('../src/core/storage.js?galaxy');
    assert.ok(reloaded.cosmicUnlocked() && reloaded.player.spaceCompleted === 6);
    get('back').onclick(); get('cloudMode').onclick(); get('skyStart').onclick();
    assert.ok(s.faces && !s.cosmic);
    play(0); assert.ok(!s.blitz && s.cosmic);
    play(66); s.shots = 5; s.score = goal(66); step(); finishSequence();
    assert.ok(!s.ultra.skinUnlocked && !s.ultra.gifts);
    console.log('Passed 79/80 gate, six space stages, mechanics, resume, permanent skin and replay');
    return;
  }
  if (process.argv.includes('--cloud')) {
    const { gateStars, skinUnlocked, options, campaignStats, chapterStars } = await import('../src/core/storage.js');
    const { cloudContact, cloudForces } = await import('../src/physics/cloud.js');
    const { saveCheckpoint, restoreCheckpoint } = await import('../src/play/checkpoint.js');
    const win = () => {
      s.score = goal(s.mode);
      s.shots = 10;
      step();
      finishSequence();
      assert.ok(s.won);
    };
    assert.equal(gateStars(), 49);
    get('levels').onclick();
    scenery();
    assert.deepEqual(dash, [], 'Ocean route must not leak its dash pattern');
    page('home');
    get('special').onclick();
    get('cloudMode').onclick();
    scenery();
    assert.deepEqual(dash, []);
    assert.equal(get('gateBar').value, 49);
    assert.ok(get('skyStart').hidden && !get('skyLock').hidden);
    play(55);
    assert.equal(screen.page, 'map');
    get('back').onclick(); get('closePanel').onclick();
    play(28);
    win();
    assert.equal(gateStars(), 50);
    assert.ok(s.ultra.cloudUnlocked);
    get('advance').onclick();
    assert.equal(s.mode, 29);
    page('home'); get('special').onclick(); get('cloudMode').onclick();
    assert.equal(screen.page, 'map');
    assert.ok(canvas.parentElement.classList.skyMap);
    assert.ok(!get('skyStart').hidden && get('skyLock').hidden);
    assert.equal(get('skyNodes').children.filter(n => !n.disabled).length, 1);
    play(56);
    assert.equal(screen.page, 'map');
    get('skyStart').onclick();
    for (let mode = 55; mode <= 60; mode++) {
      assert.equal(s.mode, mode);
      assert.ok(!skinUnlocked() && s.faces && !s.engine.wild);
      dash = [3, 7];
      render();
      assert.deepEqual(dash, [], 'Each cloud frame starts and ends with solid outlines');
      const [a,b] = s.items;
      const pair = {bodyA:a.hub, bodyB:b.hub};
      if (mode === 55) {
        assert.ok(a.asleep);
        b.asleep = false; b.thrown = true;
        cloudContact(pair);
        assert.equal(a.asleep, false);
      } else if (mode === 56) {
        b.v = a.v; a.age = b.age = 15;
        cloudForces();
        assert.ok(a.hub.force.x > 0 && b.hub.force.x < 0);
      } else if (mode === 57) {
        b.v = 2; cloudContact(pair); cloudForces();
        assert.ok(b.hub.velocity.y < 0 && b.hub.velocity.x > 0);
      } else if (mode === 58) {
        b.v = a.v; a.age = b.age = 15;
        touch(pair); doMerges();
        assert.ok(s.items[0].hub.velocity.y < 0);
      } else if (mode === 59) {
        step(105);
        assert.ok(b.floating && b.y < 570);
      } else {
        a.v = 8; b.v = 4; b.age = 15; cloudContact(pair); cloudContact(pair); doMerges();
        assert.ok(!s.items.includes(b) && s.score === 40);
      }
      reset();
      pointer('down', 180, 277); pointer('up', 180, 277);
      step(45);
      assert.equal(s.shots, 1);
      saveCheckpoint();
      assert.ok(restoreCheckpoint());
      step(40); render();
      assert.ok(s.faces && s.mode === mode && s.items.every(j => Number.isFinite(j.x + j.y)));
      win();
      assert.equal(gateStars(), 50);
      get('advance').onclick();
    }
    assert.equal(screen.page, 'map');
    assert.ok(skinUnlocked() && options.faces);
    assert.equal(chapterStars(55), 18);
    assert.equal(campaignStats().total, 68);
    const reloaded = await import('../src/core/storage.js?cloud');
    assert.ok(reloaded.skinUnlocked() && reloaded.options.faces);
    for (const mode of [0,1,28,55]) { play(mode); assert.ok(s.faces); render(); }
    page('home'); get('skins').onclick();
    assert.ok(!get('liveSkin').disabled);
    get('shelves').children[1].children.find(el => el.dataset.pack === 'classic').onclick();
    get('shopClose').onclick();
    for (const mode of [0,1,28,55]) { play(mode); assert.equal(s.faces, mode === 55); }
    console.log('Passed cloud gate at 49/50, six reactions, level transitions, checkpoints, persistent skin and toggle');
    return;
  }
  if (process.argv.includes('--resume')) {
    const { saveCheckpoint, restoreCheckpoint, checkpoint, boardWidth } = await import('../src/play/checkpoint.js');
    const { options } = await import('../src/core/storage.js');
    player.completed = player.jungleCompleted = 27;
    play(28); s.shots = 10; s.score = goal(28); step(); finishSequence();
    player.cloudCompleted = player.spaceCompleted = player.winterCompleted = 5;
    for (let mode = 0; mode <= 72; mode++) {
      play(mode);
      if (mode===7) s.puzzle.cells=[2,2,...Array(14).fill(0)];
      if (mode===48) {
        pointer('down',70,300);
        pointer('up',180,300);
      } else if (mode===14) {
        pointer('down',180,460);
        pointer('up',180,460);
      } else if (mode===21) {
        pointer('down',310,480);
        pointer('up',246,480);
      } else {
        pointer('down', 165, 332);
        pointer('up', 178, 415);
      }
      step(45);
      const cells=structuredClone(s.puzzle?.cells);
      updateGuide();
      render();
      show(false);
      const old = s.items;
      const snapshot = checkpoint();
      assert.ok(snapshot && snapshot.items !== old, 'clone ' + mode);
      assert.equal(snapshot.shots, 1);
      const forest = s.endlessForest;
      const points = s.score;
      const coords = old.map(j => [j.x, j.y, j.v]);
      get('mainMenu').onclick();
      assert.equal(screen.page, 'home');
      assert.ok(!get('continueRun').hidden);
      get('infinite').onclick();
      assert.ok(get('replaceRun').open);
      get('replaceNo').onclick();
      assert.ok(checkpoint() && !get('replaceRun').open);
      get('continueRun').onclick();
      input.guardUntil = 0;
      assert.equal(screen.page, '');
      assert.equal(s.score, points);
      assert.ok(!s.paused && s.mode === mode);
      assert.equal(s.endlessForest, forest);
      assert.equal(canvas.parentElement.classList.forestGame, (mode >= 28 && mode <= 54) || forest);
      assert.deepEqual(s.items.map(j => [j.x, j.y, j.v]), coords);
      assert.ok(s.items.every(j => j.hub.owner === j && s.engine.world.bodies.includes(j.hub)));
      updateGuide();
      render();
      step(42);
      assert.ok(s.items.every(j => Number.isFinite(j.x + j.y)));
      if (cells) {
        assert.deepEqual(s.puzzle.cells,cells);
        if (mode===14) {
          pointer('down',180,345);
          pointer('up',180,345);
        } else if (mode===21) {
          pointer('down',244,412);
          pointer('up',180,412);
        } else if (mode===48) {
          pointer('down',70,300);
          pointer('up',290,300);
        } else {
          pointer('down',310,410);
          pointer('up',310,330);
        }
      } else {
        assert.ok(s.current);
        pointer('down', 165, 270);
        pointer('up', 175, 315);
      }
      step(30);
      assert.equal(s.shots, 2, 'resume throw ' + mode);
    }
    play(0);
    s.score = 30600;
    s.nextClear = 40000;
    saveCheckpoint();
    delete checkpoint().clearStep;
    assert.ok(restoreCheckpoint());
    assert.deepEqual([s.score, s.nextClear, s.clearStep], [30600, 50000, 25000]);
    saveCheckpoint();
    assert.ok(restoreCheckpoint());
    assert.deepEqual([s.nextClear, s.clearStep], [50000, 25000]);
    play(1);
    step(40);
    saveCheckpoint();
    boardWidth(60);
    assert.ok(restoreCheckpoint());
    assert.equal((await import('../src/core/viewport.js')).extra, extra);
    for (const id of ['music','effects']) {
      get(id).value = '35';
      get(id).oninput();
      assert.equal(options[id], 35);
    }
    get('quality').value = '1';
    const width = canvas.width;
    get('quality').onchange();
    assert.ok(canvas.width < width);
    get('vibration').checked = false;
    get('vibration').onchange();
    show(false);
    assert.equal(get('quickVibration').checked, false);
    assert.equal(get('resultBody').hidden, true);
    for (const id of ['quickMusic', 'quickEffects']) {
      const field = id === 'quickMusic' ? 'music' : 'effects';
      get(id).checked = false;
      get(id).onchange();
      assert.equal(options[field], 0);
      get(id).checked = true;
      get(id).onchange();
      assert.equal(options[field], 35);
    }
    get('resume').onclick();
    const reload = await import('../src/core/storage.js?options');
    assert.deepEqual(reload.options, {effectIds:[], faces:false, cosmic:false, candy:false, music:35, effects:35, musicLast:35, effectsLast:35, vibration:false, lessEffects:false, quality:1});
    const { beginUltra } = await import('../src/play/endless.js');
    let normal;
    for (const fast of [false, true]) {
      play(0);
      s.score = 420;
      const expected = s.score + s.items.reduce((n,j) => n + j.v, 0);
      beginUltra();
      if (fast) pointer('down', 160, 370);
      let ticks = 0;
      while (!s.dead && ++ticks < 500) step();
      assert.equal(s.score, expected);
      assert.equal(s.shots, 0);
      // Speed-up applies to pops, never to the final score hold.
      const hold = Math.round((time.now - s.ultra.lastPop) * 60);
      assert.ok(hold >= 60 && hold <= 71);
      if (!fast) normal = ticks - hold;
      else assert.ok(ticks - hold < normal / 2);
      assert.equal(checkpoint(), undefined);
    }
    assert.equal(JSON.parse(storage.get('jelly.player.v3.jelly.runs.top5')).length, 2);
    console.log('Passed resume and next shot in 73 modes, saved settings, local rankings and accelerated bonus');
    return;
  }
  if (process.argv.includes('--guide')) {
    const { ruleFor, dangerRule, comboRule, toolRules, unlockTool } = await import('../src/core/guide.js');
    const { Mode } = await import('../src/core/modes.js');
    const { tutorial } = await import('../src/render/hud.js');
    const labels = (draw = render) => {
      printed = [];
      draw();
      const lines = printed;
      printed = null;
      return lines;
    };
    const tap = (x, y) => {
      pointer('down', x, y);
      pointer('up', x, y);
    };
    for (const id of Object.values(Mode)) {
      player.completed = Math.min(27, Math.max(0, id - 1));
      s.mode = id;
      screen.page = '';
      reset();
      const lines = labels();
      const rule = ruleFor(id);
      assert.ok(rule.length === 2);
      const tool = unlockTool(id);
      if (tool >= 0) {
        const [title, detail] = toolRules[tool];
        assert.ok(lines.includes(title) && lines.includes('Нажми на значок. ' + detail), 'tool ' + id);
        assert.ok(lines.includes(rule[0]));
      } else if (id !== Mode.TUTORIAL) assert.ok(rule.every(line => lines.includes(line)), 'intro ' + id);
      show(false);
      assert.ok(get('runStats').hidden, 'compact pause ' + id);
      get('resume').onclick();
    }
    player.completed = 0;
    play(1);
    tap(320, 365);
    step(100);
    assert.ok(!s.mergesMade && labels(tutorial).includes('Потяни вниз и отпусти'));
    reset();
    assert.ok(labels().includes('Коснись поля над двойкой'));
    pointer('down', 97, 355);
    assert.deepEqual(labels(tutorial), []);
    pointer('cancel', 97, 355);
    assert.ok(!s.shots && s.learning);
    tap(97, 355);
    step(100);
    assert.ok(s.mergesMade && labels(tutorial).includes('Потяни вниз и отпусти'));
    pointer('down', 110, 612);
    pointer('move', 120, 490);
    assert.ok(input.aim && input.power === 1 && input.dy > .9);
    pointer('up', 120, 490);
    step(45);
    assert.ok(s.triedDrag && labels(tutorial).includes(comboRule[0]));
    tap(180, 400);
    step(40);
    assert.ok(labels(tutorial).includes(dangerRule[1]));
    tap(220, 360);
    reset();
    assert.ok(!s.learning);
    play(0);
    assert.ok(labels().includes(ruleFor(0)[0]));
    tap(200, 320);
    step(38);
    assert.ok(labels().some(line => String(line).includes('×1,5, ×2, ×2,5')));
    reset();
    assert.ok(!s.learning);
    assert.deepEqual(JSON.parse(storage.get('jelly.player.v3.jelly.guide.v1')), [1, 0]);

    player.completed = 9;
    player.stock = [2, 2, 2];
    play(10);
    tap(195, 106);
    assert.equal(s.shots, 0);
    pointer('down', 98, 108);
    pointer('move', 98, 177);
    pointer('up', 98, 108);
    assert.equal(input.tool, -1);
    empty();
    addBody(createBlob(120, 500, 8));
    addBody(createBlob(245, 500, 8));
    for (let i = 0; i < 3; i++) {
      const x = 47 + i * 51;
      tap(x, 108);
      assert.ok(labels().includes(toolRules[i][0]));
      tap(x, 108);
      assert.equal(input.tool, -1);
      tap(x, 108);
      pointer('down', 120, 500);
      pointer('move', 120, 590);
      pointer('up', 120, 500);
      assert.equal(s.items.length, 2);
      assert.equal(total(), 6);
      if (input.tool < 0) tap(x, 108);
      pointer('down', 120, 500);
      pointer('up', 120, 705);
      assert.equal(input.tool, -1);
      assert.equal(total(), 6);
    }
    tap(98, 108);
    pointer('down', 120, 500);
    show(false);
    pointer('up', 120, 500);
    get('resume').onclick();
    assert.equal(total(), 6);

    const realClock = globalThis.performance;
    let ms = 100;
    globalThis.performance = { now: () => ms };
    pointer('down', 180, 300);
    s.score = goal(10);
    finishSequence();
    pointer('up', 180, 300);
    assert.equal(s.shots, 0);
    assert.equal(get('unlocked').textContent, 'Открыт уровень 11');
    const over = get('over');
    let blocked = 0;
    const event = { detail: 1, preventDefault: noop, stopImmediatePropagation() { blocked++; } };
    over.events.pointerdown(event);
    ms += 550;
    over.events.click(event);
    assert.equal(blocked, 1);
    over.events.pointerdown(event);
    over.events.click(event);
    assert.equal(blocked, 1);
    get('advance').onclick();
    tap(150, 415);
    assert.equal(s.shots, 0);
    ms += 300;
    tap(150, 415);
    assert.equal(s.shots, 1);
    globalThis.performance = realClock;
    input.guardUntil = 0;
    player.completed = 26;
    play(27);
    s.vessels.fill(time.now);
    finishSequence();
    assert.equal(get('unlocked').textContent, 'Открыты Джунгли!');
    get('advance').onclick();
    assert.ok(get('jungleNodes').children[0].animation);
    assert.ok(get('jungleProgress').animation);
    assert.ok(get('chapterReveal').classList.contains('opening'));
    assert.equal(get('gateName').textContent, 'Джунгли');
    get('back').onclick();
    get('chapterUp').onclick();
    assert.ok(!get('chapterReveal').classList.contains('opening'), 'chapter opens once');
    console.log('Passed 73 introductions, first throws, low aim, tool protection, result guard and chapter reveal');
    return;
  }
  if (process.argv.includes('--stars')) {
    const { starLimits, rating } = await import('../src/core/stars.js');
    const { stars, campaignStats, bestThrows, leaderboardEntry, addScore } = await import('../src/core/storage.js');
    const win = (mode, shots) => {
      play(mode);
      s.shots = shots;
      if (s.vessels) s.vessels.fill(time.now);
      else if (mode===41) s.puzzle.cells=[];
      else s.score = goal(mode);
      if (mode === 32 || mode === 53) s.bestBlob = 2048;
      step();
      assert.ok(s.won);
      finishSequence();
    };
    for (let mode = 1; mode <= 54; mode++) {
      const [two, three] = starLimits(mode);
      assert.ok(two > three && three > 0);
      assert.equal(rating(mode, two + 1), 1);
      assert.equal(rating(mode, two), 2);
      assert.equal(rating(mode, three), 3);
      win(mode, mode === 2 ? two + 1 : three);
      assert.equal(stars(mode), mode === 2 ? 1 : 3);
      if (mode === 5) {
        const badge = get('prize').children.at(-1);
        assert.equal(badge.children[0].src, 'assets/knife.webp');
        assert.equal(badge.children[1], '+1');
      }
      assert.equal(get('toolReveal').hidden, ![5,7,9].includes(mode + 1));
    }
    assert.equal(campaignStats().total, 160);
    assert.equal(get('details').open, false);
    assert.ok(!get('runStats').hidden);
    assert.equal(get('mainMenu').dataset.home, 'true');
    get('advance').onclick();
    assert.equal(screen.page, 'map');
    assert.deepEqual(get('nodes').children.slice(0, 3).map(b => b.dataset.earned), ['3','1','3']);
    const before = total();
    win(2, 45);
    assert.equal(total(), before);
    assert.equal(campaignStats().total, 162);
    assert.equal(get('dialog-title').textContent, 'Уровень пройден!');
    win(2, 85);
    assert.equal(total(), before);
    assert.equal(bestThrows(2), 45);
    assert.equal(stars(2), 3);
    assert.equal(s.rating, 1);
    const reload = await import('../src/core/storage.js?stars');
    assert.equal(reload.campaignStats().total, 162);
    storage.delete('jelly.player.v3.jelly.throws.v1');
    storage.delete('jelly.player.v3.jelly.throws.v1.backup');
    storage.delete('jelly.player.v3.jelly.moves.v1');
    storage.delete('jelly.player.v3.jelly.moves.v1.backup');
    const legacy = await import('../src/core/storage.js?preStars');
    assert.equal(legacy.campaignStats().total, 54);
    assert.equal(leaderboardEntry(), null);
    for (const score of [700, 700, 600, 800]) {
      play(0);
      const old = bestFor(0);
      assert.equal(s.recordAt, null);
      addScore(score - 1);
      const crossing = s.recordAt;
      if (old && score - 1 > old) assert.equal(crossing, time.now);
      else assert.equal(crossing, null);
      time.now += .2;
      addScore(1);
      assert.equal(s.recordAt, crossing, 'later points do not replay the record');
      finish('loss');
      assert.equal(get('newBest').hidden, score <= old);
      assert.equal(get('over').classList.contains('recordRun'), score > old);
      if (old && score > old) assert.equal(get('recordGain').textContent, '+' + (score-old) + ' к прошлому рекорду');
      assert.deepEqual(leaderboardEntry(), { board: 'endless', score: Math.max(old, score) });
    }
    const { taskBoard } = await import('../src/core/tasks.js');
    assert.equal(taskBoard().campaignComplete, false);
    for (let mode = 55; mode <= 72; mode++) {
      assert.ok(!get('campaignFinal').open);
      win(mode, mode === 67 ? starLimits(mode)[0] : 1);
    }
    assert.ok(taskBoard().campaignComplete);
    assert.ok(get('campaignFinal').open);
    assert.ok(!get('campaignFinal').classList.contains('perfect'));
    assert.equal(get('finalStars').textContent, '215 / 216');
    assert.equal(get('finalChapters').children.length, 5);
    get('finalBack').onclick();
    assert.equal(campaignStats().total, 215);
    assert.equal(get('dialog-title').textContent, 'Игра пройдена!');
    win(67, 1);
    assert.equal(campaignStats().total, 216);
    assert.equal(get('dialog-title').textContent, 'Все 216 звёзд!');
    assert.ok(get('campaignFinal').open);
    assert.ok(get('campaignFinal').classList.contains('perfect'));
    assert.equal(get('finalStars').textContent, '216 / 216');
    get('finalBack').onclick();
    win(67, 1);
    assert.equal(get('dialog-title').textContent, 'Уровень пройден!');
    assert.equal(s.ultra.diamonds, 0);
    assert.ok(!get('campaignFinal').open);
    const { showFinale } = await import('../src/ui/finale.js');
    const beforeRecap = new Map(storage);
    showFinale(undefined, true);
    assert.equal(get('finalBack').textContent, 'К достижениям');
    assert.deepEqual(storage, beforeRecap);
    console.log('Passed campaign finale, 216 stars, replay, reward, booster reveals, legacy saves and endless records');
    return;
  }
  if (process.argv.includes('--balance')) {
    const { Mode } = await import('../src/core/modes.js');
    const { drawValue } = await import('../src/core/balance.js');
    const { addScore } = await import('../src/core/storage.js');
    const { beginUltra } = await import('../src/play/endless.js');
    const goals = Array.from({ length: 72 }, (_, i) => goal(i + 1));
    assert.ok(goals.every(n => Number.isInteger(n) && n > 0));
    assert.deepEqual(goals.slice(0, 5), [3500, 5000, 6500, 8000, 9500]);
    assert.deepEqual([6, 9, 18, 28, 32, 53].map(goal), [11000, 19500, 17500, 13000, 2048, 2048]);
    const sorted = values => values.slice().sort((a, b) => a - b);
    const starter = [2, 2, 4, 4, 8, 8, 16, 16, 32, 32];
    const endlessBag = [2,2,4,4,4,8,8,8,16,16,32];
    for (const [mode, score, expected] of [
      [2, 0, starter], [14, 0, [2, 2, 2, 4, 4, 4, 8, 8, 8, 16, 16, 32]],
      [0, 49999, endlessBag], ...[50000, 100000, 1000000].map(n => [0, n, [2,2,2,2,4,4,4,4,4,8,8,8,8,8,16,16,16,16,16,32]]),
    ]) {
      const state = { mode, score, bag: [] };
      assert.deepEqual(sorted(expected.map(() => drawValue(state))), expected);
      assert.equal(state.bag.length, 0);
    }
    screen.page = '';
    s.mode = Mode.TARGET;
    reset();
    for (const offset of [0, 10]) {
      assert.deepEqual(sorted(s.deck.slice(offset, offset + 10)),
        [64, 64, 64, 64, 128, 128, 128, 256, 256, 256]);
    }
    for (const [mode, cap, bonus] of [[2, 8, 0], [9, 8, 140], [0, 12, 0]]) {
      s.mode = mode;
      reset();
      empty();
      const pair = () => {
        const a = createBlob(130, 450, 2), b = createBlob(158, 450, 2);
        addBody(a);
        addBody(b);
        a.age = b.age = 10;
        touch({ bodyA: a.hub, bodyB: b.hub });
        doMerges();
      };
      s.lastMerge = time.now;
      s.combo = cap;
      pair();
      assert.equal(s.combo, cap);
      assert.equal(s.score, 4 * cap + bonus);
      time.now += 1.61;
      pair();
      assert.equal(s.combo, 1);
      assert.equal(s.score, 4 * (cap + 1) + 2 * bonus);
    }
    player.completed = 9;
    player.stock = [4, 1, 3];
    for (let i = 0; i < 2; i++) {
      screen.page = '';
      s.mode = 10;
      reset();
      addScore(goal(10));
      finishSequence();
      assert.deepEqual(player.stock, [4, 1, 3]);
    }
    screen.page = '';
    s.mode = 0;
    reset();
    for (const [milestone, next, limit] of [
      [10000,25000,4], [25000,50000,4], [50000,90000,8],
      [90000,150000,8], [150000,240000,16], [240000,370000,16],
    ]) {
      empty();
      const before = total();
      assert.equal(s.nextClear, milestone);
      s.score = milestone + s.sweepPoints - 1;
      const previous = s.sweepPoints;
      addBody(createBlob(110, FLOOR - 15, 8));
      addBody(createBlob(250, FLOOR - 25, 16));
      s.resting = true;
      addScore(1);
      step(450);
      assert.equal(s.nextClear, next);
      assert.equal(s.clearStep, next - milestone);
      assert.equal(s.sweep, null);
      assert.equal(s.score, milestone + previous + (limit === 4 ? 0 : limit === 8 ? 12 : 44));
      assert.equal(total(), before);
      assert.deepEqual(s.items.map(j => j.v), limit === 4 ? [8, 16] : limit === 8 ? [16] : []);
    }
    reset();
    empty();
    for (let i = 0; i < 40; i++) addBody(createBlob(55 + i % 8 * 35, 340 + Math.floor(i / 8) * 40, 2));
    beginUltra();
    let ticks = 0;
    while (!s.dead && ticks < 240) { step(); ticks++; }
    assert.ok(s.dead && s.score === 80 && !s.items.length);
    console.log('Passed campaign goals, decks, combo caps, rewards, six endless milestones and 40-blob finale in', ticks, 'ticks');
    return;
  }
  if (process.argv.includes('--simulate')) {
    const { Mode } = await import('../src/core/modes.js');
    const { clamp } = await import('../src/core/state.js');
    const levels = process.argv[3] || '';
    const [interval = 60, limit = 180, trial = 1] = process.argv.slice(4).map(Number);
    assert.ok(/^\d+(,\d+)*$/.test(levels), 'Expected comma-separated level IDs');
    assert.ok([interval, limit, trial].every(n => Number.isSafeInteger(n) && n > 0));
    screen.page = '';
    for (const mode of levels.split(',').map(Number)) {
      assert.ok(Object.values(Mode).includes(mode), 'Unknown mode ' + mode);
      s.mode = mode;
      seed = 1939 + 173 * mode + 4999 * trial;
      reset();
      let previous = -Infinity, result, raw;
      const trace = [];
      const aim = () => {
        const j = s.current;
        if (mode === Mode.COLLECTOR) return 180;
        if (mode === Mode.MYSTERY) return 46 + Math.random() * 268;
        if (mode === Mode.DIVIDER) return 120;
        const bound = launchBound(j);
        const candidates = Array.from({length: 11}, (_, i) => bound + i * (W - 2*bound) / 10);
        let best = -Infinity, choice;
        for (const x of candidates) {
          let y = FLOOR, hit;
          for (const b of s.items) {
            const h = (j.r + b.r) ** 2 - (x - b.x) ** 2;
            if (h <= 0) continue;
            const top = b.y - Math.sqrt(h);
            if (top < y) { y = top; hit = b; }
          }
          const match = hit && !hit.ice && !hit.gray && !hit.cursed && !hit.rain && (hit.v === (mode === Mode.DROUGHT ? j.v * 2 : j.v) || j.wild);
          let score = y + Math.random() * 18;
          if (match) score = 1300 - y - Math.abs(x - hit.x) * 2;
          if (mode === Mode.LEDGES && (x < L + 78 || x > W - L - 78)) score -= 320;
          if (mode === Mode.HOURGLASS && Math.abs(x - 180) > 48) score -= 500;
          if (score > best) { best = score; choice = x; }
        }
        return mode === Mode.TUTORIAL && !s.shots ? 97 : choice;
      };
      for (let frame = 0; frame < limit * (interval + 60) + 2000; frame++) {
        if (s.current && !s.finishing && !s.sweep && !s.engine.wild?.swap &&
            s.shots < limit && frame - previous >= interval) {
          const x = aim();
          pointer('down', x, 250);
          if (mode === Mode.MOON) pointer('up', x, 360);
          else if (mode === Mode.DIVIDER || mode === Mode.GRAVITY || mode === Mode.CROSS) {
            pointer('up', x + (s.shots % 2 ? 26 : -26), 356);
          } else pointer('up', x, 250);
          previous = frame;
          if (s.shots === (trace.length + 1) * 20) trace.push(s.score);
        }
        result = tick();
        if (s.finishing) raw ??= s.score;
        if (result || (!s.finishing && !s.sweep && s.shots >= limit && frame - previous > (mode === Mode.TARGET ? 600 : 160))) break;
      }
      console.log(mode, s.shots, result || 'cap', raw ?? s.score, s.score, s.bestBlob, trace.join(','));
    }
    return;
  }
  if (process.argv.includes('--preview')) {
    assert.ok(get('special').classList.ready);
    assert.equal(toolCount(), 0);
    page('map');
    assert.equal(available(), 27);
    const { openStartPage } = await import('../src/ui/navigation.js');
    location.hash = '#clouds';
    openStartPage();
    assert.ok(canvas.parentElement.classList.skyMap);
    assert.ok(get('skyNodes').children.every(n => !n.disabled));
    play(55);
    assert.equal(screen.page, '');
    page('map');
    get('back').onclick();
    assert.ok(!canvas.parentElement.classList.skyMap && screen.page === 'home' && get('preferences').open);
    assert.equal(get('special').classList.ready, false);
    assert.ok(get('cloudMode').classList.ready);
    get('closePanel').onclick();
    assert.equal(toolCount(), 0);
    for (const mode of [27, 38, 27, 2, 1]) {
      play(mode);
      if (s.vessels) s.vessels.fill(time.now);
      else s.score = goal(mode);
      step();
      assert.ok(s.won, 'save at the start of the celebration');
      finishSequence();
    }
    page('map');
    assert.equal(get('progress').textContent, 'Пройдено 3 из 27');
    assert.equal(get('jungleProgress').textContent, 'Пройдено 1 из 27');
    assert.equal(get('nodes').children[26].className, 'done');
    assert.equal(get('nodes').children[26].dataset.earned, '1');
    for (const n of [1, 5, 7, 9, 27]) assert.ok(get('nodes').children[n - 1].innerHTML.includes('<span>' + n + '</span>'));
    assert.ok(get('oceanStars').children[0].className === 'starRules');
    get('nodes').children[0].onclick();
    assert.match(get('oceanStars').children[1], /^Рекорд /);
    assert.equal(get('nodes').children[2].dataset.earned, '0');
    assert.deepEqual([4,6,8].map(i => get('nodes').children[i].dataset.tool), ['knife','hammer','magnet']);
    assert.equal(get('jungleNodes').children[10].className, 'done');
    const again = await import('../src/core/storage.js?previewReload');
    assert.equal(again.player.completed, 2);
    assert.equal(again.leaderboardEntry(), null);
    assert.equal(again.chapterStars(1), 3);
    assert.equal(again.chapterStars(28), 1);
    assert.ok(again.cleared(38) && !again.cleared(37));
    assert.equal(again.bestFor(38), bestFor(38));
    assert.equal(storage.get('jelly.player.v3.jtools'), '[0,2]');
    document.documentElement.dataset.openLevels = '';
    const release = await import('../src/core/storage.js?releaseReload');
    assert.equal(release.player.completed, 0);
    assert.equal(release.chapterCount(28), 0);
    assert.equal(release.bestFor(38), 0);
    console.log('Passed out-of-order preview wins, reload and release isolation');
    return;
  }
  if (process.argv.includes('--audit')) {
    const { Mode, MOVE_LIMIT } = await import('../src/core/modes.js');
    const { LOSS_TICKS } = await import('../src/core/state.js');
    const { addScore } = await import('../src/core/storage.js');
    const { floorY } = await import('../src/core/rules.js');
    const { sendPoints } = await import('../src/physics/finale.js');
    const check = () => {
      for (const j of s.items) {
        assert.ok(Number.isFinite(j.x + j.y + j.vx + j.vy), 'invalid state on ' + s.mode);
        // Level 27 has no floor. A miss is removed once its top clears the field.
        const inBounds = s.mode === Mode.VESSELS ? j.hub.position.y - j.r <= FLOOR + 4 : j.y <= floorY() + 1;
        assert.ok(j.x >= L - 1 && j.x <= W - L + 1 && j.y >= 0 && inBounds,
          'escaped on ' + s.mode + ' at ' + j.x + ', ' + j.y);
      }
    };
    if (process.argv.includes('--stress')) {
      screen.page = '';
      for (const mode of Object.values(Mode)) {
        seed = 801 + mode;
        s.mode = mode;
        reset();
        for (let frame = 0; frame < 900 && !s.dead; frame++) {
          if (s.current && !s.finishing && frame % 43 === 0) {
            const x = 25 + s.shots * 97 % 310;
            const end = x + (s.shots % 2 ? 115 : -115);
            pointer('down', x, 280);
            pointer('move', end, 358);
            pointer('up', end, 358);
          }
          step();
          if (frame % 60 === 0) render();
          check();
        }
        assert.ok(s.shots >= 5 || s.dead, 'no input on ' + mode);
      }
      console.log('Passed physics stress in', Object.keys(Mode).length, 'modes');
      return;
    }
    page('map');
    assert.equal(available(), 1);
    play(0);
    addScore(123);
    const danger = () => {
      const high = createBlob(108, 189, 4);
      addBody(high);
      high.age = 100;
      s.resting = true;
      s.danger = LOSS_TICKS - 1;
    };
    let actions = 0;
    for (let mode = 1; mode <= 54; mode++) {
      play(mode);
      assert.equal(s.mode, mode);
      pointer('down', 130, 275);
      pointer('move', 180, 370);
      get('pause').onclick();
      const elapsed = s.elapsed;
      step(5);
      assert.equal(s.elapsed, elapsed);
      get('resume').onclick();
      pointer('up', 180, 370);
      assert.equal(s.shots, 0);
      if (s.puzzle) {
        const { routes } = await import('./puzzle-routes.mjs');
        const gesture = (x,y,u,v) => {
          pointer('down',x,y);
          pointer('move',u,v);
          pointer('up',u,v);
          step();
        };
        if (mode===34) gesture(29,243,29,243);
        else if (mode===41) gesture(100,203,100,203);
        else if (mode===48) gesture(70,300,180,300);
        else if (mode===7) {
          s.puzzle.cells=[2,2,8,16,8,16,4,8,16,4,8,16,4,8,16,8];
          gesture(200,300,100,300);
          assert.equal(s.score,4);
          finishSequence();
          assert.ok(!s.won && s.outOfMoves);
          play(mode);
          s.puzzle.cells=[2,2,...Array(14).fill(0)];
          gesture(200,300,100,300);
        } else {
          const [from,to] = routes[mode][0];
          const n=s.puzzle.n, z=320/n;
          const x=i=>20+(i%n+.5)*z, y=i=>198+(Math.floor(i/n)+.5)*z;
          gesture(x(from),y(from),x(to),y(to));
        }
        assert.equal(s.shots,1);
        render();
        events.blur();
        get('rb').onclick();
        assert.equal(s.shots,0);
        if (mode===34) {
          s.score=600-(s.puzzle.current+64)*2;
          s.puzzle.cells.fill(s.puzzle.current);
          gesture(29,243,29,243);
        } else if (mode===41) {
          s.puzzle.cells=[2,2];
          s.puzzle.current=2;
          gesture(95,203,95,203);
          step(30);
        } else if (mode===48) {
          const {towerHint,pegX}=await import('../src/core/jungle-puzzles.js');
          for(let k=0;k<63;k++){
            const {from,to}=towerHint(s.puzzle.cells);
            gesture(pegX(from),300,pegX(to),300);
          }
        } else if (mode===7) {
          s.puzzle.cells=[2,2,8,16,8,16,4,8,16,4,8,16,4,8,16,8];
          s.score=1020;
          gesture(200,300,100,300);
        } else {
          const n=s.puzzle.n, z=320/n;
          const x=i=>20+(i%n+.5)*z, y=i=>198+(Math.floor(i/n)+.5)*z;
          for (const [from,to] of routes[mode]) gesture(x(from),y(from),x(to),y(to));
        }
        finishSequence();
        assert.ok(s.won && s.score===(mode===41?30:goal(mode)));
        get('advance').onclick();
        assert.equal(s.mode,mode+1);
        continue;
      }
      pointer('down', 132, 272);
      pointer('up', 132, 272);
      step(45);
      assert.equal(s.shots, 1);
      check();
      render();
      events.blur();
      assert.ok(s.paused);
      get('rb').onclick();
      assert.equal(s.shots + s.score + s.danger, 0);
      assert.ok(!s.paused && !s.finishing && !s.magnet && !s.sweep);
      // Exercise unlocked boosters on a controlled pair with this level's real geometry.
      for (let id = 0; id < 3; id++) {
        reset();
        player.stock[id] = 2;
        pointer('down', 47 + id * 51, 108);
        pointer('up', 47 + id * 51, 108);
        if (id >= toolCount()) {
          assert.equal(input.tool, -1);
          assert.equal(player.stock[id], 2);
          continue;
        }
        assert.equal(input.tool, id);
        s.items.forEach(removeBlob);
        pruneRemoved();
        const a = createBlob(105, 300, 8), b = createBlob(235, 300, 8);
        addBody(a);
        addBody(b);
        if (mode === Mode.DIVIDER && id === 2) {
          pointer('down', 105, 300);
          pointer('up', 105, 300);
          assert.equal(player.stock[id], 2); // Cannot pull through the divider.
          addBody(createBlob(75, 420, 8));
        }
        pointer('down', 105, id ? 300 : 240);
        pointer('up', 105, id ? 300 : 360);
        assert.equal(player.stock[id], 1, 'charge ' + mode + '/' + id);
        if (id === 2) step(55);
        assert.ok(a.gone);
        if (!id) assert.equal(s.items.filter(j => j.v === 4).length, 2);
        if (id === 1) assert.deepEqual(s.items, [b]);
        if (id === 2) assert.ok(b.gone === (mode !== Mode.DIVIDER) && s.score === (mode === Mode.ONES ? 156 : 16) && !s.magnet);
        step(10);
        check();
        actions++;
      }
      const target = mode === Mode.TARGET || mode === Mode.GOLD;
      reset();
      s.items.forEach(removeBlob);
      pruneRemoved();
      if (mode === Mode.TARGET) {
        s.shots = MOVE_LIMIT;
        s.resting = true;
      } else danger();
      if (target) addScore(99999);
      finishSequence();
      assert.ok(!s.won && s.dead, 'loss ' + mode);
      assert.ok(get('advance').hidden);
      get('mainMenu').onclick();
      assert.equal(screen.page, 'map');
      play(mode);
      s.items.forEach(removeBlob);
      pruneRemoved();
      if (s.vessels) {
        const {vessels}=await import('../src/core/vessels.js');
        for (const {x,y,target} of vessels) addBody(createBlob(x,y+40,target));
      } else if (target) {
        s.bestBlob = 2048;
      } else {
        addScore(goal(mode) - 4);
        danger();
      }
      finishSequence();
      assert.ok(s.won, 'win ' + mode);
      assert.equal(get('record').textContent, bestFor(mode).toLocaleString('ru-RU'));
      assert.equal(bestFor(0), 123);
      if (s.vessels) assert.ok(s.vessels.every(t=>t!==null));
      else if (!target) assert.equal(s.score, goal(mode));
      get('advance').onclick();
      if (mode === 27 || mode === 54) assert.equal(screen.page, 'map');
      else assert.equal(s.mode, mode + 1);
    }
    play(Mode.COLLECTOR);
    s.items.forEach(removeBlob);
    pruneRemoved();
    danger();
    addScore(goal(s.mode) - 10);
    sendPoints(s.engine.wild.drop, createBlob(140, 470, 16));
    finishSequence();
    assert.ok(s.won && s.score === goal(s.mode) + 10);
    const reloaded = await import('../src/core/storage.js?audit');
    assert.equal(reloaded.bestFor(0), 123);
    assert.equal(reloaded.bestFor(Mode.TARGET), 99999);
    assert.equal(reloaded.player.completed + reloaded.player.jungleCompleted, 54);
    assert.equal(actions, 50 + 48 + 46 - 17); // Levels 5, 7 and 9 through 54.
    console.log('Passed 48 win/loss pairs, six puzzle wins, pause, restart, transitions and ' + actions + ' booster uses');
    return;
  }
  // Home uses a real-time clock for each toy, independently of paused game time.
  const realClock = globalThis.performance;
  let ms = 0;
  globalThis.performance = { now: () => ms };
  function homeLabels() {
    printed = [];
    scenery();
    const labels = printed;
    printed = null;
    return labels;
  }
  pointer('down', 180, 267);
  pointer('move', 260, 315);
  assert.ok(homeLabels().includes('8'));
  pointer('cancel', 260, 315);
  time.now += 1;
  pointer('down', 34, 602);
  ms = 1000;
  pointer('down', 326, 614);
  ms = 4999;
  assert.ok(!homeLabels().includes('16'));
  ms = 5100;
  assert.ok(homeLabels().includes('16'));
  assert.ok(!homeLabels().includes('32'));
  ms = 6600;
  assert.ok(homeLabels().includes('32'));
  globalThis.performance = realClock;
  page('map');
  assert.equal(available(), 1);
  const board = get('c').parentElement;
  board.clientHeight = 740;
  const pullStyle = {};
  board.style.setProperty = (key, value) => { pullStyle[key] = value; };
  function pullChapter(id, dy, end = 'pointerup') {
    const target = get(id);
    target.closest = () => target;
    const event = { target, pointerId: 1, isPrimary: true, button: 0, clientX: 180, clientY: 20 };
    events.pointerdown(event);
    event.clientY += dy;
    events.pointermove(event);
    events[end](event);
  }
  pullChapter('chapterUp', 18);
  const shortPull = pullStyle['--stretch'];
  assert.ok(shortPull > 1 && shortPull < 1.19);
  assert.ok(!board.classList.upper);
  pullChapter('chapterUp', 100, 'pointercancel');
  assert.ok(pullStyle['--stretch'] > shortPull && pullStyle['--stretch'] <= 1.19);
  assert.ok(!board.classList.upper);
  pullChapter('chapterUp', 100);
  assert.ok(board.classList.upper);
  assert.ok(get('chapterUp').inert && !get('chapterDown').inert);
  events.keydown({ key:'ArrowUp' });
  assert.ok(board.classList.upper && !board.classList.skyMap);
  pullChapter('chapterDown', -100);
  assert.ok(!get('chapterUp').inert && get('chapterDown').inert);
  assert.ok(!board.classList.upper);
  get('chapterUp').onclick();
  assert.ok(get('jungle').classList.locked);
  get('chapterLock').onclick();
  get('chapterLock').onclick();
  assert.ok(get('chapterLock').animation.frames.length > 2);
  assert.ok(get('jungle').classList.locked);
  get('chapterDown').onclick();
  get('nodes').children[18].onclick();
  play(19);
  assert.equal(screen.selected, 1);
  assert.equal(screen.page, 'map');
  for (const level of [1, ...Array.from({ length: 27 }, (_, i) => i + 1)]) {
    play(level);
    if (s.vessels) s.vessels.fill(time.now);
    else s.score = goal(level);
    assert.equal(toolCount(), [5, 7, 9].filter(n => n <= level).length);
    const stock = total();
    finishSequence();
    assert.ok(s.won);
    finish('win');
    assert.equal(total(), stock + Number([5,7,9,15,17,19].includes(level)));
    assert.equal(storage.get('jelly.player.v3.jelly.campaign.v1'), String(level));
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
  const jungle = get('jungleNodes').children;
  const openJungle = () => jungle.filter((node) => !node.disabled).length;
  assert.equal(openJungle(), 1);
  play(29);
  assert.equal(screen.page, 'map');
  jungle[0].onclick();
  get('jungleStart').onclick();
  assert.equal(screen.page, '');
  assert.equal(s.mode, 28);
  render();
  s.score = goal(s.mode);
  finishSequence();
  assert.equal(storage.get('jelly.player.v3.jelly.jungle.1'), '1');
  assert.equal(storage.get('jelly.player.v3.jelly.jungle.completed'), '1');
  assert.equal(get('advance').textContent, 'Дальше');
  get('advance').onclick();
  assert.equal(s.mode, 29);
  page('map');
  assert.equal(openJungle(), 2);
  assert.equal(get('jungleStart').textContent, 'Уровень 2');
  jungle[1].onclick();
  get('jungleStart').onclick();
  const { WATER_Y, density } = await import('../src/physics/water.js');
  assert.equal(WATER_Y, (82 + 663) / 2);
  assert.ok(density(radiusFor(1)) > 0 && density(radiusFor(1)) < density(radiusFor(2)));
  const oldRandom = Math.random;
  for (const roll of [0.2, 0.8]) {
    Math.random = () => roll;
    reset();
    assert.deepEqual(s.items.map(j => j.v), [2, 4, 8, 16, 32]);
    assert.ok(s.items.every(j => j.y > WATER_Y));
    const guide = predict(s.current);
    assert.ok(guide.at(-1)[1] > WATER_Y && guide.at(-1)[1] < WATER_Y + 100);
    assert.equal(s.effects.length, 0);
    step(280);
    const [two, four, eight, sixteen, large] = s.items;
    assert.ok(two.y < four.y && four.y < WATER_Y);
    assert.ok(WATER_Y < eight.y && eight.y < sixteen.y && sixteen.y < WATER_Y + 40);
    assert.ok(large.y > 590);
    assert.equal(s.score, 0);
    render();
    pointer('down', two.x, 280);
    pointer('up', two.x, 280);
    step(65);
    assert.ok(s.score >= 4);
  }
  Math.random = oldRandom;
  reset();
  s.score = goal(s.mode);
  finishSequence();
  assert.equal(storage.get('jelly.player.v3.jelly.jungle.completed'), '2');
  get('advance').onclick();
  assert.equal(s.mode, 30);
  const anchors = s.items.map(j => j.x);
  assert.equal(anchors.length, 3);
  assert.ok(s.items.every(j => j.suspended && j.v === 2 && !j.hub.isStatic));
  step(40);
  render();
  assert.ok(s.items.some((j, i) => Math.abs(j.x - anchors[i]) > 1));
  const combine = (a, b) => {
    addBody(b);
    a.age = b.age = 10;
    touch({ bodyA: a.hub, bodyB: b.hub });
    doMerges();
    return s.items.at(-1);
  };
  let hanging = s.items[0];
  const speed = hanging.hub.velocity.x;
  hitPath = true;
  pointer('down', hanging.x - 4, hanging.y);
  pointer('up', hanging.x - 4, hanging.y);
  hitPath = false;
  assert.ok(hanging.hub.velocity.x > speed);
  assert.equal(s.shots, 0);
  const vine = hanging.suspended;
  for (const value of [2, 4, 8, 16]) {
    hanging = combine(hanging, createBlob(hanging.x, hanging.y, value));
    assert.equal(hanging.v, value * 2);
    if (value < 16) assert.equal(hanging.suspended, vine);
  }
  assert.ok(!hanging.suspended);
  wakePile();
  step(140);
  assert.ok(hanging.y > 580);
  assert.equal(s.items.filter(j => j.suspended).length, 2);
  const {activeGoal} = await import('../src/core/rules.js');
  const nextJungle = () => {
    s.score = activeGoal();
    finishSequence();
    assert.ok(s.won);
    get('advance').onclick();
  };
  nextJungle();
  assert.equal(s.mode, 31);
  assert.equal(s.engine.wedges.length, 2);
  nextJungle();
  assert.equal(s.mode, 32);
  s.score = 10000;
  step();
  assert.ok(!s.won);
  const toss = () => {
    pointer('down', 180, 280);
    pointer('up', 180, 280);
  };
  s.shots = 19;
  toss();
  step(45);
  toss();
  assert.equal(s.shots, 20);
  finishSequence();
  assert.ok(s.outOfMoves && s.dead);
  play(32);
  s.items.forEach(removeBlob);
  pruneRemoved();
  addBody(createBlob(180, 580, 1024));
  s.current = createBlob(180, 163, 1024);
  s.shots = 19;
  toss();
  step(250);
  assert.ok(s.won && s.bestBlob === 2048);
  get('advance').onclick();
  assert.equal(s.mode, 33);
  for (let i = 1; i <= 5; i++) {
    const a = createBlob(70, 315, 2);
    addBody(a);
    removeBlob(combine(a, createBlob(70, 315, 2)));
    pruneRemoved();
    assert.deepEqual(s.engine.stones.map(k => k.hits), i < 5 ? [i, 0, 0] : [0, 0]);
  }
  nextJungle();
  assert.equal(s.mode, 34);
  assert.equal(s.puzzle.kind,'grid');
  reset(); // Exercise physics for legacy saves.
  const tiers = s.engine.stones.slice();
  for (let i = 1; i <= 4; i++) {
    s.score = i * 2000 - 4;
    wakePile();
    const a = createBlob(180, 300, 2);
    addBody(a);
    removeBlob(combine(a, createBlob(180, 300, 2)));
    pruneRemoved();
    step(40);
    assert.deepEqual(s.engine.stones, tiers.slice(i));
    if (i < 4) assert.equal(tiers[i].y, tiers[0].y);
  }
  nextJungle();
  assert.equal(s.mode, 35);
  step(90);
  assert.deepEqual(s.items.map(j => j.v), [256, 256, 256]);
  addBody(createBlob(180, 300, 16));
  wakePile();
  step(100);
  assert.ok(s.engine.bridge.sag > 8);
  reset();
  const half = createBlob(180, 355, 128);
  addBody(half);
  combine(half, createBlob(180, 355, 128));
  step(10);
  assert.ok(!s.engine.bridge && !s.engine.world.bodies.some(b => b.vine));
  nextJungle();
  assert.equal(s.mode, 36);
  const { rainBlob } = await import('../src/physics/obstacles.js');
  s.shots = 4;
  toss();
  step(11);
  assert.ok(!s.items.some(j => j.rain));
  step();
  const drops = s.items.filter(j => j.rain);
  assert.equal(drops.length, 1);
  const beforeRain = s.score;
  const combined = combine(drops[0], rainBlob(150, 200, 2));
  assert.equal(combined.rain, 3);
  assert.equal(s.score, beforeRain);
  s.score = goal(s.mode);
  finishSequence();
  assert.equal(storage.get('jelly.player.v3.jelly.jungle.completed'), '9');
  get('advance').onclick();
  assert.equal(s.mode, 37);
  s.shots = 3;
  step();
  assert.equal(s.engine.wild.jet, 0);
  toss();
  step(12);
  assert.ok(s.engine.wild.jet && s.items.some(j => j.vy < -4));
  nextJungle();
  assert.equal(s.mode, 38);
  const { magnets, wildForce } = await import('../src/physics/wild.js');
  assert.equal(magnets.length, 3);
  for (const [x, target] of [[60, magnets[0]], [300, magnets[2]]]) {
    const probe = createBlob(x, 550, 2);
    addBody(probe, 0, 0, build(true).world);
    wildForce(probe, true);
    assert.equal(probe.caught, target);
    const wrong = createBlob(x, 550, 4);
    wildForce(wrong, true);
    assert.ok(!wrong.caught);
  }
  const attracted = createBlob(240, 400, 4);
  addBody(attracted);
  step(115);
  assert.ok(attracted.caught && Math.hypot(attracted.x - 180, attracted.y - 409) < 5);
  assert.ok(!combine(attracted, createBlob(180, 409, 4)).caught);
  nextJungle();
  assert.equal(s.mode, 39);
  empty();
  addBody(createBlob(180, 595, 256));
  step(20);
  assert.ok(s.engine.wild.latched && s.engine.wild.burst >= 7 && s.engine.wild.burst <= 20);
  step(180);
  assert.equal(s.engine.wild.burst, 0);
  nextJungle();
  assert.equal(s.mode, 40);
  assert.ok(s.items.some(j => j.lit) && s.items.some(j => !j.lit));
  nextJungle();
  assert.equal(s.mode, 41);
  assert.equal(s.puzzle.kind,'chain');
  reset(); // Exercise physics for legacy saves.
  const marked = s.engine.wild.mark;
  s.shots = 4;
  step(100);
  assert.ok(!marked.gone);
  s.shots = 5;
  step(80);
  assert.ok(marked.gone && s.items.some(j => j.rain));
  const saved = s.engine.wild.mark;
  s.shots += 5;
  step(5);
  combine(saved, createBlob(saved.x, saved.y, saved.v));
  step(80);
  assert.equal(s.items.filter(j => j.rain).length, 1);
  nextJungle();
  assert.equal(s.mode, 42);
  const initialX = s.items.map(j => j.x);
  s.score = 1000;
  const moved = () => s.items.filter((j, i) => Math.abs(j.x - initialX[i]) > 10).length;
  step(22);
  assert.equal(moved(), 2);
  assert.equal(s.engine.wild.swap.pair, 0);
  render();
  step(20);
  assert.equal(moved(), 2);
  assert.equal(s.engine.wild.swap.pair, 1);
  step(36);
  assert.equal(moved(), 4);
  assert.equal(s.engine.wild.swap, null);
  assert.equal(s.engine.wild.threshold, 2000);
  nextJungle();
  assert.equal(s.mode, 43);
  const slow = createBlob(93, 310, 8);
  addBody(slow);
  step(15);
  const rope = slow.rope;
  assert.ok(rope.angle > 0.01 && slow.x > 94);
  const pos = [rope.angle, rope.speed];
  predict({ ...s.current, x: 93 });
  assert.deepEqual([rope.angle, rope.speed], pos);
  render();
  step(30);
  assert.ok(rope.angle < 0);
  step(45);
  assert.ok(slow.rope && slow.y > 320 && slow.y < 420);
  nextJungle();
  assert.equal(s.mode, 44);
  const suction = createBlob(L + 63 + 71, 284, 2);
  assert.deepEqual(predict({ ...s.current, x: suction.x }).at(-1), [L + 63, 286]);
  addBody(suction);
  step(10);
  assert.ok(suction.gone && s.engine.wild.waiting.length === 1);
  s.shots = 5;
  step();
  assert.equal(s.engine.wild.waiting.length, 0);
  assert.ok(s.items.at(-1).vy < -5);
  nextJungle();
  assert.equal(s.mode, 45);
  const plant = s.engine.wild;
  assert.equal(plant.growth, 0);
  assert.equal(plant.tip.position.x, 180);
  assert.equal(plant.tip.position.y, FLOOR - 10);
  const jumper = createBlob(180, 533, 4);
  addBody(jumper, 0, 5);
  step(18);
  assert.ok(jumper.vy < 0 && plant.pulse > 0);
  s.score = goal(s.mode) * .05;
  step(5);
  assert.ok(plant.growth > 0 && plant.growth < 16.5);
  step(30);
  assert.equal(plant.growth, 16.5);
  s.score = goal(s.mode) / 2;
  step(300);
  assert.equal(plant.growth, 165);
  assert.equal(plant.tip.position.y, FLOOR - 175);
  assert.ok(plant.stem.bounds.max.y >= FLOOR);
  assert.equal(build(true).wild.tip.position.y, plant.tip.position.y);
  assert.ok(predict(s.current).at(-1)[1] < plant.tip.position.y);
  render();
  nextJungle();
  assert.equal(s.mode, 46);
  step(150);
  assert.ok(s.engine.world.bodies.filter(b => b.jungleWall && !b.friction).length >= 30);
  assert.ok(s.items.every(j => j.y < 660 && Math.abs(j.x - 180) < 120));
  s.score = goal(s.mode);
  finishSequence();
  assert.equal(storage.get('jelly.player.v3.jelly.jungle.completed'), '19');
  get('advance').onclick();
  assert.equal(s.mode, 47);
  const { quakePeriod, stormPeriod } = await import('../src/physics/hazards.js');
  step(quakePeriod - 1);
  assert.ok(!s.engine.wild.shake);
  step(4);
  assert.ok(s.engine.wild.shake && !s.resting && Math.abs(s.engine.gravity.x) > 1);
  assert.ok(s.items.some(j => j.vy < -1));
  render();
  step(60);
  assert.ok(!s.engine.wild.shake && !s.engine.gravity.x);
  nextJungle();
  assert.equal(s.mode, 48);
  assert.equal(s.puzzle.kind,'tower');
  reset(); // Exercise physics for legacy saves.
  step(stormPeriod - 60);
  assert.equal(s.engine.wild.bolt.length, 25);
  render();
  s.items.forEach(removeBlob);
  pruneRemoved();
  for (const [x, y, value] of [[180, 400, 16], [180, 570, 8], [48, 510, 64]]) {
    addBody(createBlob(x, y, value));
  }
  for (const p of s.engine.wild.bolt) p.x = 180;
  s.engine.wild.tick = stormPeriod - 1;
  step();
  render();
  assert.deepEqual(s.items.map(j => j.v), [64, 8, 8, 4, 4]);
  assert.equal(s.score, 0);
  assert.ok(!canMerge(s.items[1], s.items[2]));
  reset();
  assert.ok(!s.engine.wild.bolt);
  nextJungle();
  assert.equal(s.mode, 49);
  const beforeDry = s.items.map(j => j.v);
  predict(s.current);
  assert.deepEqual(s.items.map(j => j.v), beforeDry);
  toss();
  assert.deepEqual(s.items.map(j => j.v), [64, 256, 128, 256]);
  assert.equal(s.shots, 1);
  nextJungle();
  assert.equal(s.mode, 50);
  s.shots = 4;
  step(90);
  assert.ok(!s.engine.wild.visit);
  toss();
  for (let i = 0; i < 100 && !s.engine.wild.visit?.target; i++) step();
  assert.ok(s.engine.wild.visit && !s.current);
  const late = createBlob(180, 360, 512);
  addBody(late);
  wakePile();
  step(48);
  render();
  assert.equal(s.engine.wild.visit.loot.v, 512);
  assert.ok(late.gone && !s.items.includes(late));
  step(65);
  assert.ok(!s.engine.wild.visit && s.current);
  s.shots = 10;
  step();
  assert.ok(s.engine.wild.visit);
  reset();
  assert.ok(!s.engine.wild.visit && s.shots === 0);
  s.score = goal(s.mode);
  finishSequence();
  assert.equal(storage.get('jelly.player.v3.jelly.jungle.completed'), '23');
  get('advance').onclick();
  assert.equal(s.mode, 51);
  const [leftGear, rightGear] = s.engine.wild.gears;
  step(40);
  assert.ok(leftGear.angle > 0 && rightGear.angle < 0);
  step(85);
  assert.ok(s.resting);
  const rotation = leftGear.body.angle;
  predict(s.current);
  assert.equal(leftGear.body.angle, rotation);
  assert.ok(leftGear.body.bounds.max.x - leftGear.x > 49);
  pointer('down', leftGear.x + 51, leftGear.y);
  pointer('move', 231, 328);
  pointer('up', 231, 328);
  step(45);
  assert.ok(Math.abs(leftGear.body.position.x - 180) < 0.01);
  assert.equal(s.shots, 0);
  assert.ok(predict(s.current).at(-1)[1] < 328);
  pointer('down', rightGear.x, rightGear.y);
  pointer('up', W + 100, 800);
  step(60);
  assert.ok(rightGear.body.bounds.max.x < W - L && rightGear.body.bounds.max.y < 663);
  assert.equal(s.shots, 0);
  nextJungle();
  assert.equal(s.mode, 52);
  const droplet = s.engine.wild.drop;
  const dropRadius = droplet.body.circleRadius;
  const onFloor = d => Math.abs(d.body.position.y + d.body.circleRadius - FLOOR) < 0.01;
  assert.ok(onFloor(droplet) && droplet.total === 0);
  assert.ok(predict(s.current).at(-1)[1] > 540);
  toss();
  for (let i = 0; i < 100 && !droplet.flights.length; i++) step();
  assert.equal(droplet.flights[0].count, 64);
  assert.equal(s.score, 0);
  step(35);
  render();
  assert.ok(droplet.total > 0 && droplet.total < 64);
  assert.equal(s.score, droplet.total);
  assert.ok(onFloor(droplet));
  step(55);
  assert.equal(droplet.flights.length, 0);
  assert.ok(onFloor(droplet) && onFloor(build(true).wild.drop));
  assert.equal(s.score, 64);
  assert.equal(droplet.total, 64);
  assert.ok(droplet.body.circleRadius > dropRadius);
  assert.equal(s.items.length, 5);
  render();
  reset();
  assert.equal(s.engine.wild.drop.total, 0);
  s.score = goal(s.mode) - 1;
  toss();
  finishSequence();
  assert.ok(s.won);
  assert.equal(s.engine.wild.drop.total, 64);
  assert.equal(s.score, goal(s.mode) + 63 + s.ultra.points);
  get('advance').onclick();
  assert.equal(s.mode, 53);
  const gold = s.items[0];
  assert.equal(s.current.v, 2);
  for (let i = 0; i < 50; i++) {
    assert.ok([2, 4, 8, 16, 32].includes(s.nextValue));
    spawn();
  }
  assert.ok(predict(s.current).at(-1)[1] < gold.y - gold.r);
  assert.ok(gold.gold && gold.hub.isStatic && gold.v === 512);
  const drifting = createBlob(42, 640, 16);
  addBody(drifting);
  s.score = 10000;
  s.shots = 21;
  step(80);
  assert.ok(!s.dead && !s.finishing && drifting.x > 54);
  assert.equal(gold.x, 180);
  assert.equal(s.bestBlob, 512);
  pointer('down', 98, 108);
  pointer('up', 98, 108);
  assert.equal(input.tool, 1);
  pointer('down', gold.x, gold.y);
  pointer('up', gold.x, gold.y);
  assert.ok(s.items.includes(gold));
  const free = combine(gold, createBlob(180, 500, 512));
  assert.ok(!free.hub.isStatic && free.v === 1024 && !s.items.includes(gold));
  combine(free, createBlob(180, 420, 1024));
  step(180);
  assert.ok(s.won && s.bestBlob === 2048);
  get('advance').onclick();
  assert.equal(s.mode, 54);
  const cursed = () => s.items.filter(j => j.cursed);
  assert.equal(cursed().length, 1);
  const original = cursed()[0];
  s.shots = 4;
  step(70);
  assert.ok(original.cursed);
  assert.ok(!canMerge(original, { ...original, cursed: false }));
  toss();
  step();
  const second = cursed();
  assert.equal(second.length, 2);
  assert.ok(!original.cursed && canMerge(original, { ...original }));
  step(5);
  assert.deepEqual(cursed(), second);
  render();
  s.shots = 10;
  step();
  assert.ok(second.every(j => !j.cursed));
  assert.equal(cursed().length, 4);
  reset();
  assert.equal(cursed().length, 1);
  s.score = goal(s.mode);
  finishSequence();
  assert.equal(storage.get('jelly.player.v3.jelly.jungle.completed'), '27');
  assert.equal(get('advance').textContent, 'К карте');
  get('advance').onclick();
  assert.equal(screen.page, 'map');
  assert.equal(openJungle(), 27);
  assert.equal(get('jungleStart').textContent, 'Уровень 27');
  play(73);
  assert.equal(screen.page, 'map');
  const reloaded = await import('../src/core/storage.js?jungle');
  assert.equal(reloaded.player.jungleCompleted, 27);
  storage.delete('jelly.player.v3.jelly.jungle.completed');
  storage.delete('jelly.player.v3.jelly.jungle.completed.backup');
  const legacy = await import('../src/core/storage.js?legacy');
  assert.equal(legacy.player.jungleCompleted, 1);
  storage.set('jelly.player.v3.jelly.jungle.completed', '27');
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
  assert.equal(total(), before);
  show(false);
  step(100);
  assert.equal(s.items.length, 5);
  get('resume').onclick();
  const pops = [];
  for (let i = 0; i < 420 && s.sweep; i++) {
    const count = s.items.length;
    step();
    if (count === s.items.length) {
      if (s.sweep?.index && s.sweep.ticks === 6) {
        printed = [];
        render();
        assert.ok(printed.includes('+' + s.sweep.award));
        assert.ok(printed.includes('За серию  +' + s.sweep.points));
        printed = null;
      }
      continue;
    }
    assert.equal(count - s.items.length, 1);
    pops.push([i, s.score, s.sweep.award]);
    printed = [];
    render();
    assert.ok(printed.includes('БОНУС'));
    assert.ok(printed.includes('×' + String(1 + s.sweep.index / 2).replace('.', ',')));
    assert.ok(printed.includes('+0'));
    assert.ok(printed.includes('За серию  +' + (s.sweep.points - s.sweep.award)));
    printed = null;
    show(false);
    step(100);
    assert.equal(s.score, pops.at(-1)[1]);
    get('resume').onclick();
  }
  assert.equal(s.sweep, null);
  const first = pops[0][0];
  assert.deepEqual(pops, [[first, 10003, 3], [first + 46, 10011, 8], [first + 83, 10021, 10]]);
  assert.equal(s.score, 10021);
  assert.deepEqual(
    s.items.map((j) => j.v),
    [8, 16],
  );
  s.score = 30000;
  step(420);
  assert.equal(s.nextClear, 50000);
  assert.equal(total(), before);
  assert.deepEqual(s.items.map(j => j.v), [8, 16]);
  s.score = 50020;
  step();
  assert.equal(s.sweep, null);
  s.score = 50021;
  step(420);
  assert.equal(s.nextClear, 90000);
  assert.equal(total(), before);
  assert.deepEqual(
    s.items.map((j) => j.v),
    [16],
  );
  assert.equal(s.score, 50033);
  // Cross the threshold with a merge, then let its new 4 meet another 4.
  reset();
  s.items.forEach(removeBlob);
  pruneRemoved();
  s.mixedShapes = false;
  const placeBlob = (x, y, v) => {
    const body = createBlob(x, y, v);
    addBody(body);
    body.age = 20;
    return body;
  };
  placeBlob(180, 635, 4);
  placeBlob(180, 340, 2);
  placeBlob(180, 305, 2);
  placeBlob(65, 640, 2);
  s.score = 9996;
  s.danger = 149;
  step();
  assert.equal(s.score, 10000);
  assert.equal(s.sweep.queue, null);
  assert.equal(s.danger, 0);
  step(10);
  assert.equal(s.items.length, 3);
  assert.equal(s.sweep.index, 0);
  step(360);
  assert.deepEqual(s.items.map((j) => j.v), [8]);
  assert.equal(s.score, 10000 + 8 * 2 + 2 * 1.5);
  assert.equal(s.sweep, null);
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
  for (let mode = 1; mode <= 54; mode++) {
    play(mode);
    if (s.puzzle) {
      assert.equal(s.current,null);
      render();
      continue;
    }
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
  // Legacy saves of level 7 keep rotating while the pile sleeps. Predicting a shot should
  // never create a second Matter world or change the real one.
  s.mode = 7; reset();
  step(150);
  assert.ok(s.resting);
  const rotor = s.engine.rotor[0];
  const angle = rotor.angle;
  const timestamp = s.engine.timing.timestamp;
  step(60);
  assert.ok(Math.abs(rotor.angle - angle - 0.36) < 1e-10);
  assert.equal(s.engine.timing.timestamp, timestamp);
  const { Engine } = globalThis.Matter;
  const update = Engine.update;
  let guide;
  try {
    Engine.update = () => assert.fail('Unexpected simulation in cross preview');
    guide = predict(s.current);
  } finally {
    Engine.update = update;
  }
  assert.ok(guide.length > 10 && guide.at(-1)[1] < 420);
  pointer('down', 180, 240);
  pointer('up', 180, 240);
  assert.ok(!s.resting);
  const flying = s.items.at(-1);
  step(10);
  // Each sample follows a complete physics tick (two substeps).
  const { stepWorld } = await import('../src/physics/world.js');
  const { sync } = await import('../src/physics/blobs.js');
  stepWorld(s.engine, s.elapsed);
  stepWorld(s.engine, s.elapsed);
  sync(flying);
  assert.ok(Math.hypot(flying.x - guide[10][0], flying.y - guide[10][1]) < 0.01);
  step(100);
  assert.ok(s.items.every((j) => Number.isFinite(j.x + j.y)));

  // A motionless blob in the swept area must wake before the blade arrives.
  s.mode = 7; reset();
  empty();
  const waiting = createBlob(255, 495, 2);
  addBody(waiting);
  s.resting = true;
  step(20);
  assert.ok(s.resting);
  step(60);
  assert.ok(!s.resting && s.engine.timing.timestamp > 0);

  page('map');
  get('nodes').children[8].onclick();
  assert.equal(get('goal').textContent, '19 500');
  get('start').onclick();
  assert.equal(s.mode, 9);
  assert.equal(s.current.v, 1);
  s.score = 1858;
  pointer('down', 0, 230);
  pointer('move', 0, 310);
  const power = input.power;
  const a1 = createBlob(120, 600, 1), b1 = createBlob(140, 600, 1);
  for (const j of [a1, b1]) {
    addBody(j);
    j.age = 10;
  }
  step();
  assert.equal(s.score, 2000);
  assert.ok(input.aim && input.power === power && power > 0);
  assert.ok(s.current.x >= launchBound(s.current));
  assert.deepEqual([s.current.v, s.preview.v, s.nextValue], [2, 2, 2]);
  pointer('up', 0, 310);
  const dropped = s.items.at(-1);
  assert.equal(dropped.v, 2);
  s.score = 4000;
  step();
  assert.equal(s.current, null);
  assert.equal(s.preview.v, 4);
  step(33);
  assert.equal(s.current.v, 4);
  assert.equal(dropped.v, 2);
  reset();
  for (const [score, value] of [[2000, 2], [3999, 2], [4000, 4], [7999, 4],
      [8000, 8], [10000, 8], [goal(9) - 1, 8]]) {
    s.score = score;
    step();
    assert.ok(!s.dead && !s.finishing);
    assert.deepEqual([s.current.v, s.nextValue, s.preview.v], [value, value, value]);
    for (let i = 0; i < 8; i++) {
      spawn();
      assert.equal(s.current.v, value);
      assert.equal(s.preview.v, value);
    }
  }
  s.score = goal(9);
  finishSequence();
  assert.ok(s.won);
  get('rb').onclick();
  assert.equal(s.score, 0);
  assert.equal(s.current.v, 1);
  assert.ok([1, 2].includes(s.preview.v));
  // Free flight must match a real throw on ordinary, lunar, heavy and
  // hidden-value levels, with no second simulation or change to the pile.
  for (const mode of [0, 1, 12, 13, 16, 22, 25, 28]) {
    play(mode);
    const pj = s.current;
    let points;
    try {
      Engine.update = () => assert.fail('Unexpected simulation on a clear path');
      points = predict(pj);
    } finally {
      Engine.update = update;
    }
    const sim = build(true);
    const blob = launch(sim.world, pj);
    assert.ok(points.length > 10);
    for (let i = 0; i < (points.length - 2) * 2; i++) {
      stepWorld(sim, (i + 1) / 120);
      if (i % 2 === 0) continue;
      sync(blob);
      const [x, y] = points[(i - 1) / 2];
      assert.ok(Math.hypot(blob.x - x, blob.y - y) < 0.01, 'free flight ' + mode);
    }
  }

  // A new drag replaces the unfinished prediction. Compare both complete
  // lines to the synchronous solver, including wall bounces and wind.
  for (const mode of [6, 12, 16, 17, 23, 24]) {
    play(mode);
    input.power = 1;
    input.dx = 0.96;
    input.dy = 0.28;
    updateGuide();
    const previous = s.guide;
    assert.ok(previous.length);
    if (mode === 12) assert.ok(s.forecast);
    input.dx = -0.96;
    s.dirty = true;
    updateGuide();
    assert.notEqual(s.guide, previous);
    assert.ok(s.guide[0][0] < s.current.x);
    // The time budget may yield every 8 substeps, up to 950 on the Moon.
    for (let i = 0; i < 120 && (s.forecast || s.twinForecast); i++) updateGuide();
    assert.equal(s.forecast, null);
    assert.equal(s.twinForecast, null);
    assert.deepEqual(s.guide, predict(s.current));
    if (s.twin) assert.deepEqual(s.secondGuide, predict(s.twin));
    reset();
    assert.equal(s.forecast, null);
    assert.equal(s.guide.length, 0);
  }
  play(12);
  input.power = 1;
  input.dx = 1;
  input.dy = 0;
  updateGuide();
  assert.ok(s.forecast);
  reset();
  assert.equal(s.forecast, null);
  updateGuide();
  assert.equal(s.guide[0][0], 180);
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
  play(10);
  empty();
  const focus = placeBlob(55, 550, 8);
  const other = placeBlob(305, 580, 8);
  const different = placeBlob(280, 540, 4);
  const magnetsBefore = player.stock[2];
  tool(2, 280, 540, 280, 540);
  assert.equal(player.stock[2], magnetsBefore);
  tool(2, 55, 550, 55, 550);
  assert.equal(player.stock[2], magnetsBefore - 1);
  step(24);
  render();
  assert.ok(Math.abs(focus.x - 180) < 1 && Math.abs(focus.y - 380) < 1);
  step(28);
  assert.ok(focus.gone && other.gone && !different.gone);
  assert.equal(s.score, 16);
  assert.equal(s.magnet, null);
  play(1);
  empty();
  for (const [i,v] of [2, 16, 8, 4].entries()) placeBlob(45 + i * 85, 460, v);
  s.score = 10000;
  step(16);
  assert.deepEqual(s.ultra.queue.map(j => j.v), [16,8,4,2]);
  assert.equal(s.ultra.hearts.length, 1);
  render();
  finishSequence();
  assert.equal(s.score, 10030);
  assert.equal(s.items.length, 0);
  const { countUp } = await import('../src/render/sparkles.js');
  assert.equal(countUp(128, 0), 0);
  assert.ok(countUp(128, 0.1) > 0 && countUp(128, 0.1) < 128);
  assert.equal(countUp(128, 0.4), 128);
  rewards.reset();
  rewards.merge(150, 500, 35, 32, 1);
  rewards.merge(164, 490, 44, 64, 2);
  time.now += 0.4;
  printed = [];
  rewards.overlay();
  assert.deepEqual(printed.filter(t => String(t).startsWith('+')), ['+128']);
  printed = null;
  // Observe the actual fallback text origin before, during and after a
  // second reward. Its position must not depend on other labels expiring.
  const { withContext } = await import('../src/render/drawing.js');
  function labelOrigin(label, render = () => rewards.overlay()) {
    let last, anchor;
    const stack = [];
    const probe = new Proxy(drawing, {
      get(target, key) {
        if (key === 'save') return () => stack.push(last);
        if (key === 'restore') return () => { last = stack.pop(); };
        if (key === 'translate') return (x,y) => { last = [x,y]; };
        if (key === 'fillText') return text => { if (text === label) anchor = last; };
        return target[key];
      },
    });
    withContext(probe, render);
    return anchor;
  }
  const precisionOrigin = () => labelOrigin('ТОЧНО! +50%');
  for (const [rank,label] of ['GREAT!', 'PERFECT!', 'AWESOME!', 'LEGENDARY!'].entries()) {
    rewards.reset();
    for (let i=0;i<3;i++) rewards.celebrate(L,615,32,rank);
    time.now += .4;
    assert.deepEqual(labelOrigin(label), [W/2,H/2]);
  }
  assert.deepEqual(labelOrigin('БОНУС', () => rewards.bonus({
    index:2, award:60, lastPop:time.now-.4,
  })), [W/2,H/2]);
  assert.deepEqual(labelOrigin('УЛЬТРАБОНУС', () => drawUltra({
    start:time.now-.4, queue:[{}], index:0, hearts:[],
  })), [W/2,H/2]);
  for (const [x,y] of [[L,620],[W-L,205],[180,470]]) {
    rewards.reset();
    rewards.merge(x,y,38,32,1,48,true);
    const origin = precisionOrigin();
    assert.ok(origin[0]-84 >= L && origin[0]+84 <= W-L);
    assert.ok(origin[1] >= 230 && origin[1]+62 <= 663);
    for (const n of [2,3,4]) rewards.merge(180,410,40,64,n);
    for (const interval of [.12,.42,.36]) {
      time.now += interval;
      rewards.advance(false);
      assert.deepEqual(precisionOrigin(),origin);
    }
    time.now += .1;
    rewards.advance(false);
    assert.equal(precisionOrigin(),undefined);
  }
  // Every third, then fourth qualifying merge gets its own queued badge.
  rewards.reset();
  for (const chain of [2, 3, 4, 5, 6, 7, 12]) {
    rewards.merge(180, 400, 30, 16, chain);
    rewards.advance(false);
    assert.equal(rewards.active(), chain >= 4);
  }
  for (const chain of [4, 12]) {
    // Each queued banner owns a separate timeline and score, even if a
    // different merge replaced the standalone popup while it was waiting.
    time.now += .64;
    printed = [];
    rewards.overlay();
    assert.deepEqual(printed.filter(t => String(t).startsWith('×')), ['×' + chain]);
    assert.ok(printed.includes('+' + 16 * chain));
    printed = null;
    time.now += .61;
    rewards.advance(false);
  }
  assert.ok(!rewards.active());
  // Rendering cannot award a gift. A regular bonus cancels WOW in the same tick.
  for (const regular of [true, false]) {
    rewards.reset();
    const gifts = [];
    for (let i = 0; i < 2; i++) rewards.merge(180, 400, 30, 16, 3, 48, false, () => gifts.push('wow'));
    rewards.overlay();
    assert.deepEqual(gifts, []);
    if (regular) rewards.merge(180, 400, 30, 16, 4, 64, false, () => gifts.push('regular'));
    rewards.advance(false);
    rewards.advance(false);
    assert.deepEqual(gifts, [regular ? 'regular' : 'wow']);
    time.now += 1.3;
    rewards.advance(false);
    assert.ok(!rewards.active());
  }
  rewards.reset();
  const { trackFall } = await import('../src/render/sparkles.js');
  const falling = { x: 180, y: 380, v: 4, vy: 5 };
  trackFall(falling);
  assert.ok(!falling.trail);
  falling.v = 8;
  trackFall(falling);
  assert.equal(falling.trail[1], 380);
  play(1);
  empty();
  for (const [value, expected] of [[4, 4], [8, 20], [64, 212], [8, 220]]) {
    if (expected === 220) time.now += 1.7;
    const a = placeBlob(100, 450, value / 2), b = placeBlob(150, 450, value / 2);
    touch({ bodyA: a.hub, bodyB: b.hub });
    doMerges();
    assert.equal(s.score, expected);
    assert.equal(s.items.at(-1).v, value);
  }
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
    assert.ok(!rewards.active()); // One eligible merge is below the banner threshold.
    assert.equal(s.engine.world.constraints.length, s.items[0].cons.length);
    s.score = 10000;
    step();
    assert.ok(s.finishing && !s.dead);
    finishSequence();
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
  finishSequence();
  assert.equal(s.dead, true);
  assert.equal(s.won, false);
  assert.equal(get('over').dataset.state, 'loss');
  get('rb').onclick();
  assert.equal(s.dead, false);
  assert.equal(s.danger, 0);
  play(1);
  s.score = goal(1) - 1;
  step();
  assert.ok(!s.won && !s.finishing);
  play(18);
  s.score = 10000;
  step();
  assert.equal(s.won, false);
  s.score = goal(18);
  finishSequence();
  assert.equal(s.won, true);
  play(0);
  step(120);
  const target = s.items.at(-1);
  const origin = [target.x, target.y, s.current.x];
  hitPath = true;
  pointer('down', target.x, target.y);
  pointer('up', target.x + 2, target.y + 1);
  assert.ok(target.poke);
  render();
  assert.deepEqual([target.x, target.y, s.current.x], origin);
  assert.equal(s.shots, 0);
  assert.equal(input.drag, null);
  pointer('down', target.x, target.y);
  pointer('move', target.x - 25, target.y + 20);
  assert.ok(input.aim && input.power > 0);
  pointer('up', target.x - 25, target.y + 20);
  assert.equal(s.shots, 1);
  pointer('down', target.x, target.y);
  pointer('up', target.x, target.y);
  assert.equal(s.shots, 1);
  hitPath = false;
  step(60);
  pointer('down', 150, 360);
  pointer('up', 150, 360);
  assert.equal(s.shots, 2);
  // A settled pile should paint its numbers once. Touch and resize must
  // invalidate the bitmap, and batch removal must clear the Matter cache.
  play(1);
  empty();
  const { smoothSkin, poke } = await import('../src/render/blobs.js');
  const { Composite } = globalThis.Matter;
  for (let i = 0; i < 10; i++) smoothSkin(placeBlob(30 + i * 32, 500, 128));
  s.resting = true;
  for (let i = 0; i < 25; i++) render();
  printed = [];
  render();
  assert.ok(!printed.includes('128'));
  canvas.width += 1;
  render();
  assert.ok(printed.includes('128'));
  canvas.width -= 1;
  render();
  printed = [];
  poke(s.items[0], 30, 500);
  render();
  assert.ok(printed.includes('128'));
  printed = null;
  const world = s.engine.world;
  Composite.allBodies(world);
  Composite.allConstraints(world);
  s.items.slice(1).forEach(removeBlob);
  pruneRemoved();
  assert.equal(Composite.allBodies(world).length, s.items[0].parts.length + 4);
  assert.deepEqual(Composite.allConstraints(world), s.items[0].cons);
  // An endless sweep can freeze a pile before the normal sleep threshold.
  // Cache it between pops and repaint exactly the remaining set on removal.
  play(0);
  empty();
  for (let i = 0; i < 10; i++) placeBlob(30 + i * 32, 500, 128);
  s.sweep = { queue: [...s.items], index: 0 };
  for (let i = 0; i < 25; i++) render();
  printed = [];
  render();
  assert.ok(!printed.includes('128'));
  removeBlob(s.items[0]);
  pruneRemoved();
  render();
  assert.equal(printed.filter((n) => n === '128').length, 18);
  printed = null;
  reset();

  // Verify optimized projections against Matter, including the 10-sided
  // minimum, larger beads, different radii and separated polygons.
  const { Bodies, Collision } = globalThis.Matter;
  for (const r of [2.4, 5, 9.2, 11, 13, 15, 17, 19, 21, 23, 26, 42]) {
    const a = Bodies.circle(80, 320, r, { jellyParticle: true });
    for (let i = 0; i < 16; i++) {
      const t = i * Math.PI / 8, d = (i % 3 + 0.5) * r;
      const b = Bodies.circle(80 + Math.cos(t) * d, 320 + Math.sin(t) * d, r + 0.2,
        { jellyParticle: true });
      const fast = {}, reference = {};
      Collision._overlapAxes(fast, a.vertices, b.vertices, a.axes);
      b.jellyParticle = false;
      Collision._overlapAxes(reference, a.vertices, b.vertices, a.axes);
      assert.equal(fast.axis, reference.axis);
      assert.equal(fast.overlap, reference.overlap);
    }
  }
  const previous = localStorage.getItem;
  localStorage.getItem = (key) =>
    ({ 'jelly.player.v3.jtools': '{}', jbest: '"Infinity"', 'jelly.player.v3.jelly.campaign.v1': '65535' })[key];
  const fallback = await import('../src/core/storage.js?invalid');
  assert.equal(fallback.bestFor(0), 0);
  assert.deepEqual(fallback.player.stock, [3, 3, 3]);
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

