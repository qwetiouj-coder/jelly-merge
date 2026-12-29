import { session, time } from '../core/state.js';
import { L, W, cv, H, viewWidth } from '../core/viewport.js';
import { C, box, dot, grad, star } from './drawing.js';

// Vector artwork in logical canvas coordinates.
const sources = {
  crown: 'assets/crown.webp',
  diamond: 'assets/diamond.webp',
  reef: 'assets/pearl-reef.webp',
  iceSprout: 'assets/ice-sprout.webp',
  jungle: 'assets/jungle-objects.webp?v=1',
  galaxy: 'assets/galaxy.webp',
  winter: 'assets/winter.webp?v=106',
  snowman: 'assets/snowman.webp?v=108',
  palace: 'assets/cloud-kingdom.svg',
  rainforest: 'assets/rainforest.webp?v=19',
  cup: 'assets/cup.webp',
  next: 'assets/ui/counter/night-idle.svg',
  track: 'assets/ui/bars/track.svg',
  power: 'assets/ui/bars/mango.svg',
  knifeFrame: 'assets/ui/boost/sky.svg',
  hammerFrame: 'assets/ui/boost/mango.svg',
  toolActive: 'assets/ui/boost/lime.svg',
  badge: 'assets/ui/round/grape-idle.svg',
  scoreBlob: 'assets/ui/score-blob.svg',
};
const jellyUI = new Map();
function imageFor(name) {
  if (!sources[name]) return;
  if (!jellyUI.has(name)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = sources[name];
    jellyUI.set(name, img);
  }
  return jellyUI.get(name);
}
// Keep chapter backgrounds and obstacle atlases off the initial load.
// Direct resumes also work since draw calls request missing assets.
imageFor('crown');
export function prepareArt(chapter) {
  imageFor(chapter);
  if (chapter === 'rainforest') imageFor('jungle');
  if (chapter === 'winter') imageFor('snowman');
  if (chapter === 'rainforest' || chapter === 'reef') imageFor('iceSprout');
}

// Source rectangles include a few transparent pixels around the bevels.
const jungleFrames = {
  relic: [26, 31, 228, 227], brick: [293, 83, 248, 146], spring: [562, 54, 256, 197],
  magnet: [28, 301, 235, 234], pipe: [312, 290, 204, 242], plate: [552, 360, 276, 107],
  bud: [7, 619, 272, 132], amber: [283, 552, 261, 257], jade: [557, 551, 265, 257],
};
export function jungleSprite(name, x, y, w, h) {
  const img = imageFor('jungle');
  if (!img.complete || !img.naturalWidth) return false;
  C.drawImage(img, ...jungleFrames[name], x, y, w, h);
  return true;
}

// These small UI vectors are redrawn many times while the pile moves.
// Bound the cache to one bitmap per asset and replace it on DPI changes.
const uiTiles = new Map();
function uiTile(name, img, w, h) {
  const width = Math.ceil(w * cv.width / viewWidth);
  const height = Math.ceil(h * cv.height / H);
  if (!(width > 0 && height > 0) || width * height > 128 * 1024) return img;
  let tile = uiTiles.get(name);
  if (!tile || tile.width !== width || tile.height !== height) {
    tile ??= document.createElement('canvas');
    tile.width = width;
    tile.height = height;
    const g = tile.getContext('2d');
    if (!g) return img;
    g.drawImage(img, 0, 0, width, height);
    uiTiles.set(name, tile);
  }
  return tile;
}

function jellyImage(name, x, y, w, h) {
  const img = imageFor(name);
  if (!img?.complete || !img.naturalWidth) return false;
  const source = sources[name].startsWith('assets/ui/') ? uiTile(name, img, w, h) : img;
  C.drawImage(source, x, y, w, h);
  return true;
}
function jellyBar(x, y, w, h, value, color = 'fill') {
  const v = Math.max(0, Math.min(1, value));
  if (color === 'fill') {
    box(x, y, w, h, h / 2, grad(y, h, '#dc9aff', '#7736aa', '#321356', '#7335ae'), '#311353');
    box(x + 2, y + 2, w - 4, h - 4, (h - 4) / 2, grad(y, h, '#210e40', '#441963', '#59267a'));
    if (v) {
      const width = (w - 6) * v;
      box(
        x + 3,
        y + 3,
        width,
        h - 6,
        Math.min(width / 2, (h - 6) / 2),
        grad(y + 3, h - 6, '#edff9b', '#acfa37', '#51ca26', '#369c25'),
      );
      if (width > 9) box(x + 7, y + 4, width - 8, 2, 1, '#ffffff8c');
    }
    return;
  }
  if (!jellyImage('track', x, y, w, h)) box(x, y, w, h, h / 2, '#531f81');
  if (!v) return;
  const ix = x + (w * 12) / 424,
    iy = y + (h * 12) / 72,
    iw = (w * 400) / 424,
    ih = (h * 48) / 72;
  C.save();
  C.beginPath();
  C.roundRect(ix, iy, iw * v, ih, Math.min(ih / 2, (iw * v) / 2));
  C.clip();
  if (!jellyImage(color, ix, iy, iw, ih)) box(ix, iy, iw, ih, ih / 2, '#8dec48');
  C.restore();
}

function metal(x, w, ...colors) {
  const g = C.createLinearGradient(x, 0, x + w, 0);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function facet(d, fill, line, width = 1) {
  const p = new Path2D(d);
  if (fill) {
    C.fillStyle = fill;
    C.fill(p);
  }
  if (line) {
    C.strokeStyle = line;
    C.lineWidth = width;
    C.stroke(p);
  }
}
function goldStar(x, y, size) {
  C.save();
  C.translate(x, y);
  C.scale(size / 16, size / 16);
  C.lineJoin = 'round';
  const shape =
    'M0 -15 Q1 -15 5 -6 L14 -5 Q17 -5 15 -2 L8 4 L10 13 Q10 15 7 14 L0 10 L-8 14 Q-11 15 -10 12 L-8 4 L-15 -2 Q-17 -5 -14 -5 L-5 -6 Q-1 -15 0 -15Z';
  C.translate(0, 2);
  facet(shape, '#d96922', '#743561', 1.8);
  C.translate(0, -2);
  facet(shape, grad(-15, 29, '#fffebe', '#ffe85a', '#ffad0f', '#ffca38'), '#ffae22', 1.1);
  facet('M0 -14 L4 -5 L0 1 L-4 -5Z M-14 -4L-4 -5L0 1Z M0 1L-9 12L-7 4Z', '#fff7a1');
  facet('M0 1L14 -4L7 4L9 13Z M0 1L0 9L-9 13Z', '#f989135e');
  facet('M-3 -7L0 -13 M-12 -3L-7 -4', null, 'white', 2);
  star(8, -5, 4, '#fff');
  C.restore();
}
function cup(x, y) {
  C.save();
  C.translate(x, y);
  C.lineJoin = 'round';
  const gold = metal(-10, 20, '#ff9123', '#fff798', '#ffd941', '#f99b12', '#ffe775');
  for (let s of [-1, 1]) {
    C.save();
    C.scale(s, 1);
    const handle = 'M8 -10H14Q18 0 6 2';
    facet(handle, null, '#9b4827', 4);
    facet(handle, null, grad(-10, 12, '#ffef7a', '#ffad15', '#e87816'), 2.7);
    C.restore();
  }
  box(-3, 0, 6, 11, 2, gold);
  box(-8, 8, 16, 5, 2, gold, '#ca6e26');
  box(-10, 11, 20, 5, 2, grad(11, 5, '#ce9278', '#864769', '#502857'));
  box(-5, 12, 10, 3, 1, gold);
  facet('M-10 -12H10Q10 5 0 6Q-10 5 -10 -12', gold, '#e57c18');
  box(-11, -14, 22, 4, 2, grad(-14, 4, '#ffffbe', '#ffd748', '#d97c17'));
  star(0, -4, 5, '#d57b10', 5);
  star(0, -4.7, 4.4, '#fffab4', 5);
  star(-7, -12, 4, 'white');
  C.restore();
}
const toolIcons = ['knife', 'hammer', 'magnet'].map((name) => {
  const img = document.createElement('img');
  img.src = 'assets/' + name + '.webp';
  return img;
});
function paintTool(icon, i, size, offset) {
  C.translate(offset, offset);
  if (i === 2) {
    C.rotate(-0.38);
    size *= 0.82;
  }
  C.drawImage(icon, -size / 2, -size / 2, size, size);
}

function bubbleTool(i, active) {
  C.save();
  C.lineCap = 'round';
  C.lineJoin = 'round';
  const frame = active ? 'toolActive' : i ? 'hammerFrame' : 'knifeFrame';
  if (jellyImage(frame, -24, -24, 49, 49)) {
    if (active) {
      C.beginPath();
      C.roundRect(-22, -22, 41, 40, 9);
      C.strokeStyle = '#fff3a1';
      C.lineWidth = 2;
      C.stroke();
    }
    const icon = toolIcons[i];
    if (icon.naturalWidth) {
      paintTool(icon, i, 33, -1.5);
      C.restore();
      return;
    }
  }
  dot(0, 2, 22, '#11367799');
  const glass = C.createRadialGradient(-4, -6, 2, 0, 0, 22);
  ['#66cfff', '#266bbe', '#62dfff', '#daffff'].forEach((v, k) =>
    glass.addColorStop([0, 0.7, 0.93, 1][k], v),
  );
  dot(0, 0, 22, glass);
  if (active) {
    C.lineWidth = 3;
    C.strokeStyle = '#ffdf48';
    C.stroke();
  }
  facet('M-17 -7Q-15 -13 -9 -16', null, '#ffffffcd', 2.7);
  dot(-5, -18, 1.3, 'white');
  const icon = toolIcons[i];
  if (icon.naturalWidth) {
    paintTool(icon, i, 38, 0);
    C.restore();
    return;
  }
  C.rotate(0.72);
  const steel = grad(-15, 15, '#fcffff', '#b7edff', '#6b94cc', '#405288', '#9ac6ef');
  const brass = metal(-6, 12, '#ea791a', '#fff59a', '#ffc334', '#dd6717');
  box(-3.7, -2, 7.4, 19, 3, metal(-4, 8, '#9c3449', '#ff9671', '#ee553a', '#97244a'), '#462b56');
  box(-4, 13, 8, 4, 1.8, brass);
  if (i) {
    box(-14, -14, 28, 14, 4, steel, '#293b72');
    box(-9, -15, 18, 16, 3, grad(-15, 16, '#ffe475', '#ff9327', '#b83e38'), '#753151');
    box(-6, -14, 12, 14, 2, steel);
    for (const z of [-14, 9])
      box(z, -14, 5, 14, 2, grad(-14, 14, 'white', '#c4faff', '#7fa1d8', '#47659b'), '#365787');
    star(0, -7, 4, '#ffef91');
    star(-12, -13, 4, 'white');
  } else {
    facet(
      'M-5 2L-5 -12Q-5 -17 0 -21Q9 -12 6 2Z',
      metal(-5, 12, 'white', '#bceeff', '#789cda', '#f3ffff'),
      '#294578',
      1.2,
    );
    facet('M0 -20Q9 -10 6 1H3Q6 -8 0 -20', '#edffff');
    facet('M-4 -7L1 -14L3 -10L-4 -2Z', '#ffffff92');
    box(-7, 0, 14, 4, 2, brass, '#95412e');
    dot(0, 7, 1.6, '#ffe391');
    star(1, -16, 4, 'white');
  }
  C.restore();
}
// Crop the base as the tip rises, keeping the leaves at their natural scale.
export function sproutStem(x, top, height) {
  const img = imageFor('iceSprout');
  if (!img.complete || !img.naturalWidth) return false;
  const scale = 24 / 80;
  const length = Math.min(height / scale, 580);
  C.drawImage(img, 466, 40, 290, length, x - 140 * scale, top, 290 * scale, length * scale);
  // Extend long stems with the straight section below the second leaf.
  const offset = length * scale;
  if (height > offset)
    C.drawImage(img, 466, 619, 290, 122, x - 140 * scale, top + offset - 1, 290 * scale, height - offset + 1);
  return true;
}

function ice(j) {
  C.save();
  C.translate(j.x, j.y);
  C.scale((j.r + 3) / 40, (j.r + 3) / 40);
  const img = imageFor('iceSprout');
  if (img.complete && img.naturalWidth) {
    box(-35, -35, 70, 70, 10, grad(-35, 70, '#ccffff52', '#9feaff0a', '#599aff40'));
    C.globalAlpha *= 0.82;
    C.drawImage(img, 0, 192, 403, 408, -42, -42, 84, 84);
    C.restore();
    return;
  }
  C.lineJoin = 'round';
  facet(
    'M-39 -29L-29 -40H31L41 -30V30L30 41H-28L-39 31Z',
    grad(-40, 80, '#beffffa8', '#64caff22', '#5181fa99'),
    '#b9ffff',
    2,
  );
  facet('M-39 -29L-29 -40H31L41 -30L28 -26H-30Z', grad(-40, 14, '#f3ffff', '#79eaff', '#40bcf4'));
  facet('M-39 -29L-30 -26L-29 28L-39 31Z', '#8dfaffbd');
  facet('M41 -30L28 -26L29 28L41 30Z', metal(28, 13, '#51aff6', '#267fe4', '#65dcff'));
  facet('M-39 31L-29 28H29L41 30L30 41H-28Z', grad(28, 13, '#a6ffff', '#409de8', '#3160bb'));
  facet('M-29 28L-15 39L-4 29L15 40L29 28Z M28 -26L40 0L29 6Z M-28 -39L-13 -27L0 -39Z', '#ffffff50');
  box(-31, -29, 62, 59, 8, grad(-29, 59, '#d7ffff42', '#00b9ff08', '#aeffff3d'), '#d2ffffaa');
  facet('M-30 -20L-21 -28H-5L-30 -3Z M-30 4L1 -28H7L-30 10Z M7 29L29 7V14L14 29Z', '#ffffff59');
  facet('M-36 11V-26L-26 -36H-6M35 17V26L26 36', null, '#efffff', 2.8);
  star(-33, -30, 6, 'white');
  star(17, 34, 4, '#dbffff');
  C.translate(26, -24);
  dot(0, 0, 12, '#267ddcc4');
  C.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    C.rotate(Math.PI / 3);
    facet('M0 0V9M-3 5L0 7L3 5', null, 'white', 1.6);
  }
  C.restore();
}

function trampoline() {
  const age = time.now - session.impactTime;
  const flex = (x) => 7 * Math.sin(26 * age) * Math.exp(-8 * age - ((x - session.impactX) / 58) ** 2);
  C.save();
  C.lineJoin = 'round';
  box(L, 644, W - 2 * L, 21, 6, grad(644, 21, '#102755', '#293270', '#11234b'));
  box(L + 4, 658, W - 2 * L - 8, 6, 3, grad(658, 6, '#8da0ee', '#4258ad', '#182961'));
  for (let x = 34; x < 335; x += 22) {
    C.save();
    C.translate(x, 658);
    C.scale(1, (11 - flex(x)) / 11);
    const coil = 'M-5 0L6 -3L-5 -6L6 -9L-4 -12';
    facet(coil, null, '#b95533', 4);
    facet(coil, null, '#ffdf78', 2);
    C.restore();
  }
  C.beginPath();
  for (let x = L; x <= W - L; x += 3) C.lineTo(x, 644 + flex(x));
  for (let x = W - L; x >= L; x -= 3) C.lineTo(x, 650 + flex(x));
  C.closePath();
  C.fillStyle = grad(641, 11, '#8affff', '#22dcd7', '#0786bc', '#114482');
  C.fill();
  C.beginPath();
  for (let x = L; x <= W - L; x += 3) C.lineTo(x, 643 + flex(x));
  C.strokeStyle = '#b9fffb';
  C.lineWidth = 2;
  C.stroke();
  for (const x of [L, W - L - 26]) {
    box(x, 639, 26, 22, 6, grad(639, 22, '#ffe789', '#ffa323', '#e55743', '#a23653'), '#67255c');
    box(x + 4, 641, 18, 3, 1.5, '#fff5b8');
    dot(x + 13, 652, 4, '#973449');
    dot(x + 13, 651, 3, '#dbfaff');
  }
  C.restore();
}

export { bubbleTool, cup, facet, goldStar, ice, jellyBar, jellyImage, metal, trampoline };

