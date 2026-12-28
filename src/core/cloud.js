import { Mode } from './modes.js';

// Stable campaign IDs keep existing saves and star ratings valid.
export const cloudFirst = Mode.SLEEPY;
export const cloudLast = Mode.HUNGRY;
export const cloudGate = 50;
export const clouds = [
  { title: 'Сони', hint: 'Разбуди спящих блобов броском', detail: 'После удара они снова могут сливаться',
    goal: 9500, limits: [90, 65], x: 90, y: 450 },
  { title: 'Влюблённые', hint: 'Пары притягиваются', detail: 'Собери рядом два одинаковых числа',
    goal: 12500, limits: [100, 70], x: 211, y: 423 },
  { title: 'Трусишки', hint: 'Малыши боятся больших', detail: 'Двойки и четвёрки отскакивают от 16 и выше',
    goal: 11000, limits: [105, 62], x: 288, y: 342 },
  { title: 'Сердитые', hint: 'Слияния вызывают волну', detail: 'Сердитый блоб растолкает соседей',
    goal: 12000, limits: [110, 82], x: 161, y: 316 },
  { title: 'Воздушные', hint: 'Малыши взлетают после касания', detail: 'Объедини двойки и четвёрки в воздухе',
    goal: 11500, limits: [110, 80], x: 73, y: 236 },
  { title: 'Лакомки', hint: 'Каждый ест блоб вдвое меньше', detail: '4 ест 2, 8 ест 4 и так далее. Очки ×10',
    goal: 14000, limits: [135, 110], x: 201, y: 203 },
];

export const spaceFirst = Mode.ORBIT;
export const spaceLast = Mode.BLACK_HOLE;
const islands = [
  { title: 'Орбита', hint: 'На орбите слабая гравитация', detail: 'Дождись приземления перед броском',
    goal: 8500, limits: [95, 70] },
  { title: 'Притяжение', hint: 'Маленькие блобы тянутся к большим', detail: 'Бросай рядом с крупным блобом, чтобы изменить траекторию',
    goal: 11000, limits: [100, 72] },
  { title: 'Солнечный ветер', hint: 'Ветер меняется после каждого броска', detail: 'Следи за стрелкой и целься против ветра',
    goal: 9500, limits: [110, 82], wind: 8 },
  { title: 'Метеориты', hint: 'Броски вдвое мощнее', detail: 'Первый удар слегка отталкивает соседей',
    goal: 10500, limits: [110, 80] },
  { title: 'Порталы', hint: 'Порталы движутся каждые 3 хода', detail: 'Между полом и стеной можно пройти в обе стороны',
    goal: 11000, limits: [115, 85] },
  { title: 'Чёрная дыра', hint: 'Каждые 5 бросков появляется чёрная дыра', detail: 'Она закрутит блобы и отпустит их',
    goal: 14500, limits: [110, 80] },
];
export const kingdom = {
  id: 'cloud', shortName: 'Облака', outfit: 'live', name: 'Облачное королевство', first: cloudFirst, last: cloudLast, levels: clouds,
  gate: cloudGate, skin: 'Живые блобы', progress: 'cloudCompleted',
};
export const galaxy = {
  id: 'space', shortName: 'Архипелаг', outfit: 'cosmic', name: 'Звёздный архипелаг', first: spaceFirst, last: spaceLast, levels: islands,
  gate: 80, skin: 'Космос', progress: 'spaceCompleted',
};
export const winter = {
  id: 'winter', shortName: 'Зима', outfit: 'candy', name: 'Сладкая зима', first: Mode.SNOW, last: Mode.CHRISTMAS,
  gate: 0, skin: 'Сладости', progress: 'winterCompleted',
  levels: [
    { title: 'Снегопад', hint: 'Сугроб растёт и поднимает блобы', detail: 'Объединяй сладости, пока есть место', goal: 8300, limits: [90, 65] },
    { title: 'Подарки', hint: 'Подарок откроется через 3 хода', detail: 'Внутри случайный блоб от 2 до 32', goal: 9100, limits: [100, 72] },
    { title: 'Снеговик', hint: 'Снеговик стоит на дне', detail: 'Используй отскок от снеговика', goal: 9500, limits: [105, 78] },
    { title: 'Ириски', hint: 'Бросай две склеенные сладости', detail: 'Разные слипаются, одинаковые сливаются', goal: 15500, limits: [80, 55] },
    { title: 'Метель', hint: 'Каждые 3 хода налетает метель', detail: 'Порыв дует в одну сторону 1,5 секунды', goal: 10500, limits: [110, 82] },
    { title: 'Ледяной стакан', hint: 'За каждый бонус падает подарок', detail: 'Через 3 хода подарок откроется. Берегись метели!', goal: 12500, limits: [100, 72] },
  ],
};
export const lastLevel = winter.last;
export const regions = [kingdom, galaxy, winter];
export const locationFor = n => regions.find(area => n >= area.first && n <= area.last) ?? null;
export function specialLevel(n) {
  const region = locationFor(n);
  return region?.levels[n - region.first];
}
