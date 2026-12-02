'use client';
/**
 * boutique helpers shared by its component files: formatting for the active
 * language, shell actions, section items & counts, «الأكثر طلبًا» picks,
 * swing-tag pricing (pitfall 27), sticky offset, and the 3-tier variant
 * colour/size resolver (Decision 3: real `variant.color` → bilingual name
 * colour inference → size-only).
 */
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import type { Dict } from '@/src/core/dict/ar';
import { windowActive } from '@/src/core/hours';
import { dictFor, formatMoney, formatNumber, formatTime, pick } from '@/src/core/i18n';
import { discountBadge, displayPrice } from '@/src/core/pricing';
import type { MenuData } from '@/src/core/store';
import type { Category, Item, Lang, Text, TopCard, Variant } from '@/src/core/types';
import { Icon, sprite } from '@/src/ui/icon';
import { bdict, type BoutiqueDict } from './dict';
import raw from './sprite';

export const LX_SPRITE = sprite(raw);
export const LxIcon = ({ id, className, dir }: { id: string; className?: string; dir?: boolean }) => (
  <Icon id={id} of={LX_SPRITE} className={className} dir={dir} />
);

export type Kit = {
  menu: MenuData;
  d: BoutiqueDict;
  core: Dict;
  num: (n: number) => string;
  money: (n: number) => string;
  time: (hhmm: string) => string;
  text: (t: Text | null | undefined) => string;
  /** GarmentArt / ObjectArt tint slot (1–6) of a category (D29). */
  tint: (catId: string) => number;
  /** Whether a category renders as an AccessoryDrawer (`theme.opts.drawer`, D11). */
  isDrawer: (catId: string) => boolean;
};

export function kitOf(menu: MenuData, cats: Category[]): Kit {
  const { index, lang } = menu;
  const order = new Map(cats.map((c, i) => [c.id, i + 1]));
  const all = new Map(index.categories.map((c, i) => [c.id, i + 1]));
  const drawerSet = new Set(index.theme.opts.drawer ?? []);
  const pos = (id: string) => order.get(id) ?? all.get(id) ?? 1;
  return {
    menu,
    d: bdict(lang),
    core: dictFor(index, lang),
    num: (n) => formatNumber(n, index, lang),
    money: (n) => formatMoney(n, index, lang),
    time: (hhmm) => formatTime(hhmm, index, lang),
    text: (t) => pick(t, lang),
    tint: (id) => ((pos(id) - 1) % 6) + 1,
    isDrawer: (id) => drawerSet.has(id),
  };
}

export type AddedInfo = {
  from: Element | null;
  item: Item;
  qty: number;
  unit: number | null;
  img?: string | null;
  color?: string | null;
  fromFit?: boolean;
};

export type Actions = {
  open: (itemId: string, variantId?: string | null) => void;
  added: (info: AddedInfo) => void;
  goCat: (catId: string) => void;
  focusGarment: (itemId: string) => void;
};
const NONE: Actions = { open: () => {}, added: () => {}, goCat: () => {}, focusGarment: () => {} };
export const BActions = createContext<Actions>(NONE);
export const useActions = () => useContext(BActions);

export function placeName(menu: MenuData): string {
  const { place } = menu.index;
  return menu.lang === 'l2' ? (place.nameL2 ?? place.latin ?? place.name ?? '') : (place.name ?? '');
}

const inBranch = (menu: MenuData, branches: string[] | null) =>
  menu.index.kind !== 'MERGED' || !menu.branch || !branches || branches.includes(menu.branch);

/** Items of a category shown now (visible_windows, MERGED branch filter, by_cat pick first per D16). */
export function sectionItems(menu: MenuData, cat: Category, now = Date.now()): Item[] | null {
  const out: Item[] = [];
  for (const h of cat.shards) {
    const s = menu.shards[h];
    if (!s) return null;
    out.push(...s.items);
  }
  const filtered = out.filter((it) => windowActive(it.windows, menu.index.place.tz, now) && inBranch(menu, it.branches));
  const pickId = menu.index.top?.byCat[cat.id];
  if (!pickId) return filtered;
  const idx = filtered.findIndex((it) => it.id === pickId);
  if (idx <= 0) return filtered;
  return [filtered[idx], ...filtered.slice(0, idx), ...filtered.slice(idx + 1)];
}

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

export function catOfItem(menu: MenuData, itemId: string): string | null {
  const loaded = menu.items[itemId];
  if (loaded) return loaded.cat;
  const h = menu.index.itemShard?.[itemId];
  return (h && menu.index.categories.find((c) => c.shards.includes(h))?.id) || null;
}

export const asItem = (c: TopCard): Item => ({
  id: c.id,
  cat: c.cat,
  name: c.name,
  desc: null,
  img: c.img,
  price: c.price,
  pricesByBranch: null,
  offerTl: null,
  offerTlByBranch: null,
  variants: [],
  extras: [],
  stockTracked: false,
  frac: false,
  branches: c.branches,
  hideBadge: false,
  tags: [],
  allergens: null,
  windows: c.windows,
});

export function topItems(menu: MenuData, now = Date.now()): Item[] {
  return (menu.index.top?.items ?? [])
    .map((c) => menu.items[c.id] ?? asItem(c))
    .filter((it) => windowActive(it.windows, menu.index.place.tz, now) && inBranch(menu, it.branches));
}

export function swingPrice(kit: Kit, item: Item) {
  return displayPrice(kit.menu, item);
}

export function discountOf(kit: Kit, item: Item) {
  return discountBadge(kit.menu, item);
}

/** Scroll offset under the sticky WardrobeBar + DrawerNav (phone/tablet) + optional draft ribbon. */
export function stickyOffset(): number {
  const bar = document.querySelector<HTMLElement>('.lx-bar');
  const nav = window.innerWidth < 1100 ? document.querySelector<HTMLElement>('.lx-drawers') : null;
  const ribbon = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sys-ribbon-h')) || 0;
  return ribbon + (bar?.offsetHeight ?? 60) + (nav?.offsetHeight ?? 0) + (window.innerWidth >= 1100 ? 16 : 0);
}

/** Reactive media query hook (SSR-safe, defaults to false). */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/** RTL-aware overflow arrow state for horizontal strips on tablet/desktop (pitfall 11). */
export function useStripArrows(ref: RefObject<HTMLElement | null>, dep: unknown) {
  const [state, setState] = useState({ start: false, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 2) {
        setState((s) => (s.start || s.end ? { start: false, end: false } : s));
        return;
      }
      const rtl = getComputedStyle(el).direction === 'rtl';
      const pos = rtl ? Math.abs(el.scrollLeft) : el.scrollLeft;
      const start = pos > 2;
      const end = pos < max - 2;
      setState((s) => (s.start === start && s.end === end ? s : { start, end }));
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, dep]);

  const step = useCallback(
    (dir: -1 | 1) => {
      const el = ref.current;
      if (!el) return;
      const rtl = getComputedStyle(el).direction === 'rtl';
      const delta = Math.max(200, Math.round(el.clientWidth * 0.7)) * dir * (rtl ? -1 : 1);
      el.scrollBy({ left: delta, behavior: 'smooth' });
    },
    [ref],
  );

  return { ...state, step };
}

// ── 3-tier variant colour & size grouping (Decision 3) ──────────────────────

type ColorDictEntry = {
  key: string;
  ar: string;
  en: string;
  /** CSS value: token var for inferred swatches (no raw hex in TS). */
  swatch: string;
  /** Approximate RGB for nearest-name lookup when real `#RRGGBB` lacks a colour word in name. */
  rgb: readonly [number, number, number];
  /** Patterns matched as whole words (Arabic & English). */
  terms: readonly string[];
};

const COLOR_DICT: readonly ColorDictEntry[] = [
  { key: 'black', ar: 'أسود', en: 'Black', swatch: 'var(--lx-sw-black)', rgb: [38, 39, 43], terms: ['أسود', 'اسود', 'سوداء', 'سودة', 'black', 'noir', 'charcoal'] },
  { key: 'white', ar: 'أبيض', en: 'White', swatch: 'var(--lx-sw-white)', rgb: [241, 238, 231], terms: ['أبيض', 'ابيض', 'بيضاء', 'بيضة', 'اوف وايت', 'أوف وايت', 'white', 'off-white', 'offwhite'] },
  { key: 'navy', ar: 'كحلي', en: 'Navy', swatch: 'var(--lx-sw-navy)', rgb: [38, 52, 80], terms: ['كحلي', 'كحلى', 'navy'] },
  { key: 'camel', ar: 'جملي', en: 'Camel', swatch: 'var(--lx-sw-camel)', rgb: [185, 139, 91], terms: ['جملي', 'جملى', 'هافان', 'كراميل', 'camel', 'tan', 'caramel'] },
  { key: 'sage', ar: 'مريمي', en: 'Sage', swatch: 'var(--lx-sw-sage)', rgb: [110, 133, 107], terms: ['مريمي', 'مريمى', 'مريمية', 'ساج', 'sage', 'mint'] },
  { key: 'grey', ar: 'رمادي', en: 'Grey', swatch: 'var(--lx-sw-grey)', rgb: [142, 145, 149], terms: ['رمادي', 'رمادى', 'رصاصي', 'رصاصى', 'جراي', 'grey', 'gray', 'heather'] },
  { key: 'beige', ar: 'بيج', en: 'Beige', swatch: 'var(--lx-sw-beige)', rgb: [214, 200, 176], terms: ['بيج', 'سمني', 'سمنى', 'beige', 'sand', 'khaki', 'taupe'] },
  { key: 'cream', ar: 'كريمي', en: 'Cream', swatch: 'var(--lx-sw-cream)', rgb: [239, 230, 213], terms: ['كريمي', 'كريمى', 'عاجي', 'cream', 'ivory', 'ecru'] },
  { key: 'wine', ar: 'نبيتي', en: 'Wine', swatch: 'var(--lx-sw-wine)', rgb: [110, 44, 56], terms: ['نبيتي', 'نبيتى', 'خمري', 'عنابي', 'برجندي', 'wine', 'burgundy', 'maroon', 'bordeaux'] },
  { key: 'denim', ar: 'جينز', en: 'Denim', swatch: 'var(--lx-sw-denim)', rgb: [70, 98, 138], terms: ['جينز', 'دنيم', 'denim', 'indigo'] },
  { key: 'sky', ar: 'سماوي', en: 'Sky', swatch: 'var(--lx-sw-sky)', rgb: [125, 162, 196], terms: ['سماوي', 'سماوى', 'لبني', 'لبنى', 'بيبي بلو', 'sky', 'baby blue'] },
  { key: 'rose', ar: 'وردي', en: 'Rose', swatch: 'var(--lx-sw-rose)', rgb: [212, 150, 154], terms: ['وردي', 'وردى', 'روز', 'بينك', 'زهري', 'زهرى', 'كشمير', 'rose', 'pink', 'blush', 'coral'] },
  { key: 'brown', ar: 'بني', en: 'Brown', swatch: 'var(--lx-sw-brown)', rgb: [99, 67, 50], terms: ['بني', 'بنى', 'شوكولاتة', 'كاكاو', 'موكا', 'brown', 'espresso', 'chocolate', 'mocha'] },
  { key: 'red', ar: 'أحمر', en: 'Red', swatch: 'var(--lx-sw-red)', rgb: [181, 56, 58], terms: ['أحمر', 'احمر', 'حمراء', 'red', 'crimson', 'scarlet'] },
  { key: 'olive', ar: 'زيتي', en: 'Olive', swatch: 'var(--lx-sw-olive)', rgb: [93, 105, 66], terms: ['زيتي', 'زيتى', 'زيتوني', 'olive', 'army'] },
  { key: 'green', ar: 'أخضر', en: 'Green', swatch: 'var(--lx-sw-green)', rgb: [62, 107, 72], terms: ['أخضر', 'اخضر', 'خضراء', 'زمردي', 'green', 'emerald', 'forest'] },
  { key: 'blue', ar: 'أزرق', en: 'Blue', swatch: 'var(--lx-sw-blue)', rgb: [47, 93, 138], terms: ['أزرق', 'ازرق', 'زرقاء', 'بترولي', 'blue', 'royal', 'teal', 'cobalt'] },
  { key: 'yellow', ar: 'أصفر', en: 'Yellow', swatch: 'var(--lx-sw-yellow)', rgb: [217, 173, 59], terms: ['أصفر', 'اصفر', 'مسطردة', 'خردلي', 'yellow', 'mustard'] },
  { key: 'orange', ar: 'برتقالي', en: 'Orange', swatch: 'var(--lx-sw-orange)', rgb: [201, 106, 50], terms: ['برتقالي', 'برتقانى', 'أورانج', 'مشمشي', 'orange', 'rust', 'terracotta', 'peach'] },
  { key: 'purple', ar: 'بنفسجي', en: 'Purple', swatch: 'var(--lx-sw-purple)', rgb: [106, 76, 122], terms: ['بنفسجي', 'بنفسجى', 'موف', 'ليلاك', 'purple', 'violet', 'plum', 'lilac', 'lavender'] },
  { key: 'gold', ar: 'ذهبي', en: 'Gold', swatch: 'var(--lx-sw-gold)', rgb: [197, 161, 90], terms: ['ذهبي', 'دهبي', 'دهبى', 'gold', 'brass'] },
  { key: 'silver', ar: 'فضي', en: 'Silver', swatch: 'var(--lx-sw-silver)', rgb: [181, 188, 194], terms: ['فضي', 'فضى', 'سيلفر', 'silver'] },
];

const SEP_EDGE = /^[\s\-–—/|·،,()\[\]]+|[\s\-–—/|·،,()\[\]]+$/g;

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchColorTerm(text: string): { entry: ColorDictEntry; stripped: string } | null {
  const s = text.trim();
  if (!s) return null;
  for (const entry of COLOR_DICT) {
    for (const term of entry.terms) {
      const isAscii = /^[a-z0-9\s-]+$/i.test(term);
      const re = isAscii
        ? new RegExp(`(?:^|[\\s\\-–—/|·،,()\\[\\]])${escapeRe(term)}(?=$|[\\s\\-–—/|·،,()\\[\\]])`, 'i')
        : new RegExp(`(?:^|[\\s\\-–—/|·،,()\\[\\]])${escapeRe(term)}(?=$|[\\s\\-–—/|·،,()\\[\\]])`);
      if (re.test(s)) {
        const stripped = s
          .replace(re, ' ')
          .replace(/\s+/g, ' ')
          .replace(SEP_EDGE, '')
          .trim();
        return { entry, stripped };
      }
    }
  }
  return null;
}

function nearestColorName(hex: string, lang: Lang): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  let best = COLOR_DICT[0];
  let bestD = Infinity;
  for (const entry of COLOR_DICT) {
    const dr = r - entry.rgb[0];
    const dg = g - entry.rgb[1];
    const db = b - entry.rgb[2];
    const d = dr * dr + dg * dg + db * db;
    if (d < bestD) {
      bestD = d;
      best = entry;
    }
  }
  return lang === 'ar' ? best.ar : best.en;
}

export type SizeChoice = { variant: Variant; label: string };
export type ColorGroup = {
  key: string;
  /** CSS color value for the swatch (validated `#RRGGBB` in `real` mode, `var(--lx-sw-*)` in `inferred` mode). */
  swatch: string;
  /** Display name for the swatch. */
  label: string;
  /** Variants under this colour, with clean size labels. */
  sizes: SizeChoice[];
};
export type VariantColorPlan =
  | { mode: 'real' | 'inferred'; groups: ColorGroup[] }
  | { mode: 'none'; sizes: SizeChoice[] };

/**
 * Resolves how FittingMirror presents variants (Decision 3):
 * 1. Real `variant.color` (#RRGGBB) present on ≥ 1 visible variant → group by colour, then sizes.
 * 2. Else display-only bilingual colour inference from variant names → group by inferred colour, then sizes.
 * 3. Else size tape / size chips only.
 */
export function resolveVariantColors(variants: Variant[], lang: Lang): VariantColorPlan {
  if (!variants.length) return { mode: 'none', sizes: [] };

  // 1. Real `variant.color`
  const hasReal = variants.some((v) => !!v.color);
  if (hasReal) {
    const map = new Map<string, { hex: string; variants: Variant[] }>();
    const uncolored: Variant[] = [];
    for (const v of variants) {
      if (!v.color) {
        uncolored.push(v);
        continue;
      }
      const key = v.color.toUpperCase();
      const bucket = map.get(key);
      if (bucket) bucket.variants.push(v);
      else map.set(key, { hex: key, variants: [v] });
    }
    const groups: ColorGroup[] = [];
    for (const { hex, variants: list } of map.values()) {
      const names = list.map((v) => pick(v.name, lang));
      const matched = list.map((v) => {
        const cur = pick(v.name, lang);
        return matchColorTerm(cur) ?? matchColorTerm(v.name.ar ?? '') ?? matchColorTerm(v.name.l2 ?? '');
      });
      const firstHit = matched.find((m) => !!m)?.entry ?? null;
      const label = firstHit
        ? lang === 'ar'
          ? firstHit.ar
          : firstHit.en
        : list.length === 1
          ? names[0]
          : nearestColorName(hex, lang);
      const sizes: SizeChoice[] = list.map((v, i) => {
        const raw = names[i];
        const m = matchColorTerm(raw);
        const sizeLabel = m && m.stripped ? m.stripped : raw;
        return { variant: v, label: sizeLabel };
      });
      groups.push({ key: hex, swatch: hex, label, sizes });
    }
    if (uncolored.length) {
      groups.push({
        key: 'other',
        swatch: 'var(--lx-kraft)',
        label: lang === 'ar' ? 'أخرى' : 'Other',
        sizes: uncolored.map((v) => ({ variant: v, label: pick(v.name, lang) })),
      });
    }
    return { mode: 'real', groups };
  }

  // 2. Display-only bilingual colour inference from variant names
  const parsed = variants.map((v) => {
    const cur = pick(v.name, lang);
    const hitCur = matchColorTerm(cur);
    const hitAny = hitCur ?? matchColorTerm(v.name.ar ?? '') ?? matchColorTerm(v.name.l2 ?? '');
    return { v, cur, hit: hitAny, stripped: hitCur ? hitCur.stripped : cur };
  });
  const coloredCount = parsed.filter((x) => !!x.hit).length;
  const distinctColors = new Set(parsed.map((x) => x.hit?.entry.key).filter(Boolean)).size;
  // Activate colour inference only when at least half of variants match a colour AND either ≥ 2 distinct colours or at least one splits cleanly into colour + size
  const hasSplit = parsed.some((x) => x.hit && x.stripped && x.stripped !== x.cur);
  if (coloredCount > 0 && coloredCount * 2 >= variants.length && (distinctColors >= 2 || hasSplit)) {
    const map = new Map<string, ColorGroup>();
    for (const item of parsed) {
      const key = item.hit ? item.hit.entry.key : 'other';
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          swatch: item.hit ? item.hit.entry.swatch : 'var(--lx-kraft)',
          label: item.hit ? (lang === 'ar' ? item.hit.entry.ar : item.hit.entry.en) : lang === 'ar' ? 'أخرى' : 'Other',
          sizes: [],
        };
        map.set(key, g);
      }
      g.sizes.push({ variant: item.v, label: item.stripped || item.cur });
    }
    return { mode: 'inferred', groups: [...map.values()] };
  }

  // 3. Size-only fallback
  return {
    mode: 'none',
    sizes: variants.map((v) => ({ variant: v, label: pick(v.name, lang) })),
  };
}

/** True when every size label fits a 90px TapeMeasure segment (D9, measured C-10: ≤ ~10 chars and ≤ 1 word or short pair). */
export function fitsTape(labels: readonly string[]): boolean {
  if (!labels.length) return false;
  return labels.every((l) => Array.from(l.trim()).length <= 10);
}
