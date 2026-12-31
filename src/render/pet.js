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

function party(i,x,y,w,h) {
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}"
    viewBox="${i%2*256+1} ${Math.floor(i/2)*216+1} 254 214" preserveAspectRatio="none" overflow="hidden">
    <image width="512" height="432" href="assets/pet-party.webp"/>
  </svg>`;
}

function sprite(name,x,y,w,h,version='') {
  return `<image href="assets/${name}.webp${version}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
}

// Local origin is the palm. The lower corner or handle passes behind the thumb.
function held(item) {
  switch (item) {
    case 2: return `<g transform="rotate(12)">${sprite('pet-book',-10,-33,36,40)}</g>`;
    case 3: return `<g transform="rotate(17)">${sprite('pet-pizza',-19,-36,38,42)}</g>`;
    case 10: return `<g transform="rotate(14)">${sprite('pet-star-wand',-14,-57,28,66)}</g>`;
    case 11: return `<g transform="rotate(17)">${sprite('pet-sword',-18,-53,36,69)}</g>`;
    case 12: return `<g transform="rotate(9)">${sprite('pet-staff',-18,-66,37,82)}</g>`;
    case 13: return `<g transform="rotate(10)">${sprite('pet-donut',-16,-30,37,37)}</g>`;
    case 14: return `<g transform="rotate(12)">${sprite('pet-ice-cream',-15,-44,29,53)}</g>`;
    case 5: return `<g transform="rotate(10)">${sprite('pet-extinguisher',-13,-34,30,43)}</g>`;
    case 6: return `<g transform="rotate(10)">${sprite('pet-radio',-12,-36,27,44)}</g>`;
    case 7: return `<g transform="rotate(6)">${sprite('pet-medkit',-14,-28,38,36)}</g>`;
    case 8: return `<g transform="rotate(14)">${sprite('pet-scepter',-29,-55,59,58)}</g>`;
    case 9: return `<g transform="rotate(14)">${sprite('pet-lollipop',-18,-48,36,54)}</g>`;
    case 4: return `<g transform="rotate(9)">${sprite('pet-gamepad',-14,-25,45,31)}</g>`;
    default: return `<g transform="rotate(-8)">${accessory(11,-10,-53,39,68)}</g>`;
  }
}

function carryingArm(item) {
  return `<g class="petArm right holding">
    <path d="M-5 5C-9-5 1-10 9-4Q16 3 26 3C42 2 41 22 26 23Q4 23-5 5" fill="url(#IDbody)"/>
    <g transform="translate(28 12)">
      <g transform="scale(1.35)">${held(item)}</g>
      <ellipse cx="-3" cy="3" rx="9" ry="7" transform="rotate(-22)" fill="url(#IDbody)"/>
    </g>
  </g>`;
}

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
  // Compress tall styles under the crown, leaving bangs and side locks below the brim.
  const tucked = hair ? `<g transform="translate(0 ${p.hair===1?17:11}) scale(1 .82)">${hair}</g>` : '';
  const lift = hair ? 9 : 0;
  if (hat>=4 && hat<=10) {
    const w = crown + (hat===10 ? 32 : 10);
    const h = [74,74,78,76,80,65,68][hat-4];
    return tucked+accessory(hat-4,80-w/2,54-h-lift,w,h);
  }
  if (hat===13) return tucked+party(1,80-(crown+18)/2,-22-lift,crown+18,75);
  if (hat===14) return tucked+party(3,80-crown*.46,-46-lift,crown*.92,94);
  if (hat>=18) {
    // The bill and the curls sit at different depths on the forehead.
    const [name,extra,h,brim]=[
      ['fire',26,72,54],['police',17,75,54],['doctor',10,66,51],
      ['vampire',23,77,54],['clown',21,79,64],
      ['sun',19,85,54],['sea',19,85,54],['leaf',19,85,54],['moon',19,85,54],
      ['knight',12,104,55],['wizard',32,105,54],['donut',30,79,55],
    ][hat-18];
    const w=crown+extra;
    return tucked+sprite('pet-'+name+'-hat',80-w/2,brim-h-lift,w,h);
  }
  if (hat>=15) {
    const [name,w,h]=hat===15 ? ['dragon-hat',crown+18,86] :
      hat===16 ? ['pet-unicorn-hat',crown+5,95] : ['pet-cactus-hat',crown+17,86];
    return tucked+sprite(name,80-w/2,53-h-lift,w,h,'?v=2');
  }
  if (hat===11) {
    // Without hair the bases need to rest directly on the forehead.
    return hair ? hair+accessory(8,28,-19,104,48) : accessory(8,36,p.shape===0?-1:-5,88,44);
  }
  if (hat===12) return hair+accessory(9,34,-30,92,28);
  return hair+hats[hat];
}

// Each sprite includes both curved sides, the collar and the hem.
function wardrobe(p,fit) {
  if (!p.outfit) return '';
  if (p.outfit>=14) {
    const name=['fire','police','doctor','vampire','clown',
      'sun','sea','leaf','moon','knight','wizard','donut'][p.outfit-14];
    const width=fit.waist+6;
    const top=(p.outfit>=19 && p.outfit<=22 ? 93 : 89)+fit.top*.32;
    return `<g class="petFabric">${sprite('pet-'+name+'-suit',80-width/2,top,width,145-top)}</g>`;
  }
  if (p.outfit>=12) {
    const width=fit.waist+9;
    const top=91+fit.top*.32;
    const name=p.outfit===12 ? 'pet-tuxedo' : 'pet-unicorn-suit';
    return `<g class="petFabric">${sprite(name,80-width/2,top,width,146-top)}</g>`;
  }
  if (p.outfit===11) {
    const width=fit.waist+10;
    return `<g class="petFabric">${sprite('dragon-suit',80-width/2,96+fit.top*.32,width,49-fit.top*.32)}</g>`;
  }
  const i = p.outfit-1;
  const scarf = i>=1 && i<=3;
  const dress = i>=4 && i<=7;
  const width = fit.waist+(i===8?11:8);
  const top = 92+fit.top*.32+(dress?7:scarf?-2:0);
  const height = scarf ? 39 : (dress?150:147)-top;
  return `<g class="petFabric">
    <svg x="${80-width/2}" y="${top}" width="${width}" height="${height}"
         viewBox="${i%2*336+2} ${Math.floor(i/2)*144+2} 332 140" preserveAspectRatio="none" overflow="hidden">
      <image width="672" height="720" href="assets/pet-outfits.webp"/>
    </svg>
  </g>`;
}

const faceWear = [
  '', accessory(10,36,58,88,41), accessory(15,35,58,90,42), accessory(7,16,45,87,52),
  party(0,29,55,102,47), party(2,80,56,48,61), sprite('pet-nose',69,81,22,22)
];
const hats = [
  '',
  detail(0,94,15,37,39),
  '<g transform="rotate(15 108 28)">'+detail(1,81,8,55,40)+'</g>',
  '<g transform="rotate(-12 74 14)">'+detail(2,43,-17,62,49)+'</g>',
];
let serial = 0;
export function portrait(p, hungry = false, selfie = false) {
  const id = 'jpet'+(++serial);
  const [light,dark] = colors[p.color];
  const fit = shapes[p.shape];
  const y = fit.top;
  const raised = p.outfit ? 'translate(80 67.4) scale(.88) translate(-80 -78)' : '';
  const offset = p.outfit ? y*.35 : y*.48;
  const tall = [14,16,27,28].includes(p.hat);
  // Keep the lifted brim, horn and held objects inside shop thumbnails as well.
  const raisedHat = (p.hat>=4 && p.hat<=10) || p.hat>=13;
  const centerX = p.hand ? (p.wings ? 94 : 100) : 80;
  const width = p.wings ? (p.hand ? 256 : 224) : p.hand ? 232 : tall ? 216 : raisedHat ? 200 : 178;
  const centerY = tall ? 45 : raisedHat ? 52 : 62;
  const arm = (right) => {
    const x = right ? 160-fit.hand : fit.hand;
    if (selfie && !right) {
      // The free hand faces the camera. Keep the equipped prop in the other hand.
      return `<g transform="translate(${x} 88) rotate(-12)">
        <path d="M5 -4 Q-9 -9 -16 -22 C-24 -33 -39 -23 -32 -9 Q-20 12 -3 12 Q9 12 5 -4" fill="url(#IDbody)"/>
        <g transform="translate(-28 -20)">
          <path d="M-19 -3 C-20 -9 -17 -11 -14 -11 L-24 -30 C-29 -41 -16 -45 -11 -35 L-1 -15 L6 -36 C10 -47 23 -43 20 -32 L13 -9 Q24 -3 16 11 C9 24 -14 24 -18 9Z" fill="url(#IDbody)"/>
          <path d="M-15 -6Q-10 -11 -6 -3L-2 2M-5 -7Q-1 -11 4 -5M15 -6Q10 -10 3 -2Q-4 5 5 8" stroke="${dark}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".66"/>
          <path d="M-18 -33L-12 -21M13 -35L10 -26" stroke="white" opacity=".36" stroke-linecap="round" stroke-width="3"/>
        </g></g>`;
    }
    if (right && p.hand) return `<g transform="translate(${x} 88)">${carryingArm(p.hand)}</g>`;
    return `<g transform="translate(${x} 88)"><g class="petArm ${right?'right':'left'}"><g class="${right || p.hand?'petWave':'petPaw'}">
      <ellipse cx="${right?6:-6}" cy="10" rx="10" ry="19" fill="url(#IDbody)" transform="rotate(${right?-28:28})"/>
    </g></g></g>`;
  };
  // Fill the gap below the bangs when clothing raises the face on a wide head.
  const body = p.shape===2 && p.outfit && p.hair
    ? 'M16 98C16 65 43 29 80 29S144 65 144 98Q144 138 80 138T16 98'
    : bodies[p.shape];
  const onForehead = !p.hair && (p.hat===3 || p.hat===11);
  const headY = p.outfit && !onForehead ? y*.5-5 : y;
  const eye = (x,side) => `<g class="${side}Eye" transform="translate(${x} 78)">
    <ellipse rx="19" ry="21" fill="#873425" opacity=".12" cy="2"/>
    <ellipse rx="19" ry="21" fill="#fffdf7"/>
    <g class="petPupil"><ellipse rx="13.8" ry="16.4" fill="${eyes[p.eyes]}" cy="1"/>
    <ellipse rx="11" ry="13" fill="#291932" cy="-1"/>
    <circle cx="-5" cy="-7" r="5.2" fill="white"/><circle cx="5" cy="5" r="2.2" fill="#fff"/></g>
    </g>`;
  return `<svg class="petFigure" viewBox="${centerX-width/2} ${centerY-width/2} ${width} ${width}" aria-hidden="true">
    <defs>
      <radialGradient id="IDbody" cx=".4" cy=".35" r=".65">
        <stop stop-color="${light}"/><stop offset=".54" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
      </radialGradient>
    </defs>
    ${p.wings ? '<g class="petWings">'+(p.wings===4 ? sprite('dragon-wings',-32,21,224,91) : accessory(11+p.wings,-30,36,220,102))+'</g>' : ''}
    <g class="petBodyMotion">
      <path d="${body}" fill="url(#IDbody)"/>
      ${wardrobe(p,fit)}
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
            <path fill="#78223a" d="${selfie?'M62 100 Q80 107 98 100 Q94 117 80 117 Q66 117 62 100':'M65 102Q80 106 95 102Q91 115 80 115Q69 115 65 102'}" />
            <path fill="#ff6a7c" d="M71 112Q80 105 89 112Q80 119 71 112"/>
          </g>
        </g>
        <ellipse class="petMouth" cx="80" cy="108" rx="10" ry="9" fill="#78223a"/>
      </g>
      <g transform="translate(0 ${headY})"><g class="petHairMotion">${head(p,fit)}</g></g>
    </g>
  </svg>`.replaceAll('ID',id);
}
