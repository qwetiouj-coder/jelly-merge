import { $ } from '../core/viewport.js';
import { campaignStats, chapterStars } from '../core/storage.js';
import { campaignMaxStars, chapters, maxStars } from '../core/chapters.js';
import { lastLevel } from '../core/cloud.js';

// A read-only view, also available to players who finished before this screen
// existed. The actual level rewards and unlocks belong to saveVictory.
export function showFinale(stats = campaignStats(), recap = false) {
  const panel = $('campaignFinal');
  if (panel.open || stats.levels !== lastLevel) return;
  const perfect = stats.total === campaignMaxStars;
  panel.classList.toggle('perfect', perfect);
  $('finalHeading').textContent = perfect ? 'Все звёзды собраны!' : 'Кампания пройдена!';
  $('finalLevels').textContent = stats.levels + ' / ' + lastLevel;
  $('finalStars').textContent = stats.total + ' / ' + campaignMaxStars;
  $('finalScore').textContent = stats.score.toLocaleString('ru-RU');
  const list = $('finalChapters');
  list.replaceChildren();
  for (const chapter of chapters) {
    const row = document.createElement('li');
    const count = chapterStars(chapter.first);
    const max = maxStars(chapter);
    row.classList.toggle('complete', count === max);
    row.dataset.area = chapter.region?.id || chapter.progress;
    const value = document.createElement('b');
    value.textContent = count + ' / ' + max;
    row.append(chapter.name, value);
    list.append(row);
  }
  $('finalNote').textContent = perfect ? 'Три звезды на каждом уровне!' :
    'Уровней на три звезды · ' + stats.perfect + ' из ' + lastLevel;
  $('finalBack').textContent = recap ? 'К достижениям' : 'К результатам';
  const ready = recap ? 0 : performance.now() + 420;
  $('finalBack').onclick = event => {
    if (event?.detail && performance.now() < ready) return;
    panel.close();
  };
  panel.showModal();
  panel.scrollTop = 0;
}
