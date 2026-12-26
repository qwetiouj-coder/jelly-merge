import { Mode } from './modes.js';

// Stable campaign IDs keep existing saves and star ratings valid.
export const cloudFirst = Mode.SLEEPY;
export const cloudLast = Mode.HUNGRY;
export const cloudGate = 50;
export const clouds = [
  { title: 'Сони', hint: 'Разбуди спящих блобов броском', detail: 'После удара они снова могут сливаться',
    goal: 6000, limits: [90, 65], x: 90, y: 450 },
  { title: 'Влюблённые', hint: 'Пары притягиваются', detail: 'Собери рядом два одинаковых числа',
    goal: 9000, limits: [100, 65], x: 211, y: 423 },
  { title: 'Трусишки', hint: 'Малыши боятся больших', detail: 'Двойки и четвёрки отскакивают от 16 и выше',
    goal: 7500, limits: [105, 78], x: 288, y: 342 },
  { title: 'Сердитые', hint: 'Слияния вызывают волну', detail: 'Сердитый блоб растолкает соседей',
    goal: 8500, limits: [110, 82], x: 161, y: 316 },
  { title: 'Воздушные', hint: 'Малыши взлетают после касания', detail: 'Объедини двойки и четвёрки в воздухе',
    goal: 8000, limits: [110, 80], x: 73, y: 236 },
  { title: 'Лакомки', hint: 'Накорми блобы от 64', detail: 'За съеденные двойки и четвёрки — очки ×10',
    goal: 10500, limits: [120, 90], x: 201, y: 203 },
];

export const spaceFirst = Mode.ORBIT;
export const spaceLast = Mode.BLACK_HOLE;
const islands = [
  { title: 'Орбита', hint: 'На орбите слабая гравитация', detail: 'Дождись приземления перед броском',
    goal: 5000, limits: [95, 70] },
  { title: 'Притяжение', hint: 'Маленькие блобы тянутся к большим', detail: 'Бросай рядом с крупным блобом, чтобы изменить траекторию',
    goal: 7500, limits: [100, 72] },
  { title: 'Солнечный ветер', hint: 'Ветер меняется после каждого броска', detail: 'Следи за стрелкой и целься против ветра',
    goal: 6000, limits: [110, 82], wind: 8 },
  { title: 'Метеориты', hint: 'Броски вдвое мощнее', detail: 'Первый удар слегка отталкивает соседей',
    goal: 7000, limits: [110, 80] },
  { title: 'Порталы', hint: 'Порталы меняют место каждый ход', detail: 'Между полом и стеной можно пройти в обе стороны',
    goal: 7500, limits: [115, 85] },
  { title: 'Чёрная дыра', hint: 'Каждые 5 бросков появляется чёрная дыра', detail: 'Она закрутит блобы и отпустит их',
    goal: 11000, limits: [110, 80] },
];
export const kingdom = {
  id: 'cloud', name: 'Облачное королевство', first: cloudFirst, last: cloudLast, levels: clouds,
  gate: cloudGate, skin: 'Живые блобы', progress: 'cloudCompleted',
};
export const galaxy = {
  id: 'space', name: 'Звёздный архипелаг', first: spaceFirst, last: spaceLast, levels: islands,
  gate: 80, skin: 'Космос', progress: 'spaceCompleted',
};
export const winter = {
  id: 'winter', name: 'Сладкая зима', first: Mode.SNOW, last: Mode.CHRISTMAS,
  gate: 0, skin: 'Сладости', progress: 'winterCompleted',
  levels: [
    { title: 'Снегопад', hint: 'Сугроб растёт и поднимает блобы', detail: 'Объединяй сладости, пока есть место', goal: 4800, limits: [90, 65] },
    { title: 'Подарки', hint: 'Подарок откроется через 3 хода', detail: 'Внутри случайный блоб от 2 до 32', goal: 5600, limits: [100, 72] },
    { title: 'Снеговик', hint: 'Снеговик стоит на дне', detail: 'Используй отскок от снеговика', goal: 6000, limits: [105, 78] },
    { title: 'Ириски', hint: 'Бросай две склеенные сладости', detail: 'Разные слипаются, одинаковые сливаются', goal: 8000, limits: [80, 55] },
    { title: 'Метель', hint: 'Каждые 3 хода налетает метель', detail: 'Порыв дует в одну сторону 1,5 секунды', goal: 7000, limits: [110, 82] },
    { title: 'Ледяной стакан', hint: 'Все пять правил и скользкий лёд', detail: 'Сугроб, подарки, снеговик, пары и метель', goal: 9000, limits: [90, 65] },
  ],
};
export const lastLevel = winter.last;
export const locationFor = n => n >= cloudFirst && n <= cloudLast ? kingdom :
  n >= spaceFirst && n <= spaceLast ? galaxy : n >= winter.first && n <= winter.last ? winter : null;
export function specialLevel(n) {
  const region = locationFor(n);
  return region?.levels[n - region.first];
}
