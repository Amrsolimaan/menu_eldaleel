/**
 * boutique motion helpers (run 1: M12 hangerSpring, M13 mirrorRise,
 * M14 mirrorSheen, M15 fitClose, M18 flyToBag, M20/M21 bagDrop + handles).
 *
 * - All durations read via `tokenMs()` (pitfall 20).
 * - Never calls imperative `.remove()` on React-owned nodes (pitfall 30);
 *   only ephemeral ghosts created by `flyToBag` are removed on finish.
 * - `hangerSpring` runs rAF only while alive, sets `will-change: transform`
 *   only while moving (C-11), stops when tab hidden (I-12), and is off in
 *   `lite` / `none`.
 */
import { readMotionTier, tokenMs } from '@/src/core/motion';

function tok(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function replayClass(el: Element | null, cls: string): void {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

// ── M12 hangerSpring (physics rAF loop) ──────────────────────────────────────

type Spring = { a: number; v: number };
const springs = new Map<HTMLElement, Spring>();
let raf = 0;
let lastT = 0;
let visBound = false;

function stopLoop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  springs.forEach((_, el) => {
    el.style.rotate = '';
    el.style.willChange = '';
  });
  springs.clear();
}

function bindVis() {
  if (visBound || typeof document === 'undefined') return;
  visBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
  });
}

function step(t: number) {
  if (document.hidden || readMotionTier() !== 'full') {
    stopLoop();
    return;
  }
  const dt = Math.min(0.032, Math.max(0.001, (t - lastT) / 1000));
  lastT = t;
  const K = parseFloat(tok('--lx-ang-swing-k', '70')) || 70;
  const C = parseFloat(tok('--lx-ang-swing-c', '5.5')) || 5.5;
  let alive = false;
  springs.forEach((s, el) => {
    if (!el.isConnected) {
      springs.delete(el);
      return;
    }
    s.v += (-K * s.a - C * s.v) * dt;
    s.a += s.v * dt;
    if (Math.abs(s.a) > 0.05 || Math.abs(s.v) > 0.05) {
      el.style.rotate = `${s.a.toFixed(2)}deg`;
      alive = true;
    } else {
      el.style.rotate = '';
      el.style.willChange = '';
      springs.delete(el);
    }
  });
  raf = alive ? requestAnimationFrame(step) : 0;
}

/** Kick one hanger or offer tag (impulse in deg/s). Only active in `full` tier. */
export function kickHanger(el: HTMLElement | null, impulse: number): void {
  if (!el || readMotionTier() !== 'full' || document.hidden) return;
  bindVis();
  const s = springs.get(el) ?? { a: 0, v: 0 };
  s.v += impulse;
  el.style.willChange = 'transform';
  springs.set(el, s);
  if (!raf) {
    lastT = performance.now();
    raf = requestAnimationFrame(step);
  }
}

/** Bind scroll-linked hangerSpring impulses to a rail (garments or offer tags). */
export function bindRailSpring(rail: HTMLElement | null): () => void {
  if (!rail) return () => {};
  let last = rail.scrollLeft;
  const onScroll = () => {
    const dx = rail.scrollLeft - last;
    last = rail.scrollLeft;
    if (!dx || readMotionTier() !== 'full') return;
    const r = rail.getBoundingClientRect();
    const imp = Math.max(-60, Math.min(60, dx * 1.4));
    rail.querySelectorAll<HTMLElement>(':scope > .lx-gar, :scope > .lx-otag').forEach((g) => {
      const b = g.getBoundingClientRect();
      if (b.right > r.left - 40 && b.left < r.right + 40) kickHanger(g, imp);
    });
  };
  rail.addEventListener('scroll', onScroll, { passive: true });
  return () => rail.removeEventListener('scroll', onScroll);
}

/** Gentle first-render kick on the first 6 garments (design L4498). */
export function kickInitialGarments(root: HTMLElement | null): () => void {
  if (!root || readMotionTier() !== 'full') return () => {};
  const id = setTimeout(() => {
    root.querySelectorAll<HTMLElement>('.lx-gar').forEach((g, i) => {
      if (i < 6) kickHanger(g, (i % 2 ? -1 : 1) * 26);
    });
  }, 300);
  return () => clearTimeout(id);
}

// ── M13 / M14 / M15 FittingMirror rise, sheen & close ────────────────────────

export function mirrorSheen(glass: HTMLElement | null, delay = 0): void {
  if (!glass || readMotionTier() !== 'full') return;
  const s = glass.querySelector<HTMLElement>('.lx-mirror__sheen');
  if (!s?.animate) return;
  s.animate([{ backgroundPosition: '120% 0' }, { backgroundPosition: '-40% 0' }], {
    duration: tokenMs('--lx-dur-mirror', 700) * 1.4,
    delay,
    easing: tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)'),
  });
}

export function mirrorRise(fit: HTMLElement | null): void {
  if (!fit?.animate) return;
  const tier = readMotionTier();
  if (tier === 'none') {
    fit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs('--dur-fast', 180) });
    return;
  }
  const dur = tokenMs('--lx-dur-mirror', 700);
  const ease = tok('--lx-ease-out', 'cubic-bezier(.16,1,.3,1)');
  fit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs('--dur-base', 260) });
  fit.querySelector<HTMLElement>('.lx-mirror')?.animate(
    [{ transform: 'translateY(60px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: tier === 'lite' ? dur * 0.65 : dur, easing: ease },
  );
  fit.querySelector<HTMLElement>('.lx-fit__body')?.animate(
    [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: tier === 'lite' ? dur * 0.65 : dur, delay: tier === 'lite' ? 60 : 140, easing: ease, fill: 'backwards' },
  );
  if (tier === 'full') mirrorSheen(fit.querySelector<HTMLElement>('.lx-mirror__glass'), 380);
}

export function mirrorClose(fit: HTMLElement | null): Promise<void> {
  if (!fit?.animate || readMotionTier() === 'none') return Promise.resolve();
  return fit
    .animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30px)' }], {
      duration: tokenMs('--dur-base', 260),
      easing: tok('--lx-ease-in', 'cubic-bezier(.6,0,.85,.3)'),
      fill: 'forwards',
    })
    .finished.then(() => undefined, () => undefined);
}

// ── M18 / M20 / M21 flyToBag + bagDrop + handles ─────────────────────────────

/**
 * Compute the PaperBag's resting viewport rect from its CSS position without
 * touching its `transform` or `transition`, so its 480ms spring entrance
 * (M19 / D2) is never cancelled on the first add.
 */
function bagRestingRect(bag: HTMLElement): { cx: number; top: number } | null {
  const cs = getComputedStyle(bag);
  const w = bag.offsetWidth || 78;
  const h = bag.offsetHeight || 92;
  const bottom = parseFloat(cs.bottom) || 34;
  const isRtl = document.documentElement.dir === 'rtl';
  const side = isRtl ? parseFloat(cs.left) : parseFloat(cs.right);
  const x = isRtl ? (Number.isFinite(side) ? side : 14) : window.innerWidth - (Number.isFinite(side) ? side : 14) - w;
  const y = window.innerHeight - bottom - h;
  return { cx: x + w / 2, top: y };
}

export function flyToBag(fromEl: Element | null, img: string | null, tint: number, color?: string | null): Promise<void> {
  const tier = readMotionTier();
  const bag = document.getElementById('lx-paper-bag');
  if (tier === 'none' || !bag || !fromEl) return Promise.resolve();
  const target = bagRestingRect(bag);
  if (!target) return Promise.resolve();
  const a = fromEl.getBoundingClientRect();
  if (!a.width || !a.height) return Promise.resolve();
  const w = Math.min(110, a.width);
  const hh = w * 1.3;
  const x0 = a.left + a.width / 2 - w / 2;
  const y0 = a.top + a.height / 2 - hh / 2;
  const dx = target.cx - w / 2 - x0;
  const dy = target.top + 20 - hh / 2 - y0;

  const ghost = document.createElement('div');
  ghost.className = 'lx-fly';
  ghost.dataset.tint = String(tint);
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.left = `${x0}px`;
  ghost.style.top = `${y0}px`;
  ghost.style.width = `${w}px`;
  ghost.style.height = `${hh}px`;
  if (color) ghost.style.setProperty('--lx-fly-bg', color);
  if (img) {
    const pic = document.createElement('img');
    pic.src = img;
    pic.alt = '';
    ghost.append(pic);
  }
  document.body.append(ghost);

  const dur = tokenMs('--lx-dur-bag', 760);
  const keyframes: Keyframe[] =
    tier === 'lite'
      ? [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.45 - 36}px) scale(.65)`, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) scale(.28)`, opacity: 0.5 },
        ]
      : [
          { transform: 'none', easing: 'cubic-bezier(.3,0,.6,.4)' },
          { transform: `translate(${dx * 0.45}px, ${dy * 0.3 - 80}px) rotate(-10deg) scale(.7, .5)`, offset: 0.5, easing: 'cubic-bezier(.4,.6,.6,1)' },
          { transform: `translate(${dx}px, ${dy}px) scale(.25, .12)`, opacity: 0.6 },
        ];
  const anim = ghost.animate(keyframes, { duration: tier === 'lite' ? dur * 0.65 : dur, fill: 'forwards' });
  return anim.finished.then(
    () => ghost.remove(),
    () => ghost.remove(),
  );
}

export function triggerBagDrop(): void {
  if (readMotionTier() === 'none') return;
  replayClass(document.getElementById('lx-paper-bag'), 'is-drop');
}
