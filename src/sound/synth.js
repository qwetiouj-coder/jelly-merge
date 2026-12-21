import { inJungle } from '../core/rules.js';
import { session } from '../core/state.js';

/* JellyAudio: звуки и музыка для игры про желейные шарики в воде.
   Всё синтезируется в Web Audio, внешние файлы не нужны.
   API: init(context) (вызвать по тапу), fanStart/fanStop/fanSpeed(0..1), cut(), hammer(), ice(), trampoline(pitch=1), stick(),
        stretchStart()/stretchSet(0..1)/stretchRelease() (резинка: тянем и отпускаем),
        musicStart/musicStop, setVolume('sfx'|'music'|'master', 0..1) */
const JellyAudio = (() => {
  let C,
    master,
    sfx,
    mus,
    padBus,
    pluckBus,
    white,
    brown,
    fan = null,
    timer = null,
    nextT = 0,
    step = 0;
  const BEAT = 0.9;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const CHORDS = [
    [48, 55, 59, 64],
    [45, 52, 55, 60],
    [41, 48, 52, 57],
    [43, 50, 55, 64],
  ]; // Cmaj7, Am7, Fmaj7, G6
  const POOL = [67, 69, 72, 74, 76, 79, 81, 84];
  let mi = 3;

  function init(context) {
    if (C) {
      if (C.state === 'suspended') C.resume().catch(() => {});
      return;
    }
    C = context;
    const comp = C.createDynamicsCompressor();
    master = C.createGain();
    master.gain.value = 0.8;
    master.connect(comp);
    comp.connect(C.destination);
    sfx = C.createGain();
    sfx.gain.value = 0.9;
    sfx.connect(master);
    mus = C.createGain();
    mus.gain.value = 0;
    mus.connect(master);

    const n = C.sampleRate * 2;
    white = C.createBuffer(1, n, C.sampleRate);
    brown = C.createBuffer(1, n, C.sampleRate);
    const w = white.getChannelData(0),
      b = brown.getChannelData(0);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 2 - 1;
      w[i] = x;
      l = (l + 0.02 * x) / 1.02;
      b[i] = l * 3.5;
    }

    // «подводная» реверберация и мягкое эхо для музыки
    const len = C.sampleRate * 3,
      ir = C.createBuffer(2, len, C.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    }
    const rev = C.createConvolver();
    rev.buffer = ir;
    const rg = C.createGain();
    rg.gain.value = 0.55;
    rev.connect(rg);
    rg.connect(mus);
    const dly = C.createDelay(1);
    dly.delayTime.value = BEAT * 0.75;
    const fb = C.createGain();
    fb.gain.value = 0.38;
    const dlp = C.createBiquadFilter();
    dlp.type = 'lowpass';
    dlp.frequency.value = 1800;
    dly.connect(dlp);
    dlp.connect(fb);
    fb.connect(dly);
    dlp.connect(rev);
    dlp.connect(mus);
    padBus = C.createGain();
    padBus.connect(mus);
    padBus.connect(rev);
    pluckBus = C.createGain();
    pluckBus.connect(mus);
    pluckBus.connect(rev);
    pluckBus.connect(dly);
  }

  function tone({ t, f, f2, type = 'sine', dur = 1, a = 0.01, vol = 0.2, dest }) {
    const o = C.createOscillator(),
      g = C.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(t, dur, type, f1, f2, q, vol) {
    const s = C.createBufferSource(),
      f = C.createBiquadFilter(),
      g = C.createGain();
    s.buffer = white;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f1, t);
    f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(sfx);
    s.start(t, rnd(0, 0.5));
    s.stop(t + dur + 0.05);
  }

  function bubbles(t, count, vol) {
    for (let i = 0; i < count; i++) {
      const f = rnd(350, 700);
      tone({ t: t + i * rnd(0.05, 0.1), f, f2: f * 1.9, dur: 0.09, a: 0.004, vol });
    }
  }

  // Разрезание желе: свист лезвия, влажный чавк, пузырьки
  function cut() {
    init();
    const t = C.currentTime;
    noise(t, 0.14, 'bandpass', 3200, 900, 1.2, 0.3);
    noise(t + 0.05, 0.22, 'lowpass', 1200, 400, 0.7, 0.14);
    tone({ t, f: 420, f2: 150, dur: 0.28, a: 0.005, vol: 0.28 });
    bubbles(t + 0.07, 3, 0.11);
  }

  // Удар молотом: глухой «бум», жёсткий щелчок, дрожание желе
  function hammer() {
    init();
    const t = C.currentTime;
    tone({ t, f: 150, f2: 42, dur: 0.3, a: 0.003, vol: 0.7 });
    noise(t, 0.07, 'lowpass', 2500, 300, 0.8, 0.45);
    const o = C.createOscillator(),
      g = C.createGain(),
      lfo = C.createOscillator(),
      lg = C.createGain();
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(170, t + 0.8);
    lfo.frequency.setValueAtTime(16, t);
    lfo.frequency.exponentialRampToValueAtTime(6, t + 0.8);
    lg.gain.setValueAtTime(40, t);
    lg.gain.exponentialRampToValueAtTime(2, t + 0.8);
    lfo.connect(lg);
    lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g);
    g.connect(sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.95);
    lfo.stop(t + 0.95);
    bubbles(t + 0.1, 5, 0.09);
  }

  // Вентилятор: мягкий воздушный шум с ритмом лопастей и тихим гулом мотора
  function fanStart() {
    init();
    if (fan) return;
    const t = C.currentTime;
    const out = C.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.5, t + 1.5);
    out.connect(sfx);
    const amp = C.createGain();
    amp.gain.value = 0.7;
    amp.connect(out);
    const s1 = C.createBufferSource();
    s1.buffer = brown;
    s1.loop = true;
    const lp = C.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    s1.connect(lp);
    lp.connect(amp);
    const s2 = C.createBufferSource();
    s2.buffer = white;
    s2.loop = true;
    const bp = C.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    bp.Q.value = 0.4;
    const airG = C.createGain();
    airG.gain.value = 0.05;
    s2.connect(bp);
    bp.connect(airG);
    airG.connect(amp);
    const hum = C.createOscillator();
    hum.type = 'triangle';
    hum.frequency.value = 95;
    const hg = C.createGain();
    hg.gain.value = 0.03;
    hum.connect(hg);
    hg.connect(out);
    const lfo = C.createOscillator();
    lfo.frequency.value = 5;
    const lg = C.createGain();
    lg.gain.value = 0.14;
    lfo.connect(lg);
    lg.connect(amp.gain);
    [s1, s2, hum, lfo].forEach((x) => x.start(t));
    fan = { out, lp, lfo, nodes: [s1, s2, hum, lfo] };
  }
  function fanSpeed(x) {
    if (!fan) return;
    const t = C.currentTime;
    fan.lfo.frequency.setTargetAtTime(2 + x * 9, t, 0.2);
    fan.lp.frequency.setTargetAtTime(400 + x * 700, t, 0.2);
    fan.out.gain.setTargetAtTime(0.3 + x * 0.35, t, 0.2);
  }
  function fanStop() {
    if (!fan) return;
    const f = fan,
      t = C.currentTime;
    fan = null;
    f.out.gain.cancelScheduledValues(t);
    f.out.gain.setTargetAtTime(0, t, 0.3);
    setTimeout(
      () =>
        f.nodes.forEach((x) => {
          try {
            x.stop();
          } catch (e) {}
        }),
      1800,
    );
  }

  // Музыка: тёплые пэды, мягкие «колокольчики» пентатоники, эхо и пузырьки
  function pad(t, notes, dur) {
    const lp = C.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 750;
    const g = C.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.1, t + 2.5);
    g.gain.setValueAtTime(0.1, t + dur - 2.5);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    lp.connect(g);
    g.connect(padBus);
    notes.forEach((n) =>
      [-6, 6].forEach((d) => {
        const o = C.createOscillator();
        o.type = 'triangle';
        o.frequency.value = N(n);
        o.detune.value = d;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.1);
      }),
    );
  }
  function pluck(t, note) {
    tone({ t, f: N(note), dur: 2.4, a: 0.012, vol: 0.13, dest: pluckBus });
    tone({ t, f: N(note) * 2, type: 'triangle', dur: 0.7, a: 0.01, vol: 0.04, dest: pluckBus });
  }
  // Two eight-bar marimba phrases. Schedule in short blocks to keep pause responsive.
  const themes = [
    [
      72, 0, 76, 79, 0, 76, 74, 0, 69, 72, 0, 76, 0, 0, 72, 74, 69, 0, 72, 0, 77, 76, 72, 0, 67, 71, 0,
      74, 0, 79, 0, 74,
    ],
    [
      76, 79, 0, 81, 0, 84, 81, 0, 72, 0, 76, 0, 79, 81, 0, 76, 69, 72, 0, 74, 76, 0, 72, 0, 67, 0, 74,
      76, 0, 71, 0, 0,
    ],
  ];
  function groove() {
    const jungle = inJungle(),
      dt = jungle ? 0.284 : 0.326;
    while (nextT < C.currentTime + 0.45) {
      const i = step % 32,
        bar = i >> 3,
        b = i % 8,
        t = nextT;
      const root = [48, 45, 41, 43][bar] + (jungle ? 2 : 0);
      if (b === 0 || b === 5) tone({ t, f: N(root + (b ? 7 : 0)), dur: 0.68, vol: 0.21, dest: mus });
      if (b === 2 || b === 6) tone({ t, f: 340, f2: 125, dur: 0.095, vol: 0.065, dest: mus });
      const note = themes[((step >> 5) + (jungle ? 1 : 0)) % 2][i];
      if (note) {
        const f = N(note + (jungle ? 2 : 0)),
          at = t + (b % 2 ? 0.025 : 0);
        tone({ t: at, f, dur: 0.53, a: 0.005, vol: 0.145, dest: padBus });
        tone({ t: at, f: f * 3.01, dur: 0.11, a: 0.003, vol: 0.037, dest: mus });
      }
      step++;
      nextT += dt;
    }
  }
  function chime(value, combo) {
    if (!C) return;
    const t = C.currentTime,
      f = N(60 + [0, 2, 4, 7, 9][Math.log2(value) % 5]);
    tone({ t, f: f * 0.6, f2: f, dur: 0.11, vol: 0.16 });
    tone({ t: t + 0.045, f: f * 1.5, dur: 0.31, vol: 0.11 });
    if (combo > 1) tone({ t: t + 0.12, f: f * 2, dur: 0.42, vol: 0.085 });
  }
  function drop(power) {
    if (C) tone({ t: C.currentTime, f: 510 + 240 * power, f2: 132, dur: 0.155, vol: 0.105 });
  }
  function schedule() {
    if (session.mode) return groove();
    while (nextT < C.currentTime + 1.5) {
      const b = step % 8;
      if (b === 0) pad(nextT, CHORDS[((step / 8) | 0) % 4], 8 * BEAT + 1.5);
      if (Math.random() < 0.5) {
        mi = Math.max(0, Math.min(POOL.length - 1, mi + Math.round(rnd(-2, 2))));
        pluck(nextT + rnd(0, 0.08), POOL[mi]);
      }
      if (Math.random() < 0.2) {
        const f = rnd(500, 900);
        tone({ t: nextT + rnd(0, BEAT), f, f2: f * 1.8, dur: 0.1, a: 0.005, vol: 0.04, dest: pluckBus });
      }
      step++;
      nextT += BEAT;
    }
  }
  function musicStart() {
    init();
    if (timer) return;
    const t = C.currentTime;
    mus.gain.cancelScheduledValues(t);
    mus.gain.setValueAtTime(mus.gain.value, t);
    mus.gain.linearRampToValueAtTime(0.55, t + 2);
    nextT = t + 0.1;
    step = 0;
    schedule();
    timer = setInterval(schedule, 250);
  }
  function musicStop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    const t = C.currentTime;
    mus.gain.cancelScheduledValues(t);
    mus.gain.setValueAtTime(mus.gain.value, t);
    mus.gain.linearRampToValueAtTime(0, t + 0.2);
  }
  function setVolume(which, v) {
    if (!C) return;
    const node = { sfx, music: mus, master }[which];
    if (which === 'music') {
      if (timer) node.gain.setTargetAtTime(v * 0.6, C.currentTime, 0.1);
    } else node.gain.setTargetAtTime(v, C.currentTime, 0.1);
  }
  // Нежное разбивание льда: тихий хруст и россыпь хрустальных звоночков
  function ice() {
    init();
    const t = C.currentTime;
    noise(t, 0.05, 'highpass', 3500, 7000, 0.7, 0.14);
    tone({ t, f: 900, f2: 500, dur: 0.12, a: 0.004, vol: 0.06 });
    let s = t + 0.01;
    for (let i = 0; i < 10; i++) {
      s += rnd(0.012, 0.07);
      const f = rnd(2200, 5200),
        v = rnd(0.025, 0.06) * (1 - i * 0.05);
      tone({ t: s, f, dur: rnd(0.15, 0.45), a: 0.002, vol: v });
      tone({ t: s, f: f * 2.76, dur: 0.12, a: 0.002, vol: v * 0.4 });
      if (i % 3 === 0) noise(s, 0.025, 'bandpass', rnd(4500, 7000), 4000, 3, 0.05);
    }
  }

  // «Боинг» с дрожанием: частота прыгает вверх, оседает вниз, вибрато затухает
  function wob(t, f1, fm, f2, dur, r1, r2, d1, d2, vol) {
    const o = C.createOscillator(),
      g = C.createGain(),
      l = C.createOscillator(),
      lg = C.createGain();
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(fm, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    l.frequency.setValueAtTime(r1, t);
    l.frequency.exponentialRampToValueAtTime(r2, t + dur);
    lg.gain.setValueAtTime(d1, t);
    lg.gain.exponentialRampToValueAtTime(d2, t + dur);
    l.connect(lg);
    lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(sfx);
    o.start(t);
    l.start(t);
    o.stop(t + dur + 0.05);
    l.stop(t + dur + 0.05);
  }

  // Батут: глухой хлопок ткани и упругий пружинный «бо-о-инг». p — высота (для шариков разного размера)
  function trampoline(p = 1) {
    init();
    const t = C.currentTime;
    tone({ t, f: 120 * p, f2: 55 * p, dur: 0.22, a: 0.004, vol: 0.4 });
    noise(t, 0.12, 'lowpass', 900, 200, 0.7, 0.14);
    wob(t, 190 * p, 430 * p, 250 * p, 0.75, 26, 8, 35, 3, 0.28);
    wob(t, 285 * p, 650 * p, 375 * p, 0.5, 26, 8, 30, 3, 0.06);
  }

  // Прилипание желе к желе: мягкое касание, вязкое сжатие, глубокий «чвяк» и тихие тянущиеся пузыри
  function stick(p = 1) {
    init();
    const t = C.currentTime;
    tone({ t, f: 210 * p, f2: 105 * p, dur: 0.16, a: 0.006, vol: 0.3 });
    noise(t, 0.18, 'lowpass', 750, 250, 0.7, 0.16);
    noise(t + 0.03, 0.26, 'bandpass', 480, 1100, 3, 0.13);
    wob(t + 0.04, 170 * p, 250 * p, 190 * p, 0.45, 14, 6, 22, 3, 0.15);
    tone({ t: t + 0.08, f: 140 * p, f2: 300 * p, dur: 0.3, a: 0.05, vol: 0.06 });
    for (let i = 0; i < 3; i++) {
      const s = t + 0.14 + i * rnd(0.05, 0.09),
        f = rnd(180, 320) * p;
      tone({ t: s, f, f2: f * 1.6, dur: 0.09, a: 0.008, vol: 0.07 });
    }
  }

  // Резинка: пока тянем, скрип поднимается по тону; при отпускании звонкий «твэнг»
  let band = null;
  function stretchStart() {
    init();
    if (band) return;
    const t = C.currentTime;
    const o = C.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 180;
    const lp = C.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const g = C.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.1);
    o.connect(lp);
    lp.connect(g);
    g.connect(sfx);
    const s = C.createBufferSource();
    s.buffer = white;
    s.loop = true;
    const bp = C.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 5;
    const ng = C.createGain();
    ng.gain.value = 0.02;
    const lfo = C.createOscillator();
    lfo.frequency.value = 17;
    const lg = C.createGain();
    lg.gain.value = 0.015;
    lfo.connect(lg);
    lg.connect(ng.gain);
    s.connect(bp);
    bp.connect(ng);
    ng.connect(sfx);
    [o, s, lfo].forEach((x) => x.start(t));
    band = { o, s, lfo, g, bp, ng, x: 0 };
  }
  function stretchSet(x) {
    if (!band) return;
    band.x = x;
    const t = C.currentTime;
    band.o.frequency.setTargetAtTime(180 + x * 620, t, 0.05);
    band.bp.frequency.setTargetAtTime(1200 + x * 2600, t, 0.05);
    band.g.gain.setTargetAtTime(0.05 + x * 0.1, t, 0.05);
    band.ng.gain.setTargetAtTime(0.02 + x * 0.05, t, 0.05);
  }
  function stretchRelease() {
    if (!band) return;
    const b = band,
      t = C.currentTime,
      f = 180 + b.x * 620;
    band = null;
    b.g.gain.setTargetAtTime(0, t, 0.02);
    b.ng.gain.setTargetAtTime(0, t, 0.02);
    setTimeout(
      () =>
        [b.o, b.s, b.lfo].forEach((x) => {
          try {
            x.stop();
          } catch (e) {}
        }),
      300,
    );
    wob(t, f * 1.3, f, f * 0.7, 0.55, 38, 12, f * 0.1, 2, 0.1 + b.x * 0.2);
    noise(t, 0.04, 'bandpass', 3000, 1500, 2, 0.06 + b.x * 0.06);
  }

  return {
    init,
    chime,
    drop,
    cut,
    hammer,
    ice,
    trampoline,
    stick,
    stretchStart,
    stretchSet,
    stretchRelease,
    fanStart,
    fanStop,
    fanSpeed,
    musicStart,
    musicStop,
    setVolume,
    isMusic: () => !!timer,
    isFan: () => !!fan,
  };
})();

export { JellyAudio };
