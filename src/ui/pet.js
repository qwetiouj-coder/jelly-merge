import { bindPhoto } from './pet-photo.js';
import { furniture, finishes, ownsRoomItem } from '../core/room.js';
import { roomFull, decorKeys, bindRoom, openRoom, paintRoom, releaseRoom, applyDecor, layoutAction, roomPanel } from './pet-room.js';
import { bindCompanion } from './pet-companion.js';
import { petSound } from '../sound/effects.js';
import { $, main, S } from '../core/viewport.js';
import { screen, input } from '../core/state.js';
import { cleared, diamonds, getPet, updatePet, reduced } from '../core/storage.js';
import { costumes, costumePrice, tryCostume, initialLook, condition, plantStage, crops, items, rowPrices, guideGift } from '../core/pet.js';
import { homeInteracting } from './home.js';
import { animate, bindTouch, petLayout, resetPosition, bounce, welcome, eat, splash, plantDust } from './pet-motion.js';
import { guideEvent, renderGuide, say, guidePhase } from './pet-guide.js';
import { portrait } from '../render/pet.js';
import { availableSets, editor, garden, potContents, pantry, boutique, confirmBuy, icon } from './pet-panels.js';

let panel, tab, draft, pending, toastTimer, timer, lastPortrait, lastBuddy, page;
let scroll = 0, roomPage;
function equipped() {
  const p=getPet(), action=pending?.action;
  if (!action) return p;
  const sets=availableSets(p);
  if (Object.hasOwn(sets,action.type)) return tryCostume(p,sets[action.type].parts);
  if (action.type==='wear') return {...p,[action.key]:action.index};
  return p;
}
const room = () => screen.page === 'pet';
const state = () => draft ? {...draft,hat:tab==='hair'?0:draft.hat,face:tab==='eyes'?0:draft.face} : equipped();
function toast(message) {
  const box = $('petToast');
  clearTimeout(toastTimer);
  box.textContent = message;
  box.hidden = false;
  toastTimer = setTimeout(()=>box.hidden=true,2300);
}
function getLook(p, hungry) {
  return [p.color,p.eyes,p.shape,p.hair,p.outfit,p.hat,p.face,p.wings,p.hand,hungry].join('-');
}
function buddy() {
  const p = getPet(), el = $('petCompanion');
  el.hidden = !!screen.page || !p;
  if (el.hidden) return;
  const {hungry,days} = condition(p);
  const look = getLook(p,hungry);
  if (lastBuddy!==look) el.innerHTML = portrait(p,hungry);
  lastBuddy = look;
  el.style.width = (18+Math.min(5,days*.55) + (p.wings ? 3 : 0))+'cqw';
}
export function syncPet() {
  clearInterval(timer);
  if ($('petPhoto').open) $('petPhoto').close();
  if (!$('petRoom').hidden) releaseRoom();
  $('petRoom').hidden = true;
  $('petLink').hidden = screen.page!=='home' || !cleared(1);
  const home=$('petHome');
  home.hidden=!getPet();
  if (!$('petLink').hidden && getPet()) {
    home.innerHTML=portrait(getPet(),condition(getPet()).hungry);
  }
  $('petHint').hidden = $('petLink').hidden || !!getPet();
  buddy();
  if (getPet() && (!screen.page || screen.page==='home')) {
    let sad=condition(getPet()).hungry;
    timer=setInterval(()=>{
      if (!screen.page) return buddy();
      if (sad!==condition(getPet()).hungry) {
        sad=!sad;
        home.innerHTML=portrait(getPet(),sad);
      }
    },30000);
  }
}
function updateStatus() {
  const p = state();
  const editing = panel==='editor';
  const pet = getPet();
  const stats = pet && condition(pet);
  const actor = $('petActor');
  const hungry = !editing && stats?.hungry;
  const look = getLook(p,hungry);
  if (lastPortrait!==look) actor.innerHTML = portrait(p,hungry);

  lastPortrait = look;
  actor.classList.toggle('hungry',!!hungry);
  actor.style.setProperty('--size',(editing ? 48 : 34 + 21*(1-Math.exp(-stats.days/9)))+'cqw');

  const balance = $('petBalance'), name = $('petName');
  const amount = diamonds().toLocaleString('ru-RU');
  const title = editing ? (pet?'Мой блоб':'Создай блобика') : p.name;
  const frame = 'petFrame frame'+(p.frame||0)+(!editing && p.name.length>7?' longName':'');
  if (balance.textContent !== amount) balance.textContent = amount;
  if (name.textContent !== title) name.textContent = title;
  if (name.disabled !== editing) name.disabled = editing;
  if (name.className !== frame) name.className = frame;
  for (const id of ['petMeters','petDay']) if ($(id).hidden !== editing) $(id).hidden = editing;
  if (!editing) {
    for (const [id,n] of [['petFull',stats.full],['petMood',stats.happy]]) {
      if ($(id).getAttribute?.('aria-valuenow') === String(n)) continue;
      $(id).style.setProperty('--value',n+'%');
      $(id).setAttribute('aria-valuenow',n);
    }
    const day=$('petDay');
    const status=stats.paused?'Рост на паузе':hungry?'Голоден':'';
    const label='День '+(stats.days+1);
    if (day.textContent!==label+status) {
      day.textContent=label;
      if (status) day.appendChild(document.createElement('small')).textContent=status;
    }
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
  petLayout(panel+(pending?'-preview':''));
  const sheet = $('petSheet'), p = getPet();
  $('petRoom').dataset.panel = panel;
  $('petRoom').classList.toggle('trying',!!pending);
  $('petDock').hidden = panel==='editor' || panel==='place';
  paintRoom(p || initialLook,panel==='place',pending?.action.type==='decor'?pending.action:null,tab);
  for (const b of $('petDock').children) b.setAttribute('aria-pressed',String(b.dataset.panel===panel));
  sheet.hidden = !panel;
  if (pending) sheet.innerHTML = confirmBuy(pending.title,pending.cost,pending.cost-diamonds(),pending.verb,pending.action.type!=='row');
  else if (panel==='editor') {
    sheet.innerHTML = editor(draft,tab,!!p);
    const field = $('petInput');
    field.value = draft.name;
    field.oninput = () => draft.name = field.value;
    field.onkeydown = e => {
      if (e.key==='Enter' && !e.isComposing) { e.preventDefault(); field.blur(); saveLook(); }
    };
  } else if (panel==='garden') sheet.innerHTML = garden(p);
  else if (panel==='food') sheet.innerHTML = pantry(p);
  else if (panel==='place') sheet.innerHTML=roomPanel(p,tab,guidePhase(),roomPage);
  else if (panel) sheet.innerHTML = boutique(p,tab,guidePhase());
  else sheet.replaceChildren();
  if (pending?.action.type==='decor') {
    const item=furniture[pending.action.key];
    if (item?.title) sheet.querySelector('strong').textContent=item.title;
  }
  const catalog=sheet.querySelector('.petCatalog');
  if (catalog) catalog.scrollTop=scroll;
  updateStatus();
  renderGuide(p,panel,pending,tab);
}
function showPanel(next) {
  pending = null;
  $('petToast').hidden = true;
  draft = next==='editor' ? {...(getPet()||initialLook)} : null;
  tab = {editor:'shape',shop:'seed',place:'furniture'}[next];
  panel = next;
  if (next==='place') { roomPage=undefined; openRoom(getPet()); }
  guideEvent(next);
  scroll = 0;
  resetPosition();
  drawPanel();
  if (panel) animate($('petSheet'),[{transform:'translateY(25%)',opacity:0},{transform:'none',opacity:1}],220);
}
function canEnter() {
  return screen.page==='home' && cleared(1) && !$('preferences').open && !$('replaceRun').open;
}
function enter() {
  if (!canEnter()) return;
  page('pet');
  $('petRoom').hidden = false;
  main.classList.add('withPet');
  showPanel(getPet()?'':'editor');
  // Keep the garden responsive. Passive stats change on a scale of
  // minutes, and direct interactions already refresh the panel immediately.
  let nextStatus = 0;
  timer = setInterval(()=>{
    if (document.hidden || screen.platformPaused) return;
    const now = performance.now();
    if (now >= nextStatus) {
      updateStatus();
      nextStatus = now + 5000;
    }
    if (panel==='garden' && !pending) refreshGarden();
    renderGuide(getPet(),panel,pending,tab);
  },500);
  animate($('petRoom'),[{opacity:0},{opacity:1}],220);
  welcome();
  if (getPet() && condition(getPet()).hungry) say('Покорми меня, пожалуйста!');
}
function exit() {
  if (!room()) return;
  clearTimeout(toastTimer);
  resetPosition();
  main.classList.remove('withPet');
  page('home');
  animate($('home'),[{opacity:0},{opacity:1}],230);
  if (getPet()) animate($('petHome'),[
    {transform:'translateX(-55vw) rotate(25deg)'},
    {transform:'translateX(4vw) rotate(-8deg)',offset:.75},
    {transform:'none'}],560);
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
  if (created) welcome();
}
// Browsing never equips a piece, moves furniture or spends currency.
function browse(delta) {
  if (!pending || pending.action.type==='row') return;
  const p=getPet(),current=pending.action;
  const next=(list,value)=>list[(list.indexOf(value)+delta+list.length)%list.length];
  if (panel==='place') {
    const key=next(decorKeys(tab),current.key);
    roomPage=key;
    const item=furniture[key];
    const [name,cost]=item?[item.name,item.cost]:finishes[tab][+key.at(-1)];
    const owned=ownsRoomItem(p,key);
    ask({type:'decor',key},name,owned?0:cost,owned?'Выбрать':null);
  } else if (tab==='sets') {
    const sets=availableSets(p);
    const type=next(Object.keys(sets),current.type);
    const cost=type==='dragon'?0:costumePrice(p,type);
    ask({type},'Комплект «'+sets[type].name+'»',cost,cost?null:'Надеть');
  } else if (tab==='seed') {
    const index=(current.index+delta+crops.length)%crops.length;
    ask({type:'seed',index},crops[index].name+' · 1 семечко',crops[index].price);
  } else {
    const list=items[tab].flatMap(([,price],i)=>i && (price!==null || p.owned.includes(tab+i))?[i]:[]);
    const index=next(list,current.index);
    const [name,cost]=items[tab][index];
    const owned=p.owned.includes(tab+index);
    ask({type:'wear',key:tab,index},name,owned?0:cost,owned?'Выбрать':null);
  }
  if (panel==='shop' && tab!=='seed') animate($('petActor').firstElementChild,[
    {transform:'translateX('+delta*12+'%) scale(.91)',opacity:.5},{transform:'none',opacity:1}
  ],210);
}
function ask(action,title,cost,verb=null) {
  resetPosition();
  if (guideGift(getPet(),guidePhase(),action)) cost=0;
  pending = {action:{...action,expectedCost:cost},title,cost,verb};
  drawPanel();
}
function drop(food,crop,button,point) {
  $('petToast').hidden=true;
  if (food) {
    if (condition(getPet()).full>=100) {
      if (guideEvent('feed')) {
        petSound('pick');
        bounce();
        drawPanel();
      } else say('Я уже сыт!');
      return;
    }
    if (!commit({type:'feed',index:crop})) return;
    guideEvent('feed');
    drawPanel();
    eat(crop+2,point);
    say('Ням-ням! Спасибо!');
    return;
  }
  const index=Number(button.dataset.pot);
  if (!commit({type:'plant',index,crop})) return;
  guideEvent('plant',index);
  plantDust(button.getBoundingClientRect());
  drawPanel();
}
function potClick(index,button) {
  const pot = getPet().pots[index];
  const stage = plantStage(pot);
  if (stage===-1) return toast('Перетащи семена в горшок');
  if (stage===1 || stage===2) return toast('Растёт · '+crops[pot.crop].name);
  const type = stage===0?'water':'pick';
  if (!commit({type,index})) return;
  if (type==='pick') guideEvent('pick',index);
  const rect = button.getBoundingClientRect();
  drawPanel();
  petSound(type);
  if (type==='pick') {
    fly(pot.crop+2,rect,$('petDock').children[1].getBoundingClientRect());
    toast(crops[pot.crop].name+' · +1');
  }
  if (type==='water' && !reduced.matches) {
    const el = $('petSheet').querySelector('[data-pot="'+index+'"]');
    splash(rect);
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
function decorate(key,point=null) {
  if (panel!=='place' || pending) return;
  const action={type:'decor',key,point};
  const item=furniture[key];
  if (item && roomFull(key)) return toast("Сначала освободи место на полу");
  if (!ownsRoomItem(getPet(),key)) {
    const [name,cost]=item ? [item.name,item.cost] : finishes[key.slice(0,-1)][+key.at(-1)];
    return ask(action,name,cost);
  }
  applyDecor(action);
  guideEvent(point?'position':item?'toggle':'finish',tab);
  petSound('pick');
  drawPanel();
}

function actionClick(button) {
  const data = button.dataset;
  if (button.id==='petNext' || button.id==='petPrev') return browse(button.id==='petNext'?1:-1);
  $('petToast').hidden=true;
  if (data.action==='guide' || data.action==='skip') {
    guideEvent(data.action);
    return renderGuide(getPet(),panel,pending,tab);
  }
  if ($('petRoom').classList.contains('carrying')) return;
  if (data.action==='roomSave') {
    if (pending || panel!=='place' || !commit(layoutAction())) return;
    const complete=guideEvent('saved');
    showPanel('');
    petSound('hello');
    if (complete) say('Как уютно! Корми меня каждый день, чтобы я рос!');
    else toast('Комната сохранена');
    return;
  }
  if (data.decor) return decorate(data.decor);
  if (data.action==='back') return exit();
  if (data.action==='edit') return showPanel('editor');
  if (data.action==='save') return saveLook();
  if (data.action==='close') {
    if (!pending) return showPanel('');
    guideEvent('cancel',pending.action);
    pending=null;
  } else if (data.panel) return showPanel(panel===data.panel?'':data.panel);
  else if (data.roomPage) roomPage=data.roomPage;
  else if (data.tab) { tab=data.tab; scroll=0; roomPage=undefined; }
  else if (data.choice!==undefined) {
    draft[tab] = +data.choice;
    guideEvent('choice',tab);
    bounce();
  } else if (data.pot!==undefined) return potClick(+data.pot,button);
  else if (data.row!==undefined) {
    const index = +data.row;
    return ask({type:'row',index},'Открыть ряд '+(index+1)+'?',rowPrices[index]);
  } else if (data.action==='dragon' || Object.hasOwn(costumes,data.action)) {
    scroll=button.parentElement.scrollTop;
    const action={type:data.action};
    if (action.type!=='dragon') {
      const cost=costumePrice(getPet(),action.type);
      if (cost) return ask(action,'Комплект «'+costumes[action.type].name+'»',cost);
    }
    if (!commit(action)) return;
    bounce();
    petSound('hello');
  } else if (data.item!==undefined) {
    scroll=button.parentElement.scrollTop;
    const index=+data.item;
    if (tab==='seed') return ask({type:'seed',index},crops[index].name+' · 1 семечко',crops[index].price);
    const [title,cost]=items[tab][index];
    const action = {type:'wear',key:tab,index};
    if (cost && !getPet().owned.includes(tab+index)) return ask(action,title,cost);
    if (!commit(action)) return;
    guideEvent('bought',action);
    bounce();
  } else if (data.action==='buy' && pending) {
    const {action,cost,verb}=pending;
    if (action.type==='decor' && furniture[action.key] && roomFull(action.key)) return toast('Сначала освободи место на полу');
    if (verb && action.type==='decor') {
      pending=null;
      if (!layoutAction().room.pieces[action.key]) applyDecor(action);
      return drawPanel();
    }
    if (cost>diamonds()) return toast('Не хватает алмазов');
    if (!commit(action)) return;
    pending=null;
    guideEvent('bought',action);
    if (action.type==='decor') {
      if (!furniture[action.key] || action.point) applyDecor(action);
      petSound('pick');
    } else if (action.type==='seed') {
      toast(crops[action.index].name+' · семян '+getPet().seeds[action.index]);
    } else bounce();
  } else return;
  drawPanel();
}

export function bindPet(navigate) {
  page=navigate;
  bindCompanion();
  bindPhoto();
  bindRoom(decorate,drawPanel);
  $('petSheet').addEventListener('change',e=>{
    if (!e.target.matches('.roomPages select')) return;
    roomPage=e.target.value;
    drawPanel();
  });
  $('petLink').onclick = enter;
  $('petRoom').onclick = e=>{
    const button=e.target.closest('button');
    if (button && room() && !button.disabled) actionClick(button);
  };
  bindTouch({drop,play:moved=>{
    if (!panel) {
      guideEvent(moved?'drag':'play');
      renderGuide(getPet(),panel,pending,tab);
    }
  },toast});
  let start;
  document.addEventListener('pointerdown',e=>{
    if (canEnter() && e.isPrimary && e.button===0 && !homeInteracting()) {
      start={id:e.pointerId,x:e.clientX,y:e.clientY};
    }
  });
  document.addEventListener('pointercancel',()=>start=null);
  document.addEventListener('pointerup',e=>{
    if (!start || start.id!==e.pointerId) return;
    const dx=e.clientX-start.x, dy=e.clientY-start.y;
    start=null;
    if (canEnter() && dx>Math.max(42*S,Math.abs(dy)*1.3)) {
      input.guardUntil=performance.now()+220;
      enter();
    }
  },true);
  document.addEventListener('keydown',e=>{
    if (canEnter() && e.key==='ArrowLeft') return enter();
    if (!room() || $('petPhoto').open || $('petRoom').classList.contains('carrying')) return;
    if (pending && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      return browse(e.key==='ArrowLeft'?-1:1);
    }
    if (e.key==='Escape') {
      if (pending) {guideEvent('cancel',pending.action);pending=null;drawPanel();}
      else if (panel && getPet()) showPanel('');
      else exit();
    } else if (e.key==='ArrowRight' && e.target!==$('petInput') && panel!=='place') exit();
  });
  document.addEventListener('wheel',e=>{
    if ($('petPhoto').open || Math.abs(e.deltaX)<=Math.max(8,Math.abs(e.deltaY))) return;
    if (canEnter() && e.deltaX<0) enter();
  });
  addEventListener('storage',()=>{
    if (room() && getPet() && panel!=='editor' && !$('petRoom').classList.contains('carrying')) drawPanel();
    if (screen.page==='home') syncPet();
  });
}
