import { costumes, costumePrice, tryCostume, dragonSet, hasDragonSet, crops, items, side, hairNames, rowPrices, growTime, plantStage, guideGift } from '../core/pet.js';
import { colors, eyes, portrait } from '../render/pet.js';

export const icon = i => `<i class="cropIcon tile${i}" aria-hidden="true"></i>`;
const gem = '<img class="petGem" src="assets/diamond.webp" alt="алм.">';
const price = n => `<b>${gem}${n}</b>`;
const close = '<button class="petClose dismiss" data-action="close" aria-label="Закрыть"></button>';
const tabs = (names, current) => '<div class="petTabs">'+Object.entries(names).map(([key,title]) =>
  `<button data-tab="${key}" aria-pressed="${current===key}">${title}</button>`).join('')+'</div>';
const options = {shape:'Форма', color:'Цвет', hair:'Причёска', eyes:'Глаза'};
const variants = {
  shape:['Капля','Шарик','Зефир','Кубик'],
  hair:hairNames,
  color:['Мёд','Роза','Небо','Мята','Сирень','Персик','Ваниль','Бирюза'],
  eyes:['Карие','Голубые','Зелёные','Сиреневые','Янтарные','Серые'],
};
export function editor(draft, tab, editing) {
  const visual = i => {
    if (tab === 'color') return `<i class="petColor" style="--a:${colors[i][0]};--b:${colors[i][1]}"></i>`;
    if (tab === 'eyes') return `<i class="petIris" style="--a:${eyes[i]}"></i>`;
    return portrait({...draft,[tab]:i,hat:0,face:0,hand:0,wings:0,outfit:0});
  };
  return `<div class="editName"><input id="petInput" aria-label="Имя блобика" maxlength="16" placeholder="Имя блобика" autocomplete="off" enterkeyhint="done">
    <button class="petPrimary" data-action="save">${editing?'Сохранить':'Создать'}</button></div>
    ${tabs(options,tab)}
    <div class="petChoices ${tab}">${variants[tab].map((name,i) =>
      `<button data-choice="${i}" aria-pressed="${draft[tab]===i}">${visual(i)}${name}</button>`).join('')}</div>`;
}
export function potContents(pot,now) {
  const stage = plantStage(pot,now);
  if (stage === -1) return icon(0)+'<small>+</small>';
  const i = pot.crop;
  if (stage === 0) return icon(0)+'<span>'+icon(i+5)+'</span><em>'+icon(1)+'</em>';
  if (stage === 3) return icon(12+i)+'<small>✓</small>';
  return icon(stage === 1 ? 8 : 9+i)+'<b>'+Math.ceil((pot.water+growTime-now)/1000)+' с</b>';
}
export function garden(p) {
  const now = Date.now();
  let grid = '';
  for (let r=0;r<side;r++) {
    grid += '<div class="potRow'+(r>=p.rows?' shut':'')+'">';
    for (let i=r*side;i<(r+1)*side;i++) {
      const pot = p.pots[i];
      grid += r>=p.rows ? '<div>'+icon(0)+'</div>' :
        `<button data-pot="${i}" aria-label="Горшок ${i+1}, ${pot?crops[pot.crop].name:'пустой'}">${potContents(pot,now)}</button>`;
    }
    if (r >= p.rows) grid += `<button class="unlockRow" data-row="${r}" ${r!==p.rows?'disabled':''}>
      <img src="assets/lock.webp" alt="">Ряд ${r+1} ${price(rowPrices[r])}</button>`;
    grid += '</div>';
  }
  return `${close}<strong>Грядка</strong>
    <div class="seedTray">${crops.map(({name},i) =>
      `<button data-seed="${i}" aria-label="${name}, семян ${p.seeds[i]}" ${p.seeds[i]?"":"disabled"}>${icon(i+5)}×${p.seeds[i]}</button>`).join('')}
      <button data-panel="shop" aria-label="Купить семена">+</button></div>

    ${grid}`;
}
export function pantry(p) {
  return `${close}<strong>Еда</strong><div class="petCards">
    ${crops.map((c,i) => `<button data-feed="${i}" ${!p.food[i]?'disabled':''}>${icon(i+2)}
      ${c.name} ×${p.food[i]}<b>+${c.nutrition}%</b></button>`).join('')}</div>
    ${p.food.some(Boolean) ? '' : '<button class="petPrimary" data-panel="garden">Вырастить еду</button>'}`;
}
export function availableSets(p) {
  return hasDragonSet(p) ? {...costumes,dragon:{name:'Дракончик',parts:dragonSet}} : costumes;
}
export function boutique(p, tab, phase) {
  const categories =
    {seed:'Семена',sets:'Наборы',outfit:'Одежда',hat:'Шапки',face:'Лицо',wings:'Крылья',hand:'В руку',frame:'Рамки'};
  if (tab==='sets') {
    const all=availableSets(p);
    const cards=Object.entries(all).map(([type,{name,parts}])=>{
      const cost=type==='dragon'?0:costumePrice(p,type);
      const look=tryCostume(p,parts);
      const on=!cost && Object.keys(items).every(k=>p[k]===look[k]);
      return `<button data-action="${type}" aria-pressed="${on}">${portrait(look)}${name}
        ${cost?price(cost):on?'<b>Выбрано</b>':'<b>Надеть</b>'}</button>`;
    });
    return `${close}<strong>Магазин</strong>${tabs(categories,tab)}
      <div class="petCards petCatalog">${cards.join('')}</div>В цене учтены только недостающие вещи`;
  }
  const list = tab === 'seed' ? crops.map(c => [c.name,c.price]) : items[tab];
  return `${close}<strong>Магазин</strong>${tabs(categories,tab)}
    <div class="petCards petCatalog" style="--cols:${Math.min(3,list.length)}">${list.map(([name,cost],i)=>{
      const seeds = tab === 'seed', on = p[tab]===i;
      const owned = !seeds && (!i || p.owned.includes(tab+i));
      if (cost===null && !owned) return '';
      const free = guideGift(p,phase,{type:seeds?'seed':'wear',key:tab,index:i});
      const art = seeds ? icon(i+5) :
        tab === 'frame' ? `<i class="petFrame frame${i}">Аа</i>` : portrait({...p,[tab]:i});
      return `<button data-item="${i}" aria-pressed="${on}">${art}${name}
        ${on?'<b>Выбрано</b>':owned?'<b>Выбрать</b>':free?'<b class="gift">Бесплатно</b>':price(cost)}</button>`;
    }).join('')}</div>
    ${tab==='seed'?'Цена за одно семечко. Еда растёт на грядке':'Выбери вещь для примерки'}`;
}
export function confirmBuy(title,cost,shortage,verb,browse) {
  const action=shortage>0 ?
    '<span class="petShort">Не хватает '+shortage+' '+gem+'</span>' :
    `<button class="petPrimary" data-action="buy">${cost?'Купить за '+cost+' '+gem:verb||'Забрать бесплатно'}</button>`;
  return `${close}<strong aria-live="polite">${title}</strong>
    ${browse ? `<div id="petBrowse">
      <button id="petPrev" class="browseArrow" aria-label="Предыдущий предмет"></button>
      ${action}
      <button id="petNext" class="browseArrow next" aria-label="Следующий предмет"></button>
    </div>` : action}
    <button class="petCancel" data-action="close">Назад</button>`;
}
