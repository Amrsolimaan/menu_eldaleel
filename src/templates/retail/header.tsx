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
import { forwardRef, useEffect, useRef, type CSSProperties, type Ref } from 'react';
import { openState, rangesOf, venueClock } from '@/src/core/hours';
import { langLabel, pickStr } from '@/src/core/i18n';
import { setLang } from '@/src/core/store';
import type { Category } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { InfoList, Socials } from '@/src/ui/info';
import { toast } from '@/src/ui/toast';
import { pauseOffscreen } from './anim';
import { rt } from './dict';
import { RIcon, monogramOf, placeName, type Kit } from './kit';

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

/** ShopSign (design L3238): the lit sign; 11 bulbs on each long side, 3 on each short side. */
export function ShopSign({ kit, h1 = true }: { kit: Kit; h1?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => pauseOffscreen(ref.current), []);
  const bulbs: CSSProperties[] = [];
  const N = 11;
  for (let k = 0; k < N; k++) bulbs.push({ left: `${((k + 0.5) / N) * 100}%`, top: '7px' });
  for (let k = 1; k <= 3; k++) bulbs.push({ right: '7px', top: `${k * 25}%` });
  for (let k = N - 1; k >= 0; k--) bulbs.push({ left: `${((k + 0.5) / N) * 100}%`, bottom: '7px', top: 'auto' });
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

export function StoreBar({ kit, onSearch, onLang }: { kit: Kit; onSearch: () => void; onLang: (from: Element) => void }) {
  const status = statusOf(kit);
  const l2 = kit.menu.index.lang.l2;
  return (
    <header className="rt-bar">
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
      <button type="button" className="rt-iconbtn" aria-label={kit.d.search} onClick={onSearch}>
        <Icon id="i-search" />
      </button>
      {l2 ? (
        <button type="button" className="rt-lang" aria-label={kit.menu.lang === 'ar' ? langLabel(l2) : 'العربية'} onClick={(e) => onLang(e.currentTarget)}>
          {kit.menu.lang === 'ar' ? l2.toUpperCase().slice(0, 2) : 'ع'}
        </button>
      ) : null}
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

export function AisleRail({ kit, cats, active, onAisle, onDirectory, scrollerRef }: { kit: Kit; cats: Category[]; active: string | null; onAisle: (id: string) => void; onDirectory: () => void; scrollerRef: Ref<HTMLDivElement> }) {
  return (
    <nav className="rt-rail" aria-label={kit.d.directory}>
      <i className="rt-rail__rod" aria-hidden="true" />
      <button type="button" className="rt-rail__tool" aria-label={kit.d.directory} onClick={onDirectory}>
        <RIcon id="r-index" />
      </button>
      <div className="rt-rail__scroller" ref={scrollerRef}>
        {cats.map((c) => (
          <button key={c.id} type="button" className={`rt-signchip${c.id === active ? ' is-active' : ''}`} data-aisle={c.id} aria-current={c.id === active ? 'true' : undefined} onClick={() => onAisle(c.id)}>
            <span className="rt-signchip__no">{kit.num(kit.aisle(c.id))}</span>
            {kit.text(c.name)}
          </button>
        ))}
      </div>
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
      <h2 className="rt-footer__title">{d.endTitle}</h2>
      {lead ? <p className="rt-footer__lead">{lead}</p> : <div className="rt-footer__gap" />}
      <InfoList menu={menu} labels={{ address: d.address, map: d.map, hours: d.hours, call: d.call, wifi: d.wifi, copy: d.copy, whatsapp: d.waLabel }} onCopy={copy} />
      <Socials menu={menu} websiteLabel={d.website} />
      <button type="button" className="btn rt-footer__close" onClick={onClose}>
        <Icon id="i-close" />
        {d.closeShop}
      </button>
      <p className="powered">{d.powered}</p>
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
