'use client';
/**
 * universal helpers shared by its component files: formatting for the active
 * language, the shell actions, section items and counts, the «الأكثر طلبًا»
 * picks, the sticky offset, and the horizontal Strip (hidden native
 * scrollbar; RTL-aware arrows from 768px only when it overflows, pitfalls
 * "No native horizontal scrollbars on strips").
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { windowActive } from '@/src/core/hours';
import { dictFor, formatMoney, formatNumber, formatTime, pick } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import type { Dict } from '@/src/core/dict/ar';
import type { MenuData } from '@/src/core/store';
import type { Category, Item, Text, TopCard } from '@/src/core/types';
import { Icon, sprite } from '@/src/ui/icon';
import raw from './sprite';
import { Mosaic } from './art';
import { udict, type UniversalDict } from './dict';

export const U_SPRITE = sprite(raw);
export const UIcon = ({ id, className }: { id: string; className?: string }) => <Icon id={id} of={U_SPRITE} className={className} />;

export type Kit = {
  menu: MenuData;
  d: UniversalDict;
  core: Dict;
  num: (n: number) => string;
  money: (n: number) => string;
  time: (hhmm: string) => string;
  text: (t: Text | null | undefined) => string;
  /** Seed prefix of every generated mosaic (the menu key: stable per menu). */
  seed: (s: string) => string;
};

export function kitOf(menu: MenuData): Kit {
  const { index, lang } = menu;
  return {
    menu,
    d: udict(lang),
    core: dictFor(index, lang),
    num: (n) => formatNumber(n, index, lang),
    money: (n) => formatMoney(n, index, lang),
    time: (hhmm) => formatTime(hhmm, index, lang),
    text: (t) => pick(t, lang),
    seed: (s) => `${index.menuKey}:${s}`,
  };
}

/** Shell actions the component files call. */
export type Actions = {
  open: (itemId: string) => void;
  /** After a cart add: toast + tilePop from `from` (photo element or mosaic seed). */
  added: (from: Element | null, seed: string, img: string | null) => void;
  /** Category jump; `long` = the full mosaic cover (offer "see items"). */
  goCat: (id: string, from: Element | null, long?: boolean) => void;
  openOrder: () => void;
};
const NONE: Actions = { open: () => {}, added: () => {}, goCat: () => {}, openOrder: () => {} };
export const UActions = createContext<Actions>(NONE);
export const useActions = () => useContext(UActions);

/** Display name: second-language name in l2 mode (X6 `name_l2`, else Latin), else the place name. */
export function placeName(menu: MenuData): string {
  const { place } = menu.index;
  return menu.lang === 'l2' ? (place.nameL2 ?? place.latin ?? place.name ?? '') : (place.name ?? '');
}

/** Monogram (G-4): `place.monogram`, else the first letter after a leading «ال». */
export function monogramOf(menu: MenuData): string {
  if (menu.index.place.monogram) return menu.index.place.monogram;
  const bare = placeName(menu).trim().replace(/^ال(?=\S{2,})/, '');
  return Array.from(bare)[0] ?? '';
}

const inBranch = (menu: MenuData, branches: string[] | null) => menu.index.kind !== 'MERGED' || !menu.branch || !branches || branches.includes(menu.branch);

/** Items of a category shown now (visible_windows, MERGED branch filter); null = shards not loaded yet. */
export function sectionItems(menu: MenuData, cat: Category, now = Date.now()): Item[] | null {
  const out: Item[] = [];
  for (const h of cat.shards) {
    const s = menu.shards[h];
    if (!s) return null;
    out.push(...s.items);
  }
  return out.filter((it) => windowActive(it.windows, menu.index.place.tz, now) && inBranch(menu, it.branches));
}

/** Item count of a category: the loaded items, else the published count from `item_shard` (X1 S-3). */
export function countOf(menu: MenuData, cat: Category): number | null {
  const items = sectionItems(menu, cat);
  if (items) return items.length;
  const map = menu.index.itemShard;
  if (!map) return null;
  const set = new Set(cat.shards);
  let n = 0;
  for (const h of Object.values(map)) if (set.has(h)) n++;
  return n;
}

/** Ids carrying the «الأكثر طلبًا» marker: `top.items[].id` ∪ the `top.by_cat` values. */
export function topIds(menu: MenuData): Set<string> {
  const t = menu.index.top;
  return new Set(t ? [...t.items.map((c) => c.id), ...Object.values(t.byCat)] : []);
}

/** The card copy as an Item until its shard is loaded (no offers, variants or tags yet). */
export const asItem = (c: TopCard): Item => ({
  id: c.id, cat: c.cat, name: c.name, desc: null, img: c.img, price: c.price, pricesByBranch: null, offerTl: null, offerTlByBranch: null,
  variants: [], extras: [], stockTracked: false, frac: false, branches: c.branches, hideBadge: false, tags: [], allergens: null, windows: c.windows,
});

/** Global top cards shown now (visible_windows + branch, as section items). */
export function topCards(menu: MenuData, now = Date.now()): TopCard[] {
  return (menu.index.top?.items ?? []).filter((c) => {
    const it = menu.items[c.id] ?? asItem(c);
    return windowActive(it.windows, menu.index.place.tz, now) && inBranch(menu, it.branches);
  });
}

/**
 * Scroll offset under the sticky bars: the header, plus the category bar
 * while it is a horizontal sticky bar over the content (phone / tablet).
 */
export function stickyOffset(): number {
  const head = document.querySelector<HTMLElement>('.uv-head');
  const bar = document.querySelector<HTMLElement>('.uv-bar');
  const css = getComputedStyle(document.documentElement);
  const ribbon = parseFloat(css.getPropertyValue('--sys-ribbon-h')) || 0;
  const over = bar && getComputedStyle(bar).getPropertyValue('--uv-bar-over').trim() === '1';
  return ribbon + (head?.offsetHeight ?? 0) + (over ? bar.offsetHeight : 0);
}

/** Horizontal strip: native scrollbar hidden; RTL-aware arrows (CSS shows them from 768px) when it overflows. */
export function Strip({ className, prev, next, watch, scrollerRef, children }: { className: string; prev: string; next: string; watch: string | number; scrollerRef?: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const own = useRef<HTMLDivElement>(null);
  const ref = scrollerRef ?? own;
  const [nav, setNav] = useState({ over: false, start: false, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      const max = el.scrollWidth - el.clientWidth;
      const pos = Math.abs(el.scrollLeft);
      const n = { over: max > 2, start: max > 2 && pos > 2, end: max > 2 && pos < max - 2 };
      setNav((p) => (p.over === n.over && p.start === n.start && p.end === n.end ? p : n));
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', sync);
      ro?.disconnect();
    };
  }, [ref, watch]);
  const step = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * Math.max(120, el.clientWidth * 0.8), behavior: readMotionTier() === 'none' ? 'instant' : 'smooth' });
  };
  return (
    <div className={`uv-strip ${className}`}>
      {nav.over ? (
        <button type="button" className="uv-strip__arrow uv-strip__arrow--start" aria-label={prev} disabled={!nav.start} onClick={() => step(-1)}>
          <Icon id="i-chev" dir />
        </button>
      ) : null}
      <div className="uv-strip__sc" ref={ref}>
        {children}
      </div>
      {nav.over ? (
        <button type="button" className="uv-strip__arrow uv-strip__arrow--end" aria-label={next} disabled={!nav.end} onClick={() => step(1)}>
          <Icon id="i-chev" dir />
        </button>
      ) : null}
    </div>
  );
}

/** 2D product photo (`-t` rendition in lists); the item's mosaic when absent or failing (owner D1). */
export function Media({ kit, id, img, cols = 3, rows = cols, size = 168, full, eager, priority }: { kit: Kit; id: string; img: { t: string; f: string } | null; cols?: number; rows?: number; size?: number; full?: boolean; eager?: boolean; priority?: 'high' | 'low' | 'auto' }) {
  const [failed, setFailed] = useState(false);
  // the item-thumbnail mosaic is static (not live, not assembling)
  if (!img || failed) return <Mosaic seed={kit.seed(id)} cols={cols} rows={rows} />;
  return <img src={full ? img.f : img.t} alt="" loading={eager ? 'eager' : 'lazy'} fetchPriority={priority} decoding="async" width={size} height={size} onError={() => setFailed(true)} />;
}

