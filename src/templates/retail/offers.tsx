'use client';
/**
 * retail OfferLeaflet (design L904–956, JS L3272–3324): the folded yellow
 * leaflet that unfolds in 3D (bottom flap, then top flap), with a peek loop
 * while folded. Capacity (owner D7): a hero face + 2 + 2 deal cells;
 * 1 entry = the hero face alone (no folds); 2–3 entries = hero + the bottom
 * flap; 4–5 = the full tri-fold; more than 5 = the first 5 plus «كل العروض
 * (N)», a sheet whose list scrolls inside it; 0 offers = the «الأكثر طلبًا»
 * items take the leaflet's place with the same animation (owner D17), and
 * with neither there is no block at all.
 * - Hero: the offer ending soonest within 72 h (live countdown, I-9), else the
 *   first auto discount, else the first offer. The first SPEND_THRESHOLD card
 *   that is not the hero becomes the hero's threshold line (design thrLine),
 *   worded from its reward text (owner D8: no «التوصيل علينا»).
 * - Bursts by kind: percent / fixed discount, gift «٢+١», combo price (ink),
 *   threshold / gift / competition a sprite icon (the design's 🚚, I-6).
 * - Cover: the real date span of the offers (hidden when open-ended), not the
 *   design's «من السبت لحد الجمعة» (D8).
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { trackOffer } from '@/src/core/beacon';
import { isoCode } from '@/src/core/i18n';
import { activeOffers, comboPrice } from '@/src/core/pricing';
import type { Item, Offer } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { Sheet } from '@/src/ui/sheet';
import { leafletToggle, pauseOffscreen } from './anim';
import { Starburst, type BurstFace } from './art';
import { productsCount, rt } from './dict';
import { ProductCard, ProductMedia } from './items';
import { RIcon, catOfItem, shelfPrice, topItems, useActions, type Kit } from './kit';

const H72 = 72 * 3600 * 1000;

// ── offer faces ─────────────────────────────────────────────────────────────

/** A published name for an item id: the loaded item, else its «الأكثر طلبًا» card copy. */
function itemName(kit: Kit, id: string | null): string | null {
  if (!id) return null;
  const it = kit.menu.items[id];
  if (it) return kit.text(it.name);
  const card = kit.menu.index.top?.items.find((c) => c.id === id);
  return card ? kit.text(card.name) : null;
}

type Face = { id: string; burst: BurstFace; title: string; sub: string; combo: { was: number | null; price: number } | null; target: string | null; endsAt: number | null };

function faceOf(kit: Kit, o: Offer): Face {
  const { d, num, money } = kit;
  const pct = kit.menu.lang === 'ar' ? '٪' : '%';
  const title = kit.text(o.title);
  const own = kit.text(o.sub);
  const cashier = o.cashier || o.kind === 'DISCOUNT_MANUAL' ? d.cashier : null;
  const base = { id: o.id, title, combo: null, endsAt: o.window.to };
  if (o.discount) {
    const tgt = o.discount.all ? null : o.discount.item;
    const auto = o.discount.all ? d.onAll : itemName(kit, tgt) ? rt(d, 'onItem', { x: itemName(kit, tgt)! }) : '';
    const burst: BurstFace = o.discount.kind === 'PERCENT' ? { big: `${num(o.discount.value)}${pct}`, sub: d.off } : { big: num(o.discount.value), sub: d.saveWord };
    return { ...base, burst, sub: own || [auto, cashier].filter(Boolean).join(' · '), target: tgt };
  }
  if (o.gift) {
    const t = o.gift.trigger;
    const r = o.gift.reward;
    const a = itemName(kit, t.item);
    const b = itemName(kit, r.item) ?? r.external;
    const line = rt(d, 'giftLine', { a: a ? `${num(t.qty)} ${a}` : num(t.qty), b: b ? `${num(r.qty ?? 1)} ${b}` : num(r.qty ?? 1) });
    return { ...base, burst: { big: `${num(t.qty)}+${num(r.qty ?? 1)}` }, sub: own || line, target: t.item };
  }
  if (o.combo) {
    const c = comboPrice(kit.menu, o);
    return { ...base, burst: { big: num(o.combo.price), sub: kit.menu.lang === 'ar' ? (kit.menu.index.currency ?? 'ج.م') : (kit.menu.index.currency ?? 'EGP'), ink: true }, sub: own || rt(d, 'comboItems', { n: num(o.combo.items.length) }), combo: c, target: o.combo.items[0]?.item ?? null };
  }
  if (o.spend) {
    const x = o.spend.reward.external ?? itemName(kit, o.spend.reward.item) ?? d.thrGift;
    return { ...base, burst: { icon: 'r-gift' }, sub: own || rt(d, 'thrLine', { v: money(o.spend.min), x }), target: null };
  }
  const c = o.competition;
  const parts = [c?.prize ? rt(d, 'prize', { p: c.prize }) : null, c?.minSpend ? rt(d, 'minSpend', { v: money(c.minSpend) }) : null].filter(Boolean);
  return { ...base, burst: { icon: 'r-spark', sub: d.competition }, sub: own || parts.join(' · '), target: null };
}

/** Hero first (soonest end within 72 h, else the first auto discount, else the first offer); the first other threshold becomes its line. */
function arrange(offers: Offer[], now: number): { hero: Offer; thr: Offer | null; rest: Offer[] } | null {
  if (!offers.length) return null;
  const timed = offers.filter((o) => o.window.to !== null && o.window.to - now <= H72 && o.window.to > now).sort((a, b) => a.window.to! - b.window.to!);
  const hero = timed[0] ?? offers.find((o) => o.kind === 'DISCOUNT_AUTO') ?? offers[0];
  const others = offers.filter((o) => o !== hero);
  const thr = hero.spend ? null : (others.find((o) => o.spend) ?? null);
  return { hero, thr, rest: others.filter((o) => o !== thr) };
}

/** «باقي h:mm:ss» (design rtCountdown L3230), ticking once per second only while on screen (I-9). */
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
  const v = `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
  return (
    <span className="rt-lf-hero__count">
      <Icon id="i-clock" />
      <span ref={ref}>{rt(kit.d, 'endsIn', { t: kit.menu.lang === 'ar' ? v.replace(/\d/g, (x) => kit.num(+x)) : v })}</span>
    </span>
  );
}

function DealCell({ kit, face }: { kit: Kit; face: Face }) {
  const act = useActions();
  const body = (
    <>
      <Starburst face={face.burst} />
      <b className="rt-deal__title">{face.title}</b>
      {face.sub ? <span className="rt-deal__sub">{face.sub}</span> : null}
      {face.combo ? (
        <span className="rt-deal__combo">
          {face.combo.was !== null ? <s>{kit.money(face.combo.was)}</s> : null}
          <b>{kit.money(face.combo.price)}</b>
        </span>
      ) : null}
    </>
  );
  return face.target ? (
    <button type="button" className="rt-deal" onClick={(e) => (e.stopPropagation(), act.goItem(face.target!))}>
      {body}
    </button>
  ) : (
    <div className="rt-deal">{body}</div>
  );
}

// ── most-ordered faces (no offers: owner D17) ───────────────────────────────

function TopCell({ kit, item }: { kit: Kit; item: Item }) {
  const act = useActions();
  const p = shelfPrice(kit, item);
  return (
    <button type="button" className="rt-deal" onClick={(e) => (e.stopPropagation(), act.open(item.id))}>
      <span className="rt-lf-thumb">
        <ProductMedia kit={kit} item={item} />
      </span>
      <b className="rt-deal__title">{kit.text(item.name)}</b>
      {p ? (
        <span className="rt-deal__price">
          {p.from ? <small>{kit.d.from} </small> : null}
          {kit.money(p.now)}
        </span>
      ) : null}
    </button>
  );
}

// ── the leaflet ─────────────────────────────────────────────────────────────

type LeafletParts = {
  head: string;
  hero: ReactNode;
  onHero: (() => void) | null;
  deals: ReactNode[];
  cover: { burst: BurstFace; kicker: string; title: string; dates: string | null };
  all: { label: string; open: () => void } | null;
  track?: (open: boolean) => void;
};

function Leaflet({ kit, parts }: { kit: Kit; parts: LeafletParts }) {
  const lf = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLElement>(null);
  const busy = useRef(false);
  const [open, setOpen] = useState(false);
  const n = parts.deals.length;
  const folds: 0 | 1 | 2 = n === 0 ? 0 : n <= 2 ? 1 : 2;
  const top = folds === 2 ? parts.deals.slice(0, n - 2) : [];
  const bottom = folds === 2 ? parts.deals.slice(n - 2) : parts.deals;
  // classes are set once and then driven by leafletToggle (React never resets them mid-fold)
  const [cls] = useState(() => `rt-leaflet${folds === 0 ? ' rt-leaflet--single' : ' is-peek'}`);
  const track = parts.track;
  useEffect(() => pauseOffscreen(wrap.current), []);
  useEffect(() => {
    const el = wrap.current;
    if (!el || !track || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        track(false);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [track]);
  const toggle = async () => {
    const el = lf.current;
    if (!el || busy.current || folds === 0) return;
    busy.current = true;
    const next = !open;
    if (next) track?.(true);
    await leafletToggle(el, next, folds);
    setOpen(next);
    busy.current = false;
  };
  const key = (e: KeyboardEvent, run: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      run();
    }
  };
  return (
    <section className="rt-leaflet-wrap" aria-labelledby="rt-lf-h" ref={wrap}>
      <div className="rt-leaflet-head">
        <h2 id="rt-lf-h">{parts.head}</h2>
        {folds ? (
          <button type="button" className="rt-leaflet-toggle" onClick={() => void toggle()}>
            {open ? kit.d.leafletClose : kit.d.leafletOpen}
          </button>
        ) : null}
      </div>
      <div className={cls} ref={lf}>
        {top.length ? (
          <div className="rt-lf-panel rt-lf-top">
            <div className="rt-lf-face rt-lf-face--front">
              <div className="rt-deals">{top}</div>
            </div>
            <div className="rt-lf-face rt-lf-face--back rt-lf-print" aria-hidden="true" />
          </div>
        ) : null}
        <div className="rt-lf-panel rt-lf-center">
          <div
            className="rt-lf-face rt-lf-face--front rt-lf-hero"
            role={parts.onHero ? 'button' : undefined}
            tabIndex={parts.onHero ? 0 : undefined}
            onClick={parts.onHero ?? undefined}
            onKeyDown={parts.onHero ? (e) => key(e, parts.onHero!) : undefined}
          >
            {parts.hero}
          </div>
        </div>
        {folds ? (
          <div className="rt-lf-panel rt-lf-bottom">
            <div className="rt-lf-face rt-lf-face--front">
              <div className="rt-deals">{bottom}</div>
            </div>
            <div
              className="rt-lf-face rt-lf-face--back rt-lf-cover"
              role="button"
              tabIndex={open ? -1 : 0}
              aria-label={kit.d.leafletOpen}
              aria-hidden={open ? 'true' : undefined}
              onClick={() => void toggle()}
              onKeyDown={(e) => key(e, () => void toggle())}
            >
              <Starburst face={parts.cover.burst} />
              <span className="rt-lf-cover__kicker">{parts.cover.kicker}</span>
              <b className="rt-lf-cover__title">{parts.cover.title}</b>
              {parts.cover.dates ? <span className="rt-lf-cover__dates">{parts.cover.dates}</span> : null}
              <span className="rt-lf-cover__cta">
                <RIcon id="r-flip" />
                {kit.d.leafletOpen}
              </span>
            </div>
          </div>
        ) : null}
      </div>
      {parts.all ? (
        <div className="rt-leaflet-all">
          <button type="button" onClick={parts.all.open}>
            {parts.all.label}
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** Date span of the offers on the cover (owner D8): «من ١ ديسمبر لحد ٧ ديسمبر», hidden when any offer is open-ended. */
function datesOf(kit: Kit, offers: Offer[]): string | null {
  if (!offers.length || offers.some((o) => o.window.to === null)) return null;
  const to = Math.max(...offers.map((o) => o.window.to!));
  const froms = offers.map((o) => o.window.from);
  const from = froms.every((f) => f !== null) ? Math.min(...(froms as number[])) : null;
  const loc = kit.menu.lang === 'ar' ? 'ar-EG-u-nu-arab' : `${isoCode(kit.menu.index, kit.menu.lang)}-u-nu-latn`;
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', timeZone: kit.menu.index.place.tz });
  } catch {
    f = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long' });
  }
  const b = f.format(new Date(to - 1));
  return from !== null && from < Date.now() + 365 * 86400000 ? rt(kit.d, 'datesRange', { a: f.format(new Date(from)), b }) : rt(kit.d, 'datesTo', { b });
}

/** The leaflet block: offers, else «الأكثر طلبًا», else nothing (owner D7 + D17). */
export function OfferBlock({ kit }: { kit: Kit }) {
  const act = useActions();
  const [sheet, setSheet] = useState(false);
  // the offers in force when the block mounts (an offer that ends later leaves on the next render with a new menu)
  const [now] = useState(() => Date.now());
  const offers = activeOffers(kit.menu, now);
  const plan = arrange(offers, now);
  const tops = plan ? [] : topItems(kit.menu, now);
  const { d, num } = kit;
  let parts: LeafletParts | null = null;
  if (plan) {
    const heroFace = faceOf(kit, plan.hero);
    const shown = plan.rest.slice(0, 4);
    const go = heroFace.target ? () => act.goItem(heroFace.target!) : null;
    const thr = plan.thr?.spend ? plan.thr : null;
    parts = {
      head: d.offers,
      onHero: go,
      hero: (
        <>
          <Starburst face={heroFace.burst} />
          <div>
            {heroFace.sub ? <span className="rt-lf-hero__kicker">{heroFace.sub}</span> : null}
            <b className="rt-lf-hero__title">{heroFace.title}</b>
            {heroFace.endsAt !== null && heroFace.endsAt - now <= H72 && heroFace.endsAt > now ? <Countdown kit={kit} to={heroFace.endsAt} /> : null}
            {thr ? (
              <span className="rt-lf-hero__thr">
                <RIcon id="r-gift" />
                {rt(d, 'thrLine', { v: kit.money(thr.spend!.min), x: thr.spend!.reward.external ?? itemName(kit, thr.spend!.reward.item) ?? d.thrGift })}
              </span>
            ) : null}
          </div>
        </>
      ),
      deals: shown.map((o) => <DealCell key={o.id} kit={kit} face={faceOf(kit, o)} />),
      cover: { burst: { big: num(offers.length), sub: d.offersWord }, kicker: d.leafletKicker, title: d.leafletTitle, dates: datesOf(kit, offers) },
      // «كل العروض» only when the leaflet cannot show every offer (hero + its threshold line + 4 deals)
      all: offers.length > 1 + (thr ? 1 : 0) + shown.length ? { label: rt(d, 'allOffers', { n: num(offers.length) }), open: () => setSheet(true) } : null,
      track: (open) => (open ? [plan.hero, ...(plan.thr ? [plan.thr] : []), ...shown] : [plan.hero]).forEach((o) => trackOffer(o.id)),
    };
  } else if (tops.length) {
    const hero = tops[0];
    const shown = tops.slice(1, 5);
    const hp = shelfPrice(kit, hero);
    const cat = catOfItem(kit.menu, hero.id);
    const catName = cat ? kit.text(kit.menu.index.categories.find((c) => c.id === cat)?.name) : '';
    parts = {
      head: d.top,
      onHero: () => act.open(hero.id),
      hero: (
        <>
          <span className="rt-lf-thumb">
            <ProductMedia kit={kit} item={hero} />
          </span>
          <div>
            {catName ? <span className="rt-lf-hero__kicker">{catName}</span> : null}
            <b className="rt-lf-hero__title">{kit.text(hero.name)}</b>
            {hp ? (
              <span className="rt-deal__price">
                {hp.from ? <small>{kit.d.from} </small> : null}
                {kit.money(hp.now)}
              </span>
            ) : null}
          </div>
        </>
      ),
      deals: shown.map((it) => <TopCell key={it.id} kit={kit} item={it} />),
      cover: { burst: { big: num(tops.length), sub: d.productsWord }, kicker: d.topKicker, title: d.topTitle, dates: null },
      all: tops.length > 5 ? { label: rt(d, 'allTop', { n: num(tops.length) }), open: () => setSheet(true) } : null,
    };
  }
  if (!parts) return null;
  return (
    <>
      <Leaflet key={`${plan ? 'o' : 't'}:${Math.min(2, Math.ceil(parts.deals.length / 2))}`} kit={kit} parts={parts} />
      {parts.all ? (
        <Sheet open={sheet} onClose={() => setSheet(false)} label={parts.head} plain className="rt-sheet rt-sheet--modal" closeLabel={d.close}>
          <div className="sheet__scroll">
            <div className="rt-sheet__head">
              <h2 className="rt-sheet__title">{parts.head}</h2>
              <span className="rt-aisle__count">{plan ? rt(d, 'allOffers', { n: num(offers.length) }) : productsCount(tops.length, kit.menu.lang, num)}</span>
            </div>
            {plan ? (
              <div className="rt-alloffers" onClickCapture={(e) => (e.target as Element).closest('button, [role="button"]') && setSheet(false)}>
                {offers.map((o) => (
                  <DealCell key={o.id} kit={kit} face={faceOf(kit, o)} />
                ))}
              </div>
            ) : (
              <div className="rt-search__grid" onClickCapture={(e) => (e.target as Element).closest('button, [role="button"]') && setSheet(false)}>
                {tops.map((it) => (
                  <ProductCard key={it.id} kit={kit} item={it} anchor={false} slapped />
                ))}
              </div>
            )}
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
