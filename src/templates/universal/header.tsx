'use client';
/**
 * universal head, hero, category bar, footer and welcome (design L1813–1880,
 * L2008–2042, L4938–5004, L5142–5158).
 * - Head: logo (real `place.logo` replaces the mosaic monogram tile, I-3),
 *   place name, open-now line only when hours are published (D-1), search
 *   (a sheet on phones, the inline field from 768px), language.
 * - Hero (owner D9): the cover photo when published, with the design's
 *   darkening gradient for legibility; the mosaic otherwise. Service chips
 *   are hidden (G-14).
 * - Bar: type pills when the menu has more than one type (owner D5: a type
 *   selects which categories show; improvement over design.html), category
 *   chips with the category image as tile (owner D6, mosaic fallback) and
 *   the sliding ink indicator, the list / grid toggle.
 * - Footer (owner D10): shared InfoList / Socials unchanged (Wi-Fi, website,
 *   WhatsApp pill on the phone row), the Latin name under the name, the
 *   price note.
 * - Welcome (owner D8): once per session, skipped on /item/ and /c/ links;
 *   tiles flip away from the button (mosaicRipple, full tier).
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cartCount, useCart } from '@/src/core/cart';
import { openState } from '@/src/core/hours';
import { langLabel, pickStr, t } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { setLang } from '@/src/core/store';
import type { Category, MenuType } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { InfoList, Socials } from '@/src/ui/info';
import { toast } from '@/src/ui/toast';
import { Mosaic, holdArts } from './art';
import { enterRipple, inkTo, tilesHTML } from './anim';
import { ut } from './dict';
import { Strip, UIcon, countOf, monogramOf, placeName, useActions, type Kit } from './kit';

export function Logo({ kit, cls, cols = 2 }: { kit: Kit; cls: string; cols?: number }) {
  const logo = kit.menu.index.place.logo;
  return (
    <span className={cls}>
      {logo ? (
        <img src={logo.t} alt="" width={96} height={96} decoding="async" />
      ) : (
        <>
          <Mosaic seed={kit.seed('logo')} cols={cols} rows={cols} live />
          <b>{monogramOf(kit.menu)}</b>
        </>
      )}
    </span>
  );
}

function statusOf(kit: Kit): { text: string; open: boolean } | null {
  const { place } = kit.menu.index;
  const s = openState(place.hours, place.tz);
  if (!s.known) return null;
  if (s.open) return { text: ut(kit.d, 'openUntil', { t: kit.time(s.closesAt) }), open: true };
  return { text: `${kit.d.closedNow}${s.opensAt ? ` · ${t(kit.core, 'opensAt', { t: kit.time(s.opensAt) })}` : ''}`, open: false };
}

/** Desktop top bar order button (>= 1100px): the cart count, focuses the order panel. */
function HeadOrder({ kit, onOrder }: { kit: Kit; onOrder: () => void }) {
  const n = cartCount(useCart());
  return (
    <button type="button" className="uv-head__order" onClick={onOrder}>
      {kit.d.order}
      {n > 0 ? <b>{kit.num(n)}</b> : null}
    </button>
  );
}

export function Head({ kit, search, onSearch, onLang, onOrder }: { kit: Kit; search: ReactNode; onSearch: () => void; onLang: () => void; onOrder: () => void }) {
  const status = statusOf(kit);
  const l2 = kit.menu.index.lang.l2;
  return (
    <header className="uv-head">
      <div className="uv-head__in">
        <div className="uv-head__brand">
          <Logo kit={kit} cls="uv-logo" />
          <div className="uv-head__id">
            <b>{placeName(kit.menu)}</b>
            {status ? (
              <small>
                <i className={`uv-dot${status.open ? '' : ' is-closed'}`} aria-hidden="true" />
                {status.text}
              </small>
            ) : null}
          </div>
        </div>
        {search}
        <div className="uv-head__act">
          <button type="button" className="uv-ib uv-ib--search" aria-label={kit.d.search} onClick={onSearch}>
            <Icon id="i-search" />
          </button>
          {l2 ? (
            <button type="button" className="uv-ib uv-ib--lang" aria-label={kit.menu.lang === 'ar' ? l2.toUpperCase() : kit.d.langName} onClick={onLang}>
              {kit.menu.lang === 'ar' ? l2.toUpperCase().slice(0, 2) : 'ع'}
            </button>
          ) : null}
          <HeadOrder kit={kit} onOrder={onOrder} />
        </div>
      </div>
    </header>
  );
}

export function Hero({ kit }: { kit: Kit }) {
  const { cover, tagline } = kit.menu.index.place;
  const [failed, setFailed] = useState(false);
  const sub = kit.text(tagline);
  return (
    <section className={`uv-hero${cover && !failed ? ' has-cover' : ''}`}>
      <div className="uv-hero__art">
        {cover && !failed ? (
          <img src={cover.t} srcSet={`${cover.t} 720w, ${cover.f} 1440w`} sizes="(min-width: 768px) 70vw, 100vw" alt="" width={1440} height={480} decoding="async" fetchPriority="high" onError={() => setFailed(true)} />
        ) : (
          <Mosaic seed={kit.seed('hero')} cols={10} rows={6} live build />
        )}
      </div>
      <div className="uv-hero__in">
        <h1 className="uv-hero__title">{placeName(kit.menu)}</h1>
        {sub ? <p className="uv-hero__sub">{sub}</p> : null}
      </div>
    </section>
  );
}

export function Bar({
  kit,
  types,
  type,
  onType,
  cats,
  active,
  view,
  onView,
}: {
  kit: Kit;
  types: MenuType[];
  type: string | null;
  onType: (id: string) => void;
  cats: Category[];
  active: string | null;
  view: 'list' | 'grid';
  onView: (v: 'list' | 'grid') => void;
}) {
  const act = useActions();
  const sc = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const key = cats.map((c) => c.id).join(',');
  useLayoutEffect(() => {
    inkTo(sc.current, active, first.current);
    first.current = false;
  }, [active, key, kit.menu.lang]);
  // re-measure when the layout moves without a category change: resize, the
  // page direction flipping after a language switch (set by the app shell after
  // this render), and a late font (the Latin subset loads on first use)
  useEffect(() => {
    let raf = 0;
    const re = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => inkTo(sc.current, active, true));
    };
    window.addEventListener('resize', re);
    document.fonts?.ready.then(re, () => {});
    document.fonts?.addEventListener?.('loadingdone', re);
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(re) : null;
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['dir', 'lang'] });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', re);
      document.fonts?.removeEventListener?.('loadingdone', re);
      mo?.disconnect();
    };
  }, [active]);
  return (
    <div className="uv-bar">
      {types.length > 1 ? (
        <div className="uv-types" role="group" aria-label={kit.d.types}>
          {types.map((ty) => (
            <button key={ty.id} type="button" className="uv-type" aria-pressed={ty.id === type} onClick={() => onType(ty.id)}>
              {kit.text(ty.name)}
            </button>
          ))}
        </div>
      ) : null}
      <nav className="uv-nav" aria-label={kit.d.cats}>
        <Strip className="uv-nav__strip" prev={kit.d.prev} next={kit.d.next} watch={`${key}:${kit.menu.lang}`} scrollerRef={sc}>
          <i className="uv-nav__ind" aria-hidden="true" />
          {cats.map((c) => {
            const n = countOf(kit.menu, c);
            return (
              <button key={c.id} type="button" className="uv-chip" data-cat={c.id} aria-current={c.id === active ? 'true' : undefined} onClick={(e) => act.goCat(c.id, e.currentTarget)}>
                <span className="uv-chip__tile">{c.img ? <img src={c.img.t} alt="" width={44} height={44} loading="lazy" decoding="async" /> : <Mosaic seed={kit.seed(c.id)} cols={2} rows={2} />}</span>
                {kit.text(c.name)}
                {n !== null ? <small>{kit.num(n)}</small> : null}
              </button>
            );
          })}
        </Strip>
        <div className="uv-view" role="group" aria-label={kit.d.view}>
          {(['list', 'grid'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} aria-label={v === 'list' ? kit.d.viewList : kit.d.viewGrid} onClick={() => onView(v)}>
              <UIcon id={v === 'list' ? 'u-list' : 'u-grid'} />
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function Footer({ kit }: { kit: Kit }) {
  const { place, display } = kit.menu.index;
  const { d, menu } = kit;
  const name = placeName(menu);
  const sub = place.latin && place.latin !== name ? place.latin : null;
  const note = pickStr(place.priceNote, place.priceNoteL2, menu.lang);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    toast(d.copied);
  };
  return (
    <footer className="uv-foot">
      <div className="uv-foot__strip">
        <Mosaic seed={kit.seed('foot')} cols={16} rows={2} live build />
      </div>
      <div className="uv-foot__in">
        <div className="uv-foot__name">
          <Logo kit={kit} cls="uv-logo" />
          <div>
            <b>{name}</b>
            {sub ? <small>{sub}</small> : null}
          </div>
        </div>
        {note || display.averagePrice ? <p className="uv-foot__note">{[note || null, display.averagePrice ? d.averagePrice : null].filter(Boolean).join(' ')}</p> : null}
        <InfoList menu={menu} labels={{ address: d.address, map: d.map, hours: d.hours, call: d.call, wifi: d.wifi, copy: d.copy, whatsapp: d.waLabel }} onCopy={copy} />
        <Socials menu={menu} websiteLabel={d.website} />
        <button type="button" className="uv-btn uv-foot__top" onClick={() => window.scrollTo({ top: 0, behavior: readMotionTier() === 'none' ? 'instant' : 'smooth' })}>
          {d.toTop}
        </button>
        <p className="uv-powered">{d.powered}</p>
      </div>
    </footer>
  );
}

const SEEN = 'ed_menu_uvwelcome:';
export function welcomeSeen(slug: string): boolean {
  try {
    return window.sessionStorage.getItem(SEEN + slug) === '1';
  } catch {
    return false;
  }
}

export function Welcome({ kit, onDone }: { kit: Kit; onDone: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [tiles] = useState(() => tilesHTML(kit.seed('intro'), true));
  const busy = useRef(false);
  const { menu, d } = kit;
  const l2 = menu.index.lang.l2;
  useLayoutEffect(() => {
    holdArts(true);
    const roots = document.querySelectorAll<HTMLElement>('[data-app-root]');
    roots.forEach((el) => el.setAttribute('inert', ''));
    document.body.classList.add('is-locked');
    if (readMotionTier() !== 'none') card.current?.animate([{ opacity: 0, transform: 'translateY(18px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 120, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    card.current?.querySelector<HTMLElement>('.uv-btn')?.focus({ preventScroll: true });
    return () => {
      roots.forEach((el) => el.removeAttribute('inert'));
      document.body.classList.remove('is-locked');
      holdArts(false);
    };
  }, []);
  const enter = async (btn: Element) => {
    if (busy.current || !layer.current) return;
    busy.current = true;
    try {
      window.sessionStorage.setItem(SEEN + menu.slug, '1');
    } catch {
      /* private mode: shown again next load */
    }
    await enterRipple(layer.current, card.current, btn);
    onDone();
  };
  const sub = kit.text(menu.index.place.tagline);
  return (
    <div className="uv-layer uv-layer--intro" role="dialog" aria-modal="true" aria-label={placeName(menu)} ref={layer}>
      <div className="uv-layer__tiles" dangerouslySetInnerHTML={{ __html: tiles }} />
      <div className="uv-welcome" ref={card}>
        <Logo kit={kit} cls="uv-welcome__logo" />
        <h1>{placeName(menu)}</h1>
        {sub ? <p>{sub}</p> : null}
        <button type="button" className="uv-btn uv-btn--ink" onClick={(e) => void enter(e.currentTarget)}>
          {d.enter}
        </button>
        {l2 ? (
          <div className="uv-welcome__lang" role="group" aria-label={d.language}>
            {(['ar', 'l2'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={menu.lang === l} onClick={() => setLang(l)}>
                {l === 'ar' ? 'عربي' : langLabel(l2)}
              </button>
            ))}
          </div>
        ) : null}
        {readMotionTier() === 'full' ? <p className="uv-welcome__hint">{d.enterHint}</p> : null}
      </div>
    </div>
  );
}
