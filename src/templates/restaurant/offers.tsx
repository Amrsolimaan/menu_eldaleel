'use client';
/**
 * OfferStrip + OfferTicket (design L306–352, L2487–2520; plan §7.4 mapping).
 *   DISCOUNT PERCENT → percent, FIXED → fixed, either ending within 72 h →
 *   timed (+ countdown); COMBO → combo; GIFT → bxgy; SPEND_THRESHOLD →
 *   threshold; COMPETITION → threshold anatomy (D-4).
 * Terms are generated (G-7), and so is the front sub-line unless the owner
 * wrote one (X6 `sub`): both come from the structured card (target, window, cashier, combo lines, gift, minimum).
 * ticketFlip is 3D in the full tier, a 2D crossfade in lite, instant in none
 * (CSS). The countdown ticks once a second only while its ticket is visible
 * (I-9).
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { trackOffer } from '@/src/core/beacon';
import { isoCode } from '@/src/core/i18n';
import { activeOffers, comboPrice } from '@/src/core/pricing';
import { loadItem } from '@/src/core/snapshot/load';
import type { Offer, OfferRef } from '@/src/core/types';
import { rt } from './dict';
import { RIcon, ScrollStrip, type Kit } from './kit';

const SOON_MS = 72 * 3600_000;
type TicketType = 'percent' | 'fixed' | 'combo' | 'bxgy' | 'threshold' | 'timed';

function typeOf(o: Offer, now: number): TicketType {
  if (o.discount) {
    if (o.window.to !== null && o.window.to - now <= SOON_MS) return 'timed';
    return o.discount.kind === 'PERCENT' ? 'percent' : 'fixed';
  }
  if (o.combo) return 'combo';
  if (o.gift) return 'bxgy';
  return 'threshold';
}

function refName(kit: Kit, r: OfferRef): string | null {
  const it = r.item ? kit.menu.items[r.item] : undefined;
  if (!it) return null;
  const v = r.variant ? it.variants.find((x) => x.id === r.variant) : undefined;
  return kit.text(it.name) + (v ? ` (${kit.text(v.name)})` : '');
}

function dateText(kit: Kit, t: number): string {
  const loc = kit.menu.lang === 'ar' ? 'ar-EG-u-nu-arab' : isoCode(kit.menu.index, kit.menu.lang);
  try {
    return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', timeZone: kit.menu.index.place.tz }).format(new Date(t));
  } catch {
    return new Date(t).toISOString().slice(0, 10);
  }
}

/** Generated sub-line and terms of a card (G-7). */
function lines(kit: Kit, o: Offer): { sub: string; terms: string[] } {
  const { d, core, num, money } = kit;
  const sub: string[] = [];
  const terms: string[] = [];
  if (o.discount) {
    const target = o.discount.all ? d.onAll : refName(kit, o.discount);
    if (target) sub.push(o.discount.all ? target : rt(d, 'onItem', { name: target }));
    terms.push(o.cashier || o.kind === 'DISCOUNT_MANUAL' ? core.cashier : d.autoApplied);
  } else if (o.combo) {
    const names = o.combo.items.map((l) => {
      const n = refName(kit, l);
      return n ? rt(d, 'units', { n: num(l.qty), name: n }) : null;
    });
    if (names.every(Boolean)) sub.push(names.join(' + '));
  } else if (o.gift) {
    const t = o.gift.trigger;
    const r = o.gift.reward;
    const a = t.any ? num(t.qty) : (refName(kit, t) ? rt(d, 'units', { n: num(t.qty), name: refName(kit, t)! }) : num(t.qty));
    const rewardName = r.external ?? refName(kit, r);
    const b = rewardName ? rt(d, 'units', { n: num(r.qty ?? 1), name: rewardName }) : num(r.qty ?? 1);
    sub.push(rt(d, 'giftLine', { a, b }));
  } else if (o.spend) {
    sub.push(rt(d, 'spendOver', { v: money(o.spend.min) }));
    const gift = o.spend.reward.external ?? refName(kit, o.spend.reward);
    if (gift) sub.push(rt(d, 'reward', { r: gift }));
  } else if (o.competition) {
    if (o.competition.prize) sub.push(rt(d, 'prize', { p: o.competition.prize }));
    if (o.competition.minSpend !== null) terms.push(rt(d, 'minSpend', { v: money(o.competition.minSpend) }));
  }
  if (o.cashier && !o.discount) terms.push(core.cashier);
  if (o.window.to !== null) terms.push(rt(d, 'until', { d: dateText(kit, o.window.to - 1) }));
  return { sub: sub.join(' · '), terms };
}

function Countdown({ kit, to }: { kit: Kit; to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const el = ref.current;
    let timer: ReturnType<typeof setInterval> | null = null;
    const run = (on: boolean) => {
      if (on && !timer) timer = setInterval(() => setNow(Date.now()), 1000);
      if (!on && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    if (!el || typeof IntersectionObserver === 'undefined') {
      run(true);
      return () => run(false);
    }
    const io = new IntersectionObserver((es) => run(es.some((e) => e.isIntersecting)));
    io.observe(el);
    return () => {
      io.disconnect();
      run(false);
    };
  }, []);
  const s = Math.max(0, Math.floor((to - now) / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  const v = `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
  return (
    <span className="ticket__countdown" ref={ref}>
      {rt(kit.d, 'endsIn', { t: kit.menu.lang === 'ar' ? v.replace(/\d/g, (x) => kit.num(+x)) : v })}
    </span>
  );
}

function OfferTicket({ kit, offer, now }: { kit: Kit; offer: Offer; now: number }) {
  const [flipped, setFlipped] = useState(false);
  const type = typeOf(offer, now);
  const { num, money, d } = kit;
  const pct = kit.menu.lang === 'ar' ? '٪' : '%';
  const combo = offer.combo ? comboPrice(kit.menu, offer, now) : null;
  const { sub, terms } = lines(kit, offer);
  // X6: the owner's own sub-line (sub.l2 → sub.ar fallback) replaces the generated one on the front; the back keeps the generated details.
  const ownSub = kit.text(offer.sub);
  const value =
    offer.discount ? (
      <span className="ticket__value">
        {num(offer.discount.value)}
        {offer.discount.kind === 'PERCENT' ? <small>{pct}</small> : null}
      </span>
    ) : offer.combo ? (
      <span className="ticket__value">{num(offer.combo.price)}</span>
    ) : offer.gift ? (
      <span className="ticket__value">{`${num(offer.gift.trigger.qty)}+${num(offer.gift.reward.qty ?? 1)}`}</span>
    ) : (
      <span className="ticket__value ticket__value--icon">
        <RIcon id="i-gift" />
      </span>
    );
  const soon = offer.window.to !== null && offer.window.to - now <= SOON_MS;
  const meta =
    combo && combo.was !== null ? (
      <span className="ticket__meta">
        <s>{money(combo.was)}</s> {money(combo.price)}
      </span>
    ) : soon ? (
      <span className="ticket__meta">
        <RIcon id="i-clock" />
        <Countdown kit={kit} to={offer.window.to!} />
      </span>
    ) : null;
  const kindLabel = offer.competition ? d.kind.competition : d.kind[type];
  const toggle = () => {
    setFlipped((f) => !f);
    if (!flipped) trackOffer(offer.id);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  };
  const backItems = terms.length ? terms : sub ? [sub] : [d.autoApplied];
  const back = offer.combo ? (
    <>
      <b>{d.offerItems}</b>
      <ul>
        {offer.combo.items.map((l, i) => {
          const n = refName(kit, l);
          return n ? <li key={i}>{`${num(l.qty)}× ${n}`}</li> : null;
        })}
      </ul>
      {terms.length ? <span>{terms.join(' · ')}</span> : null}
    </>
  ) : (
    <>
      <b>{d.terms}</b>
      <ul>
        {backItems.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  );
  return (
    <div className={`ticket ticket--${type}${flipped ? ' is-flipped' : ''}`}>
      <div className="ticket__inner" role="button" tabIndex={0} aria-pressed={flipped} aria-label={kit.text(offer.title)} onClick={toggle} onKeyDown={onKey}>
        <div className="ticket__face ticket__front" aria-hidden={flipped}>
          <div className="ticket__stub">
            {value}
            <span className="ticket__kind">{kindLabel}</span>
          </div>
          <div className="ticket__main">
            <b className="ticket__title">{kit.text(offer.title)}</b>
            {ownSub || sub ? <span className="ticket__sub">{ownSub || sub}</span> : null}
            {meta}
            <span className="ticket__flip">
              <RIcon id="i-flip" />
            </span>
          </div>
        </div>
        <div className="ticket__face ticket__back" aria-hidden={!flipped}>
          {back}
          <span className="ticket__back-hint">{d.flipBack}</span>
        </div>
      </div>
    </div>
  );
}

export function OfferStrip({ kit }: { kit: Kit }) {
  const [now] = useState(() => Date.now());
  const offers = activeOffers(kit.menu, now);
  const hasItemShard = !!kit.menu.index.itemShard;
  const refs = offers.flatMap((o) => [...(o.combo?.items ?? []), ...(o.gift ? [o.gift.trigger, o.gift.reward] : []), ...(o.discount ? [o.discount] : []), ...(o.spend ? [o.spend.reward] : [])]);
  const wanted = refs.map((r) => r.item).filter((x): x is string => !!x && !kit.menu.items[x]);
  const key = [...new Set(wanted)].sort().join(',');
  // names on the tickets: one shard per item through item_shard (never a full-menu scan)
  useEffect(() => {
    if (hasItemShard && key) key.split(',').forEach((id) => void loadItem(id));
  }, [key, hasItemShard]);
  if (!offers.length) return null;
  return (
    <section className="offers" aria-labelledby="offers-title">
      <div className="offers__head">
        <h2 className="offers__title" id="offers-title">
          <RIcon id="d-spark" />
          {kit.d.offersTitle}
        </h2>
        <span className="offers__hint">{kit.d.offersHint}</span>
      </div>
      <ScrollStrip className="offers__wrap" scrollerClassName="offers__track" prevLabel={kit.d.prevOffers} nextLabel={kit.d.nextOffers} watchKey={`${kit.menu.lang}:${offers.length}`}>
        {offers.map((o) => (
          <OfferTicket key={o.id} kit={kit} offer={o} now={now} />
        ))}
      </ScrollStrip>
    </section>
  );
}
