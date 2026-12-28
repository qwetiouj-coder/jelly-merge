const tau = Math.PI * 2;

// Each voice has its own pitch glide, attack and tail. Generate the
// mono samples once, keeping noise independent of the game's random draws.
export function makeSample(ctx, name) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * {
    chirp: .26, swell: 0.48, lift: 0.33, gem: 0.47,
    tap: 0.085, wall: 0.31, slap: 0.35, launch: 0.32, jelly: 0.395, glass: 0.65,
  }[name]), rate);
  const data = buffer.getChannelData(0);
  function voice(offset, from, to, sweep, volume, decay, attack = 0.003, overtone = 0.1) {
    let phase = 0;
    const start = Math.round(offset * rate);
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate;
      phase += tau / rate * (to + (from - to) * Math.exp(-t / sweep));
      const envelope = (1 - Math.exp(-t / attack)) * Math.exp(-t / decay);
      data[i] += volume * envelope * (Math.sin(phase) + overtone * Math.sin(2 * phase));
    }
  }
  // A splash starts with turbulent water, then a cluster of air pockets
  // rings out. Small bubbles resonate higher and disappear more quickly.
  function water(seed, base, spread, density, strength) {
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const seconds = data.length / rate;
    let low = 0, mid = 0, high = 0;
    const pole = hz => 1 - Math.exp(-tau * hz / rate);
    const a = pole(180), b = pole(1550), c = pole(6700);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate, u = t / seconds;
      const white = random() * 2 - 1;
      low += a * (white - low);
      mid += b * (white - mid);
      high += c * (white - high);
      const swell = (1 - Math.exp(-t / 0.009)) * Math.exp(-u * 5);
      const spray = Math.exp(-(((u - 0.27) / 0.115) ** 2));
      data[i] = (mid - low) * (0.53 * swell + 0.17 * spray) +
        (high - mid) * (0.13 * swell + 0.055 * spray);
    }
    function bubble(start, hz, gain, life, rise) {
      let phase = random() * tau;
      const first = Math.round(start * rate);
      const end = Math.min(data.length, first + Math.ceil(6 * life * rate));
      for (let i = first; i < end; i++) {
        const u = (i - first) / (rate * life);
        phase += tau * hz * (1 + rise * (1 - Math.exp(-u * 0.75))) / rate;
        data[i] += gain * (1 - Math.exp(-5 * u)) * Math.exp(-u) * Math.sin(phase);
      }
    }
    for (let k = 0; k < density; k++) {
      const u = random() ** 1.8;
      const hz = base * (1 + u * spread) * 2 ** (random() * 2.95);
      bubble(seconds * (0.025 + 0.67 * u), hz, (0.036 + random() * 0.095) * (1 - 0.64 * u),
        0.004 + 5.3 / hz, 0.06 + random() * 0.35);
    }
    bubble(0.018, base, 0.32, 0.039, 0.57);
    bubble(0.048, base * 1.46, 0.23, 0.027, 0.78);
    for (let i = 0; i < 4; i++) {
      bubble(seconds * (0.32 + i * 0.15 + random() * 0.072), base * (1.8 + random() * 2.6),
        0.18 - i * 0.028, 0.016, 0.48 + 0.42 * random());
    }
    for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * strength);
  }
  switch (name) {
    case 'chirp':
      voice(0, 340, 940, .04, .27, .058, .006, .16);
      voice(.072, 1150, 660, .028, .14, .045);
      break;
    case 'swell':
      water(254, 226, 1.65, 98, 1.22);
      break;
    case 'lift':
      water(871, 386, 1.2, 45, 0.96);
      break;
    case 'gem':
      voice(0, 388, 392, 0.012, 0.16, 0.108, 0.012, 0.12);
      voice(0.003, 784, 784, 0.01, 0.068, 0.115, 0.012);
      voice(0.004, 1572, 1572, 0.01, 0.03, 0.052, 0.009);
      voice(0.016, 1174, 1174, 0.01, 0.039, 0.077);
      break;
    case 'tap':
      voice(0, 980, 530, 0.009, 0.14, 0.015, 0.0015);
      voice(0, 420, 265, 0.007, 0.1, 0.013, 0.001);
      break;
    case 'wall':
      water(152, 348, 1.42, 48, 1.07);
      break;
    case 'slap':
      water(42, 282, 1.1, 62, 1.08);
      break;
    case 'launch':
      water(97, 395, 0.95, 55, 1.05);
      break;
    case 'jelly':
      water(903, 315, 1.38, 73, 1.14);
      break;
    case 'glass':
      voice(0, 637, 659.25, 0.006, 0.17, 0.133, 0.007, 0.18);
      voice(0.006, 1323, 1323, 0.01, 0.042, 0.093);
      voice(0.063, 987.77, 987.77, 0.01, 0.075, 0.094, 0.008);
      break;
  }
  for (let i = 1; i < rate * 0.012; i++) data[data.length - i] *= i / (rate * 0.012);
  return buffer;
}
