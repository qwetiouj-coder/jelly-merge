import { $ } from '../core/viewport.js';
import { guideGift } from '../core/pet.js';
import { visiblePieces, furniture, finishes, roomDraft, ownsRoomItem } from '../core/room.js';
import { petSound } from '../sound/effects.js';

const gem='<img class="petGem" src="assets/diamond.webp" alt="алм.">';
export const artPath=id=>'assets/room-'+id+'.webp'+(Object.hasOwn(furniture,id)?'?v=13':'');
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
let draft, drag;
function placement(id) {
  const {x,y}=furniture[id];
  return snap(id,x-50,y-5);
}
export function openRoom(p) {
  draft=alignedRoom(p);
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

// The full room is 200 units wide. A unit is half a percent of view width.
const halfW=20, halfH=10, corner=20, slope=halfH/halfW;
const wallLine=x=>Math.abs(x-corner)*slope;
export const roomArt=wall=>new URL(artPath(['cottage','rose','lilac'][wall])+'?v=2',document.baseURI).href;
const floorTints=['none','brightness(.67) saturate(.72)','saturate(.31) brightness(1.35)'];

// The source panorama was painted with different vanishing angles on either
// side. Map its three planes independently, leaving the bed sprites untouched.
export const horizonAt=h=>h-150-clamp(.45*h-114,0,18);
export function drawRoomPlanes(ctx,image,floor,width,height) {
  const scale=width/200;
  const horizon=horizonAt(height/scale);
  ctx.save();
  ctx.scale(scale,scale);
  ctx.translate(100+corner,horizon);
  // Source coordinates normalized to 800 x 533, with the corner at (484,177).
  const sx=120/484, sxRight=80/316;
  const left=.232, right=.352;
  for (const side of [-1,1]) {
    const k=side<0?sx:sxRight;
    const shear=side*(k*slope-.25*(side<0?left:right));
    ctx.save();
    ctx.beginPath();
    ctx.rect(side<0?-120:-.1,-horizon,side<0?120.1:80.1,horizon+150);
    ctx.clip();
    ctx.transform(k,shear,0,.25,0,0);
    // Continue the upper edge of the wallpaper on tall screens.
    ctx.drawImage(image,0,0,image.width,12,-484,-1176,800,1000);
    ctx.drawImage(image,-484,-177,800,533);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-120,60);
  ctx.lineTo(-4.5,2.25);
  ctx.quadraticCurveTo(0,4,4.5,2.25);
  ctx.lineTo(80,40);
  ctx.lineTo(80,500);
  ctx.lineTo(-120,500);
  ctx.clip();
  const sy=.25*2*slope/(left+right);
  ctx.transform(.25,.25*slope-right*sy,0,sy,0,0);
  ctx.filter=floorTints[floor];
  // Continue the same grain across the bottom without a mirrored seam.
  const cut=437;
  ctx.drawImage(image,0,0,image.width,image.height*cut/533,-480,-177,800,cut);
  ctx.drawImage(image,0,image.height*(cut-1)/533,image.width,image.height*(534-cut)/533,
    -480,cut-178,800,97+Math.max(0,(height/scale-horizon+9)/sy-356));
  ctx.restore();
}

// Reuse the background between drags and menu changes.
const backdrop=document.createElement('canvas');
backdrop.className='roomScene';
backdrop.setAttribute('aria-hidden','true');
const paper=new Image();
let drawn='', finishIndex=0;
function refreshBackdrop() {
  const view=backdrop.parentElement;
  if (!view || !view.clientWidth || !paper.complete || !paper.naturalWidth) return;
  const density=Math.min(2,devicePixelRatio,900/view.clientWidth);
  const w=Math.round(view.clientWidth*density), h=Math.round(view.clientHeight*density);
  const key=[paper.src,finishIndex,w,h].join('|');
  if (key===drawn || !w || !h) return;
  backdrop.width=w;
  backdrop.height=h;
  drawRoomPlanes(backdrop.getContext('2d'),paper,finishIndex,w,h);
  drawn=key;
}
paper.onload=refreshBackdrop;
const roomResize=new ResizeObserver(refreshBackdrop);

const cells=[];
for (let row=0; row<13; row++) {
  const cy=15+row*halfH;
  for (let x=-80+(1-row%2)*halfW; x<=80; x+=2*halfW) {
    if (cy-halfH<wallLine(x)+4) continue;
    cells.push({x,y:cy+5,cy});
  }
}
function onGrid(pt) {
  return cells.some(c=>c.x===pt.x && c.y===pt.y);
}

function snap(id,x,cy,pieces=draft.pieces) {
  const occupied=visiblePieces(pieces).filter(([key])=>key!==id);
  let nearest, best=Infinity;
  for (const c of cells) {
    if (occupied.some(([,pt])=>pt.x===c.x && pt.y===c.y)) continue;
    const dx=x-c.x, dy=cy-c.cy;
    const inside=Math.abs(dx)/halfW+Math.abs(dy)/halfH<=1;
    const distance=dx*dx+dy*dy+(inside?0:1e5);
    if (distance<best) { best=distance; nearest=c; }
  }
  return {x:nearest.x,y:nearest.y};
}

// Older saves measured depth from the skirting board in percent. Match each
// one to a free cell once, prioritizing beds already in a valid cell.
export function alignedRoom(p) {
  const room=roomDraft(p);
  const old=visiblePieces(room.pieces);
  for (const [id] of old) delete room.pieces[id];
  old.sort(([,a],[,b])=>Number(onGrid(b))-Number(onGrid(a)));
  for (const [id,pt] of old) {
    const cy=onGrid(pt)?pt.y-5:wallLine(pt.x)+10+(80-wallLine(pt.x))*pt.y/100;
    room.pieces[id]={...snap(id,pt.x,cy,room.pieces),flip:!!pt.flip};
  }
  return room;
}

function gridMarkup() {
  // Join shared edges into uninterrupted lines with a single dash rhythm.
  const lines=new Map();
  for (const {x,cy} of cells) {
    for (const sign of [-1,1]) for (const side of [-1,1]) {
      const m=sign*slope, b=cy+side*halfH-m*x;
      const key=m+':'+b;
      const end=x-side*sign*halfW;
      const line=lines.get(key) || {m,b,lo:x,hi:x};
      line.lo=Math.min(line.lo,end);
      line.hi=Math.max(line.hi,end);
      lines.set(key,line);
    }
  }
  const path=[...lines.values()].map(({m,b,lo,hi})=>
    `M${lo+100},${m*lo+b}L${hi+100},${m*hi+b}`).join('');
  return `<svg class="roomGrid" viewBox="0 0 200 100" aria-hidden="true">
    <path d="${path}" fill="none" stroke="#fff9d6" stroke-width=".44" stroke-linecap="round" stroke-dasharray="2.4 1.327" stroke-dashoffset="1.2"/>
  </svg>`;
}
const grid=gridMarkup();

// Each anchor is the distance from the centre of the feet to the sprite bottom.
const footOffset=id=>furniture[id].foot;
export const floorY=(id,point)=>point.y-5+footOffset(id);

function piece(id,point) {
  const {name,width,rug}=furniture[id];
  const foot=floorY(id,point);
  const depth=rug?1:Math.round(foot*10)+2;
  return `<img draggable="false" alt="${name}" class="roomPiece${point.flip?' mirrored':''}${rug?' floorRug':''}" data-piece="${id}" src="${artPath(id)}"
    style="width:${width}%;left:${point.x}%;top:${foot}%;--depth:${foot}cqh;z-index:${depth}">`;
}

export function paintRoom(p,editing,preview) {
  const view=$('petView');
  const plan=editing ? draft : alignedRoom(p);
  const {key,point}=preview || {};
  const pieces={...plan.pieces};
  if (key && furniture[key]) pieces[key]=point || pieces[key] || placement(key);
  const wall=key?.startsWith('wall')?+key.at(-1):plan.wall;
  const floor=key?.startsWith('floor')?+key.at(-1):plan.floor;
  view.className='customRoom';
  view.innerHTML=`<div class="roomPan">
    <div class="roomFloor">
      ${editing && !preview ? grid : ''}
      ${editing && !preview ? '<i class="roomCell" hidden aria-hidden="true"></i>' : ''}
      ${visiblePieces(pieces).map(([id,pt])=>piece(id,pt)).join('')}
      <i class="roomTarget"></i>
    </div></div>`;
  view.firstElementChild.prepend(backdrop);
  finishIndex=floor;
  if (paper.src!==roomArt(wall)) paper.src=roomArt(wall);
  roomResize.observe(view);
  refreshBackdrop();

}

export function decorKeys(tab) {
  return Object.hasOwn(finishes,tab) ? finishes[tab].map((_,i)=>tab+i)
    : Object.keys(furniture).filter(id=>(furniture[id].tab || 'furniture')===tab);
}
export function roomPanel(p,tab,phase) {
  const tabs={furniture:'Кровати',cozy:'Мебель',wall:'Обои',floor:'Пол'};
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
      d.bounds=host.querySelector('.roomFloor').getBoundingClientRect();
      d.left=d.bounds.left-d.bounds.width;
      d.bottom=$('petSheet').getBoundingClientRect().top;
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
    d.clientX=e.clientX;
    d.clientY=e.clientY;
    positionGhost(d);
  }
  function positionGhost(d) {
    const b=d.bounds, local=d.clientX-d.left;
    const x=clamp(100*(local+d.dx)/b.width-100,-100,100);
    const cy=100*(d.clientY+d.dy-b.top)/b.height-(d.placed?footOffset(d.id):0);
    d.inside=d.clientY<d.bottom && d.clientY>b.top+wallLine(x)*b.height/100-b.width*.42 && local>=0 && local<=2*b.width;
    d.point={...snap(d.id,x,cy),flip:!!draft.pieces[d.id]?.flip};
    const foot=floorY(d.id,d.point);
    d.highlight.hidden=!d.inside;
    d.highlight.style.cssText=`left:${d.point.x}%;top:${foot-footOffset(d.id)}%;width:${2*halfW}%;height:${2*halfH}%`;
    const left=d.inside?d.left+(d.point.x+100)*b.width/100:d.clientX;
    const top=d.inside?b.top+foot*b.height/100:d.clientY;
    d.ghost.style.transform=`translate(${left}px,${top}px) translate(-50%,-100%) scaleX(var(--facing,1))`;
    d.ghost.style.opacity=d.inside?'1':'.65';
  }
  function finish(e) {
    if (!drag || (e && e.pointerId!==drag.pointer)) return;
    if (e?.type==='pointerup') move(e);
    const d=drag;
    drag=null;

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
    if (e?.type==='pointerup' && (d.inside || (d.placed && e.clientY>=d.bottom))) {
      drop(d.id,d.inside?d.point:null);
    } else {
      refresh();
    }
  }
  host.addEventListener('pointermove',move);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) host.addEventListener(type,finish);
  addEventListener('blur',()=>finish());
}
