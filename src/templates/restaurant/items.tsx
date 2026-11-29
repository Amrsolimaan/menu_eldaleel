'use client';
/**
 * restaurant sections and items (design L373–461, L2409–2485): MenuSection +
 * SectionHead (page numbers), ItemRow (round plate / printed leader / quick
 * view), ItemFeature (chef's pick), Plate + PlateArt, tags, AvailabilityTag,
 * InkStamp. Items are 2D photos or clean text rows (plan §7.7, AGENTS.md).
 * A tap on a row or the chef's pick opens the item sheet (shell, `/item/<id>`);
 * the item name is the row's keyboard control (a real button, so the row
 * holds no nested interactive role). The design's quick add: «+» adds an
 * item without sizes or extras straight to the picks (flyToTray), and opens
 * the item sheet for one with sizes or extras.
 */
import { useEffect, useRef, useState } from 'react';
import { availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { windowActive } from '@/src/core/hours';
import { tagInfo, type TagStyle } from '@/src/core/i18n';
import { activeOffers, discountBadge, displayPrice } from '@/src/core/pricing';
import { loadCategory } from '@/src/core/snapshot/load';
import type { MenuData } from '@/src/core/store';
import type { Category, Item } from '@/src/core/types';
import { AvailabilityTag, Badge } from '@/src/ui/badge';
import { Icon } from '@/src/ui/icon';
import { PriceTag } from '@/src/ui/price';
import { observeStamps } from './anim';
import { itemsCount, rt } from './dict';
import { RIcon, doodleOf, useActions, type Kit } from './kit';

/** Items of a category shown now (visible_windows, MERGED branch filter); null = shards not loaded yet. */
export function sectionItems(menu: MenuData, cat: Category, now = Date.now()): Item[] | null {
  const out: Item[] = [];
  for (const h of cat.shards) {
    const s = menu.shards[h];
    if (!s) return null;
    out.push(...s.items);
  }
  const tz = menu.index.place.tz;
  return out.filter((it) => windowActive(it.windows, tz, now) && (menu.index.kind !== 'MERGED' || !menu.branch || !it.branches || it.branches.includes(menu.branch)));
}

/** Items named by an active COMBO or GIFT card (design `item.offer` → «داخل في عرض»). */
export function offerItemIds(menu: MenuData): Set<string> {
  const ids = new Set<string>();
  for (const o of activeOffers(menu)) {
    o.combo?.items.forEach((l) => l.item && ids.add(l.item));
    if (o.gift?.trigger.item) ids.add(o.gift.trigger.item);
    if (o.gift?.reward.item) ids.add(o.gift.reward.item);
  }
  return ids;
}

const BADGE_ICON: Partial<Record<TagStyle | 'offer', string>> = { new: 'd-spark', spicy: 'd-chili', best: 'd-fire', veg: 'd-leaf', offer: 'd-tag' };
const hasChef = (kit: Kit, item: Item) => item.tags.some((t) => tagInfo(t, kit.core, kit.menu.lang).key === 'chef');

export function ItemTags({ kit, item, inOffer, skipChef }: { kit: Kit; item: Item; inOffer: boolean; skipChef?: boolean }) {
  const view = availabilityView(kit.menu, item);
  const out = [];
  if (view.badge === 'L') out.push(<AvailabilityTag key="avail" label={kit.d.badge.limited} />);
  for (const tag of item.tags) {
    const info = tagInfo(tag, kit.core, kit.menu.lang);
    if (skipChef && info.key === 'chef') continue;
    if (info.style === 'limited') {
      if (view.badge !== 'L') out.push(<AvailabilityTag key={tag} label={info.label} still />);
      continue;
    }
    const ic = BADGE_ICON[info.style];
    out.push(<Badge key={tag} kind={info.style} label={info.label} icon={ic ? <RIcon id={ic} /> : undefined} />);
  }
  if (inOffer) out.push(<Badge key="offer" kind="offer" label={kit.d.badge.offer} icon={<RIcon id="d-tag" />} />);
  return out.length ? <>{out}</> : null;
}

/** PlateArt: drawn plate when a photo fails to load; tint by category index (plan §7.2.5). */
export function PlateArt({ index }: { index: number }) {
  return (
    <svg className={`plate-art plate-art--${index % 4}`} viewBox="0 0 100 100" aria-hidden="true">
      <circle className="plate-art__dish" cx="50" cy="50" r="48" />
      <circle className="plate-art__rim" cx="50" cy="50" r="36" />
      <g className="plate-art__food">
        <circle cx="42" cy="46" r="12" />
        <circle cx="58" cy="54" r="10" opacity=".7" />
        <circle cx="54" cy="38" r="6" opacity=".5" />
      </g>
    </svg>
  );
}

/** 2D product photo (`-t` rendition in lists, plan §2.14); PlateArt on error. */
function Photo({ item, catIndex, size }: { item: Item; catIndex: number; size: number }) {
  const [failed, setFailed] = useState(false);
  if (!item.img || failed) return <PlateArt index={catIndex} />;
  return <img src={item.img.t} alt="" loading="lazy" decoding="async" width={size} height={size} onError={() => setFailed(true)} />;
}

function discountText(kit: Kit, item: Item): string | null {
  const d = discountBadge(kit.menu, item);
  if (!d) return null;
  return d.kind === 'PERCENT' ? `-${kit.num(d.value)}${kit.menu.lang === 'ar' ? '٪' : '%'}` : `-${kit.num(d.value)}`;
}

/** Quick add (design `quickAdd`): adds an item without sizes or extras; opens the sheet for the others. */
function AddButton({ kit, item, small, onOpen }: { kit: Kit; item: Item; small?: boolean; onOpen: (id: string) => void }) {
  const act = useActions();
  return (
    <button
      type="button"
      className={`add-btn${small ? ' add-btn--sm' : ''}`}
      aria-label={rt(kit.d, 'add', { name: kit.text(item.name) })}
      onClick={(e) => {
        e.stopPropagation();
        if (item.variants.length || item.extras.length) return onOpen(item.id);
        const img = (e.currentTarget.closest('.item-row, .feature')?.querySelector('img') as HTMLImageElement | null) ?? null;
        if (add({ itemId: item.id, extraIds: [] })) act.added(img ?? e.currentTarget, img ? (item.img?.t ?? null) : null);
      }}
    >
      <Icon id="i-plus" />
    </button>
  );
}

export function ItemRow({
  kit,
  item,
  catIndex,
  compact,
  inOffer,
  prefix,
  anchor = true,
  onOpen,
}: {
  kit: Kit;
  item: Item;
  catIndex: number;
  compact: boolean;
  inOffer: boolean;
  prefix?: string;
  anchor?: boolean;
  onOpen?: (id: string) => void;
}) {
  const act = useActions();
  const open = onOpen ?? act.open;
  const view = availabilityView(kit.menu, item);
  const unavailable = !view.orderable;
  const withImg = !!item.img && !compact;
  const price = displayPrice(kit.menu, item);
  const off = withImg ? discountText(kit, item) : null;
  const name = kit.text(item.name);
  const desc = kit.text(item.desc);
  const priceTag = price ? <PriceTag menu={kit.menu} price={price} /> : null;
  const addBtn = unavailable ? null : <AddButton kit={kit} item={item} small={!withImg} onOpen={open} />;
  const title = (
    <h3 className="item-row__name">
      <button type="button" className="item-row__open">
        {name}
      </button>
    </h3>
  );
  const tags = <ItemTags kit={kit} item={item} inOffer={inOffer} />;
  return (
    <article
      className={`item-row${withImg ? '' : ' item-row--text'}${unavailable ? ' is-unavailable' : ''}`}
      id={anchor ? `item-${item.id}` : undefined}
      data-item={item.id}
      onClick={() => open(item.id)}
    >
      {withImg ? (
        <div className="plate">
          <Photo item={item} catIndex={catIndex} size={148} />
          {off ? <span className="plate__offer">{off}</span> : null}
        </div>
      ) : null}
      <div className="item-row__body">
        {prefix ? <span className="search__cat">{prefix}</span> : null}
        {withImg ? (
          <>
            {title}
            {desc ? <p className="item-row__desc">{desc}</p> : null}
            {tags ? <div className="item-row__tags">{tags}</div> : null}
            <div className="item-row__foot">
              {priceTag}
              {addBtn}
            </div>
          </>
        ) : (
          <>
            <div className="item-row__line">
              {title}
              <i className="leader" aria-hidden="true" />
              {priceTag}
              {addBtn}
            </div>
            {!compact && desc ? <p className="item-row__desc">{desc}</p> : null}
            {tags ? <div className="item-row__tags">{tags}</div> : null}
          </>
        )}
      </div>
      {unavailable && view.badge !== null ? (
        <span className="stamp" aria-hidden="true">
          {kit.d.stamp}
        </span>
      ) : null}
      {unavailable ? <span className="sr-only">{kit.d.stamp}</span> : null}
    </article>
  );
}

/** ItemFeature: the chef's pick with its photo, large (2D only). */
function ItemFeature({ kit, item, catIndex, inOffer }: { kit: Kit; item: Item; catIndex: number; inOffer: boolean }) {
  const act = useActions();
  const price = displayPrice(kit.menu, item);
  const view = availabilityView(kit.menu, item);
  const desc = kit.text(item.desc);
  return (
    <article className="feature" id={`item-${item.id}`} data-item={item.id} onClick={() => act.open(item.id)}>
      <span className="feature__ribbon">{kit.d.badge.chef}</span>
      <div className="feature__media">
        <Photo item={item} catIndex={catIndex} size={480} />
        <div className="feature__over">
          <div>
            <h3 className="feature__name">
              <button type="button" className="item-row__open">
                {kit.text(item.name)}
              </button>
            </h3>
            {price ? <PriceTag menu={kit.menu} price={price} /> : null}
          </div>
          {view.orderable ? <AddButton kit={kit} item={item} onOpen={act.open} /> : null}
        </div>
      </div>
      {desc ? <p className="feature__desc">{desc}</p> : null}
      <div className="feature__tags">
        <ItemTags kit={kit} item={item} inOffer={inOffer} skipChef />
      </div>
    </article>
  );
}

/** Section head icon: doodle, else the category image, else none (the head closes up, no placeholder). */
export function categoryMark(cat: Category, img = true) {
  const doodle = doodleOf(cat.icon);
  if (doodle) return <RIcon id={doodle} />;
  if (img && cat.img) return <img src={cat.img.t} alt="" loading="lazy" decoding="async" width={46} height={46} />;
  return null;
}

export function MenuSection({ kit, cat, catIndex, page, compact, offerItems }: { kit: Kit; cat: Category; catIndex: number; page: number; compact: boolean; offerItems: Set<string> }) {
  const items = sectionItems(kit.menu, cat);
  const ref = useRef<HTMLElement>(null);
  const loaded = items !== null;

  // lazy shards: load when the section comes within 400 px (plan §2.14)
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

  useEffect(() => (ref.current ? observeStamps(ref.current) : undefined), [items, compact]);

  if (items && !items.length) return null;
  const mark = categoryMark(cat);
  const name = kit.text(cat.name);
  return (
    <section className="menu-section" id={`sec-${cat.id}`} data-cat={cat.id} aria-labelledby={`h-${cat.id}`} ref={ref}>
      <header className={`sec-head${mark ? '' : ' sec-head--bare'}`}>
        {mark ? <span className="sec-head__icon">{mark}</span> : null}
        <h2 className="sec-head__title" id={`h-${cat.id}`}>
          {name}
          {items ? <span className="sec-head__count">{itemsCount(items.length, kit.menu.lang, kit.num)}</span> : null}
        </h2>
        <span className="sec-head__page">{rt(kit.d, 'page', { n: kit.num(page) })}</span>
      </header>
      {items ? (
        items.map((it) =>
          !compact && it.img && hasChef(kit, it) ? (
            <ItemFeature key={it.id} kit={kit} item={it} catIndex={catIndex} inOffer={offerItems.has(it.id)} />
          ) : (
            <ItemRow key={it.id} kit={kit} item={it} catIndex={catIndex} compact={compact} inOffer={offerItems.has(it.id)} />
          ),
        )
      ) : (
        <div className="sec-pending" role="status" aria-busy="true">
          <span className="sr-only">{kit.d.loading}</span>
        </div>
      )}
    </section>
  );
}
