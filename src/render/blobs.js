import { paintTile, outlinedNumber } from './tiles.js';
import { ears, kitten, pattern, silhouette, skinColors } from './cosmetics.js';
import { reduced } from '../core/storage.js';
import { candyEdge, sweet, cane, present } from './winter.js';
import { planetFor, planetTexture, saturn } from './space.js';
import { face } from './faces.js';
import { Mode } from '../core/modes.js';
import { clamp, screen, session, time } from '../core/state.js';
import { H, cv, extra, viewWidth } from '../core/viewport.js';
import { bead, profile } from '../physics/blobs.js';
import { C, dot, grad, star, withContext } from './drawing.js';
import { pal } from './palette.js';

// Filter only the displayed surface. Fast throws still follow the simulation.
function smoothSkin(j) {
  if (!j.skin) j.skin = j.parts.map((p) => ({ ...p.position }));
  if (session.resting && j.displayOutline && j.skinSettled) return;
  j.skinSettled = true;
  const moving = Math.hypot(j.vx, j.vy);
  for (let i = 0; i < j.parts.length; i++) {
    const p = j.parts[i].position,
      q = j.skin[i],
      u = p.x - q.x,
      v = p.y - q.y,
      distance2 = u * u + v * v;
    if (distance2 < 0.32 ** 2 && moving < 0.65) continue;
    const d = Math.sqrt(distance2);
    const gain = clamp(0.14 + Math.max(0, d - 1.6) * 0.17 + Math.max(0, moving - 0.7) * 0.22, 0.14, 1);
    j.skinSettled = false;
    j.displayOutline = null;
    q.x += gain * u;
    q.y += gain * v;
  }
}

// Shared scratch space for a single synchronous draw. It contains only
// numbers, never live physics objects or references to a saved game.
// Snapshots used for hit testing, resting piles and afterglows still own
// their output vertices.
const pointLists = [], lower = [], upper = [], drawPoints = [], drawHull = [];
function hull(P, lo = [], up = []) {
  lo.length = up.length = 0;
  // Rims have 6–14 points. Sort the reusable references in place.
  for (let i=1;i<P.length;i++) {
    const p=P[i];
    let j=i;
    while (j>0) {
      const q=P[j-1];
      if (q[0]<p[0] || (q[0]===p[0] && q[1]<=p[1])) break;
      P[j--]=q;
    }
    P[j]=p;
  }
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  for (const p of P) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  up.pop();
  lo.pop();
  for (const p of up) lo.push(p);
  return lo;
}
// The hull of identical particle polygons is the Minkowski sum of the
// centers' hull and one polygon. Merge their CCW edges from the leftmost
// vertex instead of sorting up to 144 samples per blob.
function ring(n) {
  return Array.from({ length: n }, (_, i) => {
    const a = (((i + n / 2) % n) * Math.PI) / (n / 2);
    return [Math.cos(a), Math.sin(a)];
  });
}
const octagon = ring(8), dodecagon = ring(12);
function expandedHull(points, radius, rim, temporary) {
  const sortedPoints = pointLists[points.length] ??= Array.from({ length: points.length }, () => [0, 0]);
  for (let k = 0; k < points.length; k++) {
    const p = sortedPoints[k];
    p[0] = points[k].x;
    p[1] = points[k].y;
  }
  const centers = hull(sortedPoints, lower, upper);
  const n = centers.length, m = rim.length, result = temporary ? drawHull : [];
  result.length = 0;
  let i = 0, j = 0;
  while (i < n || j < m) {
    const p = centers[i % n], r = rim[j % m];
    const point = temporary ? (drawPoints[result.length] ??= [0, 0]) : [0, 0];
    point[0] = p[0] + r[0] * radius;
    point[1] = p[1] + r[1] * radius;
    result.push(point);
    if (i === n) { j++; continue; }
    if (j === m) { i++; continue; }
    const q = centers[(i + 1) % n], s = rim[(j + 1) % m];
    const cross = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
    if (cross >= 0) i++;
    if (cross <= 0) j++;
  }
  return result;
}
const rigidRing = Array.from({length:48}, (_,i) =>
  [Math.cos(i*Math.PI/24), Math.sin(i*Math.PI/24)]);
const rigidScratch = rigidRing.map(() => [0,0]);
function outline(j, k = 1, pad = 1.5, temporary = false) {
  if (j.hard) {
    // Draws consume the scratch contour immediately. Effects and snapshots
    // retain independent points even when several candies pop at once.
    const result = temporary ? rigidScratch : new Array(48);
    const r = j.r*k;
    for (let i=0;i<48;i++) {
      const p = result[i] ??= [0,0];
      p[0] = j.x + r*rigidRing[i][0];
      p[1] = j.y + r*rigidRing[i][1];
    }
    return result;
  }
  let h, cx, cy;
  if (j.shape !== 'circle') {
    cx = j.x;
    cy = j.y;
    const points =
      j.skin ||
      (j.hub
        ? j.parts.map((p) => p.position)
        : profile(j.shape, j.v).map(([u, v]) => ({ x: cx + u * j.r * k, y: cy + v * j.r * k })));
    const rr = j.r * k * bead(j.shape);
    if (j.shape === 'star') {
      h = [];
      points.forEach(({ x, y }, i) => {
        const a = Math.atan2(y - cy, x - cx);
        for (const offset of i % 2 ? [0] : [-0.92, 0, 0.92]) {
          h.push([x + rr * Math.cos(a + offset), y + rr * Math.sin(a + offset)]);
        }
      });
    } else {
      h = expandedHull(points, rr, dodecagon, temporary);
    }
  } else if (j.hub) {
    h = expandedHull(j.skin || j.parts.map((p) => p.position), j.parts[0].circleRadius, octagon, temporary);
    cx = j.x;
    cy = j.y;
  } else {
    const r = j.r * k;
    h = [];
    cx = j.x;
    cy = j.y;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        q = r * (1 + 0.045 * Math.sin(3 * a + time.now * 5));
      h.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]);
    }
  }
  // Each branch supplies writable points. Expand in place instead of
  // allocating a second array and a new pair for every vertex every frame.
  for (const point of h) {
    const dx = (point[0] - cx) * j.sc, dy = (point[1] - cy) * j.sc;
    const m = Math.sqrt(dx * dx + dy * dy) || 1;
    point[0] = cx + dx + (dx / m) * pad;
    point[1] = cy + dy + (dy / m) * pad;
  }
  return h;
}
// сглаживание: quadraticCurveTo через середины рёбер оболочки
function path(h) {
  const n = h.length;
  C.beginPath();
  C.moveTo((h[n - 1][0] + h[0][0]) / 2, (h[n - 1][1] + h[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const q = h[(i + 1) % n];
    C.quadraticCurveTo(h[i][0], h[i][1], (h[i][0] + q[0]) / 2, (h[i][1] + q[1]) / 2);
  }
  C.closePath();
}

// A gap outside a convex obstacle is positive. Use the existing particle
// radii and obstacle edges, without changing or advancing the physics world.
function clearance(px, py, bodies, limit) {
  let gap = limit;
  for (const p of bodies) {
    if (p.circleRadius) {
      const dx = px - p.position.x, dy = py - p.position.y, r = p.circleRadius + gap;
      if (dx*dx + dy*dy < r*r) gap = Math.sqrt(dx*dx + dy*dy) - p.circleRadius;
    } else {
      const { min, max } = p.bounds;
      if (px < min.x-gap || px > max.x+gap || py < min.y-gap || py > max.y+gap) continue;
      let outside = -Infinity;
      for (let i = 0; i < p.vertices.length; i++) {
        const q = p.vertices[i], next = p.vertices[(i+1) % p.vertices.length];
        const dx = next.x - q.x, dy = next.y - q.y;
        outside = Math.max(outside, ((px-q.x)*dy - (py-q.y)*dx) / (Math.hypot(dx,dy) || 1));
      }
      gap = Math.min(gap, outside);
    }
    if (gap <= 2) break;
  }
  return gap;
}

// Build horizontal strips lazily, only for skins needing support checks.
// Keep world order inside each strip. A query uses its centre strip when
// the entire search box fits within that strip's padded extent.
const strips = Array.from({length:12}, () => []);
let indexing = false, built = false;
export function beginSupports() {
  indexing = true;
  built = false;
}
export function endSupports() {
  indexing = false;
  if (built) for (const strip of strips) strip.length = 0;
}
function nearby(y, radius) {
  const bodies = session.engine.world.bodies;
  if (!indexing || radius > 48 || bodies.length < 120 || y<0 || y>=768) return bodies;
  if (!built) {
    for (const p of bodies) {
      const first = Math.max(0, Math.floor((p.bounds.min.y-48)/64));
      const last = Math.min(11, Math.floor((p.bounds.max.y+48)/64));
      for (let i=first; i<=last; i++) {
        strips[i].push(p);
      }
    }
    built = true;
  }
  return strips[Math.floor(y/64)];
}

// Preserve tapered ends in flight. Near a support, blend the free edge
// out to the jelly hull. This also works just after restoring a saved game,
// before the first collision pairs have been populated.
export function fittedOutline(j, shape, h, x, y, w, b) {
  if (shape === 'donut' || j.shape !== 'circle') return h;
  const reach = Math.min(w, b) * .115 + 3;
  const bodies = [];
  for (const p of nearby(y,b/2+reach)) {
    if (p.owner === j || p.owner?.gone || p.isSensor) continue;
    const { min, max } = p.bounds;
    if (max.x >= x-w/2-reach && min.x <= x+w/2+reach &&
        max.y >= y-b/2-reach && min.y <= y+b/2+reach) bodies.push(p);
  }
  const rugby = shape === 'rugby', angle = rugby ? .43 : .32;
  const c = Math.cos(angle), s = Math.sin(angle);
  // Move an elongated design toward its support instead of inflating the
  // whole object. Equal pressure from both sides keeps the centre fixed.
  let above = 0, below = 0;
  const free = h.map(([px,py]) => {
    const t = clamp((clearance(px,py,bodies,reach)-2) / (reach-2), 0, 1);
    const f = t*t*(3-2*t);
    const contact = (1-f) * (py-y)*2/b;
    above = Math.max(above, -contact);
    below = Math.max(below, contact);
    return f;
  });
  const center = y + (below-above) * b * (rugby ? .15 : shape === 'eclair' ? .12 : 0);
  const points = h.map(([px,py], i) => {
    const u = (px-x)/w, v = (py-center)/b;
    const a = Math.abs(u*c-v*s), d = Math.abs(u*s+v*c);
    // Normalized artwork: pointed oval, rounded bar or flat-sided cake.
    const size = rugby ? Math.sqrt((a/.52)**2 + (d/.40)**2) + d*.76 :
      shape === 'eclair' ? Math.hypot(Math.max(0,a-.19),d)/.315 :
      Math.max(Math.abs(u)/.43, v/.42, -v/.45, (Math.abs(u)-v)/.73);
    const scale = 1 - (1 - 1/Math.max(1,size)) * free[i];
    return [x+(px-x)*scale, center+(py-center)*scale];
  });
  return hull(points);
}

function inside(h, x, y) {
  C.save();
  C.resetTransform();
  path(h);
  const hit = C.isPointInPath(x, y);
  C.restore();
  return hit;
}


// Distort only the visible skin. Cached hulls, contacts and the aim prediction stay intact.
function poke(j, x, y) {
  const dx = x - j.x, dy = y - j.y;
  j.poke = { start: time.now, angle: Math.hypot(dx, dy) < 5 ? -Math.PI / 2 : Math.atan2(dy, dx) };
}
function deform(j, hull) {
  let h = hull;
  if (j.poke) {
    const t = time.now - j.poke.start;
    if (t >= 0.68) j.poke = null;
    else {
      const a = j.poke.angle, u = Math.cos(a), v = Math.sin(a);
      const pulse = (reduced.matches ? 0.08 : 0.32) * Math.exp(-6 * t) * Math.cos(26 * t);
      h = h.map(([x, y]) => {
        const dx = x - j.x, dy = y - j.y;
        const along = dx * u + dy * v, across = dy * u - dx * v;
        const dent = pulse * (along + 0.27 * Math.abs(along));
        return [x - u * dent - v * across * pulse * 0.64, y - v * dent + u * across * pulse * 0.64];
      });
    }
  }
  if (!j.pull) return h;
  const { dx, dy, end } = j.pull;
  const t = end == null ? 0 : time.now - end;
  if (t > 0.65) {
    j.pull = null;
    return h;
  }
  const d = Math.hypot(dx, dy);
  if (!d) return h;
  const u = dx / d, v = dy / d;
  const stretch = d * Math.exp(-8 * t) * Math.cos(21 * t);
  return h.map(([x, y]) => {
    const a = x - j.x, b = y - j.y;
    const f = (a * u + b * v) / j.r;
    const drag = stretch * (0.44 + 0.43 * f + 0.1 * f * f);
    const pinch = (b * u - a * v) * stretch * 0.004;
    return [x + u * drag + v * pinch, y + v * drag - u * pinch];
  });
}
function fits(h, x, y, w, b) {
  const n = h.length;
  for (let i = 0; i < n; i++) {
    const p = h[i], q = h[(i + 1) % n], r = h[(i + 2) % n];
    const dx = r[0] - p[0], dy = r[1] - p[1];
    if (dx * (y - (p[1] + q[1]) / 2) - dy * (x - (p[0] + q[0]) / 2)
        < Math.abs(dx) * b + Math.abs(dy) * w) return false;
  }
  return true;
}

const metrics = new Map();
const sprites = new Map();
document.fonts?.addEventListener('loadingdone', () => {
  metrics.clear();
  sprites.clear();
});

// Test the actual hull, not velocity: a fast throw can still be round,
// and a stationary blob can be pressed into an irregular gap.
function nearlyRound(h, x, y, w, b) {
  if (Math.abs(w - b) > w * .10) return false;
  const rx = 2 / w, ry = 2 / b;
  const tolerance = Math.min(.16, 9 / Math.max(w, b));
  for (const point of h) {
    const u = (point[0] - x) * rx, v = (point[1] - y) * ry;
    if (Math.abs(u*u + v*v - 1) > tolerance) return false;
  }
  return true;
}

// One sprite per value, shared by every matching planet. Bake the label
// only for round bodies, where the label scales with the diameter.
function roundPlanet(value, color, left, top, w, b) {
  let tile = sprites.get(value);
  const diameter = 27 + 11 * Math.log2(value);
  const pad = 2;
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = tile.height = (diameter + pad * 2) * 2;
    const g = tile.getContext('2d');
    g.scale(2, 2);
    g.translate(pad, pad);
    g.beginPath();
    g.arc(diameter/2, diameter/2, diameter/2 - .45, 0, Math.PI * 2);
    g.lineWidth = 2;
    g.strokeStyle = color;
    g.stroke();
    g.clip();
    withContext(g, () => planetTexture(value, 0, 0, diameter, diameter));
    g.strokeStyle = '#ffffff65';
    g.lineWidth = 4;
    g.stroke();
    const str = String(value);
    g.font = '700 40px Oswald,sans-serif';
    g.textAlign = 'center';
    const m = g.measureText(str);
    const scale = diameter * Math.min(.74 / m.width, .54 / 40);
    g.translate(diameter / 2, diameter * .538);
    const sy = Math.min(diameter * .54 / 40, scale * 1.14);
    g.scale(scale, sy);
    g.lineJoin = 'round';
    g.lineWidth = 4.5;
    g.strokeStyle = '#312063';
    g.fillStyle = '#fff';
    const offset = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    g.strokeText(str, 0, offset);
    g.fillText(str, 0, offset);
    sprites.set(value, tile);
  }
  const dx = pad * w / diameter, dy = pad * b / diameter;
  C.drawImage(tile, left - dx, top - dy, w + dx * 2, b + dy * 2);
}

function draw(j, k = 1) {
  if (j.gift) return present(j,k);
  if (j.shape === 'cane') return cane(j,k);
  const plain = !j.gray && !j.wild && !j.masked && !j.rain && !j.cursed && !j.ice && !j.gold;
  const outfit = j.outfit || (!screen.page && session.outfit);
  const candy = plain && outfit === 'candy' && (!j.hard || session.winter);
  const cosmic = plain && outfit === 'cosmic' && !j.hard;
  const coat = plain && skinColors(outfit, j.v);
  const cat = coat && outfit === 'kittens';
  const planet = cosmic && planetFor(j.v);
  const base =
      j.hub && session.resting && j.sc === 1
        ? (j.displayOutline ??= outline(j, 1, 1.2))
        : outline(j, k, k === 1 ? 1.2 : 0, true),
    h = !j.hard && (j.poke || j.pull) ? deform(j, base) : base,
    P = j.masked
      ? { lo: '#485175', base: '#121426', hi: '#040717', tx: '#fff' }
      : j.cursed ? { lo: '#d693ff', base: '#9234ed', hi: '#510c9c', tx: '#fff' }
      : j.gold ? { lo: '#fffbb0', base: '#ffbd19', hi: '#eb780a', tx: '#81360a' }
      : j.rain ? { lo: '#b3faff', base: '#28b6ff', hi: '#1862db' }
      : pal(j.gray ? 0 : session.mode === Mode.RED && !screen.page ? 'red' : j.v);
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bot = -Infinity;
  for (const [x, y] of h) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bot = Math.max(bot, y);
  }
  const w = right - left,
    b = bot - top,
    x = (left + right) / 2,
    y = (top + bot) / 2;
  if (planet && j.hub && j.shape === 'circle' && j.v <= 128 && !j.pull && !j.poke &&
      !session.faces && k === 1 && j.sc === 1 && nearlyRound(h, x, y, w, b)) {
    roundPlanet(j.v, planet[1], left, top, w, b);
    j.textPose = null;
    return;
  }
  // Fit and smooth every frame, including frames that reuse the same pixels.
  const alive = (cat || j.portraitMode || outfit === 'live') && !j.masked && !j.ice && k === 1 && Math.min(w, b) >= 25;
  const str = j.masked ? '?' : String(j.v);
  const shape = coat && silhouette(outfit, j.v);
  const fitted = shape && j.hub && fittedOutline(j, shape, h, x, y, w, b);
  let shift = 0;
  if (fitted && (shape === 'rugby' || shape === 'eclair')) {
    let high = bot, low = top;
    for (const point of fitted) {
      high = Math.min(high, point[1]);
      low = Math.max(low, point[1]);
    }
    shift = (high + low) / 2 - y;
  }
  const collectionLabel = coat && !shape && ['emoji','sport','harvest'].includes(outfit);
  const cy = y + shift + b * (shape === 'donut' ? .275 : shape === 'eclair' ? -.036 :
    shape === 'rugby' ? .055 : collectionLabel ? .26 : alive ? .174 : .038);
  let m, sx, sy;
  if (!j.rain && !j.wild && !j.gray) {
    m = metrics.get(str);
    if (!m) {
      C.save();
      C.font = '700 40px Oswald,sans-serif';
      C.textBaseline = 'alphabetic';
      m = C.measureText(str);
      C.restore();
      if (metrics.size >= 32) metrics.delete(metrics.keys().next().value);
      metrics.set(str, m);
    }
    sx = Math.min((w * 0.74) / m.width, (Math.sqrt(w * b) * 0.54) / 40);
    sy = Math.min((b * 0.54) / 40, sx * 1.14);
    sx = Math.min(sx, sy * 1.16);
    if (shape || alive || collectionLabel || (coat && outfit === 'sakura')) {
      const scale = shape === 'donut' ? .56 : shape === 'rugby' ? .59 : shape ? .71 :
        collectionLabel ? .66 : alive ? .78 : .84;
      sx *= scale;
      sy *= scale;
    }
    // For convex shapes, the polygon joining the curve endpoints is
    // inside the quadratic path. Only borderline cases need Canvas hit tests.
    const a = m.width * sx * 0.52, d = sy * 16;
    if (j.shape === 'star' || j.pull || j.poke || !fits(fitted || h, x, cy, a, d)) {
      path(fitted || h);
      for (let i = 0; i < 9; i++) {
        const a = m.width * sx * 0.52,
          d = sy * 16;
        if (
          [-a, a].every((u) =>
            [-d, d].every((v) =>
              C.isPointInPath(((x + u + extra) * cv.width) / viewWidth, ((cy + v) * cv.height) / H),
            ),
          )
        )
          break;
        sx *= 0.92;
        sy *= 0.92;
      }
    }
    if (j.hub) {
      if (!j.textPose) j.textPose = { x, y: cy, sx, sy };
      const q = j.textPose,
        d = Math.hypot(x - q.x, cy - q.y);
      if (d > 0.45) {
        const f = clamp(0.22 + (d - 1) * 0.26, 0.22, 1);
        q.x += (x - q.x) * f;
        q.y += (cy - q.y) * f;
      }
      for (const k of ['sx', 'sy']) {
        const diff = (k === 'sx' ? sx : sy) - q[k];
        if (Math.abs(diff) > 0.009) q[k] += diff * (diff < -0.08 ? 0.8 : 0.21);
      }
    }
  }
  if (plain && j.hub && k === 1 && j.sc === 1 && !j.poke && !j.pull && !screen.page &&
      session.items.length >= 12 && !(planet && j.v === 256) && j.shape !== 'star') {
    return paintTile(j, outfit, x, y, w, b, paint, fitted);
  }
  paint();

  function paint() {
    C.save();
    if (cat) ears(h,x,y,w,b,coat);
    if (planet && j.v === 256) saturn(x, y, w, b, false);
    if (j.rain) C.globalAlpha *= 0.48;
    if (shape) {
      if (fitted) {
        path(fitted);
        C.strokeStyle = shape === 'rugby' ? '#632139' : shape === 'eclair' ? '#873a21' : '#9b4122';
        // Match the narrow outer stroke of the regular jelly. Smoothing
        // alone can leave a one-pixel seam at a single point of contact.
        C.lineWidth = 2;
        C.stroke();
        C.clip();
        pattern(outfit, j.v, left, top + shift, w, b, true);
        C.lineWidth = Math.min(2.6, Math.min(w,b)*.036);
        C.stroke();
      } else pattern(outfit, j.v, left, top, w, b);
      if (j.hard) {
        path(h);
        C.strokeStyle = '#b7ebff';
        C.lineWidth = 3 * k;
        C.stroke();
      }
    } else {
      path(h);
      C.fillStyle = j.wild
        ? grad(top, b, '#ff838a', '#ffca45', '#eeff71', '#66ffbe', '#53d2ff', '#bb79ff', '#ff75bc')
        : coat ? grad(top, b, ...coat) : planet ? planet[1] : cosmic ? grad(top, b, P.lo, P.base, '#5531ac', '#231456') : grad(top, b, P.lo, P.base, P.base, P.hi);
      C.fill();
      C.strokeStyle = coat ? coat[2] : candy ? candyEdge(j.v) : planet ? planet[1] : P.hi;
      C.lineWidth = 2;
      C.stroke();
      C.clip();
      if (coat) pattern(outfit, j.v, left, top, w, b);
      if (candy) sweet(j.v, left, top, w, b);
      if (planet) planetTexture(j.v, left, top, w, b);
      if (j.hard && !candy) {
        C.strokeStyle = j.gold ? '#ffc832' : '#32547d';
        C.lineWidth = 9 * k;
        C.stroke();
      }
      C.strokeStyle = '#ffffff65';
      C.lineWidth = 4;
      C.stroke();
      if (planet && j.v === 256) {
        C.restore();
        C.save();
        saturn(x, y, w, b, true);
        path(h);
        C.clip();
      }
      if (!planet) {
        C.beginPath();
        C.ellipse(x - w * 0.208, y - b * 0.307, w * 0.105, b * 0.046, -0.46, 0, 7);
        C.fillStyle = '#fffe';
        C.fill();
        dot(x - w * 0.039, y - b * 0.36, w * 0.025, '#ffffffe0');
        C.beginPath();
        C.ellipse(x + w * 0.21, y + b * 0.31, w * 0.12, b * 0.035, -0.55, 0, 7);
        C.fillStyle = '#ffffff59';
        C.fill();
        if (cosmic && w > 26) {
          star(x + w * .29, y - b * .21, w * .085, '#fff9a3');
          star(x - w * .29, y + b * .22, w * .058, '#c6ffff');
          dot(x + w * .17, y + b * .32, w * .02, '#fff');
          dot(x - w * .15, y - b * .29, w * .014, '#fff');
        }
      }
    }
    if (j.rain) {
      C.restore();
      return;
    }
    if (j.wild) {
      star(x, y, w * 0.31, '#633693');
      star(x, y, w * 0.24, 'white');
      C.restore();
      return;
    }
    if (j.gray) {
      C.restore();
      return;
    }
    if (alive) {
      const size = Math.min(w, b) * (j.shape === 'triangle' || j.shape === 'star' ? .74 : 1);
      if (cat) kitten(j, x, y - size * .13, size);
      else face(j, x, y - size * .145, size);
    }
    C.font = '700 40px Oswald,sans-serif';
    if (j.hub) {
      const q = j.textPose;
      C.translate(q.x, q.y);
      C.scale(q.sx, q.sy);
    } else {
      C.translate(x, cy);
      C.scale(sx, sy);
    }
    C.textAlign = 'center';
    C.textBaseline = 'alphabetic';
    const offset = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    const fill = coat || candy || cosmic || alive ? '#fff' : P.tx;
    if (coat || alive || candy || cosmic || j.cursed || j.masked || j.gold || j.ice || str.length >= 4) {
      C.lineJoin = 'round';
      C.lineWidth = coat || candy || cosmic || alive ? 4.5 : 3;
      C.strokeStyle = coat ? (outfit === 'sakura' ? '#9a2860' : outfit === 'bakery' ? '#78333c' : '#3a215d') : candy ? '#59153d' : cosmic ? '#312063' : alive ? '#382057' :
        P.tx === '#fff' || P.tx === '#fffef1' ? '#37105c' : '#ffffffcc';
      if (plain && j.hub && (session.items.length >= 12 || str.length >= 4) && !screen.page && outlinedNumber(str, m, offset, fill)) {
        C.restore();
        return;
      }
      C.strokeText(str, 0, offset);
    } else {
      C.fillStyle = '#ffffff68';
      C.fillText(str, 0, offset + 2);
    }
    C.fillStyle = fill;
    C.fillText(str, 0, offset);
    C.restore();
  }
}

export { draw, inside, outline, path, poke, smoothSkin };

