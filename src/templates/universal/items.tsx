'use client';
/**
 * universal sections and items (design L1882–1931, L4899–4937): Section with
 * its mosaic banner (title + count in one header, pitfalls "One section
 * header"), ItemRow (list) / card (grid) with a 2D photo or the item's
 * generated mosaic (owner D1; never 3D), price, badges and the quick add.
 * - Badges (design UV.Badges): unavailable, the linked offer, «كمية محدودة»
 *   for L (G-22: no stock counts), «الأكثر طلبًا» for the index `top` picks
 *   (the design's own `best` badge; the owner's «الأكثر مبيعاً» tag is then
 *   not repeated), «جديد», and every other owner tag as a plain badge.
 * - The section's own pick (`top.by_cat`) moves to the first place.
 * - Quick add: «+» adds an item without variants or extras; others open the
 *   detail sheet (design quickAdd).
 * - Shards load when a section comes within 400px (plan §2.14).
 */
import { memo, useEffect, useRef } from 'react';
import { availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { tagInfo } from '@/src/core/i18n';
import { activeOffers, discountBadge, displayPrice, type Price as PriceModel } from '@/src/core/pricing';
import { loadCategory } from '@/src/core/snapshot/load';
import type { Avail, Category, Item } from '@/src/core/types';
import { visibleVariants } from '@/src/core/variant';
import { Icon } from '@/src/ui/icon';
import { Mosaic } from './art';
import { itemsCount, ut } from './dict';
import { Media, countOf, sectionItems, useActions, type Kit } from './kit';

/** Ids that are the trigger of an active GIFT card (design `bogoNote` badge). */
export function giftItems(kit: Kit): Set<string> {
  const ids = new Set<string>();
  for (const o of activeOffers(kit.menu)) if (o.gift?.trigger.item) ids.add(o.gift.trigger.item);
  return ids;
}

export function Badges({
  kit,
  item,
  top,
  gift,
  tags,
  avail,
  discount,
}: {
  kit: Kit;
  item: Item;
  top: boolean;
  gift: boolean;
  /** Optional resolved variant overrides (used by DetailSheet; cards omit and stay on item). */
  tags?: string[];
  avail?: { state: Avail; badge: 'L' | 'U' | null; orderable: boolean };
  discount?: { kind: 'PERCENT' | 'FIXED'; value: number } | null;
}) {
  const { d, menu, num } = kit;
  const view = avail ?? availabilityView(menu, item);
  const list = tags ?? item.tags;
  const out = [];
  if (!view.orderable) {
    if (view.badge !== null) out.push(<span key="off" className="uv-badge uv-badge--off">{d.unavailable}</span>);
  } else {
    const disc = discount !== undefined ? discount : discountBadge(menu, item);
    if (disc) out.push(<span key="sale" className="uv-badge uv-badge--sale">{disc.kind === 'PERCENT' ? `${d.kick.percent} ${num(disc.value)}${menu.lang === 'ar' ? '٪' : '%'}` : `${d.kick.fixed} ${kit.money(disc.value)}`}</span>);
    else if (gift) out.push(<span key="gift" className="uv-badge uv-badge--sale">{d.gift}</span>);
  }
  if (view.badge === 'L') out.push(<span key="low" className="uv-badge uv-badge--low">{d.limited}</span>);
  if (top) out.push(<span key="top" className="uv-badge">{d.top}</span>);
  for (const tag of list) {
    const info = tagInfo(tag, kit.core, menu.lang);
    if (top && info.key === 'best') continue;
    if (info.style === 'limited') {
      if (view.badge !== 'L') out.push(<span key={tag} className="uv-badge uv-badge--low">{info.label}</span>);
      continue;
    }
    out.push(<span key={tag} className={`uv-badge${info.style === 'new' ? ' uv-badge--new' : info.style === 'best' ? '' : ' uv-badge--tag'}`}>{info.key === 'new' ? d.isNew : info.label}</span>);
  }
  return out.length ? <>{out}</> : null;
}

/** Card price (design UV.Price): «يبدأ من» when variant prices differ, struck list price under an active offer. */
export function Price({ kit, item, price }: { kit: Kit; item: Item; price?: (PriceModel & { from?: boolean }) | null }) {
  const p = price !== undefined ? price : displayPrice(kit.menu, item);
  if (!p) return null;
  return (
    <span className={`uv-price${p.was !== null ? ' is-sale' : ''}`}>
      {p.from ? <small>{kit.core.from} </small> : null}
      {kit.money(p.now)}
      {p.was !== null ? <s>{kit.num(p.was)}</s> : null}
    </span>
  );
}

export function ItemRow({ kit, item, top, gift, qty, anchor = true, prefix, onOpen }: { kit: Kit; item: Item; top: boolean; gift: boolean; qty: number; anchor?: boolean; prefix?: string; onOpen?: (id: string) => void }) {
  const act = useActions();
  const open = onOpen ?? act.open;
  const view = availabilityView(kit.menu, item);
  const off = !view.orderable;
  const name = kit.text(item.name);
  const desc = kit.text(item.desc);
  return (
    <article className={`uv-item${off ? ' is-off' : ''}`} id={anchor ? `uv-i-${item.id}` : undefined} data-item={item.id} onClick={() => open(item.id)}>
      <div className="uv-item__body">
        {prefix ? <span className="uv-item__cat">{prefix}</span> : null}
        <h3 className="uv-item__name">
          <button type="button" className="uv-item__open">
            {name}
          </button>
        </h3>
        {desc ? <p className="uv-item__desc">{desc}</p> : null}
        <div className="uv-item__meta">
          <Price kit={kit} item={item} />
          <Badges kit={kit} item={item} top={top} gift={gift} />
        </div>
      </div>
      <div className="uv-thumb-wrap">
        <div className="uv-thumb">
          <Media kit={kit} id={item.id} img={item.img} />
        </div>
        {off ? null : (
          <button
            type="button"
            className={`uv-add${qty ? ' has-qty' : ''}`}
            aria-label={ut(kit.d, 'add', { name })}
            onClick={(e) => {
              e.stopPropagation();
              if (visibleVariants(item).length || item.extras.length) return open(item.id);
              const thumb = e.currentTarget.parentElement?.querySelector('.uv-thumb') ?? null;
              const img = thumb?.querySelector('img');
              if (add({ itemId: item.id, extraIds: [] })) act.added(thumb, item.id, img ? (item.img?.t ?? null) : null);
            }}
          >
            {qty ? <b>{kit.num(qty)}</b> : <Icon id="i-plus" />}
          </button>
        )}
      </div>
    </article>
  );
}

/** Memoized: a category change (scroll spy, chips) re-renders the bar only, not every row (large menus). */
export const Section = memo(function Section({ kit, cat, view, tops, gifts, qty }: { kit: Kit; cat: Category; view: 'list' | 'grid'; tops: Set<string>; gifts: Set<string>; qty: Map<string, number> }) {
  const shown = sectionItems(kit.menu, cat);
  const pick = kit.menu.index.top?.byCat[cat.id] ?? null;
  const at = pick && shown ? shown.findIndex((it) => it.id === pick) : -1;
  const items = shown && at > 0 ? [shown[at], ...shown.slice(0, at), ...shown.slice(at + 1)] : shown;
  const ref = useRef<HTMLElement>(null);
  const loaded = items !== null;

  useEffect(() => {
    const el = ref.current;
    if (loaded || !el) return;
    if (typeof IntersectionObserver === 'undefined') {
      void loadCategory(cat.id);
      return;
    }
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && void loadCategory(cat.id), { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [loaded, cat.id]);

  if (items && !items.length) return null;
  const n = countOf(kit.menu, cat);
  return (
    <section className="uv-sec" id={`uv-sec-${cat.id}`} data-cat={cat.id} data-view={view} aria-labelledby={`uv-h-${cat.id}`} ref={ref}>
      <div className="uv-banner">
        <Mosaic seed={kit.seed(cat.id)} cols={14} rows={4} live build />
        <div className="uv-banner__label">
          <h2 id={`uv-h-${cat.id}`}>{kit.text(cat.name)}</h2>
          {n !== null ? <span>{itemsCount(n, kit.menu.lang, kit.num)}</span> : null}
        </div>
      </div>
      <div className="uv-list">
        {items ? (
          items.map((it) => <ItemRow key={it.id} kit={kit} item={it} top={tops.has(it.id)} gift={gifts.has(it.id)} qty={qty.get(it.id) ?? 0} />)
        ) : (
          <div className="uv-pending" role="status" aria-busy="true">
            <span className="sr-only">{kit.d.loading}</span>
          </div>
        )}
      </div>
    </section>
  );
});
