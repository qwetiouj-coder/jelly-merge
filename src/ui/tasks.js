import { taskBoard, claimTask, calendar } from '../core/tasks.js';
import { tools, player } from '../core/storage.js';
import { $ } from '../core/viewport.js';
import { prizeSound } from '../sound/effects.js';

let medals=false;
function node(tag,text='') {
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}
function icons(amounts,stock=false) {
  const line=node('span');
  line.className='loot';
  amounts.forEach((amount,i)=>{
    if (!amount&&!stock) return;
    const icon=node('img');
    icon.src='assets/'+tools[i].icon+'.webp';
    icon.alt=tools[i].name;
    line.append(icon,(stock?'':'×')+amount);
  });
  return line;
}
export function flagTasks(board=taskBoard()) {
  $('tasks').classList.toggle('ready',board.available);
  $('tasks').setAttribute('aria-label',board.available?'Награды, можно забрать':'Награды');
}
function paint(message='') {
  const board=taskBoard();
  flagTasks(board);
  $('dailyTab').setAttribute('aria-pressed',String(!medals));
  $('medalTab').setAttribute('aria-pressed',String(medals));
  $('medalTab').classList.toggle('ready',board.medals.some(r=>r.ready));
  $('dailyTab').classList.toggle('ready',board.gift.ready||board.daily.some(r=>r.ready));
  $('wallet').replaceChildren('В запасе',icons(player.stock,true));
  const list=$('taskList'),scroll=list.scrollTop;
  list.replaceChildren();
  function card(task) {
    const row=node('div');
    row.className='quest'+(task.claimed?' taken':'');
    const info=node('div');
    info.append(node('b',task.title),node('small',task.detail),icons(task.amounts));
    row.append(info);
    if(task.ready) {
      const button=node('button','Забрать');
      button.className='primary';
      button.setAttribute('aria-label','Забрать · '+task.title);
      button.onclick=()=>{
        const ok=claimTask(board.day,task.permanent,task.bit);
        if(ok) prizeSound();
        paint(ok?'Получено · '+task.title:'Проверь дату и доступ к хранилищу');
      };
      row.append(button);
    } else row.append(node('strong',task.claimed?'✓ Взято':'В процессе'));
    list.append(row);
  }
  if(!medals) {
    const strip=node('div');
    strip.className='week';
    calendar.forEach((items,i)=>{
      const cell=node('div');
      cell.className=i===board.index?'current':'';
      const taken=i<board.index||(i===board.index&&board.gift.claimed);
      const img=node('img');
      img.src='assets/'+(i===6?'star':tools[items.findIndex(Boolean)].icon)+'.webp';
      img.alt=i===6?'Два набора':tools[items.findIndex(Boolean)].name;
      cell.append(taken?'✓':String(i+1),img);
      strip.append(cell);
    });
    list.append(strip);
    board.gift.detail=board.gift.claimed?'Следующий подарок завтра':'На 7-й день — два набора';
    card(board.gift);
    board.daily.forEach(card);
  } else board.medals.forEach(card);
  list.scrollTop=scroll;
  $('taskNote').textContent=message||(medals?'За каждое достижение награда выдаётся один раз':'Задания меняются в полночь. Пропуски не сбрасывают подарки.');
}
export function openTasks() {
  medals=false;
  $('dailyTab').onclick=()=>{medals=false;paint();$('taskList').scrollTop=0};
  $('medalTab').onclick=()=>{medals=true;paint();$('taskList').scrollTop=0};
  paint();
  $('taskList').scrollTop=0;
}
export function refreshTasks() {
  if ($('preferences').open && !$('tasksPane').hidden) paint();
  else flagTasks();
}
