'use client';
/**
 * restaurant helpers shared by its component files: the template sprite,
 * text/number/money formatting for the active language, the category icon
 * map, and the horizontal ScrollStrip used by OfferStrip and CategoryRail.
 */
import { createContext, useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { dictFor, formatMoney, formatNumber, formatTime, pick } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import type { Dict } from '@/src/core/dict/ar';
import type { MenuData } from '@/src/core/store';
import type { Text } from '@/src/core/types';
import { Icon, sprite } from '@/src/ui/icon';
import raw from './sprite';
import { rdict, type RestaurantDict } from './dict';

export const R_SPRITE = sprite(raw);

export function RIcon({ id, className, dir }: { id: string; className?: string; dir?: boolean }) {
  return <Icon id={id} of={R_SPRITE} className={className} dir={dir} />;
}

/** Shell actions the component files call (open an item, report an add for flyToTray). */
export type KitActions = {
  open: (itemId: string) => void;
  added: (from: Element | null, img: string | null) => void;
};

const NO_ACTIONS: KitActions = { open: () => {}, added: () => {} };

/** Provided by the shell; read with `useActions()`. */
export const RActions = createContext<KitActions>(NO_ACTIONS);
export const useActions = (): KitActions => useContext(RActions);

export type Kit = {
  menu: MenuData;
  d: RestaurantDict;
  core: Dict;
  num: (n: number) => string;
  money: (n: number) => string;
  time: (hhmm: string) => string;
  text: (t: Text | null | undefined) => string;
};

export function kitOf(menu: MenuData): Kit {
  const { index, lang } = menu;
  return {
    menu,
    d: rdict(lang),
    core: dictFor(index, lang),
    num: (n) => formatNumber(n, index, lang),
    money: (n) => formatMoney(n, index, lang),
    time: (hhmm) => formatTime(hhmm, index, lang),
    text: (t) => pick(t, lang),
  };
}

/** Category doodles this sprite draws (contract ids, plan A-7). Unknown or absent id → no icon. */
const DOODLES = new Set(['grill', 'burger', 'pizza', 'salad', 'dessert', 'hot', 'cold']);
export const doodleOf = (icon: string | null): string | null => (icon && DOODLES.has(icon) ? `c-${icon}` : null);

/**
 * Monogram (G-4): `place.monogram`, else the first letter of the name after
 * a leading «ال» (Latin first letter in l2 when a Latin name exists).
 */
export function monogramOf(menu: MenuData): string {
  const { place } = menu.index;
  if (place.monogram) return place.monogram;
  const name = placeName(menu);
  const bare = name.trim().replace(/^ال(?=\S{2,})/, '');
  return Array.from(bare)[0] ?? '';
}

/** Display name: in l2 mode the second-language name (X6 `name_l2`), else the Latin / second name (A-5), else the place name. */
export const placeName = (menu: MenuData): string => {
  const { place } = menu.index;
  return menu.lang === 'l2' ? (place.nameL2 ?? place.latin ?? place.name ?? '') : (place.name ?? '');
};

/** Current scroll offset under the sticky ribbon + header + rail. */
export function stickyOffset(): number {
  const css = getComputedStyle(document.documentElement);
  const px = (n: string) => parseFloat(css.getPropertyValue(n)) || 0;
  return px('--sys-ribbon-h') + px('--header-h') + px('--rail-h') - 2;
}

/**
 * Horizontal scroll strip with hidden native scrollbars, desktop mouse
 * drag-to-scroll, and RTL-aware round navigation arrows (shown only >=768px
 * via CSS and only when the strip overflows).
 */
export function ScrollStrip({
  className,
  scrollerClassName,
  scrollerRef,
  prevLabel,
  nextLabel,
  watchKey,
  children,
}: {
  className: string;
  scrollerClassName: string;
  scrollerRef?: RefObject<HTMLDivElement | null>;
  prevLabel: string;
  nextLabel: string;
  watchKey: string | number;
  children: ReactNode;
}) {
  const localRef = useRef<HTMLDivElement>(null);
  const scroller = scrollerRef ?? localRef;
  const [nav, setNav] = useState({ over: false, start: false, end: false });
  const drag = useRef<{ id: number; x0: number; s0: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let live = true;
    const sync = () => {
      if (!live) return;
      const max = el.scrollWidth - el.clientWidth;
      const over = max > 2;
      const pos = Math.abs(el.scrollLeft);
      const start = over && pos > 2;
      const end = over && pos < max - 2;
      setNav((p) => (p.over === over && p.start === start && p.end === end ? p : { over, start, end }));
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    document.fonts?.ready.then(sync, () => {});
    return () => {
      live = false;
      el.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      ro?.disconnect();
    };
  }, [scroller, watchKey]);

  const step = (dir: 'start' | 'end') => {
    const el = scroller.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    const dist = Math.max(120, Math.round(el.clientWidth * 0.8));
    const sign = dir === 'end' ? (rtl ? -1 : 1) : (rtl ? 1 : -1);
    el.scrollBy({ left: sign * dist, behavior: readMotionTier() === 'none' ? 'instant' : 'smooth' });
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !nav.over) return;
    drag.current = { id: e.pointerId, x0: e.clientX, s0: e.currentTarget.scrollLeft, moved: false };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g) return;
    const el = e.currentTarget;
    const dx = e.clientX - g.x0;
    if (!g.moved && Math.abs(dx) > 6) {
      g.moved = true;
      el.classList.add('is-dragging');
      el.setPointerCapture?.(g.id);
    }
    if (g.moved) el.scrollLeft = g.s0 - dx;
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    drag.current = null;
    if (!g || !g.moved) return;
    const el = e.currentTarget;
    el.classList.remove('is-dragging');
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    swallowClick.current = true;
    setTimeout(() => {
      swallowClick.current = false;
    }, 0);
  };

  return (
    <div className={`strip ${className}`} data-overflow={nav.over ? '1' : undefined} data-start={nav.start ? '1' : undefined} data-end={nav.end ? '1' : undefined}>
      {nav.over ? (
        <button type="button" className="strip__arrow strip__arrow--start" aria-label={prevLabel} disabled={!nav.start} onClick={() => step('start')}>
          <Icon id="i-chev" dir />
        </button>
      ) : null}
      <div
        className={`strip__scroller ${scrollerClassName}`}
        ref={scroller}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={(e) => {
          if (swallowClick.current) {
            swallowClick.current = false;
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {children}
      </div>
      {nav.over ? (
        <button type="button" className="strip__arrow strip__arrow--end" aria-label={nextLabel} disabled={!nav.end} onClick={() => step('end')}>
          <Icon id="i-chev" dir />
        </button>
      ) : null}
    </div>
  );
}
