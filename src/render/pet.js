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
const clothing = (...args) => layer('clothes',...args);
const shapes = [
  {top:0, crown:95, waist:101, hand:27},
  {top:4, crown:113, waist:110, hand:24},
  {top:15, crown:116, waist:123, hand:19},
  {top:7, crown:119, waist:115, hand:24},
];

function head(p,fit) {
  const {top,crown} = fit;
  const hat = p.hat || 0;
  let hair = '';
  if (p.hair === 1) hair = `<path fill="url(#IDhair)" d="M56 40C49 25 73 4 84 7Q76 14 78 19Q90 5 105 17Q90 16 84 32Q97 22 107 34Q90 30 80 44Q79 32 68 35L56 44Z"/>`;
  if (p.hair===2) hair = '<path fill="#75384b" d="M31 57C25 22 57 5 80 12C110 5 137 31 130 58Q119 40 101 38Q92 53 73 47Q80 44 79 36Q66 51 49 47L54 40Q41 44 31 57"/>';
  if (p.hair===3) hair = '<g fill="url(#IDhair)"><circle cx="32" cy="27" r="20"/><circle cx="128" cy="27" r="20"/><path d="M30 58Q37 11 80 14Q123 11 130 58Q105 52 85 34Q55 56 30 58"/></g>';
  if (p.hair>3) {
    const wide = [3,4,7].includes(p.hair);
    const w = crown + (wide ? 33 : 12);
    hair = clothing(p.hair+6,80-w/2,wide?-10:0,w,wide?73:62);
  }
  if (hat>=4 && hat<=10) {
    const w = crown + (hat===10 ? 32 : 10);
    const h = [74,74,78,76,80,65,68][hat-4];
    // Tuck tall hair under a brim. Keep the saved hairstyle for when it comes off.
    return accessory(hat-4,80-w/2,54-h,w,h);
  }
  if (hat===11) return hair+accessory(8,28,-19,104,48);
  if (hat===12) return hair+accessory(9,34,-30,92,28);
  return hair+hats[hat];
}

function wardrobe(p,fit) {
  if (!p.outfit) return '';
  const scarf = p.outfit>=2 && p.outfit<=4;
  const dress = p.outfit>=5 && p.outfit<=8;
  const w = fit.waist + (dress?22:5);
  const tile = [0,3,0,1,2,4,5,6,7,8,9][p.outfit];
  return clothing(tile,80-w/2,scarf?103:100,w,scarf?42:52);
}

const faceWear = [
  '', accessory(10,36,58,88,41), accessory(15,35,58,90,42), accessory(7,16,45,87,52)
];
const hats = [
  '',
  '<g transform="translate(113 41) rotate(24)">'+Array.from({length:6},(_,i)=>
    '<ellipse rx="7" ry="11" cy="-10" fill="#fffdf3" transform="rotate('+i*60+')"/>').join('')+'<circle r="9" fill="#ffb626"/></g>',
  '<g transform="rotate(15 108 34)"><path fill="#e83963" d="M105 34Q75 6 76 32T105 36Q136 57 138 32T105 34"/><path fill="#ff82a2" d="M83 31Q79 13 103 33M112 31Q137 10 131 30"/><circle cx="107" cy="34" r="10" fill="#ff6289"/></g>',
  '<g transform="rotate(-13 71 20)" fill="#ffbd26"><path d="M44 3L60 17L72 -4L85 17L101 3L96 32Q73 37 49 32Z"/><circle cx="44" cy="3" r="5"/><circle cx="72" cy="-4" r="5"/><circle cx="101" cy="3" r="5"/><path fill="#ff457d" d="M72 10L78 21L72 30L66 21Z"/><path stroke="#fff4ae" stroke-width="3" d="M51 29L63 30M80 30L94 29"/></g>',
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
    return `<g transform="translate(${x} 88)"><g class="${right?'petWave':'petPaw'}">
      ${right && p.hand ? accessory(11,1,-45,39,68) : ''}
      <ellipse cx="${right?6:-6}" cy="10" rx="10" ry="19" fill="url(#IDbody)" transform="rotate(${right?-28:28})"/>
    </g></g>`;
  };
  const body = bodies[p.shape];
  const eye = x => `<g transform="translate(${x} 78)">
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
      <linearGradient id="IDhair" x2="0" y2="1">
        <stop stop-color="${p.hair === 3 ? '#ff8db8' : light}"/><stop offset="1" stop-color="${p.hair === 3 ? '#d93783' : dark}"/>
      </linearGradient>
    </defs>
    ${p.wings ? '<g class="petWings">'+accessory(11+p.wings,-30,36,220,102)+'</g>' : ''}
    <path d="${body}" fill="url(#IDbody)"/>
    ${wardrobe(p,fit)}
    ${arm(false)}${arm(true)}
    <g transform="translate(0 ${offset}) ${raised}">
      <g fill="#f54257" opacity=".41"><ellipse cx="39" cy="97" rx="10" ry="5"/><ellipse cx="121" cy="97" rx="10" ry="5"/></g>
      <g class="petEyes">${eye(59)}${eye(101)}</g>
      <path class="petJoy" fill="none" stroke="#542537" stroke-width="5" stroke-linecap="round" d="M47 81q12-17 24 0M89 81q12-17 24 0"/>
      ${faceWear[p.face||0]}
      <g class="petSmile">
      ${hungry ? '<path stroke="#7f3b3b" fill="none" stroke-width="4" stroke-linecap="round" d="M71 110Q80 101 89 110M46 58L63 52M97 52L114 58"/>'
        : '<path fill="#78223a" d="M65 102Q80 106 95 102Q91 115 80 115Q69 115 65 102"/><path fill="#ff6a7c" d="M71 112Q80 105 89 112Q80 119 71 112"/>'}
      </g>
      <ellipse class="petMouth" cx="80" cy="108" rx="10" ry="9" fill="#78223a"/>
    </g>
    <g transform="translate(0 ${p.outfit?y*.5-5:y})">${head(p,fit)}</g>
  </svg>`.replaceAll('ID',id);
}
