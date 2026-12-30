import { $ } from '../core/viewport.js';
import { items } from '../core/pet.js';
import { furniture, finishes, roomDraft, ownsRoomItem } from '../core/room.js';
import { petSound } from '../sound/effects.js';

const gem='<img class="petGem" src="assets/diamond.webp" alt="алм.">';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
let draft, preset, drag;
export function openRoom(p) {
  draft=roomDraft(p);
  preset=0;
}
export function layoutAction() {
  return {type:'layout',room:draft,index:preset};
}
export function applyDecor({key,point}) {
  preset=0;
  if (furniture[key]) {
    if (point) draft.pieces[key]=point;
    else if (draft.pieces[key]) delete draft.pieces[key];
    else draft.pieces[key]={x:furniture[key].x,y:furniture[key].y};
  } else draft[key.slice(0,-1)]=+key.at(-1);
}
export function selectPreset(i) { preset=i; }

function piece(id,point) {
  const {name,width}=furniture[id];
  const depth=id==='rug'?1:Math.round(point.y)+2;
  return `<img draggable="false" alt="${name}" class="roomPiece" data-piece="${id}" src="assets/room-${id}.webp"
    style="width:${width}%;left:${point.x}%;top:${point.y}%;--depth:${point.y}cqh;z-index:${depth}">`;
}

export function paintRoom(p,editing,preview) {
  const view=$('petView');
  const current=editing ? preset : p.place;
  if (current && !preview) {
    view.className='place'+current;
    view.replaceChildren();
    return;
  }
  const plan=editing ? draft : roomDraft(p);
  const {key,point}=preview || {};
  const pieces={...plan.pieces};
  if (key && furniture[key]) pieces[key]=point || furniture[key];
  const wall=key?.startsWith('wall')?+key.at(-1):plan.wall;
  const floor=key?.startsWith('floor')?+key.at(-1):plan.floor;
  view.className='customRoom';
  view.innerHTML=`<div class="roomWall wall${wall}"></div>
    <div class="roomFloor"><div class="roomWood floor${floor}"></div>
      ${Object.entries(pieces).map(([id,pt])=>piece(id,pt)).join('')}
      <i class="roomTarget"></i>
    </div>`;
}

export function roomPanel(p,tab) {
  const tabs={furniture:'Мебель',wall:'Обои',floor:'Пол'};
  if (p.owned.some(k=>k.startsWith('place'))) tabs.legacy='Готовые';
  const card=(id,name,cost,art,on,prop=false)=>{
    const owned=ownsRoomItem(p,id);
    const label=owned ? (on ? (prop?'Убрать':'Выбрано') : prop?'Поставить':'Выбрать') : cost+' '+gem;
    return `<button data-decor="${id}" aria-pressed="${on}" data-owned="${owned}">${art}${name}<b>${label}</b></button>`;
  };
  let cards;
  if (tab==='furniture') {
    cards=Object.entries(furniture).map(([id,{name,cost}])=>card(id,name,cost,
      `<img draggable="false" class="roomIcon" src="assets/room-${id}.webp" alt="">`,!preset && !!draft.pieces[id],true));
  } else if (tab==='legacy') {
    cards=items.place.map(([name],i)=>i && !p.owned.includes('place'+i)?'':
      `<button data-preset="${i}" aria-pressed="${i===preset}"><i class="roomIcon ${i?'place'+i:'wall0'}"></i>${i?name:'Моя комната'}</button>`);
  } else {
    cards=finishes[tab].map(([name,cost],i)=>card(tab+i,name,cost,
      `<i class="roomIcon ${tab}${i}"></i>`,!preset && draft[tab]===i));
  }
  return `<div class="roomGrip"></div><div class="petTabs">${Object.entries(tabs).map(([id,name])=>
    `<button data-tab="${id}" aria-pressed="${tab===id}">${name}</button>`).join('')}</div>
    <div class="petCards roomCards">${cards.join('')}</div>`;
}

// Measure the floor once per gesture. Moving an item never buys it or writes
// to the profile. Dropping back in the drawer puts an owned item away.
export function bindRoom(drop,refresh) {
  const host=$('petRoom');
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
  function move(e) {
    if (drag?.pointer!==e.pointerId) return;
    const d=drag;
    const item=furniture[d.id];
    if (!d.ghost) {
      if (Math.hypot(e.clientX-d.x,e.clientY-d.y)<6) return;
      if (preset) { d.previous=preset; preset=0; paintRoom(null,true); }
      d.bounds=host.querySelector('.roomFloor').getBoundingClientRect();
      d.original=host.querySelector('[data-piece="'+d.id+'"]');
      if (d.original) d.original.style.visibility='hidden';
      d.ghost=document.createElement('img');
      d.ghost.src='assets/room-'+d.id+'.webp';
      d.ghost.className='roomGhost';
      d.ghost.dataset.piece=d.id;
      d.ghost.style.width=d.bounds.width*item.width/100+'px';
      document.body.append(d.ghost);
      host.classList.add('carrying');
      petSound('drag');
    }
    const b=d.bounds, edge=item.width/2;
    const x=clamp(100*(e.clientX+d.dx-b.left)/b.width,edge,100-edge);
    const y=clamp(100*(e.clientY+d.dy-b.top)/b.height,d.id==='rug'?54:16,95);
    d.point={x,y};
    if (d.id==='rug') d.ghost.style.setProperty('--depth',y*b.height/100+'px');
    d.inside=e.clientY<b.bottom && e.clientY>b.top-b.width*.42 && e.clientX>=b.left && e.clientX<=b.right;
    const left=d.inside?b.left+x*b.width/100:e.clientX;
    const top=d.inside?b.top+y*b.height/100:e.clientY;
    d.ghost.style.transform=`translate(${left}px,${top}px) translate(-50%,-100%)`;
    d.ghost.style.opacity=d.inside?'1':'.65';
  }
  function finish(e) {
    if (!drag || (e && e.pointerId!==drag.pointer)) return;
    if (e?.type==='pointerup') move(e);
    const d=drag;
    drag=null;
    if (!d.ghost) return;
    d.ghost.remove();
    host.classList.remove('carrying');
    if (d.original) d.original.style.visibility='';
    if (e?.type==='pointerup' && (d.inside || (d.placed && e.clientY>=d.bounds.bottom))) {
      drop(d.id,d.inside?d.point:null);
    } else {
      if (d.previous) preset=d.previous;
      refresh();
    }
  }
  host.addEventListener('pointermove',move);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) host.addEventListener(type,finish);
  addEventListener('blur',()=>finish());
}
