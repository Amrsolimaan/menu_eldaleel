'use client';
/**
 * «الأكثر طلبًا» (index `top`, Appendix A; not in design.html, built in its
 * visual language): realistic open menu-page showcase above the category bar,
 * plus `topIds` = every id that carries the pill (strip items ∪ `top.by_cat`).
 * Displays one dish per view in a floating open menu page with soft ambient
 * light/shadow, stacked underlying pages, flush edge-to-edge 1:1 uncropped
 * photography (`object-fit: contain`), and a realistic 3D page-turn transition
 * where the outgoing page actually turns away to reveal the next dish underneath
 * (`full` tier; 2D crossfade in `lite`; instant swap in `none`).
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

function MenuPageContent({
  kit,
  card,
  index,
  total,
  failed,
  eager,
  interactive,
  onError,
  onOpen,
}: {
  kit: Kit;
  card: TopCard;
  index: number;
  total: number;
  failed: boolean;
  eager: boolean;
  interactive: boolean;
  onError: () => void;
  onOpen: (id: string) => void;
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
  const doodle = doodleOf(cat?.icon ?? null);
  const desc = kit.text(item.desc);
  const hasPhoto = !!item.img && !failed;
  const off = hasPhoto ? discountLabel(kit, item) : null;
  const pageLabel = total > 1 ? `${kit.num(index + 1)} / ${kit.num(total)}` : null;

  const onQuickAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!loaded || item.variants.length || item.extras.length || card.hasVariants) return act.open(card.id);
    const imgEl = (e.currentTarget.closest('.top-page')?.querySelector('.top-page__media img') as HTMLImageElement | null) ?? null;
    if (add({ itemId: item.id, extraIds: [] })) act.added(imgEl ?? e.currentTarget, imgEl ? (item.img?.t ?? null) : null);
  };

  return (
    <article
      className={`top-page__inner${hasPhoto ? '' : ' top-page__inner--art'}${view.orderable ? '' : ' is-unavailable'}`}
      data-item={card.id}
      onClick={interactive ? () => onOpen(card.id) : undefined}
    >
      {hasPhoto ? (
        <div className="top-page__media">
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
          {off ? <span className="plate__offer">{off}</span> : null}
          {!view.orderable && view.badge !== null ? (
            <span className="stamp" aria-hidden="true">
              {kit.d.stamp}
            </span>
          ) : null}
        </div>
      ) : (
        <div className="top-page__art" aria-hidden="true">
          <span className="top-page__medallion">
            <RIcon id={doodle ?? 'd-fire'} />
          </span>
          {catName ? <span className="top-page__art-cat">{catName}</span> : null}
          {!view.orderable && view.badge !== null ? <span className="stamp">{kit.d.stamp}</span> : null}
        </div>
      )}

      <div className="top-page__info">
        <div className="top-page__meta">
          <TopPill kit={kit} />
          {pageLabel ? <span className="top-page__num">{pageLabel}</span> : null}
        </div>
        <h3 className="top-page__name">
          {interactive ? (
            <button type="button" className="item-row__open">
              {kit.text(item.name)}
            </button>
          ) : (
            <span>{kit.text(item.name)}</span>
          )}
        </h3>
        {desc ? <p className="top-page__desc">{desc}</p> : catName ? <p className="top-page__cat">{catName}</p> : null}
        <div className="top-page__foot">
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
    </article>
  );
}

export function TopStrip({ kit }: { kit: Kit; catIndex: Map<string, number> }) {
  const { menu } = kit;
  const act = useActions();
  const cards = menu.index.top?.items ?? [];
  const ref = useRef<HTMLElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const turningRef = useRef<HTMLDivElement>(null);
  const turnShadeRef = useRef<HTMLElement>(null);
  const underShadeRef = useRef<HTMLElement>(null);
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
      seqRef.current += 1;
      setTurn({ from: base, to: next, dir, seq: seqRef.current });
    },
    [total, idx, turn, stopAnims],
  );

  // Run the realistic page-turn WAAPI animation whenever `turn` starts.
  useEffect(() => {
    if (!turn) return;
    const el = turningRef.current;
    if (!el) {
      setRawIdx(turn.to);
      setTurn(null);
      return;
    }
    const tier = readMotionTier();
    const isRtl = document.documentElement.dir !== 'ltr';
    const turnSign = isRtl ? 1 : -1;
    const cs = getComputedStyle(document.documentElement);
    const easePaper = cs.getPropertyValue('--ease-paper').trim() || 'cubic-bezier(.45, .05, .2, 1)';
    const easeOut = cs.getPropertyValue('--ease-out-soft').trim() || 'cubic-bezier(.22, 1, .36, 1)';
    const anims: Animation[] = [];

    if (tier === 'lite') {
      const dur = Math.min(260, tokenMs('--dur-base', 260));
      const shift = (isRtl ? 1 : -1) * turn.dir * 28;
      if (turn.dir > 0) {
        anims.push(el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${shift}px)` }], { duration: dur, easing: easeOut, fill: 'forwards' }));
      } else {
        anims.push(el.animate([{ opacity: 0, transform: `translateX(${shift}px)` }, { opacity: 1, transform: 'none' }], { duration: dur, easing: easeOut, fill: 'forwards' }));
      }
    } else {
      const dur = Math.round(tokenMs('--dur-page', 820) * 0.72);
      const openAngle = 104 * turnSign;
      const tShade = turnShadeRef.current;
      const uShade = underShadeRef.current;
      if (turn.dir > 0) {
        // Forward: real current page lifts off the stack and turns cleanly around the spine, uncovering the next dish underneath
        anims.push(
          el.animate(
            [
              { transform: 'rotateY(0deg)', opacity: 1 },
              { transform: `rotateY(${openAngle * 0.52}deg)`, opacity: 1, offset: 0.48 },
              { transform: `rotateY(${openAngle * 0.88}deg)`, opacity: 0.25, offset: 0.86 },
              { transform: `rotateY(${openAngle}deg)`, opacity: 0 },
            ],
            { duration: dur, easing: easePaper, fill: 'forwards' },
          ),
        );
        if (tShade) anims.push(tShade.animate([{ opacity: 0 }, { opacity: 0.55, offset: 0.55 }, { opacity: 0.75 }], { duration: dur, easing: easePaper, fill: 'forwards' }));
        if (uShade) anims.push(uShade.animate([{ opacity: 0.45 }, { opacity: 0.16, offset: 0.55 }, { opacity: 0 }], { duration: dur, easing: easeOut, fill: 'forwards' }));
      } else {
        // Backward: previous dish page turns smoothly back onto the stack from the spine
        anims.push(
          el.animate(
            [
              { transform: `rotateY(${openAngle}deg)`, opacity: 0 },
              { transform: `rotateY(${openAngle * 0.82}deg)`, opacity: 0.85, offset: 0.18 },
              { transform: `rotateY(${openAngle * 0.35}deg)`, opacity: 1, offset: 0.55 },
              { transform: 'rotateY(0deg)', opacity: 1 },
            ],
            { duration: dur, easing: easePaper, fill: 'forwards' },
          ),
        );
        if (tShade) anims.push(tShade.animate([{ opacity: 0.7 }, { opacity: 0.35, offset: 0.45 }, { opacity: 0 }], { duration: dur, easing: easePaper, fill: 'forwards' }));
        if (uShade) anims.push(uShade.animate([{ opacity: 0 }, { opacity: 0.35, offset: 0.6 }, { opacity: 0.45 }], { duration: dur, easing: easeOut, fill: 'forwards' }));
      }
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

  // Track visibility so dynamic auto-turn pauses when off-screen or hidden.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => {
      inView.current = es.some((e) => e.isIntersecting);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [total]);

  // Dynamic gentle page-turn in `full` motion tier (pauses on hover, focus, sheet open, hidden tab, or after user interaction).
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

  if (!total) return null;

  const activeIdx = turn ? turn.to : idx;
  const underIdx = turn ? (turn.dir > 0 ? turn.to : turn.from) : idx;
  const topIdx = turn ? (turn.dir > 0 ? turn.from : turn.to) : null;
  const underCard = shown[underIdx]!;
  const topCard = topIdx !== null ? shown[topIdx]! : null;

  const openItem = (id: string) => {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    act.open(id);
  };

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
          className={`top-deck${total > 1 ? ' top-deck--multi' : ''}`}
          ref={deckRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            swipeRef.current = null;
          }}
        >
          {/* Underlying soft stacked menu sheets for realistic open-menu depth */}
          {total > 1 ? <i className="top-deck__sheet top-deck__sheet--back" aria-hidden="true" /> : null}
          {total > 1 ? <i className="top-deck__sheet top-deck__sheet--mid" aria-hidden="true" /> : null}

          <div className="top-page top-page--base">
            <MenuPageContent
              kit={kit}
              card={underCard}
              index={underIdx}
              total={total}
              failed={!!failedIds[underCard.id]}
              eager
              interactive={!turn}
              onError={() => setFailedIds((prev) => ({ ...prev, [underCard.id]: true }))}
              onOpen={openItem}
            />
            {turn ? <i className="top-page__shade" ref={underShadeRef} aria-hidden="true" /> : null}
          </div>

          {turn && topCard !== null && topIdx !== null ? (
            <div className="top-page top-page--turning" key={turn.seq} ref={turningRef} aria-hidden="true">
              <MenuPageContent
                kit={kit}
                card={topCard}
                index={topIdx}
                total={total}
                failed={!!failedIds[topCard.id]}
                eager
                interactive={false}
                onError={() => setFailedIds((prev) => ({ ...prev, [topCard.id]: true }))}
                onOpen={openItem}
              />
              <i className="top-page__shade" ref={turnShadeRef} aria-hidden="true" />
            </div>
          ) : null}
        </div>

        {total > 1 ? (
          <button type="button" className="top-nav top-nav--next" aria-label={kit.d.nextTop} onClick={() => goTo(activeIdx + 1, 1, true)}>
            <Icon id="i-chev" dir />
          </button>
        ) : null}
      </div>

      {total > 1 ? (
        <div className="top-bar">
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
      ) : null}
    </section>
  );
}
