'use client';
/**
 * retail helpers shared by its component files: formatting for the active
 * language, the shell actions, aisle numbering, section items and counts, the
 * «الأكثر طلبًا» picks, prices (pitfall 27: variants first, the parent price
 * is dead when an item has variants), the sticky offset, and the hidden-
 * scrollbar horizontal scroller. Nothing here is imported by another
 * template (plan §9.1).
 */
import { createContext, useContext } from 'react';
import { windowActive } from '@/src/core/hours';
import { dictFor, formatMoney, formatNumber, formatTime, pick } from '@/src/core/i18n';
import type { Dict } from '@/src/core/dict/ar';
import { discountBadge, displayPrice } from '@/src/core/pricing';
import type { MenuData } from '@/src/core/store';
import type { Category, Item, Text, TopCard } from '@/src/core/types';
import { Icon, sprite } from '@/src/ui/icon';
import raw from './sprite';
import { rdict, type RetailDict } from './dict';

export const R_SPRITE = sprite(raw);
export const RIcon = ({ id, className, dir }: { id: string; className?: string; dir?: boolean }) => <Icon id={id} of={R_SPRITE} className={className} dir={dir} />;

export type Kit = {
  menu: MenuData;
  d: RetailDict;
  core: Dict;
  num: (n: number) => string;
  money: (n: number) => string;
  time: (hhmm: string) => string;
  text: (t: Text | null | undefined) => string;
  /** Aisle number of a category (1-based, continuous across types: owner D16). */
  aisle: (catId: string) => number;
  /** PackArt tint slot (1–6) of a category (owner D11: rotation by aisle index). */
  tint: (catId: string) => number;
};

export function kitOf(menu: MenuData, cats: Category[]): Kit {
  const { index, lang } = menu;
  const order = new Map(cats.map((c, i) => [c.id, i + 1]));
  const all = new Map(index.categories.map((c, i) => [c.id, i + 1]));
  const aisle = (id: string) => order.get(id) ?? all.get(id) ?? 1;
  return {
    menu,
    d: rdict(lang),
    core: dictFor(index, lang),
    num: (n) => formatNumber(n, index, lang),
    money: (n) => formatMoney(n, index, lang),
    time: (hhmm) => formatTime(hhmm, index, lang),
    text: (t) => pick(t, lang),
    aisle,
    tint: (id) => ((aisle(id) - 1) % 6) + 1,
  };
}

/** Details passed when an item is added to the cart (drives flyToRegister + receiptFeed). */
export type AddedInfo = { from: Element | null; item: Item; qty: number; unit: number | null; img?: string | null };

/** Shell actions the component files call. */
export type Actions = {
  open: (itemId: string) => void;
  /** After a cart add: toast + flyToRegister → registerBump + receiptFeed. */
  added: (info: AddedInfo) => void;
  /** Aisle jump through the accordion overlay (design goAisle). */
  goAisle: (id: string) => void;
  /** Deal jump to one product: scroll + rowFlash (design dealGo). */
  goItem: (id: string) => void;
};
const NONE: Actions = { open: () => {}, added: () => {}, goAisle: () => {}, goItem: () => {} };
export const RActions = createContext<Actions>(NONE);
export const useActions = () => useContext(RActions);

/** Cards per shelf row (2 on phone; measured from main column width on tablet / desktop: owner D18f). */
export const ShelfColsCtx = createContext<number>(2);
export const useShelfCols = () => useContext(ShelfColsCtx);

/** Display name: the l2 name in l2 mode (X6 `name_l2`, else Latin), else the place name. */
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

/** Category of an item id without loading it (`item_shard` → the category holding that shard). */
export function catOfItem(menu: MenuData, itemId: string): string | null {
  const loaded = menu.items[itemId];
  if (loaded) return loaded.cat;
  const h = menu.index.itemShard?.[itemId];
  return (h && menu.index.categories.find((c) => c.shards.includes(h))?.id) || null;
}

/** The card copy as an Item until its shard is loaded (no offers, variants or tags yet). */
export const asItem = (c: TopCard): Item => ({
  id: c.id, cat: c.cat, name: c.name, desc: null, img: c.img, price: c.price, pricesByBranch: null, offerTl: null, offerTlByBranch: null,
  variants: [], extras: [], stockTracked: false, frac: false, branches: c.branches, hideBadge: false, tags: [], allergens: null, windows: c.windows,
});

/** Global «الأكثر طلبًا» items shown now (visible_windows + branch), as full items when loaded. */
export function topItems(menu: MenuData, now = Date.now()): Item[] {
  return (menu.index.top?.items ?? [])
    .map((c) => menu.items[c.id] ?? asItem(c))
    .filter((it) => windowActive(it.windows, menu.index.place.tz, now) && inBranch(menu, it.branches));
}

/**
 * Shelf price (design ShelfLabel / rtBase): variants first (pitfall 27): the
 * lowest variant price, «من» when variant prices differ; the parent price
 * only when the item has no variants. A card copy (`has_variants`, not yet
 * loaded) shows its published `price`, which the builder also resolves from
 * the variants (X-phase fix 81fd6a4 for the OG label).
 */
export function shelfPrice(kit: Kit, item: Item) {
  return displayPrice(kit.menu, item);
}

/** Format a resolved discount badge into the Starburst face text. */
export function burstFromDiscount(kit: Kit, b: { kind: 'PERCENT' | 'FIXED'; value: number } | null): { big: string; sub: string } | null {
  if (!b) return null;
  const pct = kit.menu.lang === 'ar' ? '٪' : '%';
  return b.kind === 'PERCENT' ? { big: `${kit.num(b.value)}${pct}`, sub: kit.d.off } : { big: kit.num(b.value), sub: kit.d.saveWord };
}

/** Discount burst of an item (the linked DISCOUNT card of its current offer price). */
export function burstOf(kit: Kit, item: Item): { big: string; sub: string } | null {
  return burstFromDiscount(kit, discountBadge(kit.menu, item));
}

/** Quantity label (design rtQty): weight items «٠٫٥ كيلو», others the number. */
export const qtyText = (kit: Kit, item: Item, q: number) => (item.frac ? `${kit.num(q)} ${kit.d.kg}` : kit.num(q));

/** Short PackArt label (owner D10): the first word(s) of the name up to 12 characters. */
export function packLabel(name: string): string {
  // stop at a bracket or punctuation («عيش فينو (٦ أرغفة)» → «عيش فينو»)
  const head = name.split(/[(\[«"،,:;–—-]/)[0].trim() || name.trim();
  const words = head.split(/\s+/);
  let out = '';
  for (const w of words) {
    const next = out ? `${out} ${w}` : w;
    if (Array.from(next).length > 12) break;
    out = next;
  }
  if (!out) out = `${Array.from(words[0] ?? '').slice(0, 11).join('')}…`;
  return out;
}

/** Scroll offset under the sticky bar + aisle rail (design rtOffset). On desktop (>= 1100px) the rail is a sidebar. */
export function stickyOffset(): number {
  const bar = document.querySelector<HTMLElement>('.rt-bar');
  const rail = document.querySelector<HTMLElement>('.rt-rail');
  const ribbon = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sys-ribbon-h')) || 0;
  const railH = rail && window.innerWidth < 1100 ? rail.offsetHeight : 0;
  return ribbon + (bar?.offsetHeight ?? 56) + railH;
}
