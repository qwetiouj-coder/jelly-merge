import { $ } from '../core/viewport.js';
import { guideHand } from '../core/guide.js';
import { readValue, saveValue, reduced, diamonds, getPet } from '../core/storage.js';
import { condition, plantStage, side, guideKey } from '../core/pet.js';
import { ownsRoomItem } from '../core/room.js';

// Persist lessons, not purchases. The active target is always derived from
// the actual inventory and visible panel, including after a reload.
export const guidePhase=()=>phase;
let phase = readValue(guideKey,'hello');
if (typeof phase!=='string') phase='hello';
let target, destination, hint;
let appearanceStep=0;
const choices=['shape','color','hair','eyes'];
const labels=['форму','цвет','причёску','глаза'];
const dock = name => '#petDock [data-panel="'+name+'"]';
const category = name => '#petSheet [data-tab="'+name+'"]';
const close = '#petSheet [data-action="close"]';

export function guideEvent(action,value) {
  let next=phase;
  if (action==='editor') appearanceStep=0;
  if (action==='choice' && choices.includes(value)) appearanceStep=choices.indexOf(value)+1;
  if (action==='skip') next='done';
  else if (action==='guide') next='hello';
  else if (phase!=='done') {
    if (action==='saved' && ['room','walls','floor','save'].includes(phase)) next='done';
    else if (action==='plant' && phase==='care') next='grow'+value;
    else if (action==='pick' && phase==='grow'+value) next='meal';
    else if (action==='feed' && phase==='meal') next=getPet().owned.includes('lessonSeed')?'dress':'seed';
    else if (action==='drag' && ['hello','move'].includes(phase)) next='care';
    else if (action==='play' && phase==='hello') next='move';
    else if (action==='garden' && ['hello','move'].includes(phase)) next='care';
    else if (['bought','cancel'].includes(action)) {
      if (value.type==='seed' && phase==='seed') next='dress';
      else if (value.type==='wear' && phase==='dress') next='room';
      else if (value.type==='decor') {
        if (phase==='room' && (value.point || action==='cancel')) next='walls';
        else if (phase==='walls' && value.key.startsWith('wall')) next='floor';
        else if (phase==='floor' && value.key.startsWith('floor')) next='save';
      }
    } else if (phase==='room' && action==='position') next='walls';
    else if (action==='finish' && phase==='walls' && value==='wall') next='floor';
    else if (action==='finish' && phase==='floor' && value==='floor') next='save';
  }
  if (phase===next) return;
  phase=next;
  saveValue(guideKey,phase);
  return action==='saved' || action==='feed';
}

function shopLesson(panel,tab,dress) {
  if (panel!=='shop') return [dress?'Открой магазин для примерки':'За семенами — в магазин!',dock('shop')];
  if (dress) {
    if (tab!=='hat') return ['Примерим шапку? Нажми «Шапки»',category('hat')];
    return ['Примерь ромашку или другую вещь','#petSheet [data-item="1"]'];
  }
  if (tab!=='seed') return ['Здесь продаются семена',category('seed')];
  return ['Выбери пакетик семян','#petSheet [data-item="0"]'];
}

function lesson(p,panel,pending,tab) {
  if (pending) {
    if (pending.verb) return ['Можно выбрать эту вещь','[data-action="buy"]'];
    if (pending.cost===0) return ['Это подарок! Забирай бесплатно','[data-action="buy"]'];
    const canBuy=diamonds()>=pending.cost;
    return canBuy ? ['Купить за алмазы или вернуться без покупки?','[data-action="buy"]']
      : ['Алмазы дают за уровни. Нажми «Назад»','#petSheet .petCancel'];
  }
  if (panel==='editor') {
    const next=choices[appearanceStep];
    if (!next) return ['Введи имя или оставь моё и сохрани','#petSheet [data-action="save"]'];
    if (tab!==next) return ['Теперь выбери '+labels[appearanceStep],category(next)];
    return ['Выбери '+labels[appearanceStep]+' на свой вкус','#petSheet [data-choice="1"]'];
  }
  if (panel==='place') {
    if (phase==='save') return ['Сохрани комнату. Всё можно переставить!', '[data-action="roomSave"]'];
    if (phase==='floor') return tab==='floor'
      ? ['Примерь другой цвет пола','[data-decor="floor1"]']
      : ['Выбери цвет досок во вкладке «Пол»',category('floor')];
    if (phase==='walls') return tab==='wall'
      ? ['Посмотри, как выглядят другие обои','[data-decor="wall1"]']
      : ['Поменяем обои? Здесь можно их примерить',category('wall')];
    if (phase!=='room') return ['Вернёмся к обучению?', '#roomTop [data-action="close"]'];
    if (tab!=='furniture') return ['Открой вкладку «Кровати»',category('furniture')];
    if (!ownsRoomItem(p,'bed')) return ['Тебе в подарок кровать! Нажми на неё','[data-decor="bed"]'];
    if (document.querySelector('.roomPiece[data-piece="bed"]')) return ['Перетащи вещь по полу. Чтобы убрать, тяни вниз','.roomPiece[data-piece="bed"]','.roomTarget'];
    return ['Перетащи кровать на пол','[data-decor="bed"]','.roomTarget'];
  }
  if (phase==='hello' || phase==='move') {
    if (panel) return ['Вернёмся в комнату?',close];
    if (phase==='move') return ['Перетащи меня. Двумя пальцами можно растянуть!','#petActor','#petMoveTarget'];
    return ['Привет! Коснись меня','#petActor'];
  }
  if (phase==='seed' || phase==='dress') return shopLesson(panel,tab,phase==='dress');
  if (['room','walls','floor','save'].includes(phase)) return ['Обустроим комнату! Нажми «Окружение»',dock('place')];
  return gardenLesson(p,panel,tab);
}

// Follow the pot the player actually planted, including after a reload.
// A stocked pantry or full belly must never stand in for planting a seed.
function gardenLesson(p,panel,tab) {
  const food=p.food.findIndex(Boolean);
  if (phase==='meal' && food>=0) {
    const full=condition(p).full===100;
    if (panel!=='food') return [full?'Посмотрим урожай! Нажми «Еда»':'Покорми меня! Нажми «Еда»',dock('food')];
    return [full?'Я сыт! Перетащи овощ для пробы, он останется у тебя':'Перетащи овощ ко мне',
      `[data-feed="${food}"]`,'#petActor'];
  }
  const now=Date.now();
  const stages=p.pots.slice(0,p.rows*side).map(pot=>plantStage(pot,now));
  const seed=p.seeds.findIndex(Boolean);
  const empty=stages.indexOf(-1);
  const pot=i=>`[data-pot="${i}"]`;
  let index=phase.startsWith('grow') ? +phase.slice(4) : -1;
  if (!(stages[index]>=0)) {
    if (empty>=0) {
      if (seed<0) {
        if (!diamonds() && p.owned.includes('lessonSeed') && panel!=='shop') return ['Для семян нужен алмаз. Получи его за уровень!', '#petBack'];
        return shopLesson(panel,tab,false);
      }
      if (panel!=='garden') return ['Посадим семечко! Нажми «Грядка»',dock('garden')];
      return ['Перетащи семена в пустой горшок',`[data-seed="${seed}"]`,pot(empty)];
    }
    // Clear one occupied pot first. Picking this old crop is not the lesson.
    index=[3,0,2,1].map(n=>stages.indexOf(n)).find(i=>i>=0);
  }
  if (panel!=='garden') return ['Проверим росток! Нажми «Грядка»',dock('garden')];
  if (stages[index]===3) return ['Собери урожай!',pot(index)];
  if (stages[index]===0) return ['Нажми на лейку',pot(index)+' em'];
  return ['Овощ растёт 20 секунд. Подождём!',null];
}

let frame, speechTimer;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
function clearHint() {
  cancelAnimationFrame(frame);
  clearTimeout(speechTimer);
  speechTimer=null;
  target?.classList.remove('guideFocus');
  destination?.classList.remove('guideDrop');
  $('petLesson').hidden=true;
  $('petLesson').replaceChildren();
  target=destination=hint=null;
}

// Positions are relative to the game, including when the canvas is letterboxed.
// Follow the floating actor and panel transitions without moving the hit targets.
function follow(bubble,hand) {
  const room=$('petRoom'), actor=$('petActor');
  const start=performance.now();
  let last=-100;
  function tick(now) {
    if (room.hidden) return clearHint();
    frame=requestAnimationFrame(tick);
    if (now-last<30) return;
    last=now;
    const r=room.getBoundingClientRect(), a=actor.getBoundingClientRect();
    const cx=a.left+a.width/2-r.left, cy=a.top+a.height/2-r.top;
    const w=bubble.offsetWidth, h=bubble.offsetHeight;
    const pad=r.width*.03;
    const side=room.dataset.panel==='garden';
    const below=!side && a.top-r.top-h<r.height*.11 && !room.dataset.panel;
    let x=clamp(cx-w/2,pad,r.width-w-pad);
    let y=below ? a.bottom-r.top+pad : Math.max(r.height*.115,a.top-r.top-h);
    if (room.dataset.panel==='place') {
      x=(r.width-w)/2;
      y=r.width*.165;
    } else if (side) {
      x=pad;
      y=clamp(cy-h/2,r.height*.116,$('petSheet').getBoundingClientRect().top-r.top-h-pad);
    }
    bubble.classList.toggle('below',below);
    bubble.style.transform=`translate(${x}px,${y}px)`;
    bubble.style.setProperty('--tail',clamp(cx-x,pad*2,w-pad*2)+'px');
    if (!hand) return;
    const src=target.getBoundingClientRect(), dest=destination?.getBoundingClientRect() || src;
    const t=((now-start)%(destination?1900:1300))/(destination?1900:1300);
    const u=reduced.matches?0:clamp((t-.18)/.55,0,1);
    const k=u*u*(3-2*u);
    const px=src.left+src.width/2+(dest.left+dest.width/2-src.left-src.width/2)*k-r.left;
    const py=src.top+src.height/2+(dest.top+dest.height/2-src.top-src.height/2)*k-r.top;
    const s=reduced.matches?1:1-.16*Math.sin(Math.PI*clamp((t-.08)*3,0,1));
    const catalog=target.closest('.petCatalog,.petChoices');
    if (catalog) {
      const area=catalog.getBoundingClientRect();
      if (py+r.top<area.top || py+r.top>area.bottom) {
        hand.style.opacity=0;
        return;
      }
    }
    hand.style.opacity=reduced.matches?1:clamp(Math.min(t*9,(1-t)*7),0,1);
    hand.style.transform=`translate(${px}px,${py}px) scale(${px>r.width*.74?-s:s},${s}) rotate(${py>r.height*.86?202:-24}deg)`;
  }
  tick(start);
}

function show(text,lesson,from,to) {
  clearHint();
  const box=$('petLesson');
  box.hidden=false;
  hint=document.createElement('div');
  hint.className='petCoach';
  hint.dataset.text=text;
  hint.innerHTML='<div role="status"></div>'+(lesson?'<button data-action="skip" aria-label="Пропустить обучение">×</button>':'');
  hint.firstChild.textContent=text;
  box.append(hint);
  target=from;
  destination=to;
  target?.classList.add('guideFocus');
  destination?.classList.add('guideDrop');
  let hand;
  if (target) {
    hand=document.createElement('div');
    hand.className='petFinger';
    hand.innerHTML=`<svg viewBox="-35 -15 90 100" aria-hidden="true">
      <defs><linearGradient id="glove" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#9fcff0"/></linearGradient></defs>
      <circle r="23" fill="#bbffff77"/><circle r="14" fill="#dcffff99"/>
      <path d="${guideHand}" fill="url(#glove)"/>
      <rect x="0" y="62" width="38" height="15" rx="7" fill="#ebffff"/>
      <rect x="6" y="68" width="26" height="6" rx="3" fill="#9cc9e2"/>
    </svg>`;
    box.append(hand);
  }
  follow(hint,hand);
}

export function say(text) {
  if (phase!=='done') return;
  show(text,false);
  speechTimer=setTimeout(clearHint,2400);
}

export function renderGuide(p,panel,pending,tab) {
  $('petHelp').hidden=!p || !!panel || phase!=='done';
  if ((!p && panel!=='editor') || phase==='done') {
    if (hint && (!speechTimer || !p || pending || panel==='editor')) clearHint();
    return;
  }
  const [text,from,to]=lesson(p,panel,pending,tab);
  const find=selector=>selector ? $('petRoom').querySelector(selector) : null;
  const src=find(from), dest=find(to);
  if (hint?.dataset.text===text && src===target && dest===destination) return;
  show(text,true,src,dest);
}
