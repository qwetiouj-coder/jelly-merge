import { $, S, main } from '../core/viewport.js';
import { screen, input } from '../core/state.js';

export const onSky = () => main.classList.contains('skyMap');
let chapterDrag = null,
  suppressTap = false;
export function cancelDrag() {
  if (!chapterDrag) return;
  chapterDrag = null;
  main.classList.remove('pulling');
}

export function bindGestures(setChapter, returnToModes) {
  $('chapterUp').onclick = () => setChapter(true);
  $('chapterDown').onclick = () => setChapter(false);
  addEventListener('pointerdown', (e) => {
    if (screen.page === 'pet') suppressTap = false;
    if (screen.page !== 'map' || $('replaceRun').open || onSky() || !e.isPrimary || e.button !== 0) return;
    suppressTap = false;
    const handle = e.target.closest('.chapterHandle');
    handle?.setPointerCapture(e.pointerId);
    chapterDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, handle, upper: main.classList.contains('upper') };
  });
  addEventListener('pointermove', (e) => {
    const d = chapterDrag;
    if (!d?.handle || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (Math.hypot(e.clientX - d.x, dy) > 7 * S) suppressTap = true;
    if (!suppressTap) return;
    const down = d.upper;
    const progress = (down ? 1 : 0) + dy / main.clientHeight;
    const distance = Math.max(0, down ? -dy : dy) / S;
    main.style.setProperty('--stretch', 1 + 0.19 * (1 - Math.exp(-distance / 65)));
    main.style.setProperty('--pull', Math.max(0, Math.min(1, progress)) * 100 + '%');
    main.classList.add('pulling');
  });
  addEventListener('pointercancel', (e) => {
    if (chapterDrag?.id === e.pointerId) cancelDrag();
  });
  addEventListener(
    'pointerup',
    (e) => {
      const d = chapterDrag;
      if (!d || d.id !== e.pointerId) return;
      cancelDrag();
      const dy = e.clientY - d.y;
      const dx = e.clientX - d.x;
      if (d.handle && Math.hypot(dx, dy) > 7 * S) suppressTap = true;
      if (!d.handle && dx > 42*S && dx > Math.abs(dy)*1.3 && !$('petLink').hidden) {
        suppressTap = true;
        $('petLink').onclick();
        return;
      }
      if (Math.abs(dy) < 40 * S || Math.abs(dy) < Math.abs(dx)) return;
      suppressTap = true;
      if (d.handle && (d.handle === $('chapterUp')) !== (dy > 0)) return;
      moveChapter(dy > 0);
    },
    true,
  );
  addEventListener(
    'click',
    (e) => {
      if (e.detail && (suppressTap || performance.now() < input.guardUntil)) {
        suppressTap = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  function moveChapter(up) {
    if (!onSky() && main.classList.contains('upper') !== up) setChapter(up);
  }
  let wheelAt = 0;
  addEventListener('wheel', (e) => {
    if (screen.page === 'map' && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      if (e.deltaX < -8 && !onSky() && !$('petLink').hidden) $('petLink').onclick();
      return;
    }
    if (screen.page === 'map' && !$('replaceRun').open && Math.abs(e.deltaY) > 3 && performance.now() >= wheelAt) {
      wheelAt = performance.now() + 390;
      moveChapter(e.deltaY < 0);
    }
  });
  addEventListener('keydown', (e) => {
    if (screen.page !== 'map' || $('replaceRun').open) return;
    if (e.key === 'ArrowLeft' && !onSky() && !$('petLink').hidden) return $('petLink').onclick();
    if (onSky() && e.key === 'Escape') return returnToModes();
    if (['ArrowUp', 'PageUp'].includes(e.key)) moveChapter(true);
    if (['ArrowDown', 'PageDown', 'Escape'].includes(e.key)) moveChapter(false);
  });
}
