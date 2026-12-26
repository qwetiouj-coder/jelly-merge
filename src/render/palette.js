import { forestTheme } from '../core/state.js';

const COL = {
  red: '#ff495e',
  0: '#929cad',
  1: '#81efef',
  2: '#ff81ad',
  4: '#ffbd51',
  8: '#87a3ff',
  16: '#65efbc',
  32: '#cf8cff',
  64: '#8fd3ff',
  128: '#f4a272',
  256: '#9fe0a8',
  512: '#d1a8f5',
  1024: '#fbe08a',
  2048: '#6fd1b3',
  4096: '#ff9aa2',
  8192: '#9bd6ff',
  16384: '#ffffff',
};
const jungleColors = [
  '#FF6B35',
  '#FFD23F',
  '#06D6A0',
  '#118AB2',
  '#EF476F',
  '#FF9F1C',
  '#2EC4B6',
  '#E71D36',
  '#FFBF69',
  '#3A86FF',
  '#8AC926',
  '#FF006E',
  '#F7B801',
  '#00BBF9',
  '#9B5DE5',
  '#F15BB5',
];
const cache = {};
function pal(v) {
  const forest = forestTheme() && v >= 2,
    key = forest ? 'j' + v : v;
  if (cache[key]) return cache[key];
  const c = forest ? jungleColors[(Math.log2(v) - 1) % jungleColors.length] : COL[v] || '#ffffff',
    n = parseInt(c.slice(1), 16),
    r = n >> 16,
    g = (n >> 8) & 255,
    b = n & 255;
  const m = (k, t) => `rgb(${(r + (t - r) * k) | 0},${(g + (t - g) * k) | 0},${(b + (t - b) * k) | 0})`;
  return (cache[key] = {
    lo: m(0.55, 255),
    base: c,
    hi: m(0.15, 0),
    tx: forest ? (r * 0.299 + g * 0.587 + b * 0.114 < 130 ? '#fffef1' : '#172e21') : m(0.6, 0),
  });
}

export { pal };
