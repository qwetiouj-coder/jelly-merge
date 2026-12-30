import { $ } from '../core/viewport.js';
import { guideHand } from '../core/guide.js';
import { readValue, saveValue, reduced } from '../core/storage.js';
import { condition, plantStage } from '../core/pet.js';

// Derive the next action from the real inventory, including after a reload.
// The guide never creates crops, consumes items, or purchases anything.
const key = 'jelly.pet.guide.v1';
let phase = readValue(key,'hello');
let target, destination, hint;
const dock = name => '#petDock [data-panel="'+name+'"]';

export function guideEvent(action) {
  let next = phase;
  if (action==='skip') next='done';
  else if (action==='guide') next='hello';
  else if (phase!=='done') {
    if (action==='feed') next='room';
    else if (action==='place' && target?.matches(dock('place'))) next='done';
    else if (phase==='hello' && action==='play') next='care';
  }
  if (phase===next) return;
  phase=next;
  saveValue(key,phase);
  return action==='place';
}

function lesson(p,panel) {
  if (phase==='hello' && panel) return ['Вернёмся в комнату?',dock(panel)];
  if (phase==='hello') return ['Привет! Коснись меня','#petActor'];
  if (phase==='room') return ['Спасибо! Нажми «Окружение»',dock('place')];
  const full = condition(p).full===100;
  const food = p.food.findIndex(Boolean);
  if (!full && food>=0) {
    if (panel!=='food') return ['Покорми меня! Нажми «Еда»',dock('food')];
    return ['Перетащи овощ ко мне',`[data-feed="${food}"]`,'#petActor'];
  }
  const now=Date.now();
  const stages=p.pots.map(pot=>plantStage(pot,now));
  const seed=p.seeds.findIndex(Boolean);
  if (full || (seed<0 && stages.every(n=>n<0))) {
    return [full?'Я сыт! Открой «Окружение»':'Семена есть в магазине. Загляни в «Окружение»',dock('place')];
  }
  if (panel!=='garden') return ['Вырастим овощ! Нажми «Грядка»',dock('garden')];
  const pot = i => `[data-pot="${i}"]`;
  if (stages.includes(3)) return ['Собери урожай!',pot(stages.indexOf(3))];
  if (stages.includes(0)) return ['Нажми на лейку',pot(stages.indexOf(0))+' em'];
  if (stages.some(n=>n>0)) return ['Подождём, пока вырастет!',null];
  return ['Перетащи семена в горшок',`[data-seed="${seed}"]`,pot(stages.indexOf(-1))];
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
    if (side) {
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

export function renderGuide(p,panel,pending) {
  $('petHelp').hidden=!p || !!panel || phase!=='done';
  if (!p || panel==='editor' || pending || phase==='done') {
    if (hint && (!speechTimer || !p || pending || panel==='editor')) clearHint();
    return;
  }
  const [text,from,to]=lesson(p,panel);
  const find=selector=>selector ? $('petRoom').querySelector(selector) : null;
  const src=find(from), dest=find(to);
  if (hint?.dataset.text===text && src===target && dest===destination) return;
  show(text,true,src,dest);
}
