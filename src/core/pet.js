export const day = 86400000;
export const growTime = 20000;
export const crops = [
  {name:'Морковь', price:1, nutrition:30},
  {name:'Помидор', price:2, nutrition:45},
  {name:'Огурец', price:2, nutrition:50},
];
export const rowPrices = [0, 15, 30, 50];
export const items = {
  outfit: [['Без одежды',0],['Морячок',10],['Шарфик',12]],
  hat: [['Снять',0],['Ромашка',6],['Бант',8],['Корона',18]],
  place: [['Поляна',0],['Риф',20],['Космос',35]],
  frame: [['Ваниль',0],['Ягоды',8],['Золото',16]],
};
export const initialLook = {name:'Плюша',color:0,shape:0,hair:1,eyes:0};
const validIndex = (x, length) => Number.isInteger(x) && x >= 0 && x < length;
const count = x => Number.isSafeInteger(x) && x >= 0;
const validLook = p => typeof p?.name === 'string' && p.name.trim() && p.name.length <= 16 &&
  validIndex(p.color,8) && validIndex(p.shape,4) && validIndex(p.hair,4) && validIndex(p.eyes,6);
export function validPet(p) {
  return !!validLook(p) && count(p.fed) && count(p.grown) && count(p.full) && p.full <= 100 &&
    [p.seeds,p.food].every(a => Array.isArray(a) && a.length === 3 && a.every(count)) &&
    validIndex(p.rows-1,4) && Array.isArray(p.pots) && p.pots.length === 16 &&
    p.pots.every(s => s === null || (validIndex(s.crop,3) && count(s.water))) &&
    Array.isArray(p.owned) && p.owned.every(x => typeof x === 'string') &&
    Object.keys(items).every(k => validIndex(p[k],items[k].length) && (!p[k] || p.owned.includes(k+p[k])));
}

// Growth accrues only inside the first 24 hours after a meal. Carry partial
// days across meals, even if the player comes back after several days away.
export function condition(p, now = Date.now()) {
  const elapsed = Math.max(0, now-p.fed);
  const full = Math.max(0, p.full - 92*elapsed/day);
  const happy = Math.round(8 + full*.92);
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
export function petAction(current, action, now = Date.now()) {
  const {type, index:i, look, key} = action;
  let cost = 0;
  if (type === 'create' || type === 'edit') {
    if (!validLook(look) || (!!current !== (type === 'edit'))) return;
    const {name,color,shape,hair,eyes} = look;
    const base = current || {fed:now, grown:0, full:70, seeds:[2,1,1], food:[0,0,0],
      rows:1, pots:Array(16).fill(null), owned:[], hat:0, outfit:0, place:0, frame:0};
    return {pet:{...base,name:name.trim(),color,shape,hair,eyes}, cost};
  }
  if (!current) return;
  const p = {...current};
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
  } else if (type === 'row') {
    if (i !== p.rows || i >= 4) return;
    cost = rowPrices[p.rows++];
  } else if (type === 'wear') {
    if (!Object.hasOwn(items,key) || !validIndex(i,items[key].length)) return;
    if (i && !p.owned.includes(key+i)) {
      cost = items[key][i][1];
      p.owned = [...p.owned,key+i];
    }
    p[key] = i;
  } else {
    if (!validIndex(i,p.rows*4)) return;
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
  return {pet:p, cost};
}
