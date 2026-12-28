// Cosmetic IDs are permanent save keys. Shop prices only apply to new orders.
export const skins = [
  { id: 'emoji', name: 'Эмоджи', price: 100, description: 'Улыбки, сердечки, очки, подмигивания и другие знакомые эмоции.' },
  { id: 'sport', name: 'Спорт', price: 140, description: 'Настольный теннис, гольф, теннис, гандбол, волейбол, футбол, регби, боулинг, баскетбол и фитбол.' },
  { id: 'harvest', name: 'Фрукты и овощи', price: 220, description: 'Клубника, черника, апельсин, яблоко, киви, морковь, лимон, арбуз, виноград, огурец, ананас и томат.' },
  { id: 'sakura', name: 'Сакура', price: 240, description: 'Нежные оттенки розового, веточки сакуры и полупрозрачные лепестки.' },
  { id: 'bakery', name: 'Десерты', price: 300, description: 'Пончики, эклеры и воздушные пирожные с глазурью и посыпкой.' },
  { id: 'kittens', name: 'Котята', price: 360, description: 'Пушистые ушки, усы и живые мордочки. Котята моргают и радуются слияниям.' },
];
export const effects = [
  { id: 'reactions', name: 'Эмоции', price: 60, description: 'Маленькие улыбающиеся эмоджи разлетаются при слиянии.' },
  { id: 'sportBurst', name: 'Мячики', price: 80, description: 'Миниатюрные спортивные мячи и шары в следах и всплесках.' },
  { id: 'gardenBurst', name: 'Урожай', price: 110, description: 'Яркие кусочки фруктов и овощей разлетаются вокруг блобов.' },
  { id: 'paws', name: 'Лапки', price: 150, description: 'Разноцветные следы с мягкими подушечками.' },
  { id: 'petals', name: 'Цветы', price: 120, description: 'Ромашки и разноцветные цветы вокруг каждого слияния.' },
  { id: 'party', name: 'Конфетти', price: 180, description: 'Ленты конфетти и россыпь сахарной посыпки.' },
];
export const jewels = { id: 'jewels', name: 'Самоцветы' };
export const glitter = { id: 'glitter', name: 'Сияние' };
export const products = [...skins, ...effects];
export const isExtraSkin = id => id === jewels.id || skins.some(item => item.id === id);
export const isEffect = id => id === glitter.id || effects.some(item => item.id === id);

// Independent from gameplay randomness. Sample once per burst or flight.
let seed = Math.floor(performance.now() * 1000);
export function rollEffect(pool) {
  if (!pool?.length) return 'standard';
  if (pool.length === 1) return pool[0];
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  return pool[Math.floor(seed / 4294967296 * pool.length)];
}
