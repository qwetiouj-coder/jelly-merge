import { session, time } from '../core/state.js';
import { cv, extra, H, viewWidth } from '../core/viewport.js';
import { C, withContext } from './drawing.js';
import { blinking, gaze } from './faces.js';

// Cache by individual shape, never by nominal diameter. Keep canvas objects
// outside the checkpoint graph and bound retained RGBA storage to 8 MiB.
const tiles = new Map();
const budget = 2 * 1024 * 1024;
let pixels = 0, items;
function discard(j, tile) {
  pixels -= tile.width * tile.height;
  tile.canvas.width = tile.canvas.height = 0;
  tiles.delete(j);
}
export function syncTiles(next) {
  if (items === next && (next || !tiles.size)) return;
  items = next;
  if (!tiles.size) return;
  const live = new Set(next);
  for (const [j, tile] of tiles) if (!live.has(j)) discard(j, tile);
}
document.fonts?.addEventListener('loadingdone', () => syncTiles(null));

function expression(j, outfit) {
  const cat = outfit === 'kittens';
  if (!cat && outfit !== 'live') return 0;
  return (cat ? gaze() * 16 : 0) | (j.emoteUntil > time.now ? 1 : 0) |
    (blinking(j) || j.vy > (cat ? 9 : 8) ? 2 : 0) |
    (j.asleep ? 4 : 0) | (session.danger && j.top < 240 ? 8 : 0);
}

function matches(t, j, x, y, w, h, phase, outfit, fitted) {
  if (phase !== t.phase || outfit !== t.outfit || j.v !== t.value ||
      Math.abs(w - t.w) > 1 || Math.abs(h - t.h) > 1) return false;
  const q = j.textPose;
  if (Math.abs(q.x - x - t.dx) > .65 || Math.abs(q.y - y - t.dy) > .65 ||
      Math.abs(q.sx - t.sx) > .012 || Math.abs(q.sy - t.sy) > .012) return false;
  if (fitted) {
    if (t.edge?.length !== fitted.length*2) return false;
    for (let i=0; i<fitted.length; i++) {
      const dx=fitted[i][0]-x-t.edge[2*i], dy=fitted[i][1]-y-t.edge[2*i+1];
      if (dx*dx+dy*dy > .81) return false;
    }
    return true;
  }
  if (j.hard) return true;
  if (t.points.length !== j.skin.length * 2) return false;
  // Compare against the last raster, not the last frame, to bound drift.
  for (let i = 0; i < j.skin.length; i++) {
    const dx = j.skin[i].x - x - t.points[i*2], dy = j.skin[i].y - y - t.points[i*2+1];
    if (dx*dx + dy*dy > .81) return false;
  }
  return true;
}

export function paintTile(j, outfit, x, y, w, h, paint, fitted) {
  const cat = outfit === 'kittens';
  if (!j.hard && !j.skin) return paint();
  const scale = cv.width / viewWidth, scaleY = cv.height / H;
  const phase = Math.min(w,h) >= 25 ? expression(j, outfit) : null;
  let t = tiles.get(j);
  if (!t || t.scale !== scale || t.scaleY !== scaleY || !matches(t,j,x,y,w,h,phase,outfit,fitted)) {
    // A fast-changing mesh rarely survives a frame. Reuse matching tiles
    // even during vortex motion, but draw misses directly while in flight.
    if (!j.hard && !session.resting && (session.vortex || j.vx*j.vx + j.vy*j.vy > 4)) return paint();
    const pad = cat ? 4 + .22 * Math.min(w,h) : 3;
    const width = Math.ceil((w+6)*scale / 16)*16;
    const height = Math.ceil(((h+pad+3)*scaleY+1) / 16)*16;
    if (t && (scale !== t.scale || scaleY !== t.scaleY || width > t.width || height > t.height || j.parts.length*2 !== t.points.length)) {
      discard(j,t);
      t = null;
    }
    if (!t) {
      if (pixels + width*height > budget) return paint();
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const g = canvas.getContext('2d');
      if (!g) return paint();
      pixels += width*height;
      t = { canvas, g, width, height, points: new Float32Array(j.parts.length*2) };
      tiles.set(j,t);
    }
    if (fitted) {
      if (t.edge?.length !== fitted.length*2) t.edge=new Float32Array(fitted.length*2);
      for (let i=0; i<fitted.length; i++) {
        t.edge[2*i]=fitted[i][0]-x;
        t.edge[2*i+1]=fitted[i][1]-y;
      }
    } else if (!j.hard) for (let i=0; i<j.skin.length; i++) {
      t.points[i*2] = j.skin[i].x-x;
      t.points[i*2+1] = j.skin[i].y-y;
    }
    const q = j.textPose;
    Object.assign(t,{ w,h,scale,scaleY,phase,outfit,value:j.v,dx:q.x-x,dy:q.y-y,sx:q.sx,sy:q.sy });
    // Align new rasters with the display grid to keep the numbers crisp.
    const center = (x + extra) * scale;
    t.ox = t.width/2 + center - Math.round(center);
    t.oy = y*scaleY - Math.floor((y-h/2-pad)*scaleY);
    t.g.resetTransform();
    t.g.clearRect(0,0,t.width,t.height);
    t.g.setTransform(scale,0,0,scaleY,t.ox-x*scale,t.oy-y*scaleY);
    withContext(t.g,paint);
  }
  // Avoid a second bilinear filter on high-density screens. At 1x,
  // keep subpixel positions so slow movement still looks continuous.
  const left = scale < 1.5 ? x - t.ox/scale : Math.round((x + extra)*scale - t.ox)/scale - extra;
  const top = scaleY < 1.5 ? y - t.oy/scaleY : Math.round(y*scaleY - t.oy)/scaleY;
  C.drawImage(t.canvas, left, top, t.width/scale, t.height/scaleY);
}

// Even when the body is changing shape the outlined glyphs stay the same.
// Cache just one current style per value and keep the live pose transform.
const numbers = new Map();
document.fonts?.addEventListener('loadingdone', () => numbers.clear());
export function outlinedNumber(str, m, offset, fill) {
  let t = numbers.get(str);
  const stroke = C.strokeStyle, line = C.lineWidth;
  if (!t || t.stroke !== stroke || t.line !== line || t.fill !== fill) {
    const canvas = document.createElement('canvas');
    const scale = str.length >= 3 ? 4 : 2;
    const w = Math.ceil(m.width/2 + 5)*2, h = 56;
    canvas.width = w*scale;
    canvas.height = h*scale;
    const g = canvas.getContext('2d');
    if (!g) return false;
    g.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
    g.font = C.font;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = line;
    g.strokeStyle = stroke;
    g.fillStyle = fill;
    g.strokeText(str,0,offset);
    g.fillText(str,0,offset);
    t = { canvas,w,h,stroke,line,fill };
    if (numbers.size >= 24 && !numbers.has(str)) numbers.delete(numbers.keys().next().value);
    numbers.set(str,t);
  }
  C.drawImage(t.canvas,-t.w/2,-t.h/2,t.w,t.h);
  return true;
}
