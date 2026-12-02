'use client';
/**
 * boutique browse sections (design.html L1445–1521, JS L4163–4217):
 * - SwingTag (D31): kraft price tag on thread, rule-27 price («من X» only when
 *   variant prices differ), discount word / last piece / new with accessible dot
 *   contrast (D25), hidden when sold or price hidden (D17).
 * - HangingGarment (A7): wooden hanger + garment silhouette with uncropped 1:1
 *   photo at full slot width (D8, pitfall 18), photo-less GarmentArt (D29),
 *   separate open + add buttons (no nested interactive controls, C-12/D25),
 *   frosted add pill (unprefixed backdrop-filter, pitfall 23), sold empty hanger.
 * - LetterBoard (A9, D13): felt price board under every compartment / drawer.
 * - AccessoryDrawer (A10, D11): felt-green drawer box (`theme.opts.drawer`) with
 *   2-column 1:1 cells (photo or ObjectArt) + oak front + brass handle + board.
 * - TopCompartment (D16): «الأكثر طلبًا» rail before the first compartment while
 *   the neon wall shows offers.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { tagInfo } from '@/src/core/i18n';
import { loadCategory } from '@/src/core/snapshot/load';
import type { Category, Item } from '@/src/core/types';
import { visibleVariants } from '@/src/core/variant';
import { Icon } from '@/src/ui/icon';
import { bindRailSpring, kickHanger } from './anim';
import { GarmentArt, ObjectArt, WoodenHanger } from './art';
import { piecesCount } from './dict';
import { LxIcon, countOf, discountOf, sectionItems, swingPrice, useActions, type Kit } from './kit';

function GarmentMedia({ item, tint, drawer }: { item: Item; tint: number; drawer?: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  const src = item.img && err !== item.img.t ? item.img.t : null;
  if (!src) return drawer ? <ObjectArt tint={tint} /> : <GarmentArt tint={tint} />;
  if (drawer) {
    return (
      <img
        src={src}
        alt=""
        width={480}
        height={480}
        loading="lazy"
        decoding="async"
        onError={() => setErr(src)}
      />
    );
  }
  // D8 / pitfall 18: uncropped 1:1 photo at full slot width, top edge at shoulder line
  return (
    <span className="lx-gar__frame">
      <img
        src={src}
        alt=""
        width={480}
        height={480}
        loading="lazy"
        decoding="async"
        onError={() => setErr(src)}
      />
    </span>
  );
}

/** SwingTag (A8, D31): rule-27 price, active offer word, or low/new tag; hidden when sold or unpriced. */
export function SwingTag({ kit, item }: { kit: Kit; item: Item }) {
  const { menu, d, num } = kit;
  const avail = availabilityView(menu, item);
  const p = swingPrice(kit, item);
  if (!avail.orderable || !p) return null;
  const disc = discountOf(kit, item);
  const pct = menu.lang === 'ar' ? '٪' : '%';
  const isSale = p.was !== null;
  const isLow = avail.badge === 'L';
  const isNew = item.tags.some((t) => tagInfo(t, kit.core, menu.lang).key === 'new');

  let word: string | null = null;
  let dot: 'low' | 'new' | null = null;
  if (isSale && disc) {
    word = disc.kind === 'PERCENT' ? (menu.lang === 'ar' ? `${d.off} ${num(disc.value)}${pct}` : `${num(disc.value)}% ${d.off}`) : `-${num(disc.value)}`;
  } else if (isLow) {
    word = d.lowTag;
    dot = 'low';
  } else if (isNew) {
    word = d.newTag;
    dot = 'new';
  }

  const currency = menu.index.currency ?? (menu.lang === 'ar' ? 'ج.م' : 'EGP');
  return (
    <span className={`lx-swing${isSale ? ' lx-swing--sale' : ''}${isLow ? ' lx-swing--low' : ''}`} data-component="SwingTag" aria-hidden="true">
      <span className="lx-swing__tag">
        {word ? (
          <em className={dot ? `lx-swing__em lx-swing__em--${dot}` : undefined}>{word}</em>
        ) : null}
        <b>{p.from ? `${d.from} ${num(p.now)}` : num(p.now)}</b>
        {p.was !== null ? <s>{num(p.was)}</s> : <small>{currency}</small>}
      </span>
    </span>
  );
}

/** HangingGarment (A7): wooden hanger + garment silhouette + SwingTag + quick-add pill. */
export function HangingGarment({ kit, item, anchor = true }: { kit: Kit; item: Item; anchor?: boolean }) {
  const act = useActions();
  const bodyRef = useRef<HTMLDivElement>(null);
  const { menu, d } = kit;
  const avail = availabilityView(menu, item);
  const sold = !avail.orderable;
  const hasPhoto = !!item.img;
  const tint = kit.tint(item.cat);
  const name = kit.text(item.name);

  const quickAdd = () => {
    if (sold) return;
    const vars = visibleVariants(item);
    // Items with variants or extras open the fitting mirror so the diner picks size/options
    if (vars.length > 0 || item.extras.length > 0) {
      act.open(item.id);
      return;
    }
    const p = swingPrice(kit, item);
    if (add({ itemId: item.id, extraIds: [], qty: 1 })) {
      act.added({ from: bodyRef.current, item, qty: 1, unit: p?.now ?? null, img: item.img?.t ?? null });
    }
  };

  return (
    <article
      className={`lx-gar${sold ? ' is-sold' : ''}`}
      id={anchor ? `lx-g-${item.id}` : undefined}
      data-id={item.id}
      data-component="HangingGarment"
      data-anim="hangerSpring"
      onMouseEnter={(e) => {
        if (!sold && window.matchMedia?.('(hover: hover)').matches) kickHanger(e.currentTarget, 10);
      }}
    >
      <button type="button" className="lx-gar__open" aria-label={name} onClick={() => act.open(item.id)}>
        <WoodenHanger />
        {sold ? <span className="lx-gar__empty">{d.sold}</span> : null}
        <div className="lx-gar__body" ref={bodyRef}>
          <div className={`lx-gar__photo${hasPhoto ? '' : ' lx-gar__photo--art'}`}>
            <GarmentMedia item={item} tint={tint} />
          </div>
        </div>
        <SwingTag kit={kit} item={item} />
        <h3 className="lx-gar__name">{name}</h3>
      </button>
      {!sold ? (
        <button type="button" className="lx-gar__add" aria-label={`${d.add}: ${name}`} onClick={quickAdd}>
          <Icon id="i-plus" />
          {d.add}
        </button>
      ) : null}
    </article>
  );
}

/** LetterBoard (A9, D13): felt price list under compartments / drawers and inside SearchSheet. */
export function LetterBoard({
  kit,
  items,
  title,
  onPick,
}: {
  kit: Kit;
  items: Item[];
  title?: string;
  onPick?: (item: Item) => void;
}) {
  const act = useActions();
  const { menu, d, num } = kit;
  const pct = menu.lang === 'ar' ? '٪' : '%';
  return (
    <div className="lx-board" data-component="LetterBoard">
      <div className="lx-board__title">{title ?? d.priceList}</div>
      <div className="lx-board__list">
        {items.map((it) => {
          const avail = availabilityView(menu, it);
          const sold = !avail.orderable;
          const p = swingPrice(kit, it);
          const disc = !sold ? discountOf(kit, it) : null;
          return (
            <button
              key={it.id}
              type="button"
              className={`lx-brow${sold ? ' is-sold' : ''}`}
              data-id={it.id}
              onClick={() => {
                if (onPick) onPick(it);
                else {
                  act.focusGarment(it.id);
                  act.open(it.id);
                }
              }}
            >
              <span className="lx-brow__name">{kit.text(it.name)}</span>
              <i className="lx-brow__dots" aria-hidden="true" />
              {disc && p?.was !== null ? (
                <span className="lx-brow__sale" dir="ltr">
                  {disc.kind === 'PERCENT' ? `-${num(disc.value)}${pct}` : `-${num(disc.value)}`}
                </span>
              ) : null}
              {!sold && p?.was !== null && p ? <s className="lx-brow__old">{num(p.was)}</s> : null}
              <span className="lx-brow__price">
                {sold ? d.sold : p ? (p.from ? `${d.from} ${num(p.now)}` : num(p.now)) : ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** AccessoryDrawer (A10, D11): felt-green drawer seen from above (`theme.opts.drawer`). */
function AccessoryDrawer({ kit, cat, items }: { kit: Kit; cat: Category; items: Item[] }) {
  const act = useActions();
  const tint = kit.tint(cat.id);
  const { menu, num } = kit;
  return (
    <section
      className="lx-sec"
      id={`lx-sec-${cat.id}`}
      data-cat={cat.id}
      data-component="AccessoryDrawer"
      aria-labelledby={`lx-h-${cat.id}`}
    >
      <div className="lx-drawerbox">
        <div className="lx-comp__head lx-comp__head--drawer">
          <span className="lx-holder">
            <b id={`lx-h-${cat.id}`}>{kit.text(cat.name)}</b>
            <small>{piecesCount(items.length, menu.lang, num)}</small>
          </span>
        </div>
        <div className="lx-drawerbox__in">
          <div className="lx-drawerbox__grid">
            {items.map((p) => {
              const avail = availabilityView(menu, p);
              const sold = !avail.orderable;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`lx-cell${sold ? ' is-sold' : ''}`}
                  id={`lx-g-${p.id}`}
                  data-id={p.id}
                  data-component="DrawerCell"
                  onClick={() => act.open(p.id)}
                >
                  <div className="lx-cell__media">
                    <GarmentMedia item={p} tint={tint} drawer />
                    {sold ? <span className="lx-cell__sold">{kit.d.sold}</span> : null}
                  </div>
                  <SwingTag kit={kit} item={p} />
                  <div className="lx-cell__name">{kit.text(p.name)}</div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="lx-drawerbox__front" aria-hidden="true">
          <i />
        </div>
      </div>
      <LetterBoard kit={kit} items={items} />
    </section>
  );
}

/** Compute wardrobe cabinet columns on tablet/desktop (D22: min 168px + 12px gap; 0 = phone rail). */
function useRackCols(ref: React.RefObject<HTMLDivElement | null>): number {
  const [cols, setCols] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (window.innerWidth < 768) {
        setCols((c) => (c === 0 ? c : 0));
        return;
      }
      const w = el.clientWidth;
      // Below 560px main column width, return to the phone horizontal rail (D22 / pitfall 24)
      if (w < 540) {
        setCols((c) => (c === 0 ? c : 0));
        return;
      }
      const inner = Math.max(0, w - 44);
      const next = Math.max(2, Math.min(6, Math.floor((inner + 12) / (168 + 12))));
      setCols((c) => (c === next ? c : next));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref]);
  return cols;
}

/** Rail compartment with hangerSpring binding on phone and rod-per-row wardrobe grid on tablet/desktop (D22). */
function RailCompartment({
  kit,
  id,
  catId,
  title,
  countText,
  items,
  star,
  anchor = true,
}: {
  kit: Kit;
  id: string;
  catId?: string;
  title: string;
  countText: string;
  items: Item[];
  star?: boolean;
  anchor?: boolean;
}) {
  const compRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const cols = useRackCols(compRef);
  useEffect(() => (cols === 0 ? bindRailSpring(railRef.current) : undefined), [items.length, cols]);

  const rows: Item[][] = [];
  if (cols >= 2) {
    for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  }

  return (
    <section
      className="lx-sec"
      id={id}
      data-cat={catId}
      data-component="Compartment"
      aria-labelledby={`${id}-h`}
    >
      <div className={`lx-comp${cols >= 2 ? ' lx-comp--grid' : ''}`} ref={compRef}>
        <div className="lx-comp__head">
          <span className="lx-holder">
            {star ? <LxIcon id="lx-spark" className="lx-holder__ic" /> : null}
            <b id={`${id}-h`}>{title}</b>
            <small>{countText}</small>
          </span>
        </div>
        {cols >= 2 ? (
          <div className="lx-rack-rows" data-cols={cols}>
            {rows.map((row, ri) => (
              <div className="lx-rack-row" key={ri}>
                <i className="lx-rod" aria-hidden="true" />
                <div
                  className="lx-rack-grid"
                  style={{ '--lx-cols': Math.min(cols, items.length) } as CSSProperties}
                >
                  {row.map((it) => (
                    <HangingGarment key={it.id} kit={kit} item={it} anchor={anchor} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <i className="lx-rod" aria-hidden="true" />
            <div className="lx-rail" ref={railRef} data-cat={catId}>
              {items.map((it) => (
                <HangingGarment key={it.id} kit={kit} item={it} anchor={anchor} />
              ))}
            </div>
          </>
        )}
      </div>
      <LetterBoard kit={kit} items={items} />
    </section>
  );
}

/** Category section (rail or drawer); lazy-loads shards on intersection. */
export function Compartment({ kit, cat }: { kit: Kit; cat: Category }) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const items = sectionItems(kit.menu, cat);
  useEffect(() => {
    if (items !== null) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      void loadCategory(cat.id);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          void loadCategory(cat.id);
          io.disconnect();
        }
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [cat.id, items]);

  if (items === null) {
    const n = countOf(kit.menu, cat);
    return (
      <section className="lx-sec lx-sec--loading" id={`lx-sec-${cat.id}`} data-cat={cat.id} ref={sentinelRef}>
        <div className="lx-comp">
          <div className="lx-comp__head">
            <span className="lx-holder">
              <b>{kit.text(cat.name)}</b>
              {n !== null ? <small>{piecesCount(n, kit.menu.lang, kit.num)}</small> : null}
            </span>
          </div>
        </div>
      </section>
    );
  }
  if (!items.length) return null;
  if (kit.isDrawer(cat.id)) return <AccessoryDrawer kit={kit} cat={cat} items={items} />;
  return (
    <RailCompartment
      kit={kit}
      id={`lx-sec-${cat.id}`}
      catId={cat.id}
      title={kit.text(cat.name)}
      countText={piecesCount(items.length, kit.menu.lang, kit.num)}
      items={items}
    />
  );
}

/** «الأكثر طلبًا» compartment (D16): shown before the first compartment while the neon wall carries offers. */
export function TopCompartment({ kit, items }: { kit: Kit; items: Item[] }) {
  if (!items.length) return null;
  return (
    <RailCompartment
      kit={kit}
      id="lx-sec-top"
      title={kit.d.top}
      countText={piecesCount(items.length, kit.menu.lang, kit.num)}
      items={items}
      star
      anchor={false}
    />
  );
}
