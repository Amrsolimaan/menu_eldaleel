'use client';
/**
 * «الأكثر طلبًا» (index `top`, Appendix A; not in design.html, built in its
 * visual language): true two-page 3D open menu catalog above the category bar,
 * plus `topIds` = every id that carries the pill (strip items ∪ `top.by_cat`).
 * Both pages are exact 1:1 squares (2:1 spread) at a fixed medium height across
 * all items (with or without photo), tilted gently in 3D with real Z-stacked
 * paper thickness, soft floating ground shadow beneath the angled corners,
 * flush edge-to-edge 1:1 uncropped photography (`object-fit: contain`), and a
 * genuine two-sided 180° center-spine page flip (`full` tier; 2D fade in
 * `lite`; instant swap in `none`).
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { availabilityView } from '@/src/core/availability';
import { add } from '@/src/core/cart';
import { windowActive } from '@/src/core/hours';
import { readMotionTier, tokenMs } from '@/src/core/motion';
import { discountBadge, displayPrice } from '@/src/core/pricing';
import { loadItem } from '@/src/core/snapshot/load';
import type { MenuData } from '@/src/core/store';
import type { Item, TopCard } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { PriceTag } from '@/src/ui/price';
import { observeStamps } from './anim';
import { itemsCount, rt } from './dict';
import { TopPill } from './items';
import { RIcon, doodleOf, useActions, type Kit } from './kit';

const AUTO_MS = 5600;
const PAUSE_AFTER_USER_MS = 10000;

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

function discountLabel(kit: Kit, item: Item): string | null {
  const d = discountBadge(kit.menu, item);
  if (!d) return null;
  return d.kind === 'PERCENT' ? `-${kit.num(d.value)}${kit.menu.lang === 'ar' ? '٪' : '%'}` : `-${kit.num(d.value)}`;
}

type TurnState = { from: number; to: number; dir: 1 | -1; seq: number };

/** Start half-page: flush 1:1 dish photo (zero border, zero crop) or matching editorial emblem. */
function VisualHalf({
  kit,
  card,
  failed,
  eager,
  onError,
}: {
  kit: Kit;
  card: TopCard;
  failed: boolean;
  eager: boolean;
  onError: () => void;
}) {
  const { menu } = kit;
  const item = menu.items[card.id] ?? asItem(card);
  const view = availabilityView(menu, item);
  const cat = menu.index.categories.find((c) => c.id === item.cat);
  const catName = cat ? kit.text(cat.name) : '';
  const doodle = doodleOf(cat?.icon ?? null);
  const hasPhoto = !!item.img && !failed;

  if (hasPhoto) {
    return (
      <div className={`top-cat__media${view.orderable ? '' : ' is-unavailable'}`}>
        <img
          src={item.img!.t}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          decoding="async"
          width={480}
          height={480}
          onError={onError}
        />
        {!view.orderable && view.badge !== null ? (
          <span className="stamp" aria-hidden="true">
            {kit.d.stamp}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <div className={`top-cat__art${view.orderable ? '' : ' is-unavailable'}`} aria-hidden="true">
      <span className="top-cat__medallion">
        <RIcon id={doodle ?? 'd-fire'} />
      </span>
      {catName ? <span className="top-cat__art-cat">{catName}</span> : null}
      {!view.orderable && view.badge !== null ? <span className="stamp">{kit.d.stamp}</span> : null}
    </div>
  );
}

/** End half-page: editorial item details (badge, counter, title, description, price, quick-add). */
function InfoHalf({
  kit,
  card,
  index,
  total,
  interactive,
}: {
  kit: Kit;
  card: TopCard;
  index: number;
  total: number;
  interactive: boolean;
}) {
  const { menu } = kit;
  const act = useActions();
  const loaded = menu.items[card.id];
  const item = loaded ?? asItem(card);
  const view = availabilityView(menu, item);
  const p = displayPrice(menu, item);
  const price = p && (loaded ? p : { ...p, from: card.hasVariants });
  const cat = menu.index.categories.find((c) => c.id === item.cat);
  const catName = cat ? kit.text(cat.name) : '';
  const desc = kit.text(item.desc);
  const off = discountLabel(kit, item);
  const pageLabel = total > 1 ? `${kit.num(index + 1)} / ${kit.num(total)}` : null;

  const onQuickAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!loaded || item.variants.length || item.extras.length || card.hasVariants) return act.open(card.id);
    const imgEl = (e.currentTarget.closest('.top-cat__book')?.querySelector('.top-cat__media img') as HTMLImageElement | null) ?? null;
    if (add({ itemId: item.id, extraIds: [] })) act.added(imgEl ?? e.currentTarget, imgEl ? (item.img?.t ?? null) : null);
  };

  return (
    <div className={`top-cat__info${view.orderable ? '' : ' is-unavailable'}`}>
      <div className="top-cat__meta">
        <div className="top-cat__badges">
          <TopPill kit={kit} />
          {off ? <span className="top-cat__off">{off}</span> : null}
        </div>
        {pageLabel ? <span className="top-cat__num">{pageLabel}</span> : null}
      </div>
      <h3 className="top-cat__name">
        {interactive ? (
          <button type="button" className="item-row__open">
            {kit.text(item.name)}
          </button>
        ) : (
          <span>{kit.text(item.name)}</span>
        )}
      </h3>
      {desc ? <p className="top-cat__desc">{desc}</p> : catName ? <p className="top-cat__cat">{catName}</p> : null}
      <div className="top-cat__foot">
        {price ? <PriceTag menu={menu} price={price} /> : <span />}
        {view.orderable ? (
          interactive ? (
            <button type="button" className="add-btn" aria-label={rt(kit.d, 'add', { name: kit.text(item.name) })} onClick={onQuickAdd}>
              <Icon id="i-plus" />
            </button>
          ) : (
            <span className="add-btn" aria-hidden="true">
              <Icon id="i-plus" />
            </span>
          )
        ) : (
          <span className="sr-only">{kit.d.stamp}</span>
        )}
      </div>
    </div>
  );
}

export function TopStrip({ kit }: { kit: Kit; catIndex: Map<string, number> }) {
  const { menu } = kit;
  const act = useActions();
  const cards = menu.index.top?.items ?? [];
  const ref = useRef<HTMLElement>(null);
  const spreadRef = useRef<HTMLElement>(null);
  const leafRef = useRef<HTMLDivElement>(null);
  const frontShadeRef = useRef<HTMLElement>(null);
  const backShadeRef = useRef<HTMLElement>(null);
  const animsRef = useRef<Animation[]>([]);
  const swipeRef = useRef<{ id: number; x0: number; y0: number; locked: 'x' | 'y' | null } | null>(null);
  const swallowClick = useRef(false);
  const pausedUntil = useRef(0);
  const hovered = useRef(false);
  const focused = useRef(false);
  const inView = useRef(true);
  const seqRef = useRef(0);

  const key = cards.map((c) => c.id).join(',');

  // Prefetch strip shards shortly after first paint so descriptions, offers, and variants appear quickly.
  useEffect(() => {
    if (!key) return;
    const run = () => key.split(',').forEach((id) => void loadItem(id));
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void };
    if (w.requestIdleCallback) {
      const h = w.requestIdleCallback(run, { timeout: 400 });
      return () => w.cancelIdleCallback?.(h);
    }
    const t = setTimeout(run, 150);
    return () => clearTimeout(t);
  }, [key]);

  const shown = visibleCards(menu, cards);
  const total = shown.length;
  const [rawIdx, setRawIdx] = useState(0);
  const [turn, setTurn] = useState<TurnState | null>(null);
  const [failedIds, setFailedIds] = useState<Record<string, true>>({});
  const idx = total ? ((rawIdx % total) + total) % total : 0;

  const stopAnims = useCallback(() => {
    animsRef.current.forEach((a) => {
      try {
        a.cancel();
      } catch {
        // already finished
      }
    });
    animsRef.current = [];
  }, []);

  const goTo = useCallback(
    (target: number, dir: 1 | -1, manual: boolean) => {
      if (total <= 1) return;
      const base = turn ? turn.to : idx;
      const next = ((target % total) + total) % total;
      if (next === base) return;
      if (manual) pausedUntil.current = Date.now() + PAUSE_AFTER_USER_MS;
      stopAnims();
      const canAnim = typeof document !== 'undefined' && typeof document.body.animate === 'function';
      const tier = canAnim ? readMotionTier() : 'none';
      if (tier === 'none') {
        setTurn(null);
        setRawIdx(next);
        return;
      }
      if (tier === 'lite') {
        setTurn(null);
        setRawIdx(next);
        const spread = spreadRef.current;
        if (spread) {
          const isRtl = document.documentElement.dir !== 'ltr';
          const shift = (isRtl ? 1 : -1) * dir * 18;
          const easeOut = getComputedStyle(document.documentElement).getPropertyValue('--ease-out-soft').trim() || 'cubic-bezier(.22, 1, .36, 1)';
          const a = spread.animate(
            [
              { opacity: 0.28, transform: `translateX(${shift}px)` },
              { opacity: 1, transform: 'none' },
            ],
            { duration: Math.min(240, tokenMs('--dur-base', 260)), easing: easeOut },
          );
          animsRef.current = [a];
        }
        return;
      }
      seqRef.current += 1;
      setTurn({ from: base, to: next, dir, seq: seqRef.current });
    },
    [total, idx, turn, stopAnims],
  );

  // Full tier: genuine 180° two-sided page flip across the center spine.
  useEffect(() => {
    if (!turn) return;
    const leaf = leafRef.current;
    if (!leaf) {
      setRawIdx(turn.to);
      setTurn(null);
      return;
    }
    const isRtl = document.documentElement.dir !== 'ltr';
    // In RTL: forward flips the left (Info) half 0°→+180° onto the right; backward flips the right (Visual) half 0°→-180° onto the left.
    // In LTR: forward flips the right (Info) half 0°→-180° onto the left; backward flips the left (Visual) half 0°→+180° onto the right.
    const leafOnLeft = (isRtl && turn.dir > 0) || (!isRtl && turn.dir < 0);
    const endAngle = leafOnLeft ? 180 : -180;
    const cs = getComputedStyle(document.documentElement);
    const easePaper = cs.getPropertyValue('--ease-paper').trim() || 'cubic-bezier(.45, .05, .2, 1)';
    const dur = Math.round(tokenMs('--dur-page', 820) * 0.76);
    const anims: Animation[] = [
      leaf.animate(
        [
          { transform: 'translateZ(2px) rotateY(0deg)' },
          { transform: `translateZ(2px) rotateY(${endAngle * 0.5}deg)`, offset: 0.5 },
          { transform: `translateZ(2px) rotateY(${endAngle}deg)` },
        ],
        { duration: dur, easing: easePaper, fill: 'forwards' },
      ),
    ];
    if (frontShadeRef.current) {
      anims.push(frontShadeRef.current.animate([{ opacity: 0 }, { opacity: 0.55, offset: 0.5 }, { opacity: 0 }], { duration: dur, fill: 'forwards' }));
    }
    if (backShadeRef.current) {
      anims.push(backShadeRef.current.animate([{ opacity: 0.6 }, { opacity: 0.45, offset: 0.5 }, { opacity: 0 }], { duration: dur, fill: 'forwards' }));
    }
    animsRef.current = anims;
    let alive = true;
    Promise.all(anims.map((a) => a.finished)).then(
      () => {
        if (!alive) return;
        animsRef.current = [];
        setRawIdx(turn.to);
        setTurn(null);
      },
      () => {
        // cancelled
      },
    );
    return () => {
      alive = false;
      stopAnims();
    };
  }, [turn, stopAnims]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => {
      inView.current = es.some((e) => e.isIntersecting);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [total]);

  useEffect(() => {
    if (total <= 1 || readMotionTier() !== 'full') return;
    const id = setInterval(() => {
      if (document.hidden || !inView.current || hovered.current || focused.current || Date.now() < pausedUntil.current) return;
      if (document.querySelector('[role="dialog"]')) return;
      goTo(idx + 1, 1, false);
    }, AUTO_MS);
    return () => clearInterval(id);
  }, [total, idx, goTo]);

  useEffect(() => (ref.current ? observeStamps(ref.current) : undefined), [key, idx, turn, menu.avail, menu.items, menu.branch]);

  // Pre-warm only the next card's small thumbnail after first paint so the first page flip shows the dish immediately (skipped on Save-Data / 2g).
  const nextImg = total > 1 ? (shown[(idx + 1) % total]?.img?.t ?? null) : null;
  useEffect(() => {
    if (!nextImg) return;
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (c && (c.saveData === true || c.effectiveType === 'slow-2g' || c.effectiveType === '2g')) return;
    const t = setTimeout(() => {
      const img = new Image();
      img.decoding = 'async';
      img.src = nextImg;
      void img.decode?.().catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [nextImg]);

  if (!total) return null;

  const activeIdx = turn ? turn.to : idx;
  const visualIdx = turn ? (turn.dir > 0 ? turn.from : turn.to) : idx;
  const infoIdx = turn ? (turn.dir > 0 ? turn.to : turn.from) : idx;
  const visualCard = shown[visualIdx]!;
  const infoCard = shown[infoIdx]!;
  const fromCard = turn ? shown[turn.from]! : null;
  const toCard = turn ? shown[turn.to]! : null;

  const markFailed = (id: string) => setFailedIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (total <= 1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if ((e.target as HTMLElement).closest('button')) return;
    pausedUntil.current = Date.now() + PAUSE_AFTER_USER_MS;
    swipeRef.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, locked: null };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x0;
    const dy = e.clientY - s.y0;
    if (!s.locked && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      s.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const s = swipeRef.current;
    swipeRef.current = null;
    if (!s || s.id !== e.pointerId || s.locked !== 'x') return;
    const dx = e.clientX - s.x0;
    if (Math.abs(dx) < 34) return;
    const isRtl = document.documentElement.dir !== 'ltr';
    const dir: 1 | -1 = isRtl ? (dx > 0 ? 1 : -1) : dx < 0 ? 1 : -1;
    swallowClick.current = true;
    setTimeout(() => {
      swallowClick.current = false;
    }, 0);
    goTo(activeIdx + dir, dir, true);
  };

  const onStageKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const isRtl = document.documentElement.dir !== 'ltr';
    e.preventDefault();
    const dir: 1 | -1 = (e.key === 'ArrowLeft') === isRtl ? 1 : -1;
    goTo(activeIdx + dir, dir, true);
  };

  return (
    <section
      className="top"
      aria-labelledby="top-title"
      ref={ref}
      onMouseEnter={() => {
        hovered.current = true;
      }}
      onMouseLeave={() => {
        hovered.current = false;
      }}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
      }}
    >
      <div className="offers__head">
        <h2 className="offers__title" id="top-title">
          <RIcon id="d-fire" />
          {kit.d.badge.best}
        </h2>
        {total > 1 ? <span className="offers__hint">{itemsCount(total, menu.lang, kit.num)}</span> : null}
      </div>

      <div className="top-stage" onKeyDown={onStageKey}>
        {total > 1 ? (
          <button type="button" className="top-nav top-nav--prev" aria-label={kit.d.prevTop} onClick={() => goTo(activeIdx - 1, -1, true)}>
            <Icon id="i-chev" dir />
          </button>
        ) : null}

        <div
          className="top-cat-scene"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            swipeRef.current = null;
          }}
        >
          {/* Floating ground shadow on the surface beneath the angled 3D catalog */}
          <i className="top-cat__shadow" aria-hidden="true" />

          <div className={`top-cat__book${total > 1 ? ' top-cat__book--multi' : ''}`}>
            {/* True Z-depth stacked underlying catalog pages */}
            {total > 1 ? <i className="top-cat__stack top-cat__stack--2" aria-hidden="true" /> : null}
            {total > 1 ? <i className="top-cat__stack top-cat__stack--1" aria-hidden="true" /> : null}

            <article
              className="top-cat__spread"
              data-item={shown[activeIdx]!.id}
              ref={spreadRef}
              onClick={() => {
                if (swallowClick.current) {
                  swallowClick.current = false;
                  return;
                }
                act.open(shown[activeIdx]!.id);
              }}
            >
              <div className="top-cat__half top-cat__half--start">
                <VisualHalf kit={kit} card={visualCard} failed={!!failedIds[visualCard.id]} eager onError={() => markFailed(visualCard.id)} />
              </div>
              <div className="top-cat__half top-cat__half--end">
                <InfoHalf kit={kit} card={infoCard} index={infoIdx} total={total} interactive={!turn} />
              </div>
              <i className="top-cat__spine" aria-hidden="true" />
            </article>

            {/* Real two-sided turning page leaf rotating 180° across the center spine */}
            {turn && fromCard && toCard ? (
              <div
                className={`top-cat__leaf ${turn.dir > 0 ? 'top-cat__leaf--fwd' : 'top-cat__leaf--bwd'}`}
                key={turn.seq}
                ref={leafRef}
                aria-hidden="true"
              >
                <div className="top-cat__face top-cat__face--front">
                  {turn.dir > 0 ? (
                    <InfoHalf kit={kit} card={fromCard} index={turn.from} total={total} interactive={false} />
                  ) : (
                    <VisualHalf kit={kit} card={fromCard} failed={!!failedIds[fromCard.id]} eager onError={() => markFailed(fromCard.id)} />
                  )}
                  <i className="top-cat__face-shade" ref={frontShadeRef} />
                </div>
                <div className="top-cat__face top-cat__face--back">
                  {turn.dir > 0 ? (
                    <VisualHalf kit={kit} card={toCard} failed={!!failedIds[toCard.id]} eager onError={() => markFailed(toCard.id)} />
                  ) : (
                    <InfoHalf kit={kit} card={toCard} index={turn.to} total={total} interactive={false} />
                  )}
                  <i className="top-cat__face-shade" ref={backShadeRef} />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {total > 1 ? (
          <button type="button" className="top-nav top-nav--next" aria-label={kit.d.nextTop} onClick={() => goTo(activeIdx + 1, 1, true)}>
            <Icon id="i-chev" dir />
          </button>
        ) : null}
      </div>

      {total > 1 ? (
        <div className="top-bar">
          <div className="top-pager">
            <button type="button" className="top-bar__btn top-bar__btn--prev" aria-label={kit.d.prevTop} onClick={() => goTo(activeIdx - 1, -1, true)}>
              <Icon id="i-chev" dir />
            </button>
            <div className="top-dots" role="tablist" aria-label={kit.d.badge.best}>
              {shown.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  className={`top-dot${i === activeIdx ? ' is-active' : ''}`}
                  aria-selected={i === activeIdx}
                  aria-label={`${kit.text(c.name)} (${kit.num(i + 1)} / ${kit.num(total)})`}
                  onClick={() => goTo(i, i > activeIdx ? 1 : -1, true)}
                />
              ))}
            </div>
            <button type="button" className="top-bar__btn top-bar__btn--next" aria-label={kit.d.nextTop} onClick={() => goTo(activeIdx + 1, 1, true)}>
              <Icon id="i-chev" dir />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
