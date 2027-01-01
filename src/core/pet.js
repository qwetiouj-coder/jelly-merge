import { validRoom, roomCost, ownsRoomItem, roomDraft } from './room.js';
export const day = 86400000;
export const growTime = 20000;
export const crops = [
  {name:'Морковь', price:1, nutrition:15},
  {name:'Помидор', price:2, nutrition:22},
  {name:'Огурец', price:2, nutrition:25},
];
export const side = 3;
export const rowPrices = [0, 15, 30];
export const hairNames = ['Без волос','Чубчик','Чёлка','Хвостики','Пучки','Шоколад','Кудряшки','Бантики','Иголки','Каре'];
export const items = {
  outfit: [['Без одежды',0],['Морячок',10],['Алый шарф',12],['Синий шарф',12],['Жёлтый шарф',12],
    ['Горошек',18],['Принцесса',25],['Кружево',20],['Листочки',22],['Кактус',24],['Рыбка',26],['Дракончик',null,7],
    ['Смокинг',24],['Радуга',22],['Огнеборец',18],['Мундир',18],['Халат врача',18],
    ['Граф',22],['Арлекин',18],['Рассвет',20],['Прибой',20],['Дубрава',20],['Лунный свет',20],
    ['Латы',22],['Звездочёт',22],['Глазурь',16]],
  hat: [['Снять',0],['Ромашка',6],['Бант',8],['Корона',18],['Кепка со звездой',12],['Кепка с сердцем',12],
    ['Помпон',15],['Ушки',15],['Носок',10],['Облачко',18],['Пират',22],['Рожки',20],['Нимб',20],
    ['Федора',18],['Цилиндр-торт',24],['Шапка дракончика',null,5],['Единорог',24],['Кактус',18],
    ['Каска',14],['Фуражка',14],['Шапочка врача',12],['Цилиндр графа',18],['Парик клоуна',16],
    ['Солнце',14],['Жемчужина',14],['Дубовый лист',14],['Полумесяц',14],
    ['Шлем',18],['Колпак мага',18],['Зефирка',12]],
  face: [['Снять',0],['Очки',10],['Сердечки',14],['Повязка',12],['Тёмные очки',14],['Монокль',16],['Красный нос',4]],
  wings: [['Снять',0],['Фея',30],['Ангел',35],['Демон',35],['Крылья дракона',null,3]],
  hand: [['Снять',0],['Палочка',15],['Книга магии',16],['Пицца',10],['Геймпад',14],
    ['Огнетушитель',10],['Рация',10],['Аптечка',10],['Скипетр',14],['Леденец',6],
    ['Палочка звёзд',12],['Меч',14],['Посох',16],['Пончик',6],['Мороженое',7]],
  frame: [['Ваниль',0],['Ягоды',8],['Золото',16]],
};
// The tutorial only sponsors the exact item indicated by the hand.
export const guideKey='jelly.pet.guide.v2';
export function guideGift(p,phase,{type,key,index}) {
  if (type==='seed') return index===0 && !p.owned.includes('lessonSeed') &&
    (phase==='seed' || (phase==='care' && !p.seeds.some(Boolean)));
  if (type==='wear') return phase==='dress' && key==='hat' && index===1;
  return type==='decor' && ({room:'bed',walls:'wall1',floor:'floor1'})[phase]===key;
}

// Retire the preset rooms and credit each old purchase exactly once.
export function retireRooms(order) {
  const p=order.pet;
  if (!p) return order;
  const prices={place1:20,place2:35,place3:25};
  const refund=Object.keys(prices).reduce((sum,k)=>sum+(p.owned.includes(k)?prices[k]:0),0);
  if (!refund && !p.place) return order;
  return {...order,spent:Math.max(0,order.spent-refund),
    pet:{...p,place:0,owned:p.owned.filter(k=>!Object.hasOwn(prices,k))}};
}

export const unicornSet = {hat:16,outfit:13,hand:2};
// Slot indices are persisted. Append new pieces without reordering old ones.
export const costumes = {
  sun:     {name:'Рассвет', parts:{hat:23,outfit:19,hand:10}},
  sea:     {name:'Прибой', parts:{hat:24,outfit:20,hand:10}},
  leaf:    {name:'Дубрава', parts:{hat:25,outfit:21,hand:10}},
  moon:    {name:'Лунный свет', parts:{hat:26,outfit:22,hand:10}},
  knight:  {name:'Рыцарь', parts:{hat:27,outfit:23,hand:11}},
  wizard:  {name:'Волшебник', parts:{hat:28,outfit:24,hand:12}},
  donut:   {name:'Пончик', parts:{hat:29,outfit:25,hand:13}},
  fire:    {name:'Пожарный', parts:{hat:18,outfit:14,hand:5}},
  police:  {name:'Полицейский', parts:{hat:19,outfit:15,hand:6}},
  doctor:  {name:'Доктор', parts:{hat:20,outfit:16,hand:7}},
  vampire: {name:'Вампир', parts:{hat:21,outfit:17,hand:8}},
  clown:   {name:'Клоун', parts:{hat:22,outfit:18,hand:9,face:6}},
  unicorn: {name:'Единорог', parts:unicornSet},
};
export function tryCostume(p,parts) {
  // Put away the clown nose when changing sets, but keep the player's glasses.
  return {...p,face:p.face===costumes.clown.parts.face?0:p.face,...parts};
}
// A set only charges for the pieces still missing from the wardrobe.
export function costumePrice(p,type) {
  return Object.entries(costumes[type].parts).reduce((sum,[key,index]) =>
    sum + (p.owned.includes(key+index) ? 0 : items[key][index][1]),0);
}
export const unicornPrice = p => costumePrice(p,'unicorn');
export const dragonSet = {wings:4,hat:15,outfit:11};
export const hasDragonSet = p => Object.entries(dragonSet).every(([key,i])=>p.owned.includes(key+i));
export function withGifts(pet,dragon) {
  if (!pet || !dragon) return pet;
  const extra=[];
  for (const [key,index] of Object.entries(dragonSet)) {
    if (dragon[items[key][index][2]] && !pet.owned.includes(key+index)) extra.push(key+index);
  }
  return extra.length ? {...pet,owned:[...pet.owned,...extra]} : pet;
}
export const initialLook = {name:'Плюша',color:0,shape:0,hair:1,eyes:0};
const validIndex = (x, length) => Number.isInteger(x) && x >= 0 && x < length;
const count = x => Number.isSafeInteger(x) && x >= 0;
const validLook = p => typeof p?.name === 'string' && p.name.trim() && p.name.length <= 16 &&
  validIndex(p.color,8) && validIndex(p.shape,4) && validIndex(p.hair,hairNames.length) && validIndex(p.eyes,6);
export function validPet(p) {
  const old = p?.pots?.length === 16;
  const slots = old ? ['hat','outfit','frame'] : Object.keys(items);
  return !!validLook(p) && count(p.fed) && count(p.grown) && count(p.full) && p.full <= 100 &&
    [p.seeds,p.food].every(a => Array.isArray(a) && a.length === 3 && a.every(count)) &&
    validIndex(p.rows-1,old ? 4 : side) && Array.isArray(p.pots) && (old || p.pots.length === side*side) &&
    p.pots.every(s => s === null || (validIndex(s.crop,3) && count(s.water))) &&
    Array.isArray(p.owned) && p.owned.every(x => typeof x === 'string') &&
    (p.room===undefined || validRoom(p.room,p)) &&
    slots.every(k => validIndex(p[k],items[k].length) && (!p[k] || p.owned.includes(k+p[k])));
}

// A legacy 4x4 purchase and its refund must be replaced in the same wallet write.
// Keep crops in place where possible. Move overflow to another unlocked pot,
// then credit watered crops to the pantry and dry seeds to the seed tray.
export function migrateGarden(order) {
  const prior = order.pet;
  if (prior?.pots.length !== 16) return order;
  const pet = {...prior, rows:Math.min(side,prior.rows), pots:Array(side*side).fill(null),
    seeds:[...prior.seeds], food:[...prior.food], face:0, wings:0, hand:0};
  const extra = [];
  prior.pots.forEach((pot,i)=>{
    if (!pot) return;
    const r = Math.floor(i/4), c = i%4;
    if (r<pet.rows && c<side) pet.pots[r*side+c] = pot;
    else extra.push(pot);
  });
  for (const pot of extra) {
    const next = pet.pots.indexOf(null);
    if (next>=0 && next<pet.rows*side) pet.pots[next] = pot;
    else (pot.water ? pet.food : pet.seeds)[pot.crop]++;
  }
  return {...order,pet,spent:Math.max(0,order.spent-(prior.rows===4 ? 50 : 0))};
}

// Growth accrues only inside the first 24 hours after a meal. Carry partial
// days across meals, even if the player comes back after several days away.
function moodAt(p,now) {
  return Math.max(0,(p.mood ?? 70) - 120*Math.max(0,now-(p.played ?? p.fed))/day);
}
export function condition(p, now = Date.now()) {
  const elapsed = Math.max(0, now-p.fed);
  const full = Math.max(0, p.full - 138*elapsed/day);
  const happy = Math.ceil(moodAt(p,now));
  const grown = p.grown + Math.min(day,elapsed);
  return {full:Math.ceil(full), happy, grown, days:Math.floor(grown/day),
    hungry:full < 25, paused:elapsed >= day};
}
export function plantStage(pot, now = Date.now()) {
  if (!pot) return -1;
  if (!pot.water) return 0;
  return now-pot.water >= growTime ? 3 : now-pot.water >= growTime/2 ? 2 : 1;
}

// Produce a new snapshot without mutating the last successfully saved one.
export function petAction(current, action, now = Date.now(), phase = 'done') {
  const {type, index:i, look, key} = action;
  let cost = 0;
  if (type === 'create' || type === 'edit') {
    if (!validLook(look) || (!!current !== (type === 'edit'))) return;
    const {name,color,shape,hair,eyes} = look;
    const base = current || {fed:now, grown:0, full:70, mood:70, played:now, seeds:[2,1,1], food:[0,0,0],
      rows:1, pots:Array(side*side).fill(null), owned:[], face:0, wings:0, hand:0, hat:0, outfit:0, place:0, frame:0};
    return {pet:{...base,name:name.trim(),color,shape,hair,eyes}, cost};
  }
  if (!current) return;
  const p = {...current, played:current.played ?? current.fed};
  if (type === 'play') {
    if (now < p.played) return;
    p.mood = Math.min(100,moodAt(p,now)+2);
    p.played = now;
    return {pet:p,cost};
  }
  if (type === 'seed' || type === 'feed') {
    if (!validIndex(i,3)) return;
    if (type === 'seed') {
      cost = crops[i].price;
      p.seeds = p.seeds.slice();
      p.seeds[i]++;
    } else {
      const state = condition(p,now);
      if (!p.food[i] || state.full >= 100 || now < p.fed) return;
      p.food = p.food.slice();
      p.food[i]--;
      p.full = Math.min(100,state.full + crops[i].nutrition);
      p.grown = state.grown;
      p.fed = now;
    }
  } else if (type === 'decor') {
    if (typeof key!=='string' || ownsRoomItem(p,key)) return;
    cost=roomCost(key);
    if (!cost) return;
    p.owned=[...p.owned,'room:'+key];
  } else if (type === 'layout') {
    if (!validRoom(action.room,p) || i!==0) return;
    p.place=i;
    p.room=roomDraft({room:action.room});
  } else if (type === 'row') {
    if (i !== p.rows || i >= side) return;
    cost = rowPrices[p.rows++];
  } else if (Object.hasOwn(costumes,type)) {
    const {parts}=costumes[type];
    cost=costumePrice(p,type);
    const keys=Object.entries(parts).map(([slot,index])=>slot+index);
    return {pet:{...tryCostume(p,parts),owned:[...new Set([...p.owned,...keys])]},cost};
  } else if (type === 'dragon') {
    if (!hasDragonSet(p)) return;
    return {pet:tryCostume(p,dragonSet),cost};
  } else if (type === 'wear') {
    if (!Object.hasOwn(items,key) || !validIndex(i,items[key].length)) return;
    if (i && !p.owned.includes(key+i)) {
      cost = items[key][i][1];
      if (cost===null) return; // Login gifts cannot be purchased.
      p.owned = [...p.owned,key+i];
    }
    p[key] = i;
  } else {
    if (!validIndex(i,p.rows*side)) return;
    const pot = p.pots[i], stage = plantStage(pot,now);
    p.pots = p.pots.slice();
    if (type === 'plant' && stage === -1) {
      const {crop} = action;
      if (!validIndex(crop,3) || !p.seeds[crop]) return;
      p.seeds = p.seeds.slice();
      p.seeds[crop]--;
      p.pots[i] = {crop, water:0};
    } else if (type === 'water' && stage === 0) {
      p.pots[i] = {...pot, water:now};
    } else if (type === 'pick' && stage === 3) {
      p.food = p.food.slice();
      p.food[pot.crop]++;
      p.pots[i] = null;
    } else return;
  }
  if (cost && guideGift(current,phase,action)) {
    if (type==='seed') p.owned=[...p.owned,'lessonSeed'];
    cost=0;
  }
  return {pet:p, cost};
}
