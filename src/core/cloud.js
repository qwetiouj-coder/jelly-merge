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
export const spaceLast = Mode.SUPERNOVA;
const islands = [
  { title: 'Орбита', hint: 'На орбите слабая гравитация', detail: 'Дождись приземления перед броском',
    goal: 5000, limits: [95, 70], gravity: .38 },
  { title: 'Двойная звезда', hint: 'Одинаковые числа идут парами', detail: 'Целься в первое желе вторым броском',
    goal: 7500, limits: [100, 72] },
  { title: 'Солнечный ветер', hint: 'Ветер меняется после каждого броска', detail: 'Следи за стрелкой и целься против ветра',
    goal: 6000, limits: [110, 82], wind: 8 },
  { title: 'Кометы', hint: 'Каждый четвёртый блоб — радуга', detail: 'Попади радугой в крупный блоб, чтобы удвоить его',
    goal: 9500, limits: [85, 58], comet: 4 },
  { title: 'Пульсар', hint: 'За создание 32 и 64 — двойные очки', detail: 'Гравитация сильнее, блобы падают быстрее',
    goal: 8500, limits: [110, 80], gravity: 1.65 },
  { title: 'Сверхновая', hint: 'Слабая гравитация и переменный ветер', detail: 'Каждый пятый бросок даёт радугу',
    goal: 11000, limits: [105, 75], gravity: .55, wind: 6, comet: 5 },
];
export const kingdom = {
  id: 'cloud', name: 'Облачное королевство', first: cloudFirst, last: cloudLast, levels: clouds,
  gate: cloudGate, skin: 'Живые блобы', progress: 'cloudCompleted',
};
export const galaxy = {
  id: 'space', name: 'Звёздный архипелаг', first: spaceFirst, last: spaceLast, levels: islands,
  gate: 80, skin: 'Космос', progress: 'spaceCompleted',
};
export const locationFor = n => n >= cloudFirst && n <= cloudLast ? kingdom :
  n >= spaceFirst && n <= spaceLast ? galaxy : null;
export function specialLevel(n) {
  const region = locationFor(n);
  return region?.levels[n - region.first];
}
