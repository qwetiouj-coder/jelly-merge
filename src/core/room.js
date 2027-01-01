// x is in screen-width units relative to the back corner. y encodes the grid row or height on a wall.
// foot is the offset from the tile centre to the bottom of the painted feet.
export const furniture = {
  bed:      {name:'Лесная',  cost:16,  width:31, foot:7.8, x:20, y:60, group:'Классика'},
  daisyBed: {name:'Ромашка', cost:16,  width:31, foot:7.7, x:60, y:40, group:'Классика'},
  moonBed:  {name:'Лунная', cost:20, width:31, foot:7.3, x:20, y:30, group:'Классика'},
  berryBed: {name:'Ягодка', cost:20, width:31, foot:7.5, x:60, y:80, group:'Классика'},
  honeySofa:  {name:'Диван', cost:24, width:34, foot:7, x:30, y:38, tab:'cozy', group:'Гостиная'},
  coffeeTable:{name:'Столик', cost:12, width:24, foot:5, x:50, y:70, tab:'cozy', group:'Гостиная'},
  pleatedLamp:{name:'Торшер', cost:14, width:14, foot:2.5, x:68, y:34, tab:'cozy', group:'Гостиная'},

  hearth:      {name:'Камин', cost:28, width:30, foot:6, x:60, y:28, tab:'cozy', group:'Новый год'},
  presents:    {name:'Подарки', cost:10, width:16, foot:4, x:43, y:44, tab:'cozy', group:'Новый год'},
  holidayTree: {name:'Ёлка', cost:24, width:27, foot:3, x:20, y:28, tab:'cozy', group:'Новый год'},
  bigTeddy:    {name:'Мишка', cost:20, width:31, foot:5, x:75, y:64, tab:'cozy', group:'Новый год'},

  chaise:     {name:'Кушетка', cost:22, width:34, foot:6.5, x:68, y:52, tab:'cozy', group:'Отдых',
    title:'Коричневая кушетка'},
  gramophone: {name:'Патефон', cost:16, width:16, foot:3, x:25, y:60, tab:'cozy', group:'Отдых'},
  teaTable:   {name:'Чаепитие', cost:16, width:27, foot:5, x:60, y:80, tab:'cozy', group:'Отдых'},

  ladderRack: {name:'Стеллаж', cost:18, width:24, foot:5, x:80, y:36, tab:'cozy', group:'Кабинет',
    title:'Стеллаж-лесенка'},
  bookcase:   {name:'Шкаф', cost:20, width:21, foot:4.7, x:30, y:30, tab:'cozy', group:'Кабинет'},
  desk:       {name:'Бюро', cost:20, width:29, foot:6.5, x:70, y:40, tab:'cozy', group:'Кабинет'},

  wreath:      {name:'Венок', cost:14, width:22, tab:'hanging', group:'Украшения'},
  pendulum:    {name:'Часы', cost:14, width:16, tab:'hanging', group:'Украшения'},
  landscape:   {name:'Картина', cost:10, width:24, tab:'hanging', group:'Украшения'},
  hangingShelf:{name:'Полка', cost:12, width:25, tab:'hanging', group:'Хранение'},
  cupboard:    {name:'Шкафчик', cost:16, width:22, tab:'hanging', group:'Хранение'},

  plaidBed: {name:'Клетка', cost:24, width:34, foot:7.5, x:30, y:34, tab:'furniture', group:'Мягкие сны',
    title:'Двуспальная кровать'},
  corgiBed: {name:'Корги', cost:22, width:31, foot:7, x:50, y:44, tab:'furniture', group:'Мягкие сны',
    title:'Кровать «Корги»'},
  daisySofa: {name:'Цветок', cost:24, width:33, foot:7, x:70, y:54, tab:'cozy', group:'Диваны',
    title:'Диван с ромашкой'},
  sectional: {name:'Уголок', cost:30, width:36, foot:8, x:30, y:64, tab:'cozy', group:'Диваны',
    title:'Угловой диван'},
  emberSeat: {name:'Огонёк', cost:16, width:23, foot:5, x:50, y:34, tab:'cozy', group:'Кресла',
    title:'Кресло «Огонёк»'},
  gardenSeat: {name:'Садовое I', cost:10, width:21, foot:5, x:70, y:44, tab:'cozy', group:'Сад',
    title:'Садовое кресло I'},
  gardenTwin: {name:'Садовое II', cost:10, width:21, foot:5, x:30, y:54, tab:'cozy', group:'Сад',
    title:'Садовое кресло II'},
  woodSeat: {name:'Стул', cost:8, width:17, foot:4, x:50, y:64, tab:'cozy', group:'Кресла',
    title:'Рабочий стул'},
  eggSeat: {name:'Глазунья', cost:18, width:22, foot:4.5, x:70, y:34, tab:'cozy', group:'Кресла',
    title:'Офисное кресло'},
  podSeat: {name:'Кокон', cost:22, width:25, foot:5, x:30, y:44, tab:'cozy', group:'Качели',
    title:'Кокон «Корги»'},
  catSwing: {name:'Качели', cost:26, width:32, foot:6, x:50, y:54, tab:'cozy', group:'Качели',
    title:'Бамбуковые качели'},
  boxPouf: {name:'Банкетка', cost:10, width:19, foot:4, x:70, y:64, tab:'cozy', group:'Пуфы',
    title:'Квадратный пуф'},
  roundPouf: {name:'Мак', cost:8, width:17, foot:3, x:30, y:34, tab:'cozy', group:'Пуфы',
    title:'Круглый пуф «Мак»'},
  rattan: {name:'Ротанг', cost:14, width:20, foot:4, x:50, y:44, tab:'cozy', group:'Пуфы',
    title:'Плетёный пуф-столик'},
  roses: {name:'Розы', cost:12, width:16, foot:3.5, x:70, y:54, tab:'cozy', group:'Цветы',
    title:'Табурет с розами'},
  writing: {name:'Перо', cost:22, width:31, foot:6.5, x:30, y:64, tab:'cozy', group:'Рабочее место',
    title:'Резной письменный стол'},
  laptop: {name:'Ноутбук', cost:24, width:31, foot:6.5, x:50, y:34, tab:'cozy', group:'Рабочее место',
    title:'Компьютерный стол'},
  craftTable: {name:'Ножницы', cost:12, width:24, foot:5, x:70, y:44, tab:'cozy', group:'Рабочее место',
    title:'Журнальный столик'},
  gardenTea: {name:'Десерт', cost:18, width:25, foot:4.5, x:30, y:54, tab:'cozy', group:'Сад',
    title:'Садовый чайный стол'},
  redTea: {name:'Горошек', cost:12, width:18, foot:3.5, x:50, y:64, tab:'cozy', group:'У кровати',
    title:'Приставной столик'},
  recordStand: {name:'Граммофон', cost:18, width:20, foot:4, x:70, y:34, tab:'cozy', group:'У кровати',
    title:'Тумба с граммофоном'},
  nightLight: {name:'Ночник', cost:14, width:18, foot:4, x:30, y:44, tab:'cozy', group:'У кровати',
    title:'Тумба с ночником'},
  pitcher: {name:'Кувшин', cost:14, width:17, foot:3.5, x:50, y:54, tab:'cozy', group:'Цветы',
    title:'Тумба с кувшином'},
  peonies: {name:'Пионы', cost:14, width:19, foot:4, x:70, y:64, tab:'cozy', group:'Цветы',
    title:'Столик с пионами'},
  library: {name:'Книги', cost:22, width:20, foot:4, x:30, y:34, tab:'cozy', group:'Стеллажи',
    title:'Книжный шкаф'},
  plantRack: {name:'Ростки', cost:18, width:22, foot:5, x:50, y:44, tab:'cozy', group:'Стеллажи',
    title:'Этажерка для растений'},
  pupCabinet: {name:'Ушки', cost:18, width:22, tab:'hanging', group:'Полки',
    title:'Шкафчик «Ушки»'},
  pupShelf: {name:'Портреты', cost:16, width:25, tab:'hanging', group:'Полки',
    title:'Полка с портретами'},
  jarsShelf: {name:'Баночки', cost:12, width:24, tab:'hanging', group:'Полки',
    title:'Полка на кронштейнах'},
  tallHearth: {name:'Свод', cost:28, width:28, foot:5, x:70, y:44, tab:'cozy', group:'Камины',
    title:'Камин с дымоходом'},
  logHearth: {name:'Дровница', cost:28, width:29, foot:6, x:30, y:54, tab:'cozy', group:'Камины',
    title:'Камин с дровницей'},
  slide: {name:'Горка', cost:16, width:28, foot:6, x:50, y:64, tab:'cozy', group:'Дворик',
    title:'Детская горка'},
  doghouse: {name:'Будка', cost:16, width:25, foot:5, x:70, y:34, tab:'cozy', group:'Дворик',
    title:'Собачья будка'},
};

export const mounted=id=>furniture[id]?.tab==='hanging';
// Keep old coordinates readable so opening an 8 x 7 room never resets a pet.
function floorCells(rows,cols) {
  const result=[];
  for (let i=0;i<rows;i++) for (let j=0;j<cols;j++)
    result.push({x:20+(j-i)*20,y:20+(i+j)*10});
  return result;
}
const wallSlots=columns=>columns.flatMap(x=>[24,51].map(y=>({x,y})));
export const tiles=floorCells(6,5);
export const hooks=wallSlots([-90,-11,40,110]);
const previousTiles=floorCells(8,7);
const readableHooks=[...hooks,...wallSlots([-127,-41,-11,42,137])];

// Old placements stay in saves while the corresponding art is retired.
const legacyWidths = {
  stand:24, rug:58, chair:34, shelf:32, plant:21, sofa:49, piano:39, clock:19,
  aquarium:24, lamp:21, roseSofa:50, cloudRug:58, kitten:26,
};
export const visiblePieces = pieces =>
  Object.entries(pieces).filter(([id])=>Object.hasOwn(furniture,id));

export const finishes = {
  wall:[['Мята',0],['Румянец',10],['Сирень',10]],
  floor:[['Медовый дуб',0],['Орех',8],['Светлый ясень',8]],
};
export function roomCost(id) {
  if (Object.hasOwn(furniture,id)) return furniture[id].cost;
  const match=/^(wall|floor)([0-2])$/.exec(id);
  return match && finishes[match[1]][+match[2]][1];
}
export const ownsRoomItem=(p,id)=>roomCost(id)===0 || p.owned.includes('room:'+id);
export function roomDraft(p) {
  const {wall=0,floor=0,pieces={}}=p.room || {};
  return {wall,floor,pieces:{...pieces}};
}
export function validRoom(room,p) {
  if (!room || !room.pieces || typeof room.pieces!=='object' || Array.isArray(room.pieces)) return false;
  for (const key of ['wall','floor']) {
    const n=room[key];
    if (!Number.isInteger(n) || !finishes[key][n] || !ownsRoomItem(p,key+n)) return false;
  }
  return Object.entries(room.pieces).every(([id,a])=>{
    const legacy=Object.hasOwn(legacyWidths,id);
    if ((!legacy && !Object.hasOwn(furniture,id)) || !ownsRoomItem(p,id) || !a) return false;
    if (!legacy && (mounted(id) || previousTiles.some(c=>c.x===a.x && c.y===a.y))) {
      return (a.flip===undefined || typeof a.flip==='boolean') &&
        (!mounted(id) || readableHooks.some(c=>c.x===a.x && c.y===a.y));
    }
    const edge=(legacy?legacyWidths[id]:furniture[id].width)/2;
    const rug=legacy ? id==='rug' || id==='cloudRug' : furniture[id].rug;
    return (a.flip===undefined || typeof a.flip==='boolean') && Number.isFinite(a.x) && a.x>=edge-100 && a.x<=100-edge &&
      Number.isFinite(a.y) && a.y>=(rug?54:16) && a.y<=(legacy?95:140);
  });
}
