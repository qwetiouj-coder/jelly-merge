// Cosmetic IDs are permanent save keys. Shop prices only apply to new orders.
export const skins = [
  { id: 'sakura', name: 'Сакура', price: 240, description: 'Розовое желе с цветами, лепестками и перламутровыми бликами.' },
  { id: 'kittens', name: 'Котята', price: 360, description: 'Пушистые ушки, усы и живые мордочки. Котята моргают и радуются слияниям.' },
  { id: 'bakery', name: 'Десерты', price: 300, description: 'Пончики, эклеры и воздушные пирожные с глазурью и посыпкой.' },
];
export const effects = [
  { id: 'paws', name: 'Лапки', price: 150, description: 'Разноцветные следы с мягкими подушечками.' },
  { id: 'petals', name: 'Цветы', price: 120, description: 'Ромашки и разноцветные цветы вокруг каждого слияния.' },
  { id: 'party', name: 'Конфетти', price: 180, description: 'Ленты конфетти и россыпь сахарной посыпки.' },
];
export const jewels = { id: 'jewels', name: 'Самоцветы' };
export const glitter = { id: 'glitter', name: 'Сияние' };
export const products = [...skins, ...effects];
export const isExtraSkin = id => id === jewels.id || skins.some(item => item.id === id);
export const isEffect = id => id === glitter.id || effects.some(item => item.id === id);
