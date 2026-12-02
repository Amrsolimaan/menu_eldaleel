'use client';
/**
 * boutique NeonOffers (design.html L1402–1426, JS L4219–4242):
 * - Dark wall with warm glow, 46px El Messiri neon sign (`neonFlicker`
 *   started once by IntersectionObserver when in view, D4/C-5), brass rod,
 *   hanging kraft/sale/sage/ink offer tags with fixed brass-ringed eyelet
 *   (C-1/D5), 3D `tagFlip` (2D crossfade in lite, instant in none) +
 *   `hangerSpring` 6°/s kick, NO nested interactive controls (C-12/D25).
 * - D15 CANCELLED: never hide offer cards by target; render all valid active
 *   offers from `activeOffers(menu)` (pitfall 6).
 * - Capacity (D14): up to 8 tags on rail; > 8 = first 8 + kraft «كل العروض (N)»
 *   tag opening a sheet with all offers; 1–2 offers = centred without scroll;
 *   0 offers = «الأكثر طلبًا» top items as tags; neither = hidden with no gap.
 */
import { useEffect, useRef, useState } from 'react';
import { trackOffer } from '@/src/core/beacon';
import { readMotionTier } from '@/src/core/motion';
import { activeOffers, comboPrice } from '@/src/core/pricing';
import type { Item, Offer } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { Sheet } from '@/src/ui/sheet';
import { bindRailSpring, kickHanger, replayClass } from './anim';
import { bt } from './dict';
import { swingPrice, topItems, useActions, useStripArrows, type Kit } from './kit';

const H72 = 72 * 3600 * 1000;

function itemName(kit: Kit, id: string | null): string | null {
  if (!id) return null;
  const it = kit.menu.items[id];
  if (it) return kit.text(it.name);
  const card = kit.menu.index.top?.items.find((c) => c.id === id);
  return card ? kit.text(card.name) : null;
}

type TagModel = {
  id: string;
  tone: 'sale' | 'sage' | 'ink' | 'kraft';
  word: string;
  big: string;
  unit?: string;
  title: string;
  back: string;
  was?: string;
  endsAt: number | null;
  targetItem: string | null;
  targetVariant: string | null;
};

function modelOf(kit: Kit, o: Offer, now: number): TagModel {
  const { menu, d, num, money } = kit;
  const pct = menu.lang === 'ar' ? '٪' : '%';
  const cur = menu.index.currency ?? (menu.lang === 'ar' ? 'ج.م' : 'EGP');
  const title = kit.text(o.title);
  const own = kit.text(o.sub);
  const cashier = o.cashier || o.kind === 'DISCOUNT_MANUAL' ? d.cashier : null;
  const timed = o.window.to !== null && o.window.to > now && o.window.to - now <= H72;
  const endsAt = timed ? o.window.to : null;

  if (o.discount) {
    const tgt = o.discount.all ? null : o.discount.item;
    const tgtVar = o.discount.all ? null : o.discount.variant;
    const auto = o.discount.all ? d.onAll : itemName(kit, tgt) ? bt(d, 'onItem', { x: itemName(kit, tgt)! }) : title;
    const isPct = o.discount.kind === 'PERCENT';
    return {
      id: o.id,
      tone: timed ? 'ink' : isPct ? 'sale' : 'kraft',
      word: d.offerWord,
      big: isPct ? num(o.discount.value) : `-${num(o.discount.value)}`,
      unit: isPct ? pct : cur,
      title,
      back: own || [auto, cashier].filter(Boolean).join(' · '),
      endsAt,
      targetItem: tgt,
      targetVariant: tgtVar,
    };
  }
  if (o.gift) {
    const t = o.gift.trigger;
    const r = o.gift.reward;
    const a = itemName(kit, t.item);
    const b = itemName(kit, r.item) ?? r.external;
    const line = bt(d, 'giftLine', { a: a ? `${num(t.qty)} ${a}` : num(t.qty), b: b ? `${num(r.qty ?? 1)} ${b}` : num(r.qty ?? 1) });
    return {
      id: o.id,
      tone: 'sage',
      word: d.giftWord,
      big: `${num(t.qty)}+${num(r.qty ?? 1)}`,
      title,
      back: own || line,
      endsAt,
      targetItem: t.item,
      targetVariant: t.variant,
    };
  }
  if (o.combo) {
    const c = comboPrice(menu, o, now);
    const names = o.combo.items.map((x) => itemName(kit, x.item)).filter(Boolean).join(' + ');
    return {
      id: o.id,
      tone: 'kraft',
      word: d.comboWord,
      big: num(o.combo.price),
      unit: cur,
      title,
      back: own || names || bt(d, 'comboItems', { n: num(o.combo.items.length) }),
      was: c?.was != null ? money(c.was) : undefined,
      endsAt,
      targetItem: o.combo.items[0]?.item ?? null,
      targetVariant: o.combo.items[0]?.variant ?? null,
    };
  }
  if (o.spend) {
    const reward = o.spend.reward.external ?? itemName(kit, o.spend.reward.item) ?? d.thrGift;
    return {
      id: o.id,
      tone: 'sage',
      word: d.spendWord,
      big: num(o.spend.min),
      unit: cur,
      title,
      back: own || bt(d, 'thrLine', { v: money(o.spend.min), x: reward }),
      endsAt,
      targetItem: null,
      targetVariant: null,
    };
  }
  const comp = o.competition;
  const parts = [comp?.prize ? bt(d, 'prize', { p: comp.prize }) : null, comp?.minSpend ? bt(d, 'minSpend', { v: money(comp.minSpend) }) : null].filter(Boolean);
  return {
    id: o.id,
    tone: 'ink',
    word: d.compWord,
    big: comp?.minSpend ? num(comp.minSpend) : '★',
    unit: comp?.minSpend ? cur : undefined,
    title,
    back: own || parts.join(' · ') || title,
    endsAt,
    targetItem: null,
    targetVariant: null,
  };
}

/** Live countdown ticking 1s only while visible (I-9). */
function Countdown({ kit, to }: { kit: Kit; to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const el = ref.current;
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => (timer ??= setInterval(() => setNow(Date.now()), 1000));
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    if (!el || typeof IntersectionObserver === 'undefined') {
      start();
      return stop;
    }
    const io = new IntersectionObserver((es) => (es.some((e) => e.isIntersecting) ? start() : stop()));
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, []);
  const s = Math.max(0, Math.floor((to - now) / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  const v = `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
  return (
    <span className="lx-otag__meta" ref={ref}>
      {bt(kit.d, 'endsIn', { t: kit.menu.lang === 'ar' ? v.replace(/\d/g, (x) => kit.num(+x)) : v })}
    </span>
  );
}

/** Single flippable offer tag (zero nested buttons, C-12/D25). */
function OfferTag({ kit, tag, onGo }: { kit: Kit; tag: TagModel; onGo: (t: TagModel) => void }) {
  const [flipped, setFlipped] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const toggle = () => {
    setFlipped((f) => {
      if (!f) trackOffer(tag.id);
      return !f;
    });
    kickHanger(wrapRef.current, 6);
  };
  return (
    <div
      className={`lx-otag lx-otag--${tag.tone}${flipped ? ' is-flipped' : ''}`}
      ref={wrapRef}
      data-component="OfferTag"
      data-anim="tagFlip hangerSpring"
    >
      <div className="lx-otag__inner">
        <button
          type="button"
          className="lx-otag__face lx-otag__face--front"
          aria-pressed={flipped}
          aria-label={`${tag.word}: ${tag.title}`}
          onClick={toggle}
        >
          <span className="lx-otag__word">{tag.word}</span>
          <span className="lx-otag__value">
            {tag.big}
            {tag.unit ? <small>{tag.unit}</small> : null}
          </span>
          <span className="lx-otag__title">{tag.title}</span>
          {tag.endsAt ? <Countdown kit={kit} to={tag.endsAt} /> : null}
          {tag.was ? <s className="lx-otag__meta">{tag.was}</s> : null}
        </button>
        <div className="lx-otag__face lx-otag__face--back" aria-hidden={!flipped}>
          <button
            type="button"
            className="lx-otag__flipback"
            tabIndex={flipped ? 0 : -1}
            aria-label={kit.d.back}
            onClick={toggle}
          >
            <b>{tag.word}</b>
            <span>{tag.back}</span>
          </button>
          <button
            type="button"
            className="lx-otag__go"
            tabIndex={flipped ? 0 : -1}
            onClick={() => onGo(tag)}
          >
            {kit.d.seeItems}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Fallback tag when there are 0 active offers («الأكثر طلبًا», D14). */
function TopTag({ kit, item }: { kit: Kit; item: Item }) {
  const act = useActions();
  const p = swingPrice(kit, item);
  const cur = kit.menu.index.currency ?? (kit.menu.lang === 'ar' ? 'ج.م' : 'EGP');
  return (
    <div className="lx-otag lx-otag--kraft" data-component="TopTag">
      <div className="lx-otag__inner">
        <button
          type="button"
          className="lx-otag__face lx-otag__face--front"
          onClick={() => act.open(item.id)}
        >
          <span className="lx-otag__word">{kit.d.top}</span>
          {p ? (
            <span className="lx-otag__value">
              {kit.num(p.now)}
              <small>{cur}</small>
            </span>
          ) : null}
          <span className="lx-otag__title">{kit.text(item.name)}</span>
          {p?.from ? <span className="lx-otag__meta">{kit.d.from}</span> : null}
        </button>
      </div>
    </div>
  );
}

export function NeonOffers({
  kit,
  firstCatId,
  ready = true,
  replayKey = 0,
}: {
  kit: Kit;
  firstCatId: string | null;
  ready?: boolean;
  replayKey?: number;
}) {
  const act = useActions();
  const [now] = useState(() => Date.now());
  const [allOpen, setAllOpen] = useState(false);
  const signRef = useRef<HTMLHeadingElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

  const offers = activeOffers(kit.menu, now);
  const tops = offers.length ? [] : topItems(kit.menu, now);
  const tags = offers.map((o) => modelOf(kit, o, now));
  const shown = tags.slice(0, 8);
  const hasMore = tags.length > 8;
  const count = offers.length ? shown.length + (hasMore ? 1 : 0) : Math.min(8, tops.length);

  // M10 neonFlicker: trigger once when the sign enters view after intro opens / language flips (D4 / C-5)
  useEffect(() => {
    const el = signRef.current;
    if (!el || !ready || readMotionTier() !== 'full') {
      el?.classList.remove('is-lit');
      return;
    }
    el.classList.remove('is-lit');
    if (typeof IntersectionObserver === 'undefined') {
      replayClass(el, 'is-lit');
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          replayClass(el, 'is-lit');
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [kit.menu.lang, count, ready, replayKey]);

  useEffect(() => bindRailSpring(railRef.current), [count]);
  const arrows = useStripArrows(railRef, `${count}:${kit.menu.lang}`);

  if (!offers.length && !tops.length) return null;

  const go = (t: TagModel) => {
    setAllOpen(false);
    if (t.targetItem) act.open(t.targetItem, t.targetVariant);
    else if (firstCatId) act.goCat(firstCatId);
  };

  return (
    <>
      <section className="lx-offers" data-component="NeonOffers" aria-labelledby="lx-neon">
        <h2
          className="lx-neon"
          id="lx-neon"
          ref={signRef}
          data-anim="neonFlicker"
        >
          {offers.length ? kit.d.offers : kit.d.top}
        </h2>
        <span className="lx-neon__sub">{offers.length ? kit.d.offersSub : kit.d.topSub}</span>
        <div className="lx-offers__rail">
          <button
            type="button"
            className="lx-strip-arrow lx-strip-arrow--start lx-strip-arrow--offers"
            aria-label={kit.d.back}
            disabled={!arrows.start}
            onClick={() => arrows.step(-1)}
          >
            <Icon id="i-chev" dir />
          </button>
          <div
            className={`lx-offers__sc${count <= 2 ? ' lx-offers__sc--center' : ''}`}
            id="lx-otags"
            ref={railRef}
          >
            {offers.length ? (
              <>
                {shown.map((tag) => (
                  <OfferTag key={tag.id} kit={kit} tag={tag} onGo={go} />
                ))}
                {hasMore ? (
                  <div className="lx-otag lx-otag--kraft" data-component="AllOffersTag">
                    <div className="lx-otag__inner">
                      <button
                        type="button"
                        className="lx-otag__face lx-otag__face--front"
                        onClick={() => setAllOpen(true)}
                      >
                        <span className="lx-otag__word">{kit.d.offers}</span>
                        <span className="lx-otag__value">{kit.num(tags.length)}</span>
                        <span className="lx-otag__title">{kit.d.allOffers}</span>
                        <span className="lx-otag__meta">{kit.d.allOffersSub}</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              tops.slice(0, 8).map((it) => <TopTag key={it.id} kit={kit} item={it} />)
            )}
          </div>
          <button
            type="button"
            className="lx-strip-arrow lx-strip-arrow--end lx-strip-arrow--offers"
            aria-label={kit.d.offers}
            disabled={!arrows.end}
            onClick={() => arrows.step(1)}
          >
            <Icon id="i-chev" dir />
          </button>
        </div>
      </section>
      {hasMore ? (
        <Sheet
          open={allOpen}
          onClose={() => setAllOpen(false)}
          label={kit.d.allOffers}
          plain
          className="lx-sheet lx-sheet--modal"
          closeLabel={kit.d.close}
        >
          <div className="lx-sheet__head">
            <h2>
              {kit.d.allOffers} ({kit.num(tags.length)})
            </h2>
          </div>
          <div className="sheet__scroll lx-sheet__scroll">
            <div className="lx-alloffers">
              {tags.map((tag) => (
                <OfferTag key={tag.id} kit={kit} tag={tag} onGo={go} />
              ))}
            </div>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
