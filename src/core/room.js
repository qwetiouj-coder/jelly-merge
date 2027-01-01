// x is in screen-width units relative to the back corner. y encodes the grid row or height on a wall.
// foot is the offset from the tile centre to the bottom of the painted feet.
export const furniture = {
  bed:      {name:'Лесная',  cost:8,  width:31, foot:7.8, x:20, y:60, group:'Классика'},
  daisyBed: {name:'Ромашка', cost:8,  width:31, foot:7.7, x:60, y:40, group:'Классика'},
  moonBed:  {name:'Лунная', cost:10, width:31, foot:7.3, x:20, y:30, group:'Классика'},
  berryBed: {name:'Ягодка', cost:10, width:31, foot:7.5, x:60, y:80, group:'Классика'},
  honeySofa:  {name:'Диван', cost:12, width:34, foot:7, x:30, y:38, tab:'cozy', group:'Гостиная'},
  coffeeTable:{name:'Столик', cost:6, width:24, foot:5, x:50, y:70, tab:'cozy', group:'Гостиная'},
  pleatedLamp:{name:'Торшер', cost:7, width:14, foot:2.5, x:68, y:34, tab:'cozy', group:'Гостиная'},

  hearth:      {name:'Камин', cost:14, width:30, foot:6, x:60, y:28, tab:'cozy', group:'Новый год'},
  presents:    {name:'Подарки', cost:5, width:16, foot:4, x:43, y:44, tab:'cozy', group:'Новый год'},
  holidayTree: {name:'Ёлка', cost:12, width:27, foot:3, x:20, y:28, tab:'cozy', group:'Новый год'},
  bigTeddy:    {name:'Мишка', cost:10, width:31, foot:5, x:75, y:64, tab:'cozy', group:'Новый год'},

  chaise:     {name:'Кушетка', cost:11, width:34, foot:6.5, x:68, y:52, tab:'cozy', group:'Отдых',
    title:'Коричневая кушетка', description:'Шоколадная обивка, высокая изогнутая спинка и резные ножки. На кушетке оранжевая подушка, жёлтый клетчатый плед и сине-белый полосатый шарф.'},
  gramophone: {name:'Патефон', cost:8, width:16, foot:3, x:25, y:60, tab:'cozy', group:'Отдых'},
  teaTable:   {name:'Чаепитие', cost:8, width:27, foot:5, x:60, y:80, tab:'cozy', group:'Отдых'},

  ladderRack: {name:'Стеллаж', cost:9, width:24, foot:5, x:80, y:36, tab:'cozy', group:'Кабинет',
    title:'Стеллаж-лесенка', description:'На верхней полке стоят растение и голубой стакан, на средней сложены белые полотенца. Внизу ждут розовые домашние тапочки.'},
  bookcase:   {name:'Шкаф', cost:10, width:21, foot:4.7, x:30, y:30, tab:'cozy', group:'Кабинет'},
  desk:       {name:'Бюро', cost:10, width:29, foot:6.5, x:70, y:40, tab:'cozy', group:'Кабинет'},

  wreath:      {name:'Венок', cost:7, width:22, tab:'hanging', group:'Украшения'},
  pendulum:    {name:'Часы', cost:7, width:16, tab:'hanging', group:'Украшения'},
  landscape:   {name:'Картина', cost:5, width:24, tab:'hanging', group:'Украшения'},
  hangingShelf:{name:'Полка', cost:6, width:25, tab:'hanging', group:'Хранение'},
  cupboard:    {name:'Шкафчик', cost:8, width:22, tab:'hanging', group:'Хранение'},

  plaidBed: {name:'Клетка', cost:12, width:34, foot:7.5, x:30, y:34, tab:'furniture', group:'Мягкие сны',
    title:'Двуспальная кровать', description:'У тёплого коричневого каркаса округлые спинки. Поверх белой простыни лежит оранжевое клетчатое покрывало. В изголовье три подушки — оранжевая прямоугольная, розовый валик и голубая круглая.'},
  corgiBed: {name:'Корги', cost:11, width:31, foot:7, x:50, y:44, tab:'furniture', group:'Мягкие сны',
    title:'Кровать «Корги»', description:'У односпальной кровати белое мягкое изголовье с острыми ушками. На оранжевом покрывале следы лап, а розовая подушка сшита в форме косточки.'},
  daisySofa: {name:'Цветок', cost:12, width:33, foot:7, x:70, y:54, tab:'cozy', group:'Диваны',
    title:'Диван с ромашкой', description:'Горчичный двухместный диван на коротких деревянных ножках. На спинке четыре пуговицы, между округлыми подлокотниками лежит большая белая ромашка с жёлтой серединкой.'},
  sectional: {name:'Уголок', cost:15, width:36, foot:8, x:30, y:64, tab:'cozy', group:'Диваны',
    title:'Угловой диван', description:'Светло-бежевый модульный диван с оттоманкой. Две пушистые накидки, четыре красные и две кремовые подушки смягчают строгие линии сиденья.'},
  emberSeat: {name:'Огонёк', cost:8, width:23, foot:5, x:50, y:34, tab:'cozy', group:'Кресла',
    title:'Кресло «Огонёк»', description:'Глубокое красно-оранжевое кресло с широкими подлокотниками. Высокую мягкую спинку украшают утопленные пуговицы.'},
  gardenSeat: {name:'Садовое I', cost:5, width:21, foot:5, x:70, y:44, tab:'cozy', group:'Сад',
    title:'Садовое кресло I', description:'Светлое дерево медового оттенка, высокая реечная спинка и прямые ножки. По бокам широкие деревянные подлокотники.'},
  gardenTwin: {name:'Садовое II', cost:5, width:21, foot:5, x:30, y:54, tab:'cozy', group:'Сад',
    title:'Садовое кресло II', description:'Второе такое же кресло из светлого дерева. Поставь его напротив первого и отрази нажатием, чтобы собрать пару.'},
  woodSeat: {name:'Стул', cost:4, width:17, foot:4, x:50, y:64, tab:'cozy', group:'Кресла',
    title:'Рабочий стул', description:'Классический коричневый стул с плавным изгибом спинки. Сиденье свободное, без подлокотников.'},
  eggSeat: {name:'Глазунья', cost:9, width:22, foot:4.5, x:70, y:34, tab:'cozy', group:'Кресла',
    title:'Офисное кресло', description:'Серое кресло с подлокотниками на пятилучевой крестовине с колёсиками. На сиденье белая подушка с ярко-жёлтым «желтком».'},
  podSeat: {name:'Кокон', cost:11, width:25, foot:5, x:30, y:44, tab:'cozy', group:'Качели',
    title:'Кокон «Корги»', description:'Салатовое кресло с ушками и вышитой мордочкой висит на деревянной стойке в форме ветки. Внутри оранжевая подушка.'},
  catSwing: {name:'Качели', cost:13, width:32, foot:6, x:50, y:54, tab:'cozy', group:'Качели',
    title:'Бамбуковые качели', description:'На зелёной А-образной опоре вьются сиреневые цветы. На верёвках висит деревянное сиденье, где на бежевой подушке спит полосатый рыжий кот.'},
  boxPouf: {name:'Банкетка', cost:5, width:19, foot:4, x:70, y:64, tab:'cozy', group:'Пуфы',
    title:'Квадратный пуф', description:'Низкая красно-оранжевая банкетка на коротких ножках. Четыре пуговицы образуют на сиденье мягкие складки.'},
  roundPouf: {name:'Мак', cost:4, width:17, foot:3, x:30, y:34, tab:'cozy', group:'Пуфы',
    title:'Круглый пуф «Мак»', description:'Бескаркасная красная подушка. От центральной утяжки к мягкому круглому краю расходятся складки.'},
  rattan: {name:'Ротанг', cost:7, width:20, foot:4, x:50, y:44, tab:'cozy', group:'Пуфы',
    title:'Плетёный пуф-столик', description:'Светлый цилиндр из ротанга с ровным верхом. Рядом с раскрытой книгой стоит белая кружка с горячим напитком.'},
  roses: {name:'Розы', cost:6, width:16, foot:3.5, x:70, y:54, tab:'cozy', group:'Цветы',
    title:'Табурет с розами', description:'Небольшой табурет с квадратным сиденьем и расходящимися ножками. Сверху стоит круглая плетёная корзинка с розовыми розами.'},
  writing: {name:'Перо', cost:11, width:31, foot:6.5, x:30, y:64, tab:'cozy', group:'Рабочее место',
    title:'Резной письменный стол', description:'Под столешницей два резных ящика. На столе чернильница с белым пером, раскрытая тетрадь, две книги и белая вазочка с розовыми цветами.'},
  laptop: {name:'Ноутбук', cost:12, width:31, foot:6.5, x:50, y:34, tab:'cozy', group:'Рабочее место',
    title:'Компьютерный стол', description:'У светлого стола боковая тумба с тремя ящиками. На экране голубого ноутбука сердечки. Рядом мышь на розовом коврике, чёрная ручка и подставка для мелочей.'},
  craftTable: {name:'Ножницы', cost:6, width:24, foot:5, x:70, y:44, tab:'cozy', group:'Рабочее место',
    title:'Журнальный столик', description:'На тёмном деревянном основании лежит светлая прямоугольная столешница. Сверху оставлены голубые канцелярские ножницы.'},
  gardenTea: {name:'Десерт', cost:9, width:25, foot:4.5, x:30, y:54, tab:'cozy', group:'Сад',
    title:'Садовый чайный стол', description:'Круглая столешница на одной опоре покрыта белой скатертью. На ней чайник, чашка на блюдце, десерт на тарелке и розовые тюльпаны.'},
  redTea: {name:'Горошек', cost:6, width:18, foot:3.5, x:50, y:64, tab:'cozy', group:'У кровати',
    title:'Приставной столик', description:'На маленьком тёмном столе с тонкой центральной ножкой стоит красный чайник в белый горошек и красная чашка на блюдце.'},
  recordStand: {name:'Граммофон', cost:9, width:20, foot:4, x:70, y:34, tab:'cozy', group:'У кровати',
    title:'Тумба с граммофоном', description:'У квадратной тумбы резной ящик и нижняя полка. На крышке старинный граммофон с деревянным корпусом и золотистым раструбом.'},
  nightLight: {name:'Ночник', cost:7, width:18, foot:4, x:30, y:44, tab:'cozy', group:'У кровати',
    title:'Тумба с ночником', description:'Гладкий выдвижной ящик и открытая полка из тёплого дерева. Наверху розовый ночник с круглым плафоном и коробка салфеток.'},
  pitcher: {name:'Кувшин', cost:7, width:17, foot:3.5, x:50, y:54, tab:'cozy', group:'Цветы',
    title:'Тумба с кувшином', description:'Высокая узкая тумбочка из светлого дерева с ручкой-кольцом и дверцей. На ней белый керамический кувшин с оранжевыми цветами.'},
  peonies: {name:'Пионы', cost:7, width:19, foot:4, x:70, y:64, tab:'cozy', group:'Цветы',
    title:'Столик с пионами', description:'На квадратном столике с узким ящиком и длинными прямыми ножками стоит широкая плоская чаша розовых и персиковых пионов.'},
  library: {name:'Книги', cost:11, width:20, foot:4, x:30, y:34, tab:'cozy', group:'Стеллажи',
    title:'Книжный шкаф', description:'На четырёх открытых полках книги стоят рядами и лежат стопками. Сверху коробка с бантом и рамка с фотографией.'},
  plantRack: {name:'Ростки', cost:9, width:22, foot:5, x:50, y:44, tab:'cozy', group:'Стеллажи',
    title:'Этажерка для растений', description:'На верхней ступени тёмной деревянной лесенки пейзаж в зелёной рамке. Ниже пять горшочков с цветами и суккулентами.'},
  pupCabinet: {name:'Ушки', cost:9, width:22, tab:'hanging', group:'Полки',
    title:'Шкафчик «Ушки»', description:'В двух секциях деревянного шкафчика с ушками стоят книги и вьётся зелёное растение. На крышке часы и белая фигурка собаки.'},
  pupShelf: {name:'Портреты', cost:8, width:25, tab:'hanging', group:'Полки',
    title:'Полка с портретами', description:'Три портрета корги в круглых зелёной, голубой и оранжевой рамках. Под полкой на шнурках висят украшения-косточки.'},
  jarsShelf: {name:'Баночки', cost:6, width:24, tab:'hanging', group:'Полки',
    title:'Полка на кронштейнах', description:'На простой деревянной доске стоят три книги и две маленькие круглые баночки.'},
  tallHearth: {name:'Свод', cost:14, width:28, foot:5, x:70, y:44, tab:'cozy', group:'Камины',
    title:'Камин с дымоходом', description:'В арочной топке горят дрова. Над ней каменная труба и полка с двумя золотыми подсвечниками, тёмными свечами, тремя белыми свечами и парой декоративных арок.'},
  logHearth: {name:'Дровница', cost:14, width:29, foot:6, x:30, y:54, tab:'cozy', group:'Камины',
    title:'Камин с дровницей', description:'Над квадратной топкой еловая гирлянда и три свечи. Под огнём сложены дрова. На выступах стоят мисочка с угощениями и свеча в стакане.'},
  slide: {name:'Горка', cost:8, width:28, foot:6, x:50, y:64, tab:'cozy', group:'Дворик',
    title:'Детская горка', description:'Пластиковая горка с гладким мятным жёлобом. По краям высокие жёлтые бортики.'},
  doghouse: {name:'Будка', cost:8, width:25, foot:5, x:70, y:34, tab:'cozy', group:'Дворик',
    title:'Собачья будка', description:'Деревянный домик с красной двускатной крышей и открытым входом. Внутри пока пусто.'},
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
  wall:[['Мята',0],['Румянец',5],['Сирень',5]],
  floor:[['Медовый дуб',0],['Орех',4],['Светлый ясень',4]],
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
