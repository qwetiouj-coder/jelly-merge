// Display outside <main> so the pause overlay and inert gameplay don't hide it.
let notice, hide, lastWarning = -Infinity;
export function saveNotice(message) {
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'saveStatus';
    notice.setAttribute('role', 'status');
    notice.style.cssText = 'position:fixed;z-index:1000;left:50%;transform:translateX(-50%);' +
      'bottom:calc(18px + env(safe-area-inset-bottom));width:min(90vw,360px);padding:12px 16px;' +
      'background:#30205df5;color:white;border-radius:16px;text-align:center;pointer-events:none;' +
      'font:700 15px/1.35 Nunito,system-ui;box-shadow:0 3px 12px #16073d55';
    document.body.append(notice);
  }
  notice.hidden = false;
  notice.textContent = message;
  clearTimeout(hide);
  hide = setTimeout(() => { notice.hidden = true; }, 5500);
}

export function saveWarning() {
  const now = performance.now();
  if (now - lastWarning < 30000) return;
  lastWarning = now;
  saveNotice('Не удалось сохранить игру на устройстве. Проверь свободное место и разрешения браузера.');
}
