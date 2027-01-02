import { $ } from '../core/viewport.js';
import { videoBonus } from '../core/storage.js';

export function offerVideo(platform, mode, ultra, levels) {
  const button = $('doubleReward'), status = $('videoStatus'), label = $('videoLabel');
  button.hidden = status.hidden = true;
  button.onclick = null;
  if (!levels || levels % 4 || !platform?.canReward()) return;
  const bonus = videoBonus(mode, ultra);
  if (!bonus) return;
  button.hidden = button.disabled = false;
  label.textContent = '▶ За просмотр рекламы ещё +' + bonus.amount + ' 💎';
  let earned = false, saved = false;
  function grant() {
    earned = true;
    saved = bonus.credit();
  }
  button.onclick = async function watch() {
    if (button.disabled || button.hidden) return;
    button.disabled = true;
    status.hidden = true;
    let result;
    if (earned) grant();
    else result = await platform.rewarded(grant);
    if (button.onclick !== watch) return;
    button.disabled = false;
    button.hidden = saved;
    status.hidden = false;
    if (saved) status.textContent = 'Награда удвоена! Ещё +' + bonus.amount + ' 💎';
    else if (earned) {
      label.textContent = 'Сохранить бонус';
      status.textContent = 'Не удалось сохранить бонус. Повтори без рекламы.';
    } else status.textContent = result === 'skipped' ?
      'Видео не досмотрено. Основная награда у тебя.' : 'Реклама пока недоступна. Попробуй позже.';
  };
}
