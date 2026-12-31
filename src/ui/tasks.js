import { portrait } from '../render/pet.js';
import { initialLook, dragonSet } from '../core/pet.js';
import { showFinale } from './finale.js';
import { setFlame } from './streak.js';
import { checkpoint } from '../play/checkpoint.js';
import { challengeFor, dailyPrize } from '../core/daily.js';
import { weeklyPreview, diamondIcon, refreshBalance } from './shop.js';
import { taskBoard, claimTask } from '../core/tasks.js';
import { tools, player, diamonds, reduced } from '../core/storage.js';
import { $ } from '../core/viewport.js';
import { prizeSound } from '../sound/effects.js';

let launchDaily;
let view = 'week', clock;
function node(tag, text = '', name = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  if (name) el.className = name;
  return el;
}
function taskText(tag, text) {
  const el = node(tag);
  for (const part of text.split(/([+×]?\d+(?:[ \u00a0\u202f]\d{3})*)/)) {
    if (part) el.append(/\d/.test(part) ? node('span', part, 'taskNumber') : part);
  }
  return el;
}
function icons(amounts, stock = false, compact = false) {
  const line = node('span', '', 'loot');
  amounts.forEach((amount, i) => {
    if (!amount && !stock) return;
    const icon = node('img');
    icon.src = 'assets/' + tools[i].icon + '.webp';
    icon.alt = tools[i].name;
    line.append(icon);
    if (!compact) line.append(stock ? String(amount) : node('span', '×' + amount, 'taskNumber'));
  });
  return line;
}
function flag(id, title, ready) {
  $(id).classList.toggle('ready', ready);
  $(id).setAttribute('aria-label', title + (ready ? ', есть награда' : ''));
}
export function flagTasks(board = taskBoard()) {
  const quests = board.daily.some(r => r.ready);
  flag('tasks', 'Ежедневные награды и квесты', board.gift.ready || quests);
  flag('achievements', 'Достижения', board.medals.some(r => r.ready));
  flag('dailyTab', 'Награды', board.gift.ready);
  flag('questTab', 'Квесты', quests);
  flag('challengeTab', 'Уровень дня', !board.series.done);
}

// Both endpoints are measured in the dialog, outside the scrolling list.
// The claim button itself is removed when paint() rebuilds the calendar.
function collectGems(source) {
  const panel = $('preferences');
  const wallet = $('wallet').querySelector('.gemStock');
  const to = wallet.querySelector('img').getBoundingClientRect();
  const bounds = panel.getBoundingClientRect();
  const x = to.left + to.width/2, y = to.top + to.height/2;
  const dx = source.left + source.width/2 - x, dy = source.top + source.height/2 - y;
  const flight = node('div', '', 'gemFlight');
  flight.setAttribute('aria-hidden','true');
  flight.style.left = (x-bounds.left)+'px';
  flight.style.top = (y-bounds.top)+'px';
  panel.append(flight);
  function cleanup() {
    panel.removeEventListener('close', cleanup);
    flight.remove();
  }
  panel.addEventListener('close', cleanup);
  for (let i = 0; i < 6; i++) {
    const gem = diamondIcon();
    flight.append(gem);
    const spread = (i%2 ? 1 : -1) * (18 + 5*i);
    const anim = gem.animate([
      {transform:'translate('+dx+'px,'+dy+'px) scale(.3)',opacity:0},
      {transform:'translate('+(dx*.88+spread)+'px,'+(dy*.85-24)+'px) scale(1.16)',opacity:1,offset:.29},
      {transform:'translate(0,0) scale(.7)',opacity:1,offset:.91},
      {transform:'translate(0,0) scale(.4)',opacity:0},
    ],{duration:610,delay:i*48,easing:'ease-in-out',fill:'both'});
    if (i===5) anim.onfinish = cleanup;
  }
  wallet.animate([{scale:'1'},{scale:'1.18',color:'#0796cb'},{scale:'1'}],
    {duration:420, delay:480});
}

function claim(board, task) {
  const button = node('button', 'Забрать', 'primary');
  button.setAttribute('aria-label', 'Забрать · ' + task.title);
  button.onclick = () => {
    const source = !reduced.matches && button.getBoundingClientRect();
    const ok = claimTask(board.day, task.permanent, task.bit);
    if (ok) {
      refreshBalance();
      prizeSound();
    }
    const reward = task === board.gift && board.week[board.index];
    const message = reward?.crystals ? 'Самоцветы и Сияние добавлены в «Мои»' :
      reward?.dragon ? reward.name+' · в гардеробе блобика' :
      reward ? '+' + reward.gems + ' алмазов' + (reward.amounts.some(Boolean) ? ' и '+tools[reward.amounts.findIndex(Boolean)].name : '') :
      task.gems ? '+' + task.gems + ' алмазов' : 'Получено · ' + task.title;
    paint(ok ? message : 'Проверь дату и доступ к хранилищу');
    if (ok && source && (reward?.gems || task.gems)) collectGems(source);
  };
  return button;
}
function week(board, list) {
  const grid = node('div', '', 'week');
  board.week.forEach((reward, i) => {
    const taken = i < board.index || (i === board.index && board.gift.claimed);
    const cell = node('div', '', taken ? 'taken' : i === board.index ? 'current' : '');
    if (i === board.index) cell.setAttribute('aria-current', 'date');
    cell.append(node('b', 'День ' + (i + 1)));
    if (reward.dragon) {
      const gift = node('span','','dragonGift');
      if (reward.dragon===7) gift.innerHTML=portrait({...initialLook,shape:1,color:3,...dragonSet});
      else {
        const image=node('img');
        image.src=i===2?'assets/dragon-wings.webp':'assets/dragon-hat.webp?v=2';
        image.alt='';
        gift.append(image);
      }
      gift.append(node('span',reward.name));
      cell.append(gift);
    } else if (reward.crystals) cell.append(weeklyPreview());
    else {
      const amount = node('span', '', 'gemGift');
      amount.append(diamondIcon(), '+' + reward.gems);
      cell.append(amount);
      if (reward.amounts.some(Boolean)) {
        const boosters = node('span', '', 'giftTools');
        for (const [j,tool] of tools.entries()) {
          if (!reward.amounts[j]) continue;
          const image = node('img');
          image.src = 'assets/' + tool.icon + '.webp';
          image.alt = '+1 ' + tool.name;
          boosters.append(image);
        }
        cell.append(boosters);
      }
    }
    if (taken) cell.append(node('strong', '✓'));
    grid.append(cell);
  });
  list.append(grid, board.gift.ready ? claim(board, board.gift) : node('strong', 'Сегодняшний подарок получен', 'received'));
}
function card(board, task, list, bonus = false) {
  const row = node('div', '', 'quest' + (bonus ? ' bonus' : '') + (task.claimed ? ' taken' : ''));
  const info = node('div');
  info.append(taskText('b', task.title));
  if (task.permanent) info.append(taskText('small', task.detail));
  else {
    const meter = node('progress');
    meter.max = task.target;
    meter.value = Math.min(task.value, task.target);
    meter.setAttribute('aria-label', task.title);
    const line = node('div', '', 'meter');
    line.append(meter, taskText('span', meter.value + ' / ' + task.target));
    info.append(line);
  }
  const side = node('div', '', 'questSide');
  if (task.gems) {
    const reward = node('span', '', 'loot');
    reward.append(diamondIcon(), node('span', '+' + task.gems, 'taskNumber'));
    side.append(reward);
  } else side.append(icons(task.amounts, false, bonus));
  if (task.ready) side.append(claim(board, task));
  else if (task.claimed) side.append(node('strong', '✓ Взято'));
  row.append(info, side);
  list.append(row);
}
function challenge(board, list) {
  const daily = challengeFor(), {streak,best,wins,done} = board.series;
  const panel = node('div','','dayGame');
  const title = node('div','','dayTitle');
  const icon = node('img');
  icon.src = 'assets/cup.webp';
  icon.alt = '';
  title.append(icon,node('b',daily.name));
  panel.append(title, node('strong',daily.target.toLocaleString('ru-RU')+' очков · '+daily.limit+' '+(daily.limit === 24 ? 'броска' : 'бросков')));
  for (const rule of daily.rules) panel.append(node('span',rule));
  if (daily.infection) panel.append(node('small','Фиолетовые блобы не сливаются'));
  panel.append(node('small','Без бустеров и очков ультрабонуса'));
  const play = node('button',checkpoint()?.daily ? 'Продолжить' : done ? 'Сыграть ещё' : 'Играть', 'primary');
  play.id = 'playDaily';
  if (!done) play.append(diamondIcon(),'+'+dailyPrize);
  play.onclick = launchDaily;
  play.append(setFlame(node('b'), streak));
  panel.append(play);
  if (view === 'invite') {
    const later = node('button', 'Позже', 'dayLater');
    later.onclick = () => $('preferences').close();
    list.append(panel, later);
    return;
  }
  const summary = node('div','','daySummary');
  summary.append(node('b','Серия · '+streak), node('b','Рекорд · '+best), node('b','Побед · '+wins));
  list.append(panel,summary);
  const track=node('div','','dayTrack');
  for(let i=0;i<7;i++) {
    const n = Math.floor(Math.max(0,streak-1)/7)*7+i+1;
    const mark=node('span',n<=streak?'✓':String(n),n<=streak?'won':'');
    mark.setAttribute('aria-label','День '+n+(n<=streak?' пройден':''));
    track.append(mark);
  }
  list.append(track,node('b',done?'Сегодня пройдено · награда получена':'Побеждай каждый день, чтобы продлить серию','dayInfo'));
  for(const medal of board.streakMedals) card(board,medal,list);
}
function tickClock() {
  const now = new Date(), next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const minutes = Math.ceil((next - now) / 60000);
  $('taskClock').textContent = 'До обновления  ' + Math.floor(minutes / 60) + ' ч ' + (minutes % 60) + ' мин';
}
function paint(message = '') {
  const trial = view === 'challenge' || view === 'invite';
  const board = taskBoard(), medals = view === 'medals', rewards = view === 'week';
  flagTasks(board);
  $('preferences').dataset.view = view;
  $('panelTitle').textContent = medals ? 'Достижения' : view === 'invite' ? 'Сыграем?' : trial ? 'Уровень дня' : rewards ? 'Награды дня' : 'Квесты дня';
  $('dailyTab').setAttribute('aria-pressed', String(rewards));
  $('questTab').setAttribute('aria-pressed', String(view === 'quests'));
  $('challengeTab').setAttribute('aria-pressed',String(trial));
  $('taskClock').hidden = medals;
  if (!medals) tickClock();
  const gems = node('span', '', 'gemStock');
  gems.append(diamondIcon(), diamonds().toLocaleString('ru-RU'));
  $('wallet').replaceChildren(gems, icons(player.stock, true));
  const list = $('taskList'), scroll = list.scrollTop;
  list.replaceChildren();
  if (trial) challenge(board,list);
  else if (rewards) week(board, list);
  else if (medals) {
    if (board.campaignComplete) {
      const recap = node('button', 'Итоги кампании', 'recap');
      recap.onclick = () => showFinale(undefined, true);
      list.append(recap);
    }
    board.medals.forEach(task => card(board, task, list));
  }
  else {
    card(board, board.daily.at(-1), list, true);
    for (const task of board.daily.slice(0, -1)) card(board, task, list);
  }
  list.scrollTop = scroll;
  $('taskNote').textContent = message || (medals ? 'Каждую награду можно забрать один раз' :
    view === 'invite' ? (board.series.streak ? 'Серия побед · ' + board.series.streak + ' — продолжи сегодня!' : 'Победи сегодня и начни серию!') :
    trial ? 'Пропуск дня обнуляет серию. Рекорд остаётся' :
    rewards ? 'Пропуск дня не сбрасывает прогресс' :
    board.daily.at(-1).claimed ? 'Набор получен. Новые квесты в полночь' :
    board.daily.at(-1).ready ? 'Все квесты выполнены! Забери набор' : 'Выполни три квеста и забери набор бустеров');
}
export function openTasks(medals = false, playDaily) {
  launchDaily = playDaily;
  function select(name) {
    view = name;
    paint();
    $('taskList').scrollTop = 0;
  }
  $('dailyTab').onclick = () => select('week');
  $('questTab').onclick = () => select('quests');
  $('challengeTab').onclick = () => select('challenge');
  select(medals === 'invite' ? 'invite' : medals === 'challenge' ? 'challenge' : medals ? 'medals' : 'week');
  clearInterval(clock);
  if (view !== 'medals') {
    clock = setInterval(tickClock, 10000);
    $('preferences').addEventListener('close', () => clearInterval(clock), { once: true });
  }
}
export function refreshTasks() {
  if ($('preferences').open && !$('tasksPane').hidden) {
    if (view === 'invite' && taskBoard().series.done) $('preferences').close();
    else paint();
  }
  else flagTasks();
}
