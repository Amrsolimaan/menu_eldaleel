'use client';
/**
 * retail aisles and shelves (design L975–1040, JS L3335–3420): AisleSection
 * with its head (aisle number, title, count, A-7 icon), ShelfRow (two
 * products on a wooden board), ProductCard (2D photo or PackArt, sale
 * starburst, «جديد», sold sticker, quick add), ShelfLabel (price / promo /
 * last pieces / sold out), and the «الأكثر طلبًا» shelf before aisle 1
 * (owner D17). Racks are not shipped (owner, 2026-12-01): every aisle is a
 * shelf, items with options show the shelf radios in the sheet (D14).
 * - stockDrop: a row is stocked once, when it shows (IO .3), never while the
 *   shutter is down (design observe() runs after shutterOpen); stickerSlap the
 *   same way.
 * - Prices (pitfall 27): variants first; the parent price only without
 *   variants (core displayPrice).
 * - Shards load when a section comes within 400px (plan §2.14).
 */
import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { currencyLabel, tagInfo } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { lineUnit } from '@/src/core/pricing';
import { loadCategory, loadItem } from '@/src/core/snapshot/load';
import type { Category, Item } from '@/src/core/types';
import { visibleVariants } from '@/src/core/variant';
import { Icon } from '@/src/ui/icon';
import { PackArt, Starburst } from './art';
import { aisleIcon } from './header';
import { productsCount, rt } from './dict';
import { RIcon, burstOf, countOf, sectionItems, shelfPrice, useActions, useShelfCols, type Kit } from './kit';

// ── stocking (stockDrop / stickerSlap) ──────────────────────────────────────

type Stocker = { observe: (el: Element, key: string, kind: 'row' | 'sticker') => () => void; done: (key: string) => boolean };
const noop: Stocker = { observe: () => () => {}, done: () => true };
export const StockCtx = createContext<Stocker>(noop);

/**
 * One IntersectionObserver (threshold .3, design observe() L3671) for every
 * shelf row and sold sticker. While `ready` is false (the shutter is down)
 * elements wait; then the visible ones stock / slap once each.
 */
export function useStocker(ready: boolean): Stocker {
  const done = useRef(new Set<string>());
  const waiting = useRef(new Map<Element, { key: string; kind: 'row' | 'sticker' }>());
  const io = useRef<IntersectionObserver | null>(null);
  const readyRef = useRef(ready);
  const [api] = useState<Stocker>(() => ({
    done: (key) => done.current.has(key),
    observe: (el, key, kind) => {
      waiting.current.set(el, { key, kind });
      if (readyRef.current) io.current?.observe(el);
      return () => {
        waiting.current.delete(el);
        io.current?.unobserve(el);
      };
    },
  }));
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    io.current = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          const w = waiting.current.get(e.target);
          io.current?.unobserve(e.target);
          if (!w) return;
          waiting.current.delete(e.target);
          done.current.add(w.key);
          if (w.kind === 'sticker') e.target.classList.add('is-slapped');
          else {
            e.target.classList.remove('pre-stock');
            e.target.classList.add('is-stocked');
          }
        }),
      { threshold: 0.3 },
    );
    return () => io.current?.disconnect();
  }, []);
  useEffect(() => {
    readyRef.current = ready;
    if (ready) waiting.current.forEach((_, el) => io.current?.observe(el));
  }, [ready]);
  return api;
}

/** A shelf row / sticker class fixed at mount (the observer mutates it later; React never resets it). */
function useStockClass(key: string, kind: 'row' | 'sticker', base: string, ref: RefObject<HTMLElement | null>) {
  const st = useContext(StockCtx);
  const [cls] = useState(() => {
    const settled = st.done(key) || readMotionTier() === 'none';
    if (kind === 'row') return settled ? base : `${base} pre-stock`;
    return settled ? `${base} is-slapped` : base;
  });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || cls.includes('is-slapped') || (kind === 'row' && !cls.includes('pre-stock'))) return;
    return st.observe(el, key, kind);
  }, [st, key, kind, cls, ref]);
  return cls;
}

// ── product card ────────────────────────────────────────────────────────────

function Media({ kit, item, full }: { kit: Kit; item: Item; full?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!item.img || failed) return <PackArt name={kit.text(item.name)} tint={kit.tint(item.cat)} big={full} />;
  return <img src={full ? item.img.f : item.img.t} alt="" loading={full ? 'eager' : 'lazy'} decoding="async" width={full ? 1080 : 480} height={full ? 1080 : 480} onError={() => setFailed(true)} />;
}
export { Media as ProductMedia };

function Sticker({ kit, id, slapped }: { kit: Kit; id: string; slapped?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const cls = useStockClass(`s:${id}`, 'sticker', 'rt-sticker', ref);
  return (
    <span className={slapped ? 'rt-sticker is-slapped' : cls} ref={ref} aria-hidden="true">
      {kit.d.sticker}
    </span>
  );
}

/** Meta line (design metaText L3349): «بالوزن», «N اختيارات», else the description. */
function metaText(kit: Kit, item: Item): string {
  if (item.frac) return kit.d.byWeight;
  const n = visibleVariants(item).length;
  if (n) return rt(kit.d, 'optionsN', { n: kit.num(n) });
  return kit.text(item.desc);
}

/** ShelfLabel (design L3382): the price card on the shelf edge. */
export function ShelfLabel({ kit, item }: { kit: Kit; item: Item }) {
  const { menu, d, num } = kit;
  const view = availabilityView(menu, item);
  if (!view.orderable) return <div className="rt-label rt-label--out">{d.soldOut}</div>;
  const p = shelfPrice(kit, item);
  const promo = !!p && p.was !== null;
  const hasTab = promo || view.badge === 'L';
  return (
    <div className={`rt-label${promo ? ' rt-label--promo' : ''}${hasTab ? ' rt-label--tab' : ''}`}>
      {promo ? <span className="rt-label__tab">{d.offerTag}</span> : null}
      {view.badge === 'L' ? (
        <span className="rt-label__tab rt-label__tab--low">
          <i className="rt-pulse" />
          {d.lastPieces}
        </span>
      ) : null}
      <span className="rt-label__price">
        {p ? (
          <>
            {p.from ? <small>{kit.d.from}</small> : null}
            <b>{num(p.now)}</b>
            <small>{currencyLabel(menu.index, menu.lang)}</small>
            {item.frac ? <small>{d.perKg}</small> : null}
          </>
        ) : null}
      </span>
      {promo ? <s className="rt-label__old">{num(p.was!)}</s> : <i className="rt-label__barcode" aria-hidden="true" />}
    </div>
  );
}

export function ProductCard({ kit, item, i = 0, anchor = true, slapped, onOpen }: { kit: Kit; item: Item; i?: number; anchor?: boolean; slapped?: boolean; onOpen?: (id: string) => void }) {
  const act = useActions();
  const open = onOpen ?? act.open;
  const view = availabilityView(kit.menu, item);
  const out = !view.orderable;
  const burst = out ? null : burstOf(kit, item);
  const isNew = item.tags.some((t) => tagInfo(t, kit.core, kit.menu.lang).key === 'new');
  const name = kit.text(item.name);
  const meta = metaText(kit, item);
  return (
    <article
      className={`rt-prod${out ? ' is-out' : ''}`}
      id={anchor ? `rt-p-${item.id}` : undefined}
      data-item={item.id}
      style={{ '--i': i } as CSSProperties}
      tabIndex={0}
      role="button"
      aria-label={name}
      onClick={() => open(item.id)}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && open(item.id)}
    >
      <div className="rt-prod__stage">
        <Media kit={kit} item={item} />
        {burst ? <Starburst face={burst} /> : null}
        {isNew && !out ? <span className="rt-newtag">{kit.d.newTag}</span> : null}
        {out && view.badge === 'U' ? <Sticker kit={kit} id={item.id} slapped={slapped} /> : null}
        {out ? null : (
          <button
            type="button"
            className="rt-add"
            aria-label={`${kit.d.addToCart}: ${name}`}
            onClick={(e) => {
              e.stopPropagation();
              // design quickAdd: items with choices (variants, extras, weight) open the sheet
              if (visibleVariants(item).length || item.extras.length || item.frac) return open(item.id);
              if (add({ itemId: item.id, extraIds: [] })) {
                const from = e.currentTarget.closest('.rt-prod__stage');
                act.added({ from, item, qty: 1, unit: lineUnit(kit.menu, { itemId: item.id, extraIds: [], qty: 1 }) });
              }
            }}
          >
            <Icon id="i-plus" />
          </button>
        )}
      </div>
      <div className="rt-prod__info">
        <h3 className="rt-prod__name">{name}</h3>
        {meta ? <span className="rt-prod__meta">{meta}</span> : null}
      </div>
      <ShelfLabel kit={kit} item={item} />
    </article>
  );
}

// ── shelves ─────────────────────────────────────────────────────────────────

function ShelfRow({ rowKey, cols, children }: { rowKey: string; cols: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const cls = useStockClass(`r:${rowKey}`, 'row', 'rt-shelf', ref);
  return (
    <div className={cls} ref={ref} data-row={rowKey} style={cols !== 2 ? ({ '--rt-cols': cols } as CSSProperties) : undefined}>
      {children}
      <i className="rt-shelf__board" aria-hidden="true" />
    </div>
  );
}

/** Products in JS-chunked shelf rows (2 on phone; measured width on tablet / desktop: owner D18f). */
export function Shelves({ kit, keyBase, items }: { kit: Kit; keyBase: string; items: Item[] }) {
  const cols = useShelfCols();
  const rows: Item[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  return (
    <>
      {rows.map((r, i) => (
        <ShelfRow key={`${keyBase}-${cols}-${i}`} rowKey={`${keyBase}-${i}`} cols={cols}>
          {r.map((p, j) => (
            <ProductCard key={p.id} kit={kit} item={p} i={j} />
          ))}
        </ShelfRow>
      ))}
    </>
  );
}

/** Loads a section's shards when it comes within 400px (plan §2.14). */
function useNearLoad(ref: RefObject<HTMLElement | null>, loaded: boolean, load: () => void) {
  useEffect(() => {
    const el = ref.current;
    if (loaded || !el) return;
    if (typeof IntersectionObserver === 'undefined') return load();
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && load(), { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, loaded, load]);
}

/** Memoized: an active-aisle change (scroll spy) re-renders the rail only, not every shelf. */
export const AisleSection = memo(function AisleSection({ kit, cat }: { kit: Kit; cat: Category }) {
  const shown = sectionItems(kit.menu, cat);
  const pick = kit.menu.index.top?.byCat[cat.id] ?? null;
  const at = pick && shown ? shown.findIndex((it) => it.id === pick) : -1;
  const items = shown && at > 0 ? [shown[at], ...shown.slice(0, at), ...shown.slice(at + 1)] : shown;
  const ref = useRef<HTMLElement>(null);
  const [load] = useState(() => () => void loadCategory(cat.id));
  useNearLoad(ref, items !== null, load);
  if (items && !items.length) return null;
  const n = countOf(kit.menu, cat);
  const icon = aisleIcon(cat);
  return (
    <section className="rt-aisle" id={`rt-sec-${cat.id}`} data-aisle={cat.id} aria-labelledby={`rt-h-${cat.id}`} ref={ref}>
      <header className="rt-aisle__head">
        <span className="rt-aisle__no">
          <small>{kit.d.aisleWord}</small>
          {kit.num(kit.aisle(cat.id))}
        </span>
        <div>
          <h2 className="rt-aisle__title" id={`rt-h-${cat.id}`}>
            {kit.text(cat.name)}
          </h2>
          {n !== null ? <span className="rt-aisle__count">{productsCount(n, kit.menu.lang, kit.num)}</span> : null}
        </div>
        {icon ? <RIcon id={icon} className="rt-aisle__icon" /> : null}
      </header>
      {items ? (
        <Shelves kit={kit} keyBase={cat.id} items={items} />
      ) : (
        <div className="rt-aisle__pending" role="status" aria-busy="true">
          <span className="sr-only">{kit.d.loading}</span>
        </div>
      )}
    </section>
  );
});

/** «الأكثر طلبًا» shelf before aisle 1 (owner D17): the global `top.items`, same shelves and cards. */
export function TopShelf({ kit, items }: { kit: Kit; items: Item[] }) {
  const ref = useRef<HTMLElement>(null);
  const missing = items.filter((it) => !kit.menu.items[it.id]).map((it) => it.id).join(',');
  const [load] = useState(() => (ids: string) => ids.split(',').forEach((id) => id && void loadItem(id)));
  useNearLoad(ref, !missing, () => load(missing));
  if (!items.length) return null;
  return (
    <section className="rt-aisle rt-aisle--top" id="rt-sec-top" aria-labelledby="rt-h-top" ref={ref}>
      <header className="rt-aisle__head">
        <span className="rt-aisle__no" aria-hidden="true">
          <RIcon id="r-spark" />
        </span>
        <div>
          <h2 className="rt-aisle__title" id="rt-h-top">
            {kit.d.top}
          </h2>
          <span className="rt-aisle__count">{productsCount(items.length, kit.menu.lang, kit.num)}</span>
        </div>
      </header>
      <Shelves kit={kit} keyBase="top" items={items} />
    </section>
  );
}
