import { $ } from '../core/viewport.js';
import { guideGift } from '../core/pet.js';
import { furniture, finishes, roomDraft, ownsRoomItem } from '../core/room.js';
import { petSound } from '../sound/effects.js';

const gem='<img class="petGem" src="assets/diamond.webp" alt="алм.">';
export const artPath=id=>'assets/room-'+id+'.webp'+(Object.hasOwn(furniture,id)?'?v=4':'');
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
  return {x:x+pan-100,y};
}
export function openRoom(p) {
  draft=roomDraft(p);
}
export function layoutAction() {
  return {type:'layout',room:draft,index:0};
}
export function applyDecor({key,point}) {
  if (furniture[key]) {
    if (point) draft.pieces[key]=point;
    else if (draft.pieces[key]) delete draft.pieces[key];
    else draft.pieces[key]=placement(key);
  } else draft[key.slice(0,-1)]=+key.at(-1);
}

function piece(id,point) {
  const {name,width,rug}=furniture[id];
  const depth=rug?1:Math.round(point.y)+2;
  return `<img draggable="false" alt="${name}" class="roomPiece${point.flip?' mirrored':''}${rug?' floorRug':''}" data-piece="${id}" src="${artPath(id)}"
    style="width:${width}%;left:${point.x}%;top:${point.y}%;--depth:${point.y}cqh;z-index:${depth}">`;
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
    <div class="roomWall wall${wall}"></div><div class="roomWall leftHalf wall${wall}"></div>
    <div class="roomFloor"><div class="roomWood floor${floor}"></div><div class="roomWood leftHalf floor${floor}"></div>
      ${Object.entries(pieces).map(([id,pt])=>piece(id,pt)).join('')}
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
  const tabs={furniture:'Мебель',cozy:'Уют',lounge:'Зал',dream:'Сны',decor:'Декор',wall:'Обои',floor:'Пол'};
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
      `<i class="roomIcon ${tab}${i}"></i>`,draft[tab]===i));
  }
  return `<div class="roomHint">Нажми на предмет в комнате, чтобы отразить</div><div class="petTabs">${Object.entries(tabs).map(([id,name])=>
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
    if (pan!==previous) d.frame=requestAnimationFrame(t=>panAtEdge(d,t));
    else d.direction=0;
  }
  function move(e) {
    if (drag?.pointer!==e.pointerId) return;
    const d=drag;
    const item=furniture[d.id];
    if (!d.ghost) {
      if (Math.hypot(e.clientX-d.x,e.clientY-d.y)<6) return;
      d.bounds=host.querySelector('.roomFloor').getBoundingClientRect();
      d.left=$('petView').getBoundingClientRect().left;
      d.original=host.querySelector('[data-piece="'+d.id+'"]');
      if (d.original) d.original.style.visibility='hidden';
      d.ghost=document.createElement('img');
      d.ghost.src=artPath(d.id);
      d.ghost.className='roomGhost';
      if (item.rug) d.ghost.classList.add('floorRug');
      d.ghost.dataset.piece=d.id;
      d.ghost.style.width=d.bounds.width*item.width/100+'px';
      document.body.append(d.ghost);
      host.classList.add('carrying');
      petSound('drag');
    }
    const b=d.bounds, edge=item.width/2;
    const local=e.clientX-d.left;
    const direction=e.clientY>=b.bottom?0:local<24?-1:local>b.width-24?1:0;
    if (e.type==='pointermove' && direction!==d.direction) {
      if (d.frame) cancelAnimationFrame(d.frame);
      d.direction=direction;
      d.lastTime=performance.now();
      if (direction) d.frame=requestAnimationFrame(t=>panAtEdge(d,t));
    }
    const x=clamp(100*(local+d.dx)/b.width+pan-100,edge-100,100-edge);
    const y=clamp(100*(e.clientY+d.dy-b.top)/b.height,item.rug?54:16,95);
    d.point={x,y,flip:!!draft.pieces[d.id]?.flip};
    if (item.rug) d.ghost.style.setProperty('--depth',y*b.height/100+'px');
    d.inside=e.clientY<b.bottom && e.clientY>b.top-b.width*.42 && local>=0 && local<=b.width;
    const left=d.inside?d.left+(x+100-pan)*b.width/100:e.clientX;
    const top=d.inside?b.top+y*b.height/100:e.clientY;
    d.ghost.style.transform=`translate(${left}px,${top}px) translate(-50%,-100%) scaleX(${d.point.flip?-1:1})`;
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
