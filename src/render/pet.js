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
const hairStyles = [
  '',
  '<path fill="url(#IDhair)" d="M56 40C49 25 73 4 84 7Q76 14 78 19Q90 5 105 17Q90 16 84 32Q97 22 107 34Q90 30 80 44Q79 32 68 35L56 44Z"/>',
  '<path fill="#75384b" d="M31 57C25 22 57 5 80 12C110 5 137 31 130 58Q119 40 101 38Q92 53 73 47Q80 44 79 36Q66 51 49 47L54 40Q41 44 31 57"/>',
  '<g fill="url(#IDhair)"><circle cx="32" cy="27" r="20"/><circle cx="128" cy="27" r="20"/><path d="M30 58Q37 11 80 14Q123 11 130 58Q105 52 85 34Q55 56 30 58"/></g>',
];
const hats = [
  '',
  '<g transform="translate(113 41) rotate(24)">'+Array.from({length:6},(_,i)=>
    '<ellipse rx="7" ry="11" cy="-10" fill="#fffdf3" transform="rotate('+i*60+')"/>').join('')+'<circle r="9" fill="#ffb626"/></g>',
  '<g transform="rotate(15 108 34)"><path fill="#e83963" d="M105 34Q75 6 76 32T105 36Q136 57 138 32T105 34"/><path fill="#ff82a2" d="M83 31Q79 13 103 33M112 31Q137 10 131 30"/><circle cx="107" cy="34" r="10" fill="#ff6289"/></g>',
  '<g transform="rotate(-13 71 20)" fill="#ffbd26"><path d="M44 3L60 17L72 -4L85 17L101 3L96 32Q73 37 49 32Z"/><circle cx="44" cy="3" r="5"/><circle cx="72" cy="-4" r="5"/><circle cx="101" cy="3" r="5"/><path fill="#ff457d" d="M72 10L78 21L72 30L66 21Z"/><path stroke="#fff4ae" stroke-width="3" d="M51 29L63 30M80 30L94 29"/></g>',
];
const clothes = [
  '',
  '<path fill="#318bdd" d="M15 111Q80 132 145 111V150H15Z"/><path stroke="white" fill="none" stroke-width="5" d="M20 120Q80 140 140 120"/>',
  '<path fill="#ca3360" d="M102 116L121 137L102 145L94 120Z"/><path fill="none" stroke="#f34765" stroke-width="14" stroke-linecap="round" d="M35 113Q80 129 125 113"/><path stroke="#ff98a4" stroke-width="4" fill="none" d="M34 111Q80 126 126 111"/>',
];
let serial = 0;
export function portrait(p, hungry = false) {
  const id = 'jpet'+(++serial);
  const [light,dark] = colors[p.color];
  const y = [0,5,18,8][p.shape];
  const body = bodies[p.shape];
  const eye = x => `<g transform="translate(${x} 78)">
    <ellipse rx="19" ry="21" fill="#873425" opacity=".12" cy="2"/>
    <ellipse rx="19" ry="21" fill="#fffdf7"/>
    <ellipse rx="13.8" ry="16.4" fill="${eyes[p.eyes]}" cy="1"/>
    <ellipse rx="11" ry="13" fill="#291932" cy="-1"/>
    <circle cx="-5" cy="-7" r="5.2" fill="white"/><circle cx="5" cy="5" r="2.2" fill="#fff"/>
    </g>`;
  return `<svg viewBox="0 -12 160 166" aria-hidden="true">
    <defs>
      <radialGradient id="IDbody" cx=".4" cy=".35" r=".65">
        <stop stop-color="${light}"/><stop offset=".54" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
      </radialGradient>
      <linearGradient id="IDhair" x2="0" y2="1">
        <stop stop-color="${p.hair === 3 ? '#ff8db8' : light}"/><stop offset="1" stop-color="${p.hair === 3 ? '#d93783' : dark}"/>
      </linearGradient>
      <clipPath id="IDclip"><path d="${body}"/></clipPath>
    </defs>
    <g fill="${dark}">
      <ellipse class="petHand" cx="25" cy="99" rx="10" ry="19" transform="rotate(31 25 99)"/>
      <ellipse class="petHand" cx="135" cy="99" rx="10" ry="19" transform="rotate(-31 135 99)"/>
    </g>
    <path d="${body}" fill="url(#IDbody)"/>
    <g transform="translate(0 ${y*.48})">
      <g fill="#f54257" opacity=".41"><ellipse cx="39" cy="97" rx="10" ry="5"/><ellipse cx="121" cy="97" rx="10" ry="5"/></g>
      <g class="petEyes">${eye(59)}${eye(101)}</g>
      ${hungry ? '<path stroke="#7f3b3b" fill="none" stroke-width="4" stroke-linecap="round" d="M71 110Q80 101 89 110M46 58L63 52M97 52L114 58"/>'
        : '<path fill="#78223a" d="M65 102Q80 106 95 102Q91 115 80 115Q69 115 65 102"/><path fill="#ff6a7c" d="M71 112Q80 105 89 112Q80 119 71 112"/>'}
    </g>
    ${p.outfit === 1 ? '<g clip-path="url(#IDclip)">'+clothes[1]+'</g>' : clothes[p.outfit||0]}
    <g transform="translate(0 ${y})">${hairStyles[p.hair]}${hats[p.hat||0]}</g>
  </svg>`.replaceAll('ID',id);
}
