/**
 * Arc flight helper (plan §9.3): a round 2D ghost of the product (its photo,
 * else a brand-colored dot) flies from the element the diner tapped to the
 * cart surface in an arc (design flyToTray L2891–2906). Used by
 * flyToTray / Register / Bag. Always 2D: products are never 3D (plan §7.7).
 * Tiers: full = design; lite = shorter, lower arc; none = no flight.
 */
import { readMotionTier } from '@/src/core/motion';

const SIZE = 58;

/** `to`: the target element, or its rectangle when it is about to move (e.g. a tray sliding in). */
export function flyTo(from: Element | null, to: Element | DOMRect | null, img?: string | null): Promise<void> {
  const tier = readMotionTier();
  if (!from || !to || tier === 'none' || typeof document.body.animate !== 'function') return Promise.resolve();
  const css = getComputedStyle(document.documentElement);
  const dur = (parseFloat(css.getPropertyValue('--dur-fly')) || 680) * (tier === 'lite' ? 0.7 : 1);
  const fr = from.getBoundingClientRect();
  const tr = to instanceof Element ? to.getBoundingClientRect() : to;
  const x0 = fr.left + fr.width / 2 - SIZE / 2;
  const y0 = fr.top + fr.height / 2 - SIZE / 2;
  const dx = tr.left + tr.width / 2 - SIZE / 2 - x0;
  const dy = tr.top + tr.height / 2 - SIZE / 2 - y0;
  const lift = tier === 'lite' ? -40 : -90;
  const dot = document.createElement('div');
  dot.className = 'fly-ghost';
  dot.setAttribute('aria-hidden', 'true');
  dot.style.left = `${x0}px`;
  dot.style.top = `${y0}px`;
  if (img) dot.style.backgroundImage = `url("${img.replace(/"/g, '%22')}")`;
  document.body.append(dot);
  const anim = dot.animate(
    [
      { transform: 'translate(0,0) scale(1)', offset: 0, easing: 'cubic-bezier(.3,0,.7,.4)' },
      { transform: `translate(${dx * 0.45}px, ${Math.min(dy * 0.35, lift)}px) scale(.85)`, offset: 0.45, easing: 'cubic-bezier(.3,.6,.6,1)' },
      { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0.7 },
    ],
    { duration: dur, fill: 'forwards' },
  );
  const done = () => dot.remove();
  return anim.finished.then(done, done);
}
