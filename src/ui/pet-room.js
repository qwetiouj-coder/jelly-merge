import { $ } from '../core/viewport.js';
import { guideGift } from '../core/pet.js';
import { tiles, hooks, mounted, visiblePieces, furniture, finishes, roomDraft, ownsRoomItem } from '../core/room.js';
import { petSound } from '../sound/effects.js';

const gem='<img class="petGem" src="assets/diamond.webp" alt="алм.">';
// A wall change mirrors the whole view. A tap changes the object itself
// without turning the back of the shelf or cabinet away from the wall.
const directional=new Set(['pendulum','landscape','hangingShelf','cupboard']);
export function artPath(id,flip=false) {
  const alternate=flip && directional.has(id) ? '-reverse' : '';
  if (id==='gardenTwin') id='gardenSeat';
  return 'assets/room-'+id+alternate+'.webp'+(mounted(id)?'?v=16':Object.hasOwn(furniture,id)?'?v=15':'');
}
export function projection(id,point) {
  if (!mounted(id)) return {mirror:point.flip,shear:0};
  const side=point.x<corner?-1:1;
  const mirror=!directional.has(id) && point.flip ? side>0 : side<0;
  // Only compensate the residual pitch: the sprites include the side planes.
  const pitch={pendulum:.16,hangingShelf:.13,landscape:.2,cupboard:.21,wreath:.39,pupCabinet:point.flip ? .67 : .33,pupShelf:point.flip ? .66 : .34,jarsShelf:point.flip ? .71 : .29};
  return {mirror,shear:side*(pitch[id] ?? (point.flip ? .75 : .18))};
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
let draft, drag;
function placement(id) {
  if (mounted(id)) return snap(id,camera.x,camera.y-12);
  if (id==='presents' && draft.pieces.hearth) {
    const {x,y,flip}=draft.pieces.hearth;
    // Prefer the tile facing the fire, then the other adjoining tiles.
    const side=flip?20:-20;
    for (const [dx,dy] of [[side,10],[-side,10],[side,-10],[-side,-10]]) {
      const point=snap(id,x+dx,y+dy-5);
      if (point.x===x+dx && point.y===y+dy) return point;
    }
    return snap(id,x,y+5);
  }
  const {x,y}=furniture[id];
  return snap(id,camera.x+x-50,camera.y+y-28);
}
export function openRoom(p) {
  draft=alignedRoom(p);
}
export function layoutAction() {
  return {type:'layout',room:draft,index:0};
}
export function applyDecor({key,point}) {
  if (furniture[key]) {
    if (roomFull(key)) return;
    if (point) {
      draft.pieces[key]=point;
      reveal(key,point);
    }
    else if (draft.pieces[key]) delete draft.pieces[key];
    else {
      draft.pieces[key]={...placement(key),flip:false};
      reveal(key,draft.pieces[key]);
    }
  } else draft[key.slice(0,-1)]=+key.at(-1);
}

// Orthographic coordinates, 100 units to one screen width. The floor is a
// complete diamond with a narrow timber margin beyond the playable area.
const halfW=20, halfH=10, corner=20, slope=halfH/halfW;
const wallLine=x=>Math.abs(x-corner)*slope;
export const wallShear=x=>x<corner?-.5:.5;
export const roomArt=wall=>new URL(artPath(['cottage','rose','lilac'][wall])+'?v=2',document.baseURI).href;
const floorTints=['none','brightness(.67) saturate(.72)','saturate(.31) brightness(1.35)'];
const camera={x:10,y:22};
let section;
export const roomCamera=()=>({...camera});
function panTo(x,y) {
  const view=$('petView'), world=view.firstElementChild;
  if (!world || !view.clientWidth) return;
  const half=50*view.clientHeight/view.clientWidth;
  camera.x=clamp(x,-64,84);
  // At the left and right ends there is less room to pan vertically.
  const ceiling=wallLine(camera.x)-88+half;
  const base=137-Math.abs(camera.x-10)*.5-half;
  const mid=(ceiling+base)/2;
  camera.y=clamp(y,Math.min(mid,ceiling),Math.max(mid,base));
  world.style.transform=`translate3d(${-camera.x}%,${-camera.y}%,0)`;
}
function reveal(id,point) {
  const y=mounted(id)?floorY(id,point):point.y-13;
  if (Math.abs(point.x-camera.x)>38 || Math.abs(y-camera.y)>Math.min(49,44*$('petView').clientHeight/$('petView').clientWidth))
    panTo(point.x,y);
}

// The same painter is used by the room and the photo. The caller supplies
// the camera transform so the scene only needs repainting on finish changes.
export function drawRoomPlanes(ctx,image,floor) {
  const path=points=>{
    ctx.beginPath();
    for(const [x,y] of points) ctx.lineTo(x,y);
  };
  function face(color,...points) {
    path(points);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }
  function line(color,w,...points) {
    path(points);
    ctx.strokeStyle=color;
    ctx.lineWidth=w;
    ctx.stroke();
  }
  ctx.save();
  ctx.lineJoin=ctx.lineCap='round';
  // The wall panels follow the original painted skirting. Extend only
  // window-free portions of the wallpaper to the ends of the room.
  for (const side of [-1,1]) {
    const left=side<0, end=left?-106:126, k=left ? .23 : .294;
    const base=wallLine(end);
    ctx.save();
    path([[20,-76],[end,base-76],[end,base+1],[20,5]]);
    ctx.clip();
    ctx.translate(20,0);
    ctx.transform(k,side*(k*.5-.285*(left ? .232 : .352)),0,.285,0,0);
    ctx.drawImage(image,0,0,image.width,15,-484,-400,800,224);
    ctx.drawImage(image,-484,-177,800,533);
    // Reflect a slice of the same panel and match its baseboard height.
    const edge=left?-484:316;
    ctx.translate(edge,Math.abs(edge)*(left ? .232 : .352));
    ctx.transform(-1,-side*2*(left ? .232 : .352),0,1,0,0);
    ctx.translate(-edge,-Math.abs(edge)*(left ? .232 : .352));
    ctx.beginPath();
    ctx.rect(left?edge:edge-101,-400,101,800);
    ctx.clip();
    ctx.drawImage(image,0,0,image.width,15,-484,-400,800,224);
    ctx.drawImage(image,-484,-177,800,533);
    ctx.restore();
    // Raised timber caps and side posts.
    const cap=[[20,-76],[end,base-76],[end,base+1]];
    line('#934730',5,...cap);
    line('#d7824e',4,...cap);
    line('#ffcb82',1.25,[20,-77],[end,base-77],[end,base]);
  }
  const left=[-106,63],front=[0,116],right=[126,53];
  face('#83402e',left,front,[0,124],[-106,71]);
  face('#a04b32',right,front,[0,124],[126,61]);
  for (const [dy,color,w] of [[4,'#c36a42',4],[2,'#ee9d59',1.5],[7,'#723832',1.4]])
    line(color,w,[-106,63+dy],[0,116+dy],[126,53+dy]);
  ctx.save();
  path([left,[15,2.5],[20,3.8],[25,2.5],right,front]);
  ctx.clip();
  // Map both directions of the painted floor to the diamond's axes.
  ctx.translate(20,0);
  ctx.transform(.39,-.0125,.20,.69,0,0);
  ctx.filter=floorTints[floor];
  ctx.drawImage(image,-484,-177,800,533);
  ctx.restore();
  line('#ae5635',1.6,left,front,right);
  line('#ffd18a',.9,[-106,62],[0,115],[126,52]);
  ctx.restore();
}

const backdrop=document.createElement('canvas');
backdrop.className='roomScene';
backdrop.setAttribute('aria-hidden','true');
const paper=new Image();
let drawn='', finishIndex=0;
function refreshBackdrop() {
  const world=backdrop.parentElement;
  if (!world || !world.clientWidth) return;
  panTo(camera.x,camera.y);
  if (!paper.complete || !paper.naturalWidth) return;
  const scale=Math.min(6,world.clientWidth*Math.min(devicePixelRatio,2)/100);
  const key=[paper.src,finishIndex,scale].join('|');
  if (key===drawn) return;
  backdrop.width=Math.round(250*scale);
  backdrop.height=Math.round(215*scale);
  const ctx=backdrop.getContext('2d');
  ctx.scale(backdrop.width/250,backdrop.height/215);
  ctx.translate(115,83);
  drawRoomPlanes(ctx,paper,finishIndex);
  drawn=key;
}
export function releaseRoom() {
  paper.removeAttribute?.('src');
  roomResize.disconnect();
  backdrop.width=backdrop.height=0;
  drawn='';
  backdrop.remove?.();
  $('petView').replaceChildren();
}
paper.onload=refreshBackdrop;
const roomResize=new ResizeObserver(refreshBackdrop);

const cells=tiles.map(c=>({...c,cy:c.y-5}));
const sockets=hooks.map(c=>({...c,cy:wallLine(c.x)-c.y}));
const targets=id=>mounted(id)?sockets:cells;
function onGrid(id,pt) {
  return targets(id).some(c=>c.x===pt.x && c.y===pt.y);
}

export function roomFull(id) {
  return !draft.pieces[id] && visiblePieces(draft.pieces)
    .filter(([key])=>mounted(key)===mounted(id)).length>=targets(id).length;
}

function snap(id,x,cy,pieces=draft.pieces) {
  const occupied=visiblePieces(pieces).filter(([key])=>key!==id && mounted(key)===mounted(id));
  let nearest, best=Infinity;
  for (const c of targets(id)) {
    if (occupied.some(([,pt])=>pt.x===c.x && pt.y===c.y)) continue;
    const dx=x-c.x, dy=cy-c.cy;
    const inside=mounted(id)
      ? Math.abs(dx)<14 && Math.abs(dy-wallShear(c.x)*dx)<13
      : Math.abs(dx)/halfW+Math.abs(dy)/halfH<=1;
    const distance=dx*dx+dy*dy+(inside?0:1e5);
    if (distance<best) { best=distance; nearest=c; }
  }
  return nearest && {x:nearest.x,y:nearest.y};
}

// Keep valid positions and fit older rectangular layouts into free tiles.
export function alignedRoom(p) {
  const room=roomDraft(p);
  const old=visiblePieces(room.pieces);
  for (const [id] of old) delete room.pieces[id];
  old.sort(([a,p],[b,q])=>Number(onGrid(b,q))-Number(onGrid(a,p)));
  for (const [id,pt] of old) {
    // Prefer the same mounting height when an end column moves inward.
    const sameRow=mounted(id) && sockets.filter(c=>c.y===pt.y && (c.x<corner)===(pt.x<corner)
      && !visiblePieces(room.pieces).some(([key,p])=>mounted(key) && p.x===c.x && p.y===c.y));
    const match=sameRow && sameRow.sort((a,b)=>Math.abs(a.x-pt.x)-Math.abs(b.x-pt.x))[0];
    const cy=mounted(id)?wallLine(pt.x)-pt.y:pt.y-5;
    const pos=match?{x:match.x,y:match.y}:snap(id,pt.x,cy,room.pieces);
    if (pos) room.pieces[id]={...pos,flip:!!pt.flip};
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
const footOffset=id=>furniture[id].foot || 0;
export const floorY=(id,point)=>mounted(id)?wallLine(point.x)-point.y:point.y-5+footOffset(id);
const slotStyle=(x,cy)=>`left:${x}%;top:${cy}%;--slope:${wallShear(x)}`;
const wallGuides=sockets.map(({x,cy})=>`<i class="hook" style="${slotStyle(x,cy)}"></i>`).join('');

function piece(id,point) {
  const {name,width,rug}=furniture[id];
  const foot=floorY(id,point);
  const depth=mounted(id)?1:rug?2:Math.round(foot*10)+2;
  const {mirror,shear}=projection(id,point);
  const sprite=`<img draggable="false" alt="${name}" class="roomPiece${mounted(id)?' hanging':''}${mirror?' mirrored':''}${rug?' floorRug':''}" data-piece="${id}" src="${artPath(id,point.flip)}"
    style="--pitch:${shear};width:${width}%;${slotStyle(point.x,foot)};--depth:${foot}cqh;z-index:${depth}">`;
  if (id!=='hearth') return sprite;
  const light=slotStyle(point.x+(point.flip?1:-1)*width*.09,foot-width*.41);
  return sprite+`<i class="firelight" aria-hidden="true" style="${light};z-index:${depth}"></i>`;
}

export function paintRoom(p,editing,preview,tab) {
  const view=$('petView');
  const plan=editing ? draft : alignedRoom(p);
  const {key,point}=preview || {};
  const pieces={...plan.pieces};
  if (key && furniture[key] && !roomFull(key)) pieces[key]=point || pieces[key] || placement(key);
  const wall=key?.startsWith('wall')?+key.at(-1):plan.wall;
  const floor=key?.startsWith('floor')?+key.at(-1):plan.floor;
  const next=editing?tab:'';
  const hanging=next==='hanging';
  view.className='customRoom'+(hanging?' showHooks':'');
  view.innerHTML=`<div class="roomPan">
    <div class="roomFloor">
      ${editing && !preview ? grid+wallGuides : ''}
      ${editing && !preview ? '<i class="roomCell" hidden aria-hidden="true"></i>' : ''}
      ${visiblePieces(pieces).map(([id,pt])=>piece(id,pt)).join('')}
    </div></div><i class="roomTarget"></i>`;
  view.firstElementChild.prepend(backdrop);
  finishIndex=floor;
  if (paper.src!==roomArt(wall)) paper.src=roomArt(wall);
  roomResize.observe(view);
  refreshBackdrop();
  if (hanging && section!==next) {
    const nearest=sockets.reduce((a,b)=>Math.abs(a.x-camera.x)<Math.abs(b.x-camera.x)?a:b);
    panTo(clamp(camera.x,nearest.x-30,nearest.x+30),wallLine(nearest.x)-28);
  }
  if (!hanging && section==='hanging' && editing) panTo(camera.x,wallLine(camera.x)+28);
  section=next;
  if (preview && pieces[key]) reveal(key,pieces[key]);
}

export function decorKeys(tab) {
  return Object.hasOwn(finishes,tab) ? finishes[tab].map((_,i)=>tab+i)
    : Object.keys(furniture).filter(id=>(furniture[id].tab || 'furniture')===tab);
}
export function roomPanel(p,tab,phase,pageKey) {
  const tabs={furniture:'Кровати',cozy:'Мебель',hanging:'На стену',wall:'Обои',floor:'Пол'};
  const card=(id,name,cost,art,on,prop=false)=>{
    const owned=ownsRoomItem(p,id);
    const free=guideGift(p,phase,{type:'decor',key:id});
    const label=owned ? (on ? (prop?'Убрать':'Выбрано') : prop?'Поставить':'Выбрать') : free?'Бесплатно':cost+' '+gem;
    return `<button data-decor="${id}" aria-pressed="${on}" data-owned="${owned}">${art}${name}<b class="${free && !owned?'gift':''}">${label}</b></button>`;
  };
  let cards;
  let header='<div class="roomHint">Свайп — обзор · Перетащи вещь или нажми, чтобы отразить</div>';
  if (!Object.hasOwn(finishes,tab)) {
    const keys=decorKeys(tab);
    const groups=[...new Set(keys.map(id=>furniture[id].group))];
    const current=Math.max(0,groups.indexOf(furniture[pageKey]?.group));
    if (groups.length>1) {
      const arrow=(step,label)=>{
        const group=groups[(current+step+groups.length)%groups.length];
        const key=keys.find(id=>furniture[id].group===group);
        return `<button data-room-page="${key}" aria-label="${label} — ${group}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
      };
      const options=groups.map((group,i)=>{
        const id=keys.find(key=>furniture[key].group===group);
        return `<option value="${id}" ${i===current?'selected':''}>${group}</option>`;
      }).join('');
      header=`<div class="roomPages">${arrow(-1,'Назад')}<span aria-live="polite">${groups[current]} <small>${current+1} / ${groups.length} ▾</small><select aria-label="Раздел мебели">${options}</select></span>${arrow(1,'Дальше')}</div>`;
    }
    cards=keys.filter(id=>furniture[id].group===groups[current]).map(id=>card(id,furniture[id].name,furniture[id].cost,
      `<img draggable="false" class="roomIcon" src="${artPath(id)}" alt="">`,!!draft.pieces[id],true));
  } else {
    cards=finishes[tab].map(([name,cost],i)=>card(tab+i,name,cost,
      `<i class="roomIcon ${tab}Sample" style="--room-art:url(${roomArt(tab==='wall'?i:0)});filter:${tab==='wall'?'none':floorTints[i]}"></i>`,draft[tab]===i));
  }
  return `${header}<div class="petTabs">${Object.entries(tabs).map(([id,name])=>
    `<button data-tab="${id}" aria-pressed="${tab===id}">${name}</button>`).join('')}</div>
    <div class="petCards roomCards">${cards.join('')}</div>`;
}

// Measure the floor once per gesture. Moving an item never buys it or writes
// to the profile. Dropping back in the drawer puts an owned item away.
export function bindRoom(drop,refresh) {

  const host=$('petRoom'),view=$('petView');
  let swipe;
  host.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || drag || host.classList.contains('trying')) return;
    if (!['','place'].includes(host.dataset.panel)) return;
    if (e.target!==host && !view.contains(e.target)) return;
    if (e.target.closest('[data-piece]')) return;
    swipe={id:e.pointerId,x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y,unit:100/view.clientWidth};
    host.setPointerCapture(e.pointerId);
  });
  host.addEventListener('pointermove',e=>{
    if (swipe?.id!==e.pointerId) return;
    panTo(swipe.cx+(swipe.x-e.clientX)*swipe.unit,swipe.cy+(swipe.y-e.clientY)*swipe.unit);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) host.addEventListener(type,e=>{
    if (swipe?.id===e.pointerId) swipe=null;
  });
  host.addEventListener('pointerdown',e=>{
    if (host.dataset.panel!=='place' || host.classList.contains('trying') || !e.isPrimary || e.button!==0) return;
    const source=e.target.closest('[data-piece],[data-decor]');
    const id=source?.dataset.piece || source?.dataset.decor;
    if (!furniture[id] || drag || roomFull(id)) return;
    e.preventDefault();
    const placed=!!source.dataset.piece;
    const b=source.getBoundingClientRect();
    drag={id,placed,pointer:e.pointerId,x:e.clientX,y:e.clientY,
      dx:placed?b.left+b.width/2-e.clientX:0,dy:placed?(mounted(id)?b.top+b.height/2:b.bottom)-e.clientY:0};
    source.setPointerCapture(e.pointerId);
  });
  function move(e) {
    if (drag?.pointer!==e.pointerId) return;
    const d=drag;
    const item=furniture[d.id];
    if (!d.ghost) {
      if (Math.hypot(e.clientX-d.x,e.clientY-d.y)<6) return;
      d.bounds=host.querySelector('.roomFloor').getBoundingClientRect();
      d.view=view.getBoundingClientRect();
      view.classList.toggle('showHooks',mounted(d.id));
      d.bottom=$('petSheet').getBoundingClientRect().top;
      d.highlight=host.querySelector('.roomCell');
      d.original=host.querySelector('[data-piece="'+d.id+'"]');
      if (d.original) d.original.hidden=true;
      d.ghost=document.createElement('img');
      d.ghost.src=artPath(d.id,draft.pieces[d.id]?.flip);
      d.ghost.className=mounted(d.id)?'roomGhost hanging':'roomGhost';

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
    if (!d.frame && e.type==='pointermove') {
      d.last=performance.now();
      d.frame=requestAnimationFrame(t=>edgePan(d,t));
    }
  }
  function edgePan(d,t) {
    if (drag!==d) return;
    d.frame=0;
    const {left,right,top}=d.view;
    if (d.clientY>=d.bottom || d.clientY<top || d.clientX<left || d.clientX>right) return;
    const dx=d.clientX<left+22?-1:d.clientX>right-22?1:0;
    const dy=d.clientY<top+32?-1:d.clientY>d.bottom-24?1:0;
    if (!dx && !dy) return;
    const step=Math.min(40,t-d.last)*.085;
    d.last=t;
    panTo(camera.x+dx*step,camera.y+dy*step);
    positionGhost(d);
    d.frame=requestAnimationFrame(t=>edgePan(d,t));
  }
  function positionGhost(d) {
    const b=d.bounds,unit=b.width/100;
    const originX=d.view.left+d.view.width/2-camera.x*unit;
    const originY=d.view.top+d.view.height/2-camera.y*unit;
    const x=(d.clientX+d.dx-originX)/unit;
    const cy=(d.clientY+d.dy-originY)/unit-(d.placed?footOffset(d.id):0);
    const hanging=mounted(d.id);
    d.inside=d.clientY<d.bottom && d.clientY>=d.view.top && d.clientX>=d.view.left && d.clientX<=d.view.right;
    d.point={...snap(d.id,x,cy),flip:!!draft.pieces[d.id]?.flip};
    const foot=floorY(d.id,d.point);
    d.highlight.hidden=!d.inside;
    d.highlight.classList.toggle('hook',hanging);
    d.highlight.style.cssText=slotStyle(d.point.x,foot-footOffset(d.id));
    const left=d.inside?originX+d.point.x*unit:d.clientX;
    const top=d.inside?originY+foot*unit:d.clientY;
    d.ghost.style.left=left+'px';
    d.ghost.style.top=top+'px';
    const {mirror,shear}=projection(d.id,d.point);
    d.ghost.classList.toggle('mirrored',!!mirror);
    d.ghost.style.setProperty('--pitch',shear);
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
    view.classList.toggle('showHooks',section==='hanging');
    d.highlight.hidden=true;
    host.classList.remove('carrying');
    if (d.original) d.original.hidden=false;
    if (e?.type==='pointerup' && (d.inside || (d.placed && e.clientY>=d.bottom))) {
      drop(d.id,d.inside?d.point:null);
    } else {
      refresh();
    }
  }
  host.addEventListener('pointermove',move);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) host.addEventListener(type,finish);
  host.addEventListener('wheel',e=>{
    if (!['','place'].includes(host.dataset.panel) || host.classList.contains('trying') ||
        e.target.closest('#petSheet,#petDock') || e.ctrlKey) return;
    e.preventDefault();
    const scale=e.deltaMode?4:100/view.clientWidth;
    panTo(camera.x+(e.shiftKey?e.deltaY:e.deltaX)*scale,camera.y+(e.shiftKey?0:e.deltaY)*scale);
  },{passive:false});
  addEventListener('blur',()=>{swipe=null;finish();});
}
