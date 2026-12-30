import { lastLevel } from './cloud.js';
import { ocean, jungle, chapterSize, campaignMaxStars } from './chapters.js';
import { bestFor, campaignStats, candyUnlocked, chapterCount, collectReward, cosmicUnlocked,
  readValue, rewardHistory, saveValue, skinUnlocked } from './storage.js';

import { calendarDay, dailyPrize, streakFor } from './daily.js';

export function completeDaily(day) {
  const history = rewardHistory();
  if (day !== calendarDay() || history.lastDaily > day) return {expired:true};
  if (history.lastDaily === day) return {repeat:true, streak:history.dailyStreak};
  history.dailyStreak = streakFor(history,day).streak + 1;
  history.bestStreak = Math.max(history.dailyStreak,history.bestStreak);
  history.dailyWins++;
  history.lastDaily = day;
  history.dailyGems += dailyPrize;
  return collectReward(history,none) ? {diamonds:dailyPrize, streak:history.dailyStreak} : {failed:true};
}

const key = 'jelly.tasks.v1';
const progress = readValue(key, {day:0,merges:0,today:0,wins:[],blob:0,combo:0});
function today() {
  const date = new Date();
  const day = Math.max(rewardHistory().day,(date.getFullYear()*100 + date.getMonth()+1)*100 + date.getDate());
  if (day > progress.day) {
    Object.assign(progress,{day,merges:0,today:0,wins:[]});
  }
  return progress.day;
}
export function trackMerge(value, combo) {
  today();
  if (progress.merges>=50 && value<=progress.today && combo<=progress.combo) return;
  progress.merges=Math.min(50,progress.merges+1);
  progress.today=Math.max(progress.today,value);
  progress.blob=Math.max(progress.blob,value);
  progress.combo=Math.max(progress.combo,combo);
  saveValue(key,progress);
}
export function trackWin(mode) {
  today();
  if (!mode || progress.wins.length>=3 || progress.wins.includes(mode)) return;
  progress.wins.push(mode);
  saveValue(key,progress);
}
const knife=[1,0,0], hammer=[0,1,0], magnet=[0,0,1], set=[1,1,1];
const none = [0,0,0];
function calendar(history, day) {
  // Keep the claimed prize visible through the end of its calendar week.
  const start = history.gifts - Number(!!(history.claims & 1));
  const cycle = Math.floor(start / 7);
  const prize = (n, name, fallback) => {
    const earned = history.dragon[n];
    return !earned || earned===cycle+1 ? {dragon:n, name, amounts:none} : fallback;
  };
  return [
    {gems:10, amounts:none}, {gems:20, amounts:hammer},
    prize(3,'Крылья дракона',{gems:30, amounts:none}),
    {gems:40, amounts:knife},
    prize(5,'Шапка дракончика',{gems:50, amounts:none}),
    {gems:60, amounts:magnet},
    prize(7,'Комплект «Дракончик»',history.crystalDay && history.crystalDay!==day
      ? {gems:100, amounts:none} : {crystals:true, amounts:none}),
  ];
}
export function taskBoard() {
  const day=today(), history=rewardHistory();
  if (day>history.day) Object.assign(history,{day,claims:0});
  const stats=campaignStats();
  const {merges,today:largest,wins,blob,combo}=progress;
  // Stable bit positions in each list are part of the save format.
  function row(title,detail,amounts,ready,bit,permanent=false,gems=0) {
    const claimed=!!((permanent?history.medals:history.claims)&bit);
    return {title,detail,amounts,gems,bit,permanent,claimed,ready:ready&&!claimed};
  }
  function quest(title, value, target, amounts, bit) {
    return {...row(title, value+' / '+target, amounts, value>=target, bit), value, target};
  }
  const daily=[
    quest('Сделай 50 слияний', merges, 50, knife, 2),
    quest('Собери 512', largest, 512, hammer, 4),
    quest('Пройди 3 разных уровня', wins.length, 3, magnet, 8),
  ];
  const completed=daily.filter(task=>task.ready || task.claimed).length;
  daily.push(quest('Все задания дня', completed, daily.length, set, 16));
  const collected=!!(history.claims&1);
  const index=(history.gifts+7-Number(collected))%7;
  const week = calendar(history, day);
  const gift = row('Подарок · день '+(index+1),'',week[index].amounts,true,1);
  const series = streakFor(history);
  const streakMedals = [
    [3,20,'Три дня в игре'], [7,40,'Неделя побед'], [14,75,'Две недели подряд'], [30,150,'Месяц побед'],
  ].map(([target,gems,title],i) => row(title,'Дней подряд · '+Math.min(target,series.best)+' / '+target,
    none,series.best>=target,512<<i,true,gems));
  const medals=[
    row('Первое желе','Сделай слияние',knife,blob>0,1,true),
    row('Великолепная цепочка','Комбо ×8 · рекорд ×'+combo,hammer,combo>=8,2,true),
    row('Гигант','Собери 2 048',magnet,blob>=2048,4,true),
    row('Легенда','Собери 8 192',none,blob>=8192,8,true,50),
    row('Покоритель океана','Пройди «Океан»',none,chapterCount(ocean.first) === chapterSize(ocean),16,true,60),
    row('Повелитель джунглей','Пройди «Джунгли»',none,chapterCount(jungle.first) === chapterSize(jungle),32,true,60),
    row('Коллекционер','Открой три скина особых режимов',none,skinUnlocked()&&cosmicUnlocked()&&candyUnlocked(),64,true,80),
    row('Перфекционист','Звёзды · '+stats.total+' / '+campaignMaxStars,none,stats.total >= campaignMaxStars,128,true,150),
    row('Без границ','100 000 в бесконечном режиме',none,bestFor(0)>=100000,256,true,50),
    ...streakMedals,
  ];
  return {day,history,index,gift,week,daily,medals,series,streakMedals,campaignComplete:stats.levels===lastLevel,available:[gift,...daily,...medals].some(r=>r.ready)};
}
export function claimTask(day,permanent,bit) {
  const board=taskBoard();
  if (board.day!==day) return false;
  const task=(permanent?board.medals:[board.gift,...board.daily]).find(r=>r.bit===bit);
  if (!task?.ready) return false;
  const history=board.history;
  if (permanent) {
    history.medals |= bit;
    history.dailyGems += task.gems;
  }
  else {
    history.claims|=bit;
    if (bit===1) {
      const reward = board.week[board.index];
      history.gifts++;
      history.dailyGems += reward.gems || 0;
      if (reward.dragon) {
        const cycle = Math.ceil(history.gifts/7);
        history.dragon[reward.dragon] = cycle;
        // A player upgrading midweek may have missed either earlier piece.
        if (reward.dragon===7) {
          history.dragon[3] ||= cycle;
          history.dragon[5] ||= cycle;
        }
      }
      if (reward.crystals) history.crystalDay = day;
    }
  }
  return collectReward(history,task.amounts);
}

globalThis.addEventListener?.('storage', event=>{
  if (!event.key?.endsWith(key)) return;
  const latest=readValue(key,null);
  if (latest) Object.assign(progress,latest);
});
