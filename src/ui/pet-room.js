import { $ } from '../core/viewport.js';
import { guideGift } from '../core/pet.js';
import { visiblePieces, furniture, finishes, roomDraft, ownsRoomItem } from '../core/room.js';
import { petSound } from '../sound/effects.js';

const gem='<img class="petGem" src="assets/diamond.webp" alt="алм.">';
export const artPath=id=>'assets/room-'+id+'.webp'+(Object.hasOwn(furniture,id)?'?v=11':'');
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
let draft, drag, followPan, pan=100;
function scrollRoom(value) {
  const previous=pan;
  pan=clamp(value,0,100);
  if (pan!==previous && $('petRoom').dataset.panel==='') followPan?.(pan-previous);
  $('roomScroll').value=pan;
  $('petView').style.setProperty('--pan',(100-pan)+'%');
}
function placement(id) {
  const {x,y}=furniture[id];
  const worldX=x+pan-100;
  return snap(id,worldX,floorY(worldX,y)-footOffset);
}
export function openRoom(p) {
  draft=roomDraft(p);
  // Only the editable copy is aligned. Cancel leaves the saved layout untouched.
  const old=visiblePieces(draft.pieces);
  for (const [id] of old) delete draft.pieces[id];
  old.sort(([,a],[,b])=>Number(onGrid(b))-Number(onGrid(a)));
  for (const [id,pt] of old) {
    draft.pieces[id]={...snap(id,pt.x,floorY(pt.x,pt.y)-footOffset,false),flip:!!pt.flip};
  }
}
export function layoutAction() {
  return {type:'layout',room:draft,index:0};
}
export function applyDecor({key,point}) {
  if (furniture[key]) {
    if (point) draft.pieces[key]=point;
    else if (draft.pieces[key]) delete draft.pieces[key];
    else draft.pieces[key]={...placement(key),flip:false};
  } else draft[key.slice(0,-1)]=+key.at(-1);
}

// Coordinates of the baseboard in the two-screen panorama, in percent.
export const floorEdge=[[0,54.4],[58.2,34.2],[59.2,35],[60.6,35.3],[62.6,34.6],[100,54.3]];
export const roomArt=wall=>new URL(artPath(['cottage','rose','lilac'][wall])+'?v=2',document.baseURI).href;
export const floorTints=['none','brightness(.67) saturate(.72)','saturate(.31) brightness(1.35)'];
const floorClip=floorEdge.map(([x,y])=>x+'% '+y+'%').join(',')+',100% 100%,0 100%';

// Map the saved depth onto the floor below the two sloping walls.
function backEdge(x) {
  const u=(x+100)/2;
  const i=floorEdge.findIndex(([end],i)=>i>0 && end>=u);
  const [a,b]=floorEdge[i-1], [c,d]=floorEdge[i];
  // Leave clearance for the feet at the far side of the mattress.
  return b+(d-b)*(u-a)/(c-a)+9;
}
export function floorY(x,y) {
  const back=backEdge(x);
  return back+(100-back)*y/100;
}

// Grid centres use screen-width units horizontally and floor-height units vertically.
// The sprite's bottom edge sits a little above the lower tip of its diamond.
const halfW=20, halfH=8, footOffset=6.5;
const cells=[];
for (let row=0; row<7; row++) {
  const cy=86-row*halfH;
  for (let x=-80+(row%2)*halfW; x<=80; x+=2*halfW) {
    const back=backEdge(x);
    const y=100*(cy+footOffset-back)/(100-back);
    if (cy-halfH<back-9 || y<16 || y>95) continue;
    cells.push({x,y,cy});
  }
}
function onGrid(pt) {
  return cells.some(c=>c.x===pt.x && Math.abs(c.y-pt.y)<.001);
}
function snap(id,x,cy,preferVisible=true,aspect=1.28) {
  const occupied=visiblePieces(draft.pieces).filter(([key])=>key!==id);
  let nearest, best=Infinity;
  for (const c of cells) {
    if (occupied.some(([,pt])=>pt.x===c.x && Math.abs(pt.y-c.y)<.001)) continue;
    const screenX=c.x+100-pan;
    const offscreen=preferVisible && (screenX<halfW || screenX>100-halfW);
    // Honour the diamond under the pointer before comparing nearby free cells.
    const dx=x-c.x, dy=cy-c.cy;
    const inside=Math.abs(dx)/halfW+Math.abs(dy)/halfH<=1;
    const distance=dx*dx+(dy*aspect)**2+(inside?0:1e5)+(offscreen?1e6:0);
    if (distance<best) { best=distance; nearest=c; }
  }
  return {x:nearest.x,y:nearest.y};
}
function gridMarkup() {
  const edges=new Set();
  for (const {x,cy} of cells) {
    const cx=x+100;
    for (const side of [-1,1]) for (const end of [-1,1]) {
      const left=side<0 ? [cx-halfW,cy] : [cx,cy+end*halfH];
      const right=side<0 ? [cx,cy+end*halfH] : [cx+halfW,cy];
      edges.add(`M${left}L${right}`);
    }
  }
  return `<svg class="roomGrid" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="${[...edges].join('')}" fill="none" stroke="#fff5c3" stroke-width=".48" stroke-dasharray="2.85 1.45"/>
  </svg>`;
}

function piece(id,point) {
  const {name,width,rug}=furniture[id];
  const foot=floorY(point.x,point.y);
  const depth=rug?1:Math.round(foot*10)+2;
  return `<img draggable="false" alt="${name}" class="roomPiece${point.flip?' mirrored':''}${rug?' floorRug':''}" data-piece="${id}" src="${artPath(id)}"
    style="width:${width}%;left:${point.x}%;top:${foot}%;--depth:${foot}cqh;z-index:${depth}">`;
}

export function paintRoom(p,editing,preview) {
  const view=$('petView');
  const plan=editing ? draft : roomDraft(p);
  const {key,point}=preview || {};
  const pieces={...plan.pieces};
  if (key && furniture[key]) pieces[key]=point || pieces[key] || placement(key);
  const wall=key?.startsWith('wall')?+key.at(-1):plan.wall;
  const floor=key?.startsWith('floor')?+key.at(-1):plan.floor;
  view.className='customRoom';
  view.innerHTML=`<div class="roomPan">
    <div class="roomScene" style="--floor-clip:polygon(${floorClip});--room-art:url(${roomArt(wall)})">
      <div class="roomPaper"></div>
      ${floor ? `<div class="roomBoards" style="filter:${floorTints[floor]}"></div>` : ''}
      ${editing && !preview ? gridMarkup() : ''}
    </div>
    <div class="roomFloor">
      ${editing && !preview ? '<i class="roomCell" hidden aria-hidden="true"></i>' : ''}
      ${visiblePieces(pieces).map(([id,pt])=>piece(id,pt)).join('')}
      <i class="roomTarget"></i>
    </div></div>`;
  $('roomScroll').disabled=!!preview;
  scrollRoom(pan);
}

export function decorKeys(tab) {
  return Object.hasOwn(finishes,tab) ? finishes[tab].map((_,i)=>tab+i)
    : Object.keys(furniture).filter(id=>(furniture[id].tab || 'furniture')===tab);
}
export function roomPanel(p,tab,phase) {
  const tabs={furniture:'Мебель',wall:'Обои',floor:'Пол'};
  const card=(id,name,cost,art,on,prop=false)=>{
    const owned=ownsRoomItem(p,id);
    const free=guideGift(p,phase,{type:'decor',key:id});
    const label=owned ? (on ? (prop?'Убрать':'Выбрано') : prop?'Поставить':'Выбрать') : free?'Бесплатно':cost+' '+gem;
    return `<button data-decor="${id}" aria-pressed="${on}" data-owned="${owned}">${art}${name}<b class="${free && !owned?'gift':''}">${label}</b></button>`;
  };
  let cards;
  if (!Object.hasOwn(finishes,tab)) {
    cards=decorKeys(tab).map(id=>card(id,furniture[id].name,furniture[id].cost,
      `<img draggable="false" class="roomIcon" src="${artPath(id)}" alt="">`,!!draft.pieces[id],true));
  } else {
    cards=finishes[tab].map(([name,cost],i)=>card(tab+i,name,cost,
      `<i class="roomIcon ${tab}Sample" style="--room-art:url(${roomArt(tab==='wall'?i:0)});filter:${tab==='wall'?'none':floorTints[i]}"></i>`,draft[tab]===i));
  }
  return `<div class="roomHint">Перетащи на клетку · Нажми, чтобы отразить</div><div class="petTabs">${Object.entries(tabs).map(([id,name])=>
    `<button data-tab="${id}" aria-pressed="${tab===id}">${name}</button>`).join('')}</div>
    <div class="petCards roomCards">${cards.join('')}</div>`;
}

// Measure the floor once per gesture. Moving an item never buys it or writes
// to the profile. Dropping back in the drawer puts an owned item away.
export function bindRoom(drop,refresh,onPan) {
  followPan=onPan;
  const host=$('petRoom');
  const slider=$('roomScroll');
  slider.oninput=()=>scrollRoom(+slider.value);
  slider.onpointerdown=e=>e.stopPropagation();
  let swipe;
  host.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || slider.disabled || !['','place'].includes(host.dataset.panel)) return;
    if (e.target!==host && !e.target.closest('#petView')) return;
    if (e.target.closest('[data-piece]')) return;
    swipe={id:e.pointerId,x:e.clientX,pan,width:$('petView').clientWidth};
    host.setPointerCapture(e.pointerId);
  });
  host.addEventListener('pointermove',e=>{
    if (swipe?.id===e.pointerId) scrollRoom(swipe.pan-100*(e.clientX-swipe.x)/swipe.width);
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) host.addEventListener(event,e=>{
    if (swipe?.id===e.pointerId) swipe=null;
  });
  host.addEventListener('pointerdown',e=>{
    if (host.dataset.panel!=='place' || host.classList.contains('trying') || !e.isPrimary || e.button!==0) return;
    const source=e.target.closest('[data-piece],[data-decor]');
    const id=source?.dataset.piece || source?.dataset.decor;
    if (!furniture[id] || drag) return;
    e.preventDefault();
    const placed=!!source.dataset.piece;
    const b=source.getBoundingClientRect();
    drag={id,placed,pointer:e.pointerId,x:e.clientX,y:e.clientY,
      dx:placed?b.left+b.width/2-e.clientX:0,dy:placed?b.bottom-e.clientY:0};
    source.setPointerCapture(e.pointerId);
  });
  function panAtEdge(d,now) {
    if (drag!==d || !d.direction) return;
    const previous=pan;
    scrollRoom(pan+d.direction*Math.min(40,now-d.lastTime)*.095);
    d.lastTime=now;
    if (pan!==previous) {
      positionGhost(d);
      d.frame=requestAnimationFrame(t=>panAtEdge(d,t));
    } else d.direction=0;
  }
  function move(e) {
    if (drag?.pointer!==e.pointerId) return;
    const d=drag;
    const item=furniture[d.id];
    if (!d.ghost) {
      if (Math.hypot(e.clientX-d.x,e.clientY-d.y)<6) return;
      d.bounds=host.querySelector('.roomFloor').getBoundingClientRect();
      d.left=$('petView').getBoundingClientRect().left;
      d.highlight=host.querySelector('.roomCell');
      d.original=host.querySelector('[data-piece="'+d.id+'"]');
      if (d.original) d.original.style.visibility='hidden';
      d.ghost=document.createElement('img');
      d.ghost.src=artPath(d.id);
      d.ghost.className='roomGhost';
      d.ghost.classList.toggle('mirrored',!!draft.pieces[d.id]?.flip);
      if (item.rug) d.ghost.classList.add('floorRug');
      d.ghost.dataset.piece=d.id;
      d.ghost.style.width=d.bounds.width*item.width/100+'px';
      document.body.append(d.ghost);
      host.classList.add('carrying');
      petSound('drag');
    }
    const b=d.bounds;
    const local=e.clientX-d.left;
    const direction=e.clientY>=b.bottom?0:local<24?-1:local>b.width-24?1:0;
    if (e.type==='pointermove' && direction!==d.direction) {
      if (d.frame) cancelAnimationFrame(d.frame);
      d.direction=direction;
      d.lastTime=performance.now();
      if (direction) d.frame=requestAnimationFrame(t=>panAtEdge(d,t));
    }
    d.clientX=e.clientX;
    d.clientY=e.clientY;
    positionGhost(d);
  }
  function positionGhost(d) {
    const b=d.bounds, local=d.clientX-d.left;
    const x=clamp(100*(local+d.dx)/b.width+pan-100,-100,100);
    const cy=100*(d.clientY+d.dy-b.top)/b.height-(d.placed?footOffset:0);
    d.inside=d.clientY<b.bottom && d.clientY>b.top+backEdge(x)*b.height/100-b.width*.42 && local>=0 && local<=b.width;
    d.point={...snap(d.id,x,cy,true,b.height/b.width),flip:!!draft.pieces[d.id]?.flip};
    const foot=floorY(d.point.x,d.point.y);
    d.highlight.hidden=!d.inside;
    d.highlight.style.cssText=`left:${d.point.x}%;top:${foot-footOffset}%;width:${2*halfW}%;height:${2*halfH}%`;
    const left=d.inside?d.left+(d.point.x+100-pan)*b.width/100:d.clientX;
    const top=d.inside?b.top+foot*b.height/100:d.clientY;
    d.ghost.style.transform=`translate(${left}px,${top}px) translate(-50%,-100%) scaleX(var(--facing,1))`;
    d.ghost.style.opacity=d.inside?'1':'.65';
  }
  function finish(e) {
    if (!drag || (e && e.pointerId!==drag.pointer)) return;
    if (e?.type==='pointerup') move(e);
    const d=drag;
    drag=null;
    if (d.frame) cancelAnimationFrame(d.frame);
    if (!d.ghost) {
      const current=draft.pieces[d.id];
      if (d.placed && current && e?.type==='pointerup' && host.dataset.panel==='place') {
        // Replace the point so cancelling the draft leaves the saved layout intact.
        draft.pieces[d.id]={...current,flip:!current.flip};
        petSound('pick');
        refresh();
      }
      return;
    }
    d.ghost.remove();
    d.highlight.hidden=true;
    host.classList.remove('carrying');
    if (d.original) d.original.style.visibility='';
    if (e?.type==='pointerup' && (d.inside || (d.placed && e.clientY>=d.bounds.bottom))) {
      drop(d.id,d.inside?d.point:null);
    } else {
      refresh();
    }
  }
  host.addEventListener('pointermove',move);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) host.addEventListener(type,finish);
  addEventListener('blur',()=>finish());
}
