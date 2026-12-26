import { Mode } from './modes.js';

// Stable campaign IDs. The gate counts only the first two chapters.
export const cloudFirst = Mode.SLEEPY;
export const cloudLast = Mode.HUNGRY;
export const cloudGate = 110;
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
export const cloudLevel = mode => clouds[mode - cloudFirst];
