'use client';
/**
 * The offers strip (design OfferPrism L1839–1861, L4953–4978, L5294–5328;
 * owner D4):
 *   1 face = a flat card; 2 = a two-face flip card; 3–8 = the 3D prism
 *   (drag, arrows, keys, auto-rotate every 4.2 s while visible); more than 8,
 *   or the lite / none tier = a 2D snap carousel of the same faces.
 * Faces are the active offers. With no offer, the «الأكثر طلبًا» items of the
 * index `top` (Appendix A, server popularity or the owner's list) take the
 * same strip and rules (at most 8; items with a photo use the 1:1 photo-over-
 * text layout, while items without a photo use the original design.html mosaic
 * card — chosen synchronously from index.json `img` with zero extra network
 * cost; cards rotate across brand tones t1/t3/t5; a tap opens the item).
 * No offer and no top data = no strip, no space.
 * Offer mapping (plan §7.4): DISCOUNT percent / fixed (timed when it ends
 * within 72 h, countdown I-9), COMBO, GIFT (bxgy), SPEND_THRESHOLD; the
 * COMPETITION face and cashier-only discounts get the dark tone, the
 * competition its «مسابقة» kick, the cashier ones the cashier note.
 * Category-wide and daily timed offers do not exist in the POS (G-8, G-9).
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { trackOffer } from '@/src/core/beacon';
import { add } from '@/src/core/cart';
import { currencyLabel } from '@/src/core/i18n';
import { activeOffers, comboPrice, displayPrice } from '@/src/core/pricing';
import { loadItem } from '@/src/core/snapshot/load';
import type { Img, Offer } from '@/src/core/types';
import { useMotionTier } from '@/src/core/motion';
import { Icon } from '@/src/ui/icon';
import { Mosaic } from './art';
import { offersCount, itemsCount, ut } from './dict';
import { Media, Strip, asItem, topCards, useActions, type Actions, type Kit } from './kit';

const SOON = 72 * 3600_000;
const MAX_TOP = 8;
const MAX_PRISM = 8;
/** Fewest faces on the drum: design.html's prism is a 7-sided one, so the neighbours stay in view. */
const MIN_SLOTS = 6;
/** Slots on the drum: the faces repeated until there are at least MIN_SLOTS (3 faces = 6 slots, 5 = 10). */
const slotsOf = (n: number) => n * Math.ceil(MIN_SLOTS / n);

/** A number with the currency set smaller (design face `big`). */
const money2 = (kit: Kit, v: number) => (
  <>
    {kit.num(v)}
    <small> {currencyLabel(kit.menu.index, kit.menu.lang)}</small>
  </>
);

type Face = { id: string; tone: string; kick: string; big: ReactNode; title: string; meta: ReactNode; art: ReactNode; img?: Img | null; go: { label: string; run: (el: Element) => void } | null; open?: () => void };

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
  const v = `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
  return <span ref={ref}>{ut(kit.d, 'endsIn', { t: kit.menu.lang === 'ar' ? v.replace(/\d/g, (x) => kit.num(+x)) : v })}</span>;
}

function offerFace(kit: Kit, o: Offer, act: Actions, firstCat: string | null, now: number): Face {
  const { d, num, money, menu } = kit;
  const cur = (v: number) => money2(kit, v);
  const pct = menu.lang === 'ar' ? '٪' : '%';
  const art = <Mosaic seed={kit.seed(`${o.id}:face`)} cols={3} rows={3} live />;
  const cashier = o.cashier || o.kind === 'DISCOUNT_MANUAL';
  const base = { id: o.id, title: kit.text(o.title), art };
  if (o.discount) {
    const timed = o.window.to !== null && o.window.to - now <= SOON;
    const pc = o.discount.kind === 'PERCENT';
    const target = o.discount.item;
    return {
      ...base,
      tone: cashier ? 't5' : timed ? 't5' : 'sale',
      kick: timed ? d.kick.timed : pc ? d.kick.percent : d.kick.fixed,
      big: pc ? `${num(o.discount.value)}${pct}` : cur(o.discount.value),
      meta: cashier ? kit.core.cashier : timed ? <Countdown kit={kit} to={o.window.to!} /> : o.discount.all ? d.onAll : null,
      go: target ? { label: d.seeItem, run: () => act.open(target) } : firstCat ? { label: d.seeItems, run: (el) => act.goCat(firstCat, el, true) } : null,
    };
  }
  if (o.combo) {
    const p = comboPrice(menu, o);
    return {
      ...base,
      tone: 't1',
      kick: d.kick.combo,
      big: cur(o.combo.price),
      meta: p?.was ? ut(d, 'comboOf', { a: money(p.price), b: money(p.was) }) : null,
      go: {
        label: d.addCombo,
        run: (el) => {
          if (add({ itemId: o.id, comboOfferId: o.id, extraIds: [] })) act.added(el, `${o.id}:face`, null);
        },
      },
    };
  }
  if (o.gift) {
    const trig = o.gift.trigger.item;
    return { ...base, tone: 't3', kick: d.kick.bxgy, big: `${num(o.gift.trigger.qty)} + ${num(o.gift.reward.qty ?? 1)}`, meta: null, go: trig ? { label: d.seeItem, run: () => act.open(trig) } : null };
  }
  if (o.spend) {
    return {
      ...base,
      tone: 't1',
      kick: d.kick.threshold,
      big: (
        <>
          <small>{d.over} </small>
          {cur(o.spend.min)}
        </>
      ),
      meta: o.spend.reward.external,
      go: { label: d.openOrder, run: () => act.openOrder() },
    };
  }
  const c = o.competition;
  return {
    ...base,
    tone: 't5',
    kick: d.kick.competition,
    big:
      c?.minSpend != null ? (
        <>
          <small>{d.over} </small>
          {cur(c.minSpend)}
        </>
      ) : null,
    meta: c?.prize ? ut(d, 'prize', { p: c.prize }) : null,
    go: c?.minSpend != null ? { label: d.openOrder, run: () => act.openOrder() } : null,
  };
}

const TOP_TONES = ['t1', 't3', 't5'] as const;

function topFaces(kit: Kit, act: Actions): Face[] {
  const list = topCards(kit.menu).slice(0, MAX_TOP);
  const n = list.length;
  const catNames = new Map(kit.menu.index.categories.map((cat) => [cat.id, kit.text(cat.name)]));
  return list.map((c, i) => {
    const it = kit.menu.items[c.id] ?? asItem(c);
    const p = displayPrice(kit.menu, it);
    const from = kit.menu.items[c.id] ? !!p?.from : c.hasVariants;
    // rotate across the template's 3 brand tones (primary, accent, deep) matching design.html's prism; avoid adjacent repeats on wrap
    const tone = n > 3 && n % 3 === 1 && i === n - 1 ? 't3' : TOP_TONES[i % TOP_TONES.length];
    return {
      id: c.id,
      tone,
      kick: kit.d.kick.top,
      big: p ? (
        <>
          {from ? <small>{kit.core.from} </small> : null}
          {money2(kit, p.now)}
        </>
      ) : null,
      title: kit.text(it.name),
      meta: kit.text(it.desc) || catNames.get(c.cat) || null,
      art: it.img ? null : <Mosaic seed={kit.seed(c.id)} cols={3} rows={3} live />,
      img: it.img,
      go: { label: kit.d.seeItem, run: () => act.open(c.id) },
      open: () => act.open(c.id),
    };
  });
}

/**
 * Beacon `offers` (plan §2.11): an offer face counts once per page view when it
 * is the face in front (prism), the face in view (carousel) or the only face
 * (flat). «الأكثر طلبًا» faces are items, never offers, so they are not counted.
 */
function useOfferView(faces: Face[], idx: number, enabled: boolean): void {
  const seen = useRef(new Set<string>());
  const id = enabled ? faces[idx]?.id : undefined;
  useEffect(() => {
    if (id && !seen.current.has(id)) {
      seen.current.add(id);
      trackOffer(id);
    }
  }, [id]);
}

function FaceView({ kit, face, dragged, photo, eager, priority }: { kit: Kit; face: Face; dragged: () => boolean; photo?: boolean; eager?: boolean; priority?: 'high' | 'low' | 'auto' }) {
  const goBtn = face.go ? (
    <button
      type="button"
      className="uv-face__go"
      onClick={(e) => {
        e.stopPropagation();
        if (dragged()) return e.preventDefault();
        face.go!.run(e.currentTarget);
      }}
    >
      {face.go.label}
    </button>
  ) : null;
  if (photo && face.img) {
    return (
      <div className={`uv-face uv-face--${face.tone} uv-face--item`} onClick={face.open ? () => !dragged() && face.open!() : undefined}>
        <div className="uv-face__media">
          <Media kit={kit} id={face.id} img={face.img} cols={4} rows={4} size={480} eager={eager} priority={priority} />
          <span className="uv-face__kick">{face.kick}</span>
        </div>
        <div className="uv-face__body">
          <div className="uv-face__head">
            <p className="uv-face__title">{face.title}</p>
            {face.big !== null ? <div className="uv-face__big">{face.big}</div> : null}
          </div>
          <div className="uv-face__foot">
            {face.meta ? <p className="uv-face__desc">{face.meta}</p> : null}
            {face.go ? (
              <button
                type="button"
                className="uv-face__go uv-face__go--icon"
                aria-label={face.go.label}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dragged()) return e.preventDefault();
                  face.go!.run(e.currentTarget);
                }}
              >
                <Icon id="i-chev" dir />
              </button>
            ) : null}
          </div>
        </div>
        <i className="uv-face__shade" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className={`uv-face uv-face--${face.tone}${photo ? ' uv-face--item-txt' : ''}`} onClick={face.open ? () => !dragged() && face.open!() : undefined}>
      <span className="uv-face__art">{face.art}</span>
      <span className="uv-face__kick">{face.kick}</span>
      {face.big !== null ? <div className="uv-face__big">{face.big}</div> : null}
      <p className="uv-face__title">{face.title}</p>
      {photo && face.meta ? <p className="uv-face__desc">{face.meta}</p> : null}
      <div className="uv-face__foot">
        {photo ? null : <span className="uv-face__meta">{face.meta}</span>}
        {goBtn}
      </div>
      <i className="uv-face__shade" aria-hidden="true" />
    </div>
  );
}

/**
 * Prism: faces on a rotating 3D drum; each face darkens as it turns away. A
 * drum of 2-5 faces would turn each neighbour edge-on (120° apart for 3), so
 * the card seems to vanish and another to appear; the faces are repeated up to
 * MIN_SLOTS slots (the design's look: both neighbours tilted in view). Repeats
 * are the same offers, hidden from assistive tech unless in front.
 */
function Prism({ kit, faces, label, photo }: { kit: Kit; faces: Face[]; label: string; photo: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const st = useRef({ a: 0, busy: false, hold: false, dragged: false, last: 0 });
  const [idx, setIdx] = useState(0);
  const n = faces.length;
  const m = slotsOf(n);
  const slots = Array.from({ length: m }, (_, i) => faces[i % n]);
  const key = faces.map((f) => f.id).join(',');

  const paint = () => {
    const el = body.current;
    if (!el) return;
    const W = el.offsetWidth || 250;
    const dir = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    const step = 360 / m;
    const rad = W / 2 / Math.tan(Math.PI / m) + 8;
    const { a } = st.current;
    el.style.transform = `translateZ(${-rad}px) rotateY(${a}deg)`;
    [...el.children].forEach((f, i) => {
      const h = f as HTMLElement;
      h.style.transform = `rotateY(${i * step * dir}deg) translateZ(${rad}px)`;
      const rel = ((((i * step * dir + a) % 360) + 540) % 360) - 180;
      h.style.setProperty('--shade', Math.min(0.7, (1 - Math.cos((rel * Math.PI) / 180)) * 0.6).toFixed(3));
      h.inert = Math.abs(rel) > step / 2;
      h.setAttribute('aria-hidden', h.inert ? 'true' : 'false');
    });
    const i = ((((Math.round((-a / step) * dir) % m) + m) % m) % n);
    setIdx((p) => (p === i ? p : i));
  };
  const to = (target: number) => {
    const s = st.current;
    const from = s.a;
    const dur = 760;
    const t0 = performance.now();
    s.busy = true;
    const ease = (x: number) => 1 - Math.pow(1 - x, 3) * (1 - 1.6 * x * (1 - x));
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      s.a = from + (target - from) * ease(k);
      paint();
      if (k < 1) requestAnimationFrame(tick);
      else s.busy = false;
    };
    requestAnimationFrame(tick);
  };
  const next = (d = 1) => {
    const el = body.current;
    if (!el || st.current.busy) return;
    const dir = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    const step = 360 / m;
    to(Math.round(st.current.a / step) * step - d * step * dir);
  };

  useLayoutEffect(() => {
    st.current.a = 0;
    paint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, kit.menu.lang]);

  // the page direction flips after a language switch (set by the app shell after this render): lay the faces out again
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(() => requestAnimationFrame(paint));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });
    // a breakpoint changes the face width (tablet → desktop): lay the drum out again
    let w = body.current?.offsetWidth ?? 0;
    const ro = typeof ResizeObserver !== 'undefined' && body.current ? new ResizeObserver(() => {
      const nw = body.current?.offsetWidth ?? 0;
      if (!nw || nw === w) return;
      w = nw;
      requestAnimationFrame(paint);
    }) : null;
    if (ro && body.current) ro.observe(body.current);
    return () => (mo.disconnect(), ro?.disconnect());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // auto-rotate every 4.2 s while visible, idle, and no dialog is open (design L5322–5324)
  useEffect(() => {
    let vis = false;
    const io = typeof IntersectionObserver !== 'undefined' && stage.current ? new IntersectionObserver((es) => (vis = es.some((e) => e.isIntersecting))) : null;
    if (io && stage.current) io.observe(stage.current);
    const t = setInterval(() => {
      const s = st.current;
      if (!vis || document.hidden || s.hold || s.busy || document.body.classList.contains('is-locked') || Date.now() - s.last < 4200) return;
      s.last = Date.now();
      next(1);
    }, 600);
    return () => {
      clearInterval(t);
      io?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useOfferView(faces, idx, !photo);

  const drag = useRef<{ x0: number; a0: number; last: number; vx: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (st.current.busy) return;
    drag.current = { x0: e.clientX, a0: st.current.a, last: e.clientX, vx: 0 };
    st.current.dragged = false;
    st.current.hold = true;
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || !body.current) return;
    const dx = e.clientX - g.x0;
    if (Math.abs(dx) > 6 && !st.current.dragged) {
      st.current.dragged = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    g.vx = e.clientX - g.last;
    g.last = e.clientX;
    st.current.a = g.a0 + (dx / body.current.offsetWidth) * (360 / m);
    paint();
  };
  const onUp = () => {
    const g = drag.current;
    drag.current = null;
    st.current.hold = false;
    st.current.last = Date.now();
    if (!g || !st.current.dragged || !body.current) return;
    const step = 360 / m;
    to(Math.round((st.current.a + ((g.vx * 0.6) / body.current.offsetWidth) * step) / step) * step);
    setTimeout(() => (st.current.dragged = false), 50);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    next((e.key === 'ArrowLeft' ? 1 : -1) * (rtl ? -1 : 1));
  };
  return (
    <>
      <div className="uv-prism-stage" ref={stage} role="region" aria-roledescription="carousel" aria-label={label} tabIndex={0} onKeyDown={onKey} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="uv-prism" ref={body}>
          {slots.map((f, i) => {
            const fi = i % n;
            const near = fi === idx || fi === (idx + 1) % n || fi === (idx - 1 + n) % n;
            return <FaceView key={`${f.id}:${i}`} kit={kit} face={f} photo={photo} eager={near} priority={i === 0 ? 'high' : undefined} dragged={() => st.current.dragged} />;
          })}
        </div>
        <button type="button" className="uv-prism__arrow uv-prism__arrow--start" aria-label={kit.d.prev} onClick={() => next(-1)}>
          <Icon id="i-chev" dir />
        </button>
        <button type="button" className="uv-prism__arrow uv-prism__arrow--end" aria-label={kit.d.next} onClick={() => next(1)}>
          <Icon id="i-chev" dir />
        </button>
      </div>
      <div className="uv-prism-dots" aria-hidden="true">
        {faces.map((f, i) => (
          <i key={f.id} className={i === idx ? 'is-on' : ''} />
        ))}
      </div>
    </>
  );
}

/** One face: a flat card. */
function Flat({ kit, face, photo }: { kit: Kit; face: Face; photo: boolean }) {
  useOfferView([face], 0, !photo);
  return (
    <div className="uv-flat">
      <FaceView kit={kit} face={face} photo={photo} eager priority="high" dragged={() => false} />
    </div>
  );
}

/** 2D snap carousel (more than 8 faces, or the lite / none tier). */
function Carousel({ kit, faces, photo }: { kit: Kit; faces: Face[]; photo: boolean }) {
  const sc = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const el = sc.current;
    if (!el) return;
    const on = () => {
      const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1;
      setIdx(Math.min(faces.length - 1, Math.round(Math.abs(el.scrollLeft) / (w + 12))));
    };
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, [faces.length]);
  useOfferView(faces, idx, !photo);
  return (
    <>
      <Strip className="uv-carousel" prev={kit.d.prev} next={kit.d.next} watch={faces.length} scrollerRef={sc}>
        {faces.map((f, i) => (
          <FaceView key={f.id} kit={kit} face={f} photo={photo} eager={i <= Math.max(1, idx + 1)} priority={i === 0 ? 'high' : undefined} dragged={() => false} />
        ))}
      </Strip>
      <div className="uv-prism-dots" aria-hidden="true">
        {faces.map((f, i) => (
          <i key={f.id} className={i === idx ? 'is-on' : ''} />
        ))}
      </div>
    </>
  );
}

export function OfferStrip({ kit, firstCat }: { kit: Kit; firstCat: string | null }) {
  const act = useActions();
  const tier = useMotionTier();
  const [now] = useState(() => Date.now());
  const offers = activeOffers(kit.menu, now);
  const isTop = offers.length === 0;
  const faces = isTop ? topFaces(kit, act) : offers.map((o) => offerFace(kit, o, act, firstCat, now));
  const topKey = isTop ? faces.map((f) => f.id).join(',') : '';

  // the top items' shards (description, offer price, variants, availability), right after first paint
  useEffect(() => {
    if (!topKey) return;
    const t = setTimeout(() => topKey.split(',').forEach((id) => void loadItem(id)), 150);
    return () => clearTimeout(t);
  }, [topKey]);

  if (!faces.length) return null;
  const n = faces.length;
  const hasPhoto = isTop && faces.some((f) => !!f.img);
  const title = isTop ? kit.d.top : kit.d.offers;
  const count = isTop ? itemsCount(n, kit.menu.lang, kit.num) : offersCount(n, kit.menu.lang, kit.num);
  const mode = n === 1 ? 'flat' : n > MAX_PRISM || tier !== 'full' ? 'carousel' : 'prism';
  return (
    <section className="uv-offers" aria-labelledby="uv-offers-h" data-mode={mode} data-kind={isTop ? 'top' : 'offers'} data-photo={hasPhoto ? '1' : '0'}>
      <div className="uv-sechead">
        <h2 id="uv-offers-h">{title}</h2>
        <span>{n > 1 ? `${count} · ${kit.d.swipe}` : count}</span>
      </div>
      {mode === 'flat' ? (
        <Flat kit={kit} face={faces[0]} photo={isTop} />
      ) : mode === 'prism' ? (
        <Prism kit={kit} faces={faces} label={title} photo={isTop} />
      ) : (
        <Carousel kit={kit} faces={faces} photo={isTop} />
      )}
    </section>
  );
}
