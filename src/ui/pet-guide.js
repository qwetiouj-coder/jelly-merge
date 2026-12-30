import { $ } from '../core/viewport.js';
import { readValue, saveValue } from '../core/storage.js';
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
    else if (phase==='hello' && ['play','garden','food'].includes(action)) next='care';
  }
  if (phase===next) return;
  phase=next;
  saveValue(key,phase);
  return action==='place';
}

function lesson(p,panel) {
  if (phase==='hello') return ['Коснись блобика или перетащи его','#petActor'];
  if (phase==='room') return ['Сменим комнату? Нажми «Окружение»',dock('place')];
  const full = condition(p).full===100;
  const food = p.food.findIndex(Boolean);
  if (!full && food>=0) {
    if (panel!=='food') return ['Нажми «Еда», чтобы меня покормить',dock('food')];
    return ['Перетащи овощ на блобика',`[data-feed="${food}"]`,'#petActor'];
  }
  const now=Date.now();
  const stages=p.pots.map(pot=>plantStage(pot,now));
  const seed=p.seeds.findIndex(Boolean);
  if (full || (seed<0 && stages.every(n=>n<0))) {
    return [full?'Блобик сыт! Открой «Окружение»':'Семена есть в магазине. Загляни в «Окружение»',dock('place')];
  }
  if (panel!=='garden') return ['Вырастим овощ! Нажми «Грядка»',dock('garden')];
  const pot = i => `[data-pot="${i}"]`;
  if (stages.includes(3)) return ['Нажми на спелый овощ, чтобы собрать его',pot(stages.indexOf(3))];
  if (stages.includes(0)) return ['Нажми на лейку у горшка',pot(stages.indexOf(0))];
  if (stages.some(n=>n>0)) return ['Росток уже здесь! Овощ созреет за 20 секунд',pot(stages.findIndex(n=>n>0))];
  return ['Перетащи семена в пустой горшок',`[data-seed="${seed}"]`,pot(stages.indexOf(-1))];
}

function clearHint() {
  target?.classList.remove('guideFocus');
  destination?.classList.remove('guideDrop');
  hint?.remove();
  target=destination=hint=null;
}

export function renderGuide(p,panel,pending) {
  const box=$('petLesson');
  const inline=$('petSheet').querySelector('.gardenHelp,.foodHelp');
  $('petHelp').hidden = !p || !!panel || phase!=='done';
  if (!p || phase==='done' || pending || (panel && !inline)) {
    box.hidden=true;
    clearHint();
    return;
  }
  const [text,from,to]=lesson(p,panel);
  const el=$('petRoom').querySelector(from);
  if (hint?.isConnected && hint.dataset.text===text && el===target && box.hidden===!!inline) return;
  clearHint();
  box.hidden=!!inline;
  hint=document.createElement('div');
  hint.className='petCoach';
  hint.dataset.text=text;
  hint.innerHTML='<div role="status"></div><button data-action="skip" aria-label="Пропустить обучение">×</button>';
  hint.firstChild.textContent=text;
  if (inline) inline.before(hint);
  else box.append(hint);
  target=el;
  target?.classList.add('guideFocus');
  if (to) {
    destination=$('petRoom').querySelector(to);
    destination?.classList.add('guideDrop');
  }
}
