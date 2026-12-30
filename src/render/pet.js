// The same vector portrait is used for the companion, live editor and shop.
export const colors = [
  ['#ffd84a','#ed8610'],['#ff99b8','#f14b82'],['#75e4ff','#4296ea'],['#aeef86','#41be80'],
  ['#c5a5ff','#9661eb'],['#ffa975','#fa6d44'],['#ffefcc','#e2af79'],['#7cf2de','#12b6c4'],
];
export const eyes = ['#9b4b28','#278cd5','#379557','#8352bb','#e08213','#434a69'];
const bodies = [
  'M24 89C24 63 42 46 63 24Q80 4 97 24C118 46 136 63 136 89C136 120 114 138 80 138S24 120 24 89',
  'M21 81C21 42 45 21 80 21S139 42 139 81Q139 139 80 139T21 81',
  'M16 98C16 65 43 40 80 40S144 65 144 98Q144 138 80 138T16 98',
  'M22 79Q20 26 58 26H102Q140 26 138 79L139 103Q139 137 105 137H55Q21 137 21 103Z',
];
// Each packed 210×166 tile includes a two-pixel gutter. Fit the non-transparent
// portion to landmarks in portrait space, independently of live display size.
function layer(sheet,i,x,y,w,h) {
  const key = 'ID'+sheet+i;
  const u = i%4*210+1, v = Math.floor(i/4)*166+1;
  return `<g transform="translate(${x} ${y}) scale(${w/208} ${h/164})">
    <clipPath id="${key}"><rect width="208" height="164"/></clipPath>
    <g clip-path="url(#${key})">
      <image x="${-u}" y="${-v}" width="840" height="664" href="assets/pet-${sheet}.webp"/>
    </g>
  </g>`;
}
const accessory = (...args) => layer('accessories',...args);
const detail = (...args) => layer('details',...args);
const clothing = (...args) => layer('clothes',...args);
const shapes = [
  {top:0, crown:95, waist:112, hand:27},
  {top:4, crown:113, waist:116, hand:24},
  {top:15, crown:116, waist:128, hand:19},
  {top:7, crown:119, waist:118, hand:24},
];

function head(p,fit) {
  const {crown} = fit;
  const hat = p.hat || 0;
  let hair = '';
  // Tiles 6–13 contain the tuft in body palette order.
  if (p.hair===1) hair = detail(6+p.color,46,3,68,46);
  if (p.hair===2) {
    const w = crown-12;
    hair = detail(4,80-w/2,p.shape===2?6:2,w,p.shape===2?56:62);
  }
  if (p.hair===3) {
    const w = crown+45;
    hair = detail(5,80-w/2,1,w,66);
  }
  if (p.hair>3) {
    const wide = [4,7].includes(p.hair);
    const w = crown + (wide ? 33 : 12);
    hair = clothing(p.hair+6,80-w/2,wide?-10:0,w,wide?73:62);
  }
  if (hat>=4 && hat<=10) {
    const w = crown + (hat===10 ? 32 : 10);
    const h = [74,74,78,76,80,65,68][hat-4];
    // Tuck tall hair under a brim. Keep the saved hairstyle for when it comes off.
    return accessory(hat-4,80-w/2,54-h,w,h);
  }
  if (hat===11) {
    // Without hair the bases need to rest directly on the forehead.
    return hair ? hair+accessory(8,28,-19,104,48) : accessory(8,36,p.shape===0?-1:-5,88,44);
  }
  if (hat===12) return hair+accessory(9,34,-30,92,28);
  return hair+hats[hat];
}

// Fabric at the side seams, from the lit fold to the shaded back.
const fabrics = [
  null,
  [3,'#4671db','#173e92'],
  [0,'#ef4869','#a21438'], [1,'#52bffa','#1478c2'], [2,'#ffcb41','#df830c'],
  [4,'#ff83a0','#cd345e'], [5,'#c99af9','#8041bd'], [6,'#94c5ff','#467cce'],
  [7,'#96c533','#487610'], [8,'#94c435','#457814'], [9,'#425c94','#172955'],
];

function wardrobe(p,fit,body) {
  if (!p.outfit) return {back:'',front:''};
  const [tile,light,dark] = fabrics[p.outfit];
  const scarf = tile<3, dress = tile>=4 && tile<=7;
  const r = fit.waist/2;
  const left = 80-r, right = 80+r;
  const top = 94 + fit.top*.32;
  const w = 2*r + (dress?18:scarf?7:tile===9?-5:6);
  const height = scarf?44:tile===3?51:47;
  const y = top + (scarf?3:5);
  // A continuous collar turns behind both arms. Only its front arc crosses the belly.
  const back = `<defs>
    <linearGradient id="IDcloth">
      <stop stop-color="${dark}"/><stop offset=".18" stop-color="${light}"/>
      <stop offset=".78" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
    </linearGradient>
    <clipPath id="IDseam">
      <path d="${body}" transform="translate(80 95) scale(1.06 1.32) translate(-80 -95)"/>
      ${tile===3?'<ellipse cx="80" cy="135" rx="26" ry="23"/>':''}
    </clipPath>
  </defs>
  <ellipse cx="80" cy="${top+9}" rx="${r+2}" ry="14" fill="${dark}"/>`;
  const neckline = `M${left-4} ${top-2} Q80 ${top+30} ${right+4} ${top-2}`;
  const hem = scarf ? top+21 : 128;
  const base = `${neckline} V${hem} Q80 ${scarf?top+40:156} ${left-4} ${hem}Z`;
  const front = `<g clip-path="url(#IDseam)">
      <path d="${base}" fill="${dark}" opacity=".28" transform="translate(0 -1.6)"/>
      <path d="${base}" fill="url(#IDcloth)"/>
      <path d="${neckline}" fill="none" stroke="url(#IDcloth)" stroke-width="3"/>
      <path d="${neckline}" fill="none" stroke="white" opacity=".23" stroke-width="1.4"/>
    </g>
    <g${scarf||dress?'':' clip-path="url(#IDseam)"'}>
      <g class="petFabric">${clothing(tile,80-w/2,y,w,height)}</g>
    </g>`;
  return {back,front};
}

const faceWear = [
  '', accessory(10,36,58,88,41), accessory(15,35,58,90,42), accessory(7,16,45,87,52)
];
const hats = [
  '',
  detail(0,94,15,37,39),
  '<g transform="rotate(15 108 28)">'+detail(1,81,8,55,40)+'</g>',
  '<g transform="rotate(-12 74 14)">'+detail(2,43,-17,62,49)+'</g>',
];
let serial = 0;
export function portrait(p, hungry = false) {
  const id = 'jpet'+(++serial);
  const [light,dark] = colors[p.color];
  const fit = shapes[p.shape];
  const y = fit.top;
  const raised = p.outfit ? 'translate(0 5) translate(80 0) scale(.91 .80) translate(-80 0)' : '';
  const offset = p.outfit ? y*.35 : y*.48;
  const width = p.wings ? 224 : p.hand ? 202 : 178;
  const arm = (right) => {
    const x = right ? 160-fit.hand : fit.hand;
    return `<g transform="translate(${x} 88)"><g class="petArm ${right?'right':'left'}"><g class="${right?'petWave':'petPaw'}">
      ${right && p.hand ? accessory(11,1,-45,39,68) : ''}
      <ellipse cx="${right?6:-6}" cy="10" rx="10" ry="19" fill="url(#IDbody)" transform="rotate(${right?-28:28})"/>
    </g></g></g>`;
  };
  // Fill the gap below the bangs when clothing raises the face on a wide head.
  const body = p.shape===2 && p.outfit && p.hair && !(p.hat>=4 && p.hat<=10)
    ? 'M16 98C16 65 43 29 80 29S144 65 144 98Q144 138 80 138T16 98'
    : bodies[p.shape];
  const outfit = wardrobe(p,fit,body);
  const onForehead = !p.hair && (p.hat===3 || p.hat===11);
  const headY = p.outfit && !onForehead ? y*.5-5 : y;
  const eye = (x,side) => `<g class="${side}Eye" transform="translate(${x} 78)">
    <ellipse rx="19" ry="21" fill="#873425" opacity=".12" cy="2"/>
    <ellipse rx="19" ry="21" fill="#fffdf7"/>
    <g class="petPupil"><ellipse rx="13.8" ry="16.4" fill="${eyes[p.eyes]}" cy="1"/>
    <ellipse rx="11" ry="13" fill="#291932" cy="-1"/>
    <circle cx="-5" cy="-7" r="5.2" fill="white"/><circle cx="5" cy="5" r="2.2" fill="#fff"/></g>
    </g>`;
  return `<svg class="petFigure" viewBox="${80-width/2} ${62-width/2} ${width} ${width}" aria-hidden="true">
    <defs>
      <radialGradient id="IDbody" cx=".4" cy=".35" r=".65">
        <stop stop-color="${light}"/><stop offset=".54" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
      </radialGradient>
    </defs>
    ${p.wings ? '<g class="petWings">'+accessory(11+p.wings,-30,36,220,102)+'</g>' : ''}
    <g class="petBodyMotion">
      ${outfit.back}
      <path d="${body}" fill="url(#IDbody)"/>
      ${outfit.front}
      ${arm(false)}${arm(true)}
      <g transform="translate(0 ${offset}) ${raised}">
        <g class="petBlush" fill="#f54257" opacity=".41"><ellipse cx="39" cy="97" rx="10" ry="5"/><ellipse cx="121" cy="97" rx="10" ry="5"/></g>
        <g class="petEyes">${eye(59,'left')}${eye(101,'right')}</g>
        <g class="petJoy" fill="none" stroke="#542537" stroke-width="5" stroke-linecap="round">
          <path class="leftEye" d="M47 81q12-17 24 0"/><path d="M89 81q12-17 24 0"/>
        </g>
        ${faceWear[p.face||0]}
        <g class="petSmile">
          ${hungry ? '<path class="petFrown" stroke="#7f3b3b" fill="none" stroke-width="4" stroke-linecap="round" d="M71 110Q80 101 89 110M46 58L63 52M97 52L114 58"/>' : ''}
          <g class="petGrin"${hungry?' opacity="0"':''}>
            <path fill="#78223a" d="M65 102Q80 106 95 102Q91 115 80 115Q69 115 65 102"/>
            <path fill="#ff6a7c" d="M71 112Q80 105 89 112Q80 119 71 112"/>
          </g>
        </g>
        <ellipse class="petMouth" cx="80" cy="108" rx="10" ry="9" fill="#78223a"/>
      </g>
      <g transform="translate(0 ${headY})"><g class="petHairMotion">${head(p,fit)}</g></g>
    </g>
  </svg>`.replaceAll('ID',id);
}
