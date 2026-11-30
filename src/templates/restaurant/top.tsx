'use client';
/**
 * «الأكثر طلبًا» (index `top`, Appendix A; not in design.html, built in its
 * visual language): TopStrip = the owner's / Smart-Sort global list above the
 * category bar, and `topIds` = every id that carries the pill (strip items +
 * the per-section picks of `top.by_cat`).
 * First paint draws the index card copy; once the item's shard is loaded the
 * shard item replaces it (offer price, variants, availability). The shards of
 * the strip are prefetched in idle time after first paint, never before.
 * Phone / tablet: a horizontal swipe strip (arrows from 768px when it
 * overflows); desktop (≥1100px): a grid sized to the width (pitfalls rule 14).
 */
import { useEffect, useRef, useState } from 'react';
import { availabilityView } from '@/src/core/availability';
import { windowActive } from '@/src/core/hours';
import { displayPrice } from '@/src/core/pricing';
import { loadItem } from '@/src/core/snapshot/load';
import type { MenuData } from '@/src/core/store';
import type { Img, Item, TopCard } from '@/src/core/types';
import { PriceTag } from '@/src/ui/price';
import { observeStamps } from './anim';
import { PlateArt, TopPill } from './items';
import { RIcon, ScrollStrip, useActions, type Kit } from './kit';

/** Ids that carry the «الأكثر طلبًا» pill: `top.items[].id` ∪ the `top.by_cat` values. */
export function topIds(menu: MenuData): Set<string> {
  const t = menu.index.top;
  return new Set(t ? [...t.items.map((c) => c.id), ...Object.values(t.byCat)] : []);
}

/** The card copy as an Item, until the shard item is loaded (no offers, variants or tags yet). */
const asItem = (c: TopCard): Item => ({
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

/** Cards shown now: visible_windows and the MERGED branch filter, exactly like section items. */
function visibleCards(menu: MenuData, cards: TopCard[], now = Date.now()): TopCard[] {
  return cards.filter((c) => {
    const it = menu.items[c.id] ?? asItem(c);
    return windowActive(it.windows, menu.index.place.tz, now) && (menu.index.kind !== 'MERGED' || !menu.branch || !it.branches || it.branches.includes(menu.branch));
  });
}

function TopPhoto({ img, tint }: { img: Img | null; tint: number }) {
  const [failed, setFailed] = useState(false);
  if (!img || failed) return <PlateArt index={tint} />;
  return <img src={img.t} alt="" loading="lazy" decoding="async" width={148} height={148} onError={() => setFailed(true)} />;
}

function TopCardView({ kit, card, tint }: { kit: Kit; card: TopCard; tint: number }) {
  const act = useActions();
  const loaded = kit.menu.items[card.id];
  const item = loaded ?? asItem(card);
  const view = availabilityView(kit.menu, item);
  const p = displayPrice(kit.menu, item);
  const price = p && (loaded ? p : { ...p, from: card.hasVariants });
  return (
    <article className={`top-card${view.orderable ? '' : ' is-unavailable'}`} data-item={card.id} onClick={() => act.open(card.id)}>
      <div className="top-card__media">
        <TopPhoto img={item.img} tint={tint} />
        {!view.orderable && view.badge !== null ? (
          <span className="stamp" aria-hidden="true">
            {kit.d.stamp}
          </span>
        ) : null}
      </div>
      <div className="top-card__body">
        <h3 className="top-card__name">
          <button type="button" className="item-row__open">
            {kit.text(item.name)}
          </button>
        </h3>
        {price ? <PriceTag menu={kit.menu} price={price} /> : null}
        <TopPill kit={kit} />
        {view.orderable ? null : <span className="sr-only">{kit.d.stamp}</span>}
      </div>
    </article>
  );
}

export function TopStrip({ kit, catIndex }: { kit: Kit; catIndex: Map<string, number> }) {
  const { menu } = kit;
  const cards = menu.index.top?.items ?? [];
  const ref = useRef<HTMLElement>(null);
  const key = cards.map((c) => c.id).join(',');

  // the strip's shards, after first paint, in idle time (one shard per item via item_shard)
  useEffect(() => {
    if (!key) return;
    const run = () => key.split(',').forEach((id) => void loadItem(id));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void };
    if (w.requestIdleCallback) {
      const h = w.requestIdleCallback(run, { timeout: 3000 });
      return () => w.cancelIdleCallback?.(h);
    }
    const t = setTimeout(run, 1200);
    return () => clearTimeout(t);
  }, [key]);

  const shown = visibleCards(menu, cards);

  useEffect(() => (ref.current ? observeStamps(ref.current) : undefined), [key, menu.avail, menu.items, menu.branch]);
  if (!shown.length) return null;
  return (
    <section className="top" aria-labelledby="top-title" ref={ref}>
      <div className="offers__head">
        <h2 className="offers__title" id="top-title">
          <RIcon id="d-fire" />
          {kit.d.badge.best}
        </h2>
      </div>
      <ScrollStrip className="top__wrap" scrollerClassName="top__track" prevLabel={kit.d.prevTop} nextLabel={kit.d.nextTop} watchKey={`${menu.lang}:${shown.length}`}>
        {shown.map((c) => (
          <TopCardView key={c.id} kit={kit} card={c} tint={catIndex.get(c.cat) ?? 0} />
        ))}
      </ScrollStrip>
    </section>
  );
}
