const W = 360,
  H = 710,
  TOP = 163,
  LINE = 215,
  FLOOR = 663;
let quality = 0, autoCap = 2, lightFrames = 0;
let timingCap = 2, frames = 0, slow = 0, smoothWindows = 0;
function resetTiming() {
  timingCap = 2;
  frames = slow = smoothWindows = 0;
}
// Look at RAF intervals, independent of intentional render skipping. Ignore
// isolated stalls and require several smooth windows before raising quality.
export function observeFrame(ms) {
  if (quality) return;
  if (!(ms > 0 && ms <= 120)) {
    frames = slow = smoothWindows = 0;
    return;
  }
  if (ms > 23) slow++;
  if (++frames < 36) return;
  if (slow >= 12) timingCap = Math.max(1, timingCap - .5);
  smoothWindows = slow <= 2 ? smoothWindows + 1 : 0;
  if (smoothWindows >= 4) {
    timingCap = Math.min(2, timingCap + .5);
    smoothWindows = 0;
  }
  frames = slow = 0;
}
export function resetAutoQuality() {
  resetTiming();
  lightFrames = 0;
  if (!quality && autoCap !== 2) {
    autoCap = 2;
    resizeBuffer();
  }
}
export function adaptQuality(items, vortex) {
  if (quality) return;
  // Lower the backing resolution before drawing a busy scene. Require
  // sustained headroom to avoid reallocating on consecutive merges.
  let load = items.length + (vortex ? 18 : 0);
  for (const j of items) if (j.r >= 65) load += 5;
  const target = Math.min(timingCap, load >= 48 ? 1 : load >= 24 ? 1.5 : 2);
  if (target === autoCap) {
    lightFrames = 0;
    return;
  }
  if (target > autoCap && ++lightFrames < 120) return;
  lightFrames = 0;
  autoCap = target;
  resizeBuffer();
}
export function particleBudget() {
  const cap = quality || autoCap;
  return cap === 1 ? 64 : cap === 1.5 ? 96 : cap === 2 ? 128 : 200;
}
export function setQuality(cap) {
  quality = cap;
  resetTiming();
  autoCap = 2;
  lightFrames = 0;
  fit();
}
const $ = (id) => document.getElementById(id),
  cv = $('c'),
  ctx = cv.getContext('2d'),
  main = cv.parentElement;
// Keep square pixels and a centered HUD on shorter portrait screens.
// Freeze world bounds during a run so browser chrome cannot move the walls.
function availableHeight() {
  const css = getComputedStyle(document.body);
  return innerHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
}
const originalWidth = Math.max(0, Math.min(60, (((innerWidth - 8) * H) / availableHeight() - (W - 8)) / 2));
let extra = originalWidth, viewWidth = W + 2 * extra,
  L = 6 - extra;
export function useWidth(value = originalWidth) {
  if (value === extra) return false;
  extra = value;
  viewWidth = W + 2 * extra;
  L = 6 - extra;
  fit();
  return true;
}
// Render and hit-test the same booster centres, even on wider fields.
export const toolCenter = i => L + 30 + 51 * i;
let S;
function fit() {
  S = Math.min((innerWidth - 8) / (viewWidth - 8), availableHeight() / H);
  document.documentElement.style.setProperty('--game-width', W * S + 'px');
  main.style.setProperty('--field-width', (viewWidth - 8) * S + 'px');
  main.style.width = W * S + 'px';
  main.style.height = H * S + 'px';
  cv.style.width = viewWidth * S + 'px';
  cv.style.left = -extra * S + 'px';
  resizeBuffer();
}
function resizeBuffer() {
  const DPR = Math.min(devicePixelRatio || 1, quality || autoCap);
  const w = Math.round(viewWidth * S * DPR), h = Math.round(H * S * DPR);
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
}
function beginFrame() {
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.setTransform(cv.width / viewWidth, 0, 0, cv.height / H, (extra * cv.width) / viewWidth, 0);
  ctx.clearRect(-extra, 0, viewWidth, H);
}
fit();
addEventListener('resize', fit);

function pos(e) {
  const r = cv.getBoundingClientRect();
  return [((e.clientX - r.left) * viewWidth) / r.width - extra, ((e.clientY - r.top) * H) / r.height];
}

export { $, FLOOR, H, L, LINE, S, TOP, W, beginFrame, ctx, cv, extra, main, pos, viewWidth };
