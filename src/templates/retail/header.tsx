'use client';
/**
 * retail store front (design L864–902, L958–973, L1202–1241; JS L3238–3271,
 * L3325–3334, L3627–3663):
 * - ShopShutter intro (owner D19: once per session, skipped on /item/ and /c/
 *   links): the metal shutter with the painted opening hours (built from the
 *   real `hours`, hidden without them), «افتح المحل», drag up (D20: also in
 *   lite), the language pill when the menu has l2.
 * - StoreBar: gold logo tile (real `place.logo` replaces the monogram, I-3),
 *   name, open-now line only when hours are published (D-1), search, language.
 * - ShopHero: the 3D awning (rest angle; awningDrop after the shutter), the
 *   ShopSign with 28 chasing bulbs and the foil name, the tagline (hidden when
 *   absent), the open-now chip (delivery / pickup chips hidden: G-14, D8), curb.
 * - AisleRail: the rod, the hanging aisle signs (number = aisle order,
 *   continuous: D16) with signSwing, the directory tool.
 * - ShopFooter: thanks title, the price note as the lead (D8: the design's
 *   delivery lead is not backed by data), the shared InfoList (Wi-Fi D22,
 *   WhatsApp pill), Socials (website D23), «اقفل المحل» (shutterClose).
 */
import { forwardRef, Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref, type RefObject } from 'react';
import { cartCount, useCart } from '@/src/core/cart';
import { openState, rangesOf, venueClock } from '@/src/core/hours';
import { langLabel, pickStr } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { cartTotal } from '@/src/core/pricing';
import { setLang } from '@/src/core/store';
import type { Category } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { InfoList, Socials } from '@/src/ui/info';
import { toast } from '@/src/ui/toast';
import { pauseOffscreen } from './anim';
import { productsCount, rt } from './dict';
import { RIcon, countOf, monogramOf, placeName, type Kit } from './kit';

/** Today's ranges on the venue clock; the open one first. */
function today(kit: Kit) {
  const { place } = kit.menu.index;
  if (!place.hours) return null;
  const s = openState(place.hours, place.tz);
  const ranges = rangesOf(place.hours, venueClock(place.tz).day);
  const open = s.known && s.open ? ranges.find((r) => r.to === s.closesAt) : undefined;
  return { state: s, range: open ?? ranges[0] ?? null };
}

/** Open-now line (design StoreBar L3255): «مفتوح دلوقتي · من – لحد», or the next opening when closed. */
export function statusOf(kit: Kit): { text: string; open: boolean } | null {
  const t = today(kit);
  if (!t || !t.state.known) return null;
  if (t.state.open) {
    const r = t.range;
    return { text: r ? rt(kit.d, 'openUntil', { a: kit.time(r.from), b: kit.time(r.to) }) : kit.d.openNow, open: true };
  }
  const at = t.state.opensAt;
  return { text: `${kit.d.closedNow}${at ? ` · ${kit.core.opensAt.replace('{t}', kit.time(at))}` : ''}`, open: false };
}

function LogoInner({ kit }: { kit: Kit }) {
  const logo = kit.menu.index.place.logo;
  return logo ? <img src={logo.t} alt="" width={96} height={96} decoding="async" /> : <>{monogramOf(kit.menu)}</>;
}

/** ShopSign (design L3238): the lit sign; 11 bulbs per long side on phone, scaled at ~32 px spacing on wider widths (owner D21). */
export function ShopSign({ kit, h1 = true }: { kit: Kit; h1?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(11);
  useEffect(() => pauseOffscreen(ref.current), []);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const w = el.offsetWidth;
      if (w > 0) setN(Math.max(9, Math.min(24, Math.round(w / 32))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const bulbs: CSSProperties[] = [];
  for (let k = 0; k < n; k++) bulbs.push({ left: `${((k + 0.5) / n) * 100}%`, top: '7px' });
  for (let k = 1; k <= 3; k++) bulbs.push({ right: '7px', top: `${k * 25}%` });
  for (let k = n - 1; k >= 0; k--) bulbs.push({ left: `${((k + 0.5) / n) * 100}%`, bottom: '7px', top: 'auto' });
  for (let k = 3; k >= 1; k--) bulbs.push({ left: '7px', top: `${k * 25}%` });
  const tag = kit.text(kit.menu.index.place.tagline);
  const Name = h1 ? 'h1' : 'p';
  return (
    <div className="rt-sign" ref={ref}>
      <span className="rt-sign__bulbs" aria-hidden="true">
        {bulbs.map((s, i) => (
          <i key={i} style={{ ...s, '--i': i } as CSSProperties} />
        ))}
      </span>
      <span className="rt-sign__logo" aria-hidden="true">
        <LogoInner kit={kit} />
      </span>
      <Name className="rt-sign__name">{placeName(kit.menu)}</Name>
      {tag ? <p className="rt-sign__tag">{tag}</p> : null}
    </div>
  );
}

/** Desktop top-bar cart button (>= 1100px): count + LCD-style total, focuses the sticky register panel. */
function BarCart({ kit, onCart }: { kit: Kit; onCart: () => void }) {
  const lines = useCart();
  const n = cartCount(lines);
  const total = cartTotal(kit.menu, lines);
  return (
    <button type="button" className="rt-bar__cart" onClick={onCart}>
      <span className="rt-bar__cart-ic">
        <RIcon id="r-bag" />
        {n > 0 ? <span className="rt-bar__cart-n">{kit.num(n)}</span> : null}
      </span>
      <span className="rt-bar__cart-lbl">{kit.d.cart}</span>
      {total.priced && n > 0 ? <span className="rt-bar__cart-lcd">{kit.money(total.total)}</span> : null}
    </button>
  );
}

export function StoreBar({
  kit,
  search,
  onSearch,
  onLang,
  onCart,
}: {
  kit: Kit;
  search?: ReactNode;
  onSearch: () => void;
  onLang: (from: Element) => void;
  onCart?: () => void;
}) {
  const status = statusOf(kit);
  const l2 = kit.menu.index.lang.l2;
  return (
    <header className="rt-bar">
      <div className="rt-bar__in">
        <div className="rt-bar__brand">
          <span className="rt-bar__logo" aria-hidden="true">
            <LogoInner kit={kit} />
          </span>
          <div className="rt-bar__name">
            {placeName(kit.menu)}
            {status ? (
              <small>
                <i className={status.open ? undefined : 'is-closed'} aria-hidden="true" />
                {status.text}
              </small>
            ) : null}
          </div>
        </div>
        {search}
        <div className="rt-bar__act">
          <button type="button" className="rt-iconbtn rt-iconbtn--search" aria-label={kit.d.search} onClick={onSearch}>
            <Icon id="i-search" />
          </button>
          {l2 ? (
            <button type="button" className="rt-lang" aria-label={kit.menu.lang === 'ar' ? langLabel(l2) : 'العربية'} onClick={(e) => onLang(e.currentTarget)}>
              {kit.menu.lang === 'ar' ? l2.toUpperCase().slice(0, 2) : 'ع'}
            </button>
          ) : null}
          {onCart ? <BarCart kit={kit} onCart={onCart} /> : null}
        </div>
      </div>
    </header>
  );
}

/** Awning (design L3250): striped fabric with a scalloped edge, 3D at its rest angle; furled while the shutter is down. */
export const Awning = forwardRef<HTMLDivElement, { furled: boolean }>(function Awning({ furled }, ref) {
  return (
    <div className={`rt-awning${furled ? ' is-furled' : ''}`} ref={ref} aria-hidden="true">
      <i className="rt-awning__fabric" />
    </div>
  );
});

export function Hero({ kit, furled, awningRef }: { kit: Kit; furled: boolean; awningRef: Ref<HTMLDivElement> }) {
  const status = statusOf(kit);
  return (
    <section className="rt-hero">
      <Awning furled={furled} ref={awningRef} />
      <ShopSign kit={kit} />
      {status ? (
        <div className="rt-hero__chips">
          <span className="rt-chip">
            <i className={status.open ? undefined : 'is-closed'} aria-hidden="true" />
            {status.open ? kit.d.openNow : kit.d.closedNow}
          </span>
        </div>
      ) : null}
      <i className="rt-hero__curb" aria-hidden="true" />
    </section>
  );
}

export function AisleRail({ kit, cats, active, onAisle, onDirectory, scrollerRef }: { kit: Kit; cats: Category[]; active: string | null; onAisle: (id: string) => void; onDirectory: () => void; scrollerRef: RefObject<HTMLDivElement | null> }) {
  const [edges, setEdges] = useState({ start: false, end: false });
  const drag = useRef<{ x: number; sl: number; moved: boolean } | null>(null);
  const measure = useCallback(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    const max = sc.scrollWidth - sc.clientWidth;
    if (max <= 2) return setEdges({ start: false, end: false });
    const pos = Math.abs(sc.scrollLeft);
    setEdges({ start: pos > 2, end: pos < max - 2 });
  }, [scrollerRef]);
  useEffect(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(sc);
    sc.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro?.disconnect();
      sc.removeEventListener('scroll', measure);
    };
  }, [measure, scrollerRef, cats.length, kit.menu.lang]);
  const nudge = (dir: -1 | 1) => {
    const sc = scrollerRef.current;
    if (!sc) return;
    const rtl = document.documentElement.dir === 'rtl';
    const delta = sc.clientWidth * 0.8 * dir * (rtl ? -1 : 1);
    sc.scrollBy({ left: delta, behavior: readMotionTier() === 'none' ? 'instant' : 'smooth' });
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || window.innerWidth >= 1100) return;
    const sc = scrollerRef.current;
    if (!sc || sc.scrollWidth <= sc.clientWidth + 2) return;
    drag.current = { x: e.clientX, sl: sc.scrollLeft, moved: false };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const sc = scrollerRef.current;
    if (!d || !sc) return;
    if (Math.abs(e.clientX - d.x) > 5) d.moved = true;
    if (d.moved) sc.scrollLeft = d.sl - (e.clientX - d.x);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      const stop = (ev: MouseEvent) => ev.stopPropagation();
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
    }
  };
  const types = kit.menu.index.types.filter((t) => cats.some((c) => c.type === t.id));
  const groups: { id: string | null; name: string | null; cats: Category[] }[] =
    types.length > 1 ? types.map((t) => ({ id: t.id, name: kit.text(t.name), cats: cats.filter((c) => c.type === t.id) })) : [{ id: null, name: null, cats }];
  return (
    <nav className="rt-rail" aria-label={kit.d.directory}>
      <i className="rt-rail__rod" aria-hidden="true" />
      <p className="rt-rail__title" aria-hidden="true">
        {kit.d.directory}
      </p>
      <button type="button" className="rt-rail__tool" aria-label={kit.d.directory} onClick={onDirectory}>
        <RIcon id="r-index" />
      </button>
      <button type="button" className="rt-rail__arrow rt-rail__arrow--start" aria-hidden={!edges.start} disabled={!edges.start} tabIndex={edges.start ? 0 : -1} aria-label={kit.d.less} onClick={() => nudge(-1)}>
        <Icon id="i-chev" dir />
      </button>
      <div className="rt-rail__scroller" ref={scrollerRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {groups.map((g) => (
          <Fragment key={g.id ?? 'all'}>
            {g.name ? <span className="rt-rail__type">{g.name}</span> : null}
            {g.cats.map((c) => {
              const n = countOf(kit.menu, c);
              return (
                <button key={c.id} type="button" className={`rt-signchip${c.id === active ? ' is-active' : ''}`} data-aisle={c.id} aria-current={c.id === active ? 'true' : undefined} onClick={() => onAisle(c.id)}>
                  <span className="rt-signchip__no">{kit.num(kit.aisle(c.id))}</span>
                  <span className="rt-signchip__name">{kit.text(c.name)}</span>
                  {n !== null ? <span className="rt-signchip__count">{productsCount(n, kit.menu.lang, kit.num)}</span> : null}
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
      <button type="button" className="rt-rail__arrow rt-rail__arrow--end" aria-hidden={!edges.end} disabled={!edges.end} tabIndex={edges.end ? 0 : -1} aria-label={kit.d.more} onClick={() => nudge(1)}>
        <Icon id="i-chev" dir />
      </button>
    </nav>
  );
}

export function Footer({ kit, onClose }: { kit: Kit; onClose: () => void }) {
  const { place, display } = kit.menu.index;
  const { d, menu } = kit;
  const note = pickStr(place.priceNote, place.priceNoteL2, menu.lang);
  const lead = [note || null, display.averagePrice ? d.averagePrice : null].filter(Boolean).join(' ');
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    toast(d.copied);
  };
  return (
    <footer className="rt-footer">
      <div className="rt-footer__in">
        <h2 className="rt-footer__title">{d.endTitle}</h2>
        {lead ? <p className="rt-footer__lead">{lead}</p> : <div className="rt-footer__gap" />}
        <InfoList menu={menu} labels={{ address: d.address, map: d.map, hours: d.hours, call: d.call, wifi: d.wifi, copy: d.copy, whatsapp: d.waLabel }} onCopy={copy} />
        <Socials menu={menu} websiteLabel={d.website} />
        <button type="button" className="btn rt-footer__close" onClick={onClose}>
          <Icon id="i-close" />
          {d.closeShop}
        </button>
        <p className="powered">{d.powered}</p>
      </div>
    </footer>
  );
}

// ── ShopShutter intro ───────────────────────────────────────────────────────

const SEEN = 'ed_menu_rtshutter:';
export function shutterSeen(slug: string): boolean {
  try {
    return window.sessionStorage.getItem(SEEN + slug) === '1';
  } catch {
    return false;
  }
}
export function markShutterSeen(slug: string): void {
  try {
    window.sessionStorage.setItem(SEEN + slug, '1');
  } catch {
    /* private mode: shown again next load */
  }
}

/** ShopShutter (design L3644): the closed store front over the page; `onOpen` runs shutterOpen. */
export function Shutter({ kit, sceneRef, doorRef, topRef, onOpen, closedStart }: { kit: Kit; sceneRef: Ref<HTMLDivElement>; doorRef: Ref<HTMLDivElement>; topRef: Ref<HTMLDivElement>; onOpen: () => void; closedStart: boolean }) {
  const { menu, d } = kit;
  const l2 = menu.index.lang.l2;
  const t = today(kit);
  const range = t?.range ?? null;
  return (
    <div className="rt-intro" role="dialog" aria-modal="true" aria-label={placeName(menu)} ref={sceneRef}>
      <div className="rt-intro__top" ref={topRef} style={closedStart ? undefined : { transform: 'translateY(-100%)' }}>
        {l2 ? (
          <div className="rt-intro__lang" role="group" aria-label={d.language}>
            {(['ar', 'l2'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={menu.lang === l} onClick={() => menu.lang !== l && setLang(l)}>
                {l === 'ar' ? 'عربي' : langLabel(l2)}
              </button>
            ))}
          </div>
        ) : null}
        <ShopSign kit={kit} h1={false} />
        <div className="rt-intro__housing" aria-hidden="true" />
      </div>
      <div className="rt-intro__opening">
        <div className="rt-door" ref={doorRef} style={closedStart ? undefined : { transform: 'translateY(-102%)' }}>
          {range ? (
            <span className="rt-door__paint" aria-hidden="true">
              {rt(d, 'paintFrom', { t: kit.time(range.from) })}
              <small>{rt(d, 'paintTo', { t: kit.time(range.to) })}</small>
            </span>
          ) : null}
          <button type="button" className="rt-door__cta" onClick={onOpen}>
            <RIcon id="r-bag" />
            {d.openShop}
          </button>
          <span className="rt-door__hint">
            <Icon id="i-chev" />
            {d.shutterHint}
          </span>
          <i className="rt-door__handle" aria-hidden="true" />
          <i className="rt-door__lock rt-door__lock--a" aria-hidden="true" />
          <i className="rt-door__lock rt-door__lock--b" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

const DOODLES = new Set(['grill', 'burger', 'pizza', 'salad', 'dessert', 'hot', 'cold']);
/** Aisle icon of a section head (A-7 v1 doodle from the retail sprite; none when absent or unknown). */
export function aisleIcon(cat: Category): string | null {
  return cat.icon && DOODLES.has(cat.icon) ? `rc-${cat.icon}` : null;
}
