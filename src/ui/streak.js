// Sprite frames share a fixed footprint so the number stays centred at every tier.
const stages = [0, 1, 3, 7, 14, 30, 100];

export function setFlame(element, days, grew = false) {
  const stage = stages.findLastIndex(min => days >= min);
  element.className = 'streakFire' + (grew ? ' flare' : '');
  element.textContent = String(days);
  element.dataset.tier = stages[stage];
  element.dataset.digits = String(days).length;
  element.style.backgroundPosition = (stage * 100 / (stages.length - 1)) + '% center';
  element.setAttribute('aria-label', 'Серия побед · ' + days);
  return element;
}
