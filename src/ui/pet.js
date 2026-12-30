import { $, main, S } from '../core/viewport.js';
import { screen, input } from '../core/state.js';
import { cleared, diamonds, getPet, updatePet, reduced } from '../core/storage.js';
import { initialLook, condition, plantStage, crops, items, rowPrices } from '../core/pet.js';
import { portrait } from '../render/pet.js';
import { editor, garden, potContents, pantry, boutique, confirmBuy, icon } from './pet-panels.js';

let panel, tab, seed, draft, pending, toastTimer, timer, lastPortrait, lastBuddy;
const room = () => screen.page === 'pet';
const state = () => draft || getPet();
const animate = (el,frames,ms) => {
  if (!reduced.matches) el.animate(frames,{duration:ms,easing:'ease-out'});
};
function toast(message) {
  const box = $('petToast');
  clearTimeout(toastTimer);
  box.textContent = message;
  box.hidden = false;
  toastTimer = setTimeout(()=>box.hidden=true,2300);
}
function getLook(p, hungry) {
  return [p.color,p.eyes,p.shape,p.hair,p.outfit,p.hat,hungry].join('-');
}
function buddy() {
  const p = getPet(), el = $('petCompanion');
  el.hidden = !!screen.page || !p;
  if (el.hidden) return;
  const {hungry,days} = condition(p);
  const look = getLook(p,hungry);
  if (lastBuddy!==look) el.innerHTML = portrait(p,hungry);
  lastBuddy = look;
  el.style.width = (10+Math.min(4,days*.5))+'cqw';
}
export function syncPet() {
  clearInterval(timer);
  $('petRoom').hidden = true;
  $('petLink').hidden = screen.page!=='map' || !cleared(1);
  $('petHint').hidden = $('petLink').hidden || !!getPet();
  buddy();
  if (!screen.page && getPet()) timer = setInterval(buddy,30000);
}
function updateStatus() {
  const p = state();
  const editing = panel==='editor';
  const stats = getPet() && condition(getPet());
  const actor = $('petActor');
  const hungry = !editing && stats?.hungry;
  const look = getLook(p,hungry);
  if (lastPortrait!==look) actor.innerHTML = portrait(p,hungry);
  lastPortrait = look;
  actor.classList.toggle('hungry',!!hungry);
  actor.style.setProperty('--size',(editing ? 48 : 34 + 21*(1-Math.exp(-stats.days/9)))+'cqw');
  $('petView').className = 'place'+(p.place||0);
  $('petBalance').textContent = diamonds().toLocaleString('ru-RU');
  $('petName').textContent = editing ? (getPet()?'Мой блоб':'Создай блобика') : p.name;
  $('petName').disabled = editing;
  $('petName').className = 'petFrame frame'+(p.frame||0);
  $('petName').classList.toggle('longName', !editing && p.name.length > 10);
  $('petMeters').hidden = $('petDay').hidden = editing;
  if (!editing) {
    for (const [id,n] of [['petFull',stats.full],['petMood',stats.happy]]) {
      $(id).style.setProperty('--value',n+'%');
      $(id).setAttribute('aria-valuenow',n);
    }
    $('petDay').textContent = stats.paused ? 'Рост на паузе · Покорми меня' :
      'День '+(stats.days+1)+(hungry?' · Хочу есть':'');
  }
}
function refreshGarden() {
  const now = Date.now();
  const p = getPet();
  for (const b of $('petSheet').querySelectorAll('[data-pot]')) {
    const pot = p.pots[+b.dataset.pot];
    if (!pot?.water) continue;
    const next = potContents(pot,now);
    if (b.dataset.contents !== next) {
      b.dataset.contents = next;
      b.innerHTML = next;
    }
  }
}
function drawPanel() {
  const sheet = $('petSheet'), p = getPet();
  $('petRoom').dataset.panel = panel;
  $('petDock').hidden = panel==='editor';
  for (const b of $('petDock').children) b.setAttribute('aria-pressed',String(b.dataset.panel===panel));
  sheet.hidden = !panel;
  if (pending) sheet.innerHTML = confirmBuy(pending.title,pending.cost);
  else if (panel==='editor') {
    sheet.innerHTML = editor(draft,tab,!!p);
    const field = $('petInput');
    field.value = draft.name;
    field.oninput = () => draft.name = field.value;
    field.onkeydown = e => {
      if (e.key==='Enter' && !e.isComposing) { e.preventDefault(); field.blur(); saveLook(); }
    };
  } else if (panel==='garden') sheet.innerHTML = garden(p,seed);
  else if (panel==='food') sheet.innerHTML = pantry(p);
  else if (panel) sheet.innerHTML = boutique(p,tab,panel==='place');
  else sheet.replaceChildren();
  updateStatus();
}
function showPanel(next) {
  pending = null;
  $('petToast').hidden = true;
  draft = next==='editor' ? {...(getPet()||initialLook)} : null;
  tab = {editor:'shape',shop:'seed',place:'place'}[next];
  panel = next;
  resetPosition();
  drawPanel();
  if (panel) animate($('petSheet'),[{transform:'translateY(25%)',opacity:0},{transform:'none',opacity:1}],220);
}
function enter() {
  if (screen.page!=='map' || main.classList.contains('skyMap') || !cleared(1) || $('replaceRun').open) return;
  screen.page = 'pet';
  $('map').inert = $('mu').inert = true;
  $('petRoom').hidden = false;
  main.classList.add('withPet');
  seed = Math.max(0,getPet()?.seeds.findIndex(n=>n>0) ?? 0);
  showPanel(getPet()?'':'editor');
  timer = setInterval(()=>{
    if (document.hidden || screen.platformPaused) return;
    updateStatus();
    if (panel==='garden' && !pending) refreshGarden();
  },500);
  animate($('petRoom'),[{transform:'translateX(-100%)'},{transform:'none'}],340);
}
function exit() {
  if (!room()) return;
  clearInterval(timer);
  clearTimeout(toastTimer);
  resetPosition();
  screen.page = 'map';
  $('map').inert = $('mu').inert = false;
  $('petRoom').hidden = true;
  $('petHint').hidden = !!getPet();
  main.classList.remove('withPet');
  animate($('map'),[{transform:'translateX(60%)',opacity:0},{transform:'none',opacity:1}],270);
}
function commit(action) {
  if (updatePet(action)) return true;
  toast('Не удалось сохранить. Проверь прогресс и баланс');
  return false;
}
function saveLook() {
  if (!draft.name.trim()) return toast('Дай блобику имя');
  const created = !getPet();
  if (!commit({type:created?'create':'edit',look:draft})) return;
  showPanel('');
  bounce();
  if (created) toast('На грядке тебя ждут 4 семечка!');
}
function ask(action,title,cost) {
  if (cost > diamonds()) return toast('Не хватает алмазов');
  pending = {action,title,cost};
  drawPanel();
}
function potClick(index,button) {
  const p = getPet(), pot = p.pots[index];
  const stage = plantStage(pot);
  if (stage===-1 && !p.seeds[seed]) return toast('Выбери другие семена или загляни в магазин');
  if (stage===1 || stage===2) return toast('Растёт · '+crops[pot.crop].name);
  const type = stage===-1?'plant':stage===0?'water':'pick';
  if (!commit({type,index,crop:seed})) return;
  const rect = button.getBoundingClientRect();
  if (type==='plant' && !getPet().seeds[seed]) seed = Math.max(0,getPet().seeds.findIndex(n=>n>0));
  drawPanel();
  if (type==='pick') {
    fly(pot.crop+2,rect,$('petDock').children[1].getBoundingClientRect());
    toast(crops[pot.crop].name+' · +1');
  }
  if (type==='water' && !reduced.matches) {
    const el = $('petSheet').querySelector('[data-pot="'+index+'"]');
    el.dataset.contents = potContents(getPet().pots[index], Date.now());
    el.insertAdjacentHTML('beforeend','<em class="pour">'+icon(1)+'</em>');
  }
}
function fly(tile,start,end) {
  if (reduced.matches) return;
  const art = document.createElement('div');
  art.className = 'petFly';
  art.innerHTML = icon(tile);
  const pos = r => 'translate('+(r.x+r.width/2)+'px,'+(r.y+r.height/2)+'px) translate(-50%,-50%)';
  document.body.append(art);
  art.animate([{transform:pos(start)},{transform:pos(end)+' scale(.35) rotate(45deg)'}],
    {duration:430,easing:'ease-in'}).onfinish = ()=>art.remove();
}
function actionClick(button) {
  const data = button.dataset;
  if (data.action==='back') return exit();
  if (data.action==='edit') return showPanel('editor');
  if (data.action==='save') return saveLook();
  if (data.action==='close') {
    if (!pending) return showPanel('');
    pending=null;
  } else if (data.panel) return showPanel(panel===data.panel?'':data.panel);
  else if (data.tab) tab=data.tab;
  else if (data.choice!==undefined) {
    draft[tab] = +data.choice;
    bounce();
  } else if (data.seed!==undefined) {
    seed=+data.seed;
    if (!getPet().seeds[seed]) toast('Семена закончились');
  } else if (data.pot!==undefined) return potClick(+data.pot,button);
  else if (data.row!==undefined) {
    const index = +data.row;
    return ask({type:'row',index},'Открыть ряд '+(index+1)+'?',rowPrices[index]);
  } else if (data.item!==undefined) {
    const index=+data.item;
    if (tab==='seed') return ask({type:'seed',index},crops[index].name+' · 1 семечко',crops[index].price);
    const [title,cost]=items[tab][index];
    const action = {type:'wear',key:tab,index};
    if (cost && !getPet().owned.includes(tab+index)) return ask(action,title,cost);
    if (!commit(action)) return;
    bounce();
  } else if (data.action==='buy' && pending) {
    const {action,cost}=pending;
    if (cost>diamonds()) return toast('Не хватает алмазов');
    if (!commit(action)) return;
    pending=null;
    if (action.type==='seed') {
      seed=action.index;
      toast(crops[seed].name+' · семян '+getPet().seeds[seed]);
    } else bounce();
  } else if (data.feed!==undefined) {
    const index=+data.feed;
    if (condition(getPet()).full>=100) return toast('Я уже сыт!');
    if (!commit({type:'feed',index})) return;
    fly(index+2,button.getBoundingClientRect(),$('petActor').getBoundingClientRect());
    setTimeout(()=>{if(room()) { bounce(); toast('Вкусно!'); }},410);
  } else return;
  drawPanel();
}

function bounce() {
  animate($('petActor').firstElementChild, ['scale(1)','scale(1.19,.8)','scale(.87,1.15)','scale(1.06,.94)','scale(1)']
    .map(transform=>({transform})),480);
}
let drag, swipe;
function resetPosition() {
  drag = swipe = null;
  const el = $('petActor');
  el.style.removeProperty('left');
  el.style.removeProperty('top');
  el.style.removeProperty('animation');
  el.style.removeProperty('transform');
}
function bindTouch() {
  const el = $('petActor'), box = $('petRoom');
  box.onpointerdown = e=>{
    if (!e.isPrimary || e.button!==0) return;
    if (el.contains(e.target)) {
      const r=el.getBoundingClientRect(), base=box.getBoundingClientRect();
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,cx:r.x+r.width/2-base.x,cy:r.y+r.height/2-base.y,base,r};
      el.style.animation='none';
      el.style.left=drag.cx+'px';
      el.style.top=drag.cy+'px';
      el.setPointerCapture(e.pointerId);
    } else if (!e.target.closest('button,input,#petSheet,#petDock')) swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  box.onpointermove = e=>{
    if (drag?.id!==e.pointerId) return;
    const {base,r,cx,cy}=drag;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    const length=Math.hypot(dx,dy), angle=Math.atan2(dy,dx);
    const stretch=1+Math.min(.54,length/r.width*.8);
    if (length>6*S) drag.moved=true;
    const bottom=panel?$('petSheet').getBoundingClientRect().top:$('petDock').getBoundingClientRect().top;
    el.style.left=Math.max(r.width*.45,Math.min(base.width-r.width*.45,cx+dx))+'px';
    el.style.top=Math.max(r.height*.56,Math.min(bottom-base.y-r.height*.4,cy+dy))+'px';
    el.style.transform='rotate('+angle+'rad) scale('+stretch+','+(1/Math.sqrt(stretch))+') rotate('+(-angle)+'rad)';
  };
  box.onpointerup = e=>{
    if (drag?.id===e.pointerId) {
      const tapped=!drag.moved;
      const before=el.getBoundingClientRect();
      resetPosition();
      const after=el.getBoundingClientRect();
      animate(el,[{transform:'translate('+(before.x+before.width/2-after.x-after.width/2)+'px,'+
        (before.y+before.height/2-after.y-after.height/2)+'px)'},{transform:'none'}],550);
      bounce();
      if (tapped && !panel && condition(getPet()).hungry) toast('Покорми меня!');
      else if (tapped && !reduced.matches) {
        const heart = document.createElement('span');
        heart.className = 'petHeart';
        heart.textContent = '♥';
        heart.style.left = e.clientX+'px';
        heart.style.top = e.clientY+'px';
        document.body.append(heart);
        heart.onanimationend = ()=>heart.remove();
      }
    } else if (swipe?.id===e.pointerId) {
      if (swipe.x-e.clientX>Math.max(42*S,Math.abs(swipe.y-e.clientY)*1.3)) {
        input.guardUntil=performance.now()+240;
        exit();
      }
      swipe=null;
    }
  };
  box.onpointercancel=resetPosition;
}
export function bindPet() {
  $('petLink').onclick = enter;
  $('petRoom').onclick = e=>{
    const button=e.target.closest('button');
    if (button && room() && !button.disabled) actionClick(button);
  };
  bindTouch();
  addEventListener('keydown',e=>{
    if (!room()) return;
    if (e.key==='Escape') {
      if (pending) {pending=null;drawPanel();}
      else if (panel && getPet()) showPanel('');
      else exit();
    } else if (e.key==='ArrowRight' && e.target!==$('petInput')) exit();
  });
  addEventListener('wheel',e=>{
    if (room() && e.deltaX>8 && e.deltaX>Math.abs(e.deltaY)) exit();
  });
  addEventListener('storage',()=>{
    if (room() && getPet() && panel!=='editor') drawPanel();
  });
}
