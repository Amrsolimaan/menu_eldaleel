/**
 * restaurant ANIM registry (design L2790–2920, plan §7.3.2). W3 ships the 2D
 * effects of the browse screens; the 3D moments (coverOpen/Close/Drag,
 * pageTurn, langFlip, sheetUnfold flap) and flyToTray / trayBump arrive in W4.
 *   scribbleDraw, ticketFlip, limitedPulse: CSS (restaurant.css) + tier rules.
 *   stampPress: once, when an unavailable row enters the view (threshold .8).
 *   rowFlash:   on arrival from search / index.
 */
import { readMotionTier } from '@/src/core/motion';

/** stampPress: presses each `.stamp` once it is 80 % visible (tier `none`: the CSS shows it static). */
export function observeStamps(root: HTMLElement): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    root.querySelectorAll('.stamp').forEach((s) => s.classList.add('is-pressed'));
    return () => {};
  }
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-pressed');
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.8 },
  );
  root.querySelectorAll('.stamp:not(.is-pressed)').forEach((s) => io.observe(s));
  return () => io.disconnect();
}

/** rowFlash: a short highlight on the row the diner arrived at (none in tier `none`). */
export function flash(el: Element): void {
  if (readMotionTier() === 'none') return;
  el.classList.remove('is-flash');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('is-flash');
}
