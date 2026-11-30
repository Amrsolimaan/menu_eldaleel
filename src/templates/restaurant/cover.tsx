'use client';
/**
 * restaurant covers (design L240–288, L618–640, L2549–2565, L2760–2785).
 *
 * MenuCover — the front cover over the book (3D, non-item: plan §7.7).
 *   coverOpen by the button or a drag past 50° (coverDrag, full tier only),
 *   foilShimmer once on the title and seal, steamRise over the seal and
 *   arrowNudge on the hint (loops: full tier only). Shown once per session
 *   per menu (I-14) and skipped on item / category links (they land on what
 *   was shared). Seal = real `place.logo` when published, else the monogram
 *   (I-3, G-4); tagline only when published (G-1); status chip only with
 *   published hours (D-1); table chip only with `?table=`. The language
 *   toggle shows only when the menu has l2. The lining's sentence about
 *   prices is a design demo fact: `place.price_note` replaces it (D-2).
 *
 * BackCover — venue info from data only. The design's lead «الأسعار شاملة
 *   الضريبة» is a demo fact, replaced by `place.price_note` and hidden
 *   without it (D-2); a MERGED menu with average prices adds a short note
 *   (S-4). «اقفل المنيو» closes the cover back over the book (coverClose).
 */
import { useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react';
import { openState } from '@/src/core/hours';
import { langLabel, pickStr, t } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { setLang } from '@/src/core/store';
import { InfoList, Socials } from '@/src/ui/info';
import { toast } from '@/src/ui/toast';
import { coverClose, coverOpen, coverSettle, dragAngle } from './anim';
import { RIcon, monogramOf, placeName, type Kit } from './kit';

const SEEN = 'ed_menu_cover:';

/** Has the diner already opened this menu's cover in this browser session? */
export function coverSeen(slug: string): boolean {
  try {
    return window.sessionStorage.getItem(SEEN + slug) === '1';
  } catch {
    return false;
  }
}

function markSeen(slug: string): void {
  try {
    window.sessionStorage.setItem(SEEN + slug, '1');
  } catch {
    /* storage blocked: the cover shows again on the next load */
  }
}

/** Page behind the cover: inert + scroll-locked while it is shown. */
function lockPage(on: boolean): void {
  document.querySelectorAll<HTMLElement>('[data-app-root]').forEach((el) => el.toggleAttribute('inert', on));
  document.body.classList.toggle('is-locked', on);
}

function CoverStatus({ kit }: { kit: Kit }) {
  const { place } = kit.menu.index;
  const s = openState(place.hours, place.tz);
  if (!s.known) return null;
  const text = s.open
    ? `${kit.core.openNow} · ${t(kit.core, 'closesAt', { t: kit.time(s.closesAt) })}`
    : `${kit.d.closedNow}${s.opensAt ? ` · ${t(kit.core, 'opensAt', { t: kit.time(s.opensAt) })}` : ''}`;
  return (
    <span className={`cover__chip${s.open ? '' : ' is-closed'}`}>
      <i className="dot" />
      {text}
    </span>
  );
}

const STEAM = (
  <svg viewBox="0 0 64 48" aria-hidden="true">
    <path d="M20 44c-6-8 6-12 0-20s6-12 0-20" />
    <path d="M32 44c-6-8 6-12 0-20s6-12 0-20" />
    <path d="M44 44c-6-8 6-12 0-20s6-12 0-20" />
  </svg>
);

/**
 * The front cover. `closing`: mounted open (from the back cover) and closes
 * over the book first. `onOpened` runs once the cover has turned away.
 */
export function MenuCover({ kit, table, closing, onOpened }: { kit: Kit; table: number | null; closing: boolean; onOpened: () => void }) {
  const { menu, d } = kit;
  const scene = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const openBtn = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const drag = useRef<{ x0: number; ang: number } | null>(null);
  const l2 = menu.index.lang.l2;
  const logo = menu.index.place.logo;
  const title = placeName(menu);
  const titleChars = Array.from(title.trim()).length;
  const titleLen = titleChars > 30 ? 'xl' : titleChars > 18 ? 'lg' : titleChars > 10 ? 'md' : undefined;
  const tagline = kit.text(menu.index.place.tagline);
  const lining = [pickStr(menu.index.place.priceNote, menu.index.place.priceNoteL2, menu.lang), d.coverPick].filter(Boolean).join(' ');
  const canDrag = readMotionTier() === 'full';

  useLayoutEffect(() => {
    lockPage(true);
    const s = scene.current;
    const c = cover.current;
    if (closing && s && c) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      busy.current = true;
      void coverClose(s, c).finally(() => {
        busy.current = false;
        openBtn.current?.focus({ preventScroll: true });
      });
    } else openBtn.current?.focus({ preventScroll: true });
    return () => lockPage(false);
    // mount only: `closing` is the mount mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (fromAngle = 0) => {
    const s = scene.current;
    const c = cover.current;
    if (!s || !c || busy.current) return;
    busy.current = true;
    markSeen(menu.slug);
    s.querySelector<HTMLElement>('.cover__lang')?.style.setProperty('opacity', '0');
    try {
      if (typeof s.animate === 'function') await coverOpen(s, c, fromAngle);
    } finally {
      lockPage(false);
      onOpened();
    }
  };

  // coverDrag: pull the free edge; past 50° the cover finishes opening by itself
  const onDown = (e: PointerEvent) => {
    if (!canDrag || busy.current || (e.target as Element).closest('button')) return;
    drag.current = { x0: e.clientX, ang: 0 };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    if (cover.current) cover.current.style.cursor = 'grabbing';
  };
  const onMove = (e: PointerEvent) => {
    const g = drag.current;
    const c = cover.current;
    if (!g || !c) return;
    g.ang = dragAngle(e.clientX - g.x0, c.offsetWidth);
    c.style.transform = `rotateY(${g.ang * (document.documentElement.dir === 'ltr' ? -1 : 1)}deg)`;
  };
  const onUp = () => {
    const g = drag.current;
    const c = cover.current;
    drag.current = null;
    if (!g || !c) return;
    c.style.cursor = '';
    if (g.ang > 50) void open(g.ang);
    else if (g.ang > 0) coverSettle(c, g.ang);
  };

  // Escape opens the menu (the cover is a gate, not a trap)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && void open();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="cover-scene" role="dialog" aria-modal="true" aria-label={placeName(menu)} ref={scene} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div className="cover-scene__dim" />
      {l2 ? (
        <div className="cover__lang" role="group" aria-label={d.language}>
          {(['ar', 'l2'] as const).map((l) => (
            <button key={l} type="button" lang={l === 'ar' ? 'ar' : l2} aria-pressed={menu.lang === l} onClick={() => menu.lang !== l && setLang(l)}>
              {l === 'ar' ? 'عربي' : langLabel(l2)}
            </button>
          ))}
        </div>
      ) : null}
      <div className={`cover${canDrag ? ' cover--drag' : ''}`} ref={cover}>
        <div className="cover__face cover__front">
          <div className="cover__pattern" aria-hidden="true" />
          <div className="cover__vignette" aria-hidden="true" />
          <div className="cover__spine" aria-hidden="true" />
          <div className="cover__frame" aria-hidden="true" />
          <div className="cover__content">
            <div className={`cover__seal${logo ? ' cover__seal--img' : ''}`}>
              <span className="cover__steam steam" aria-hidden="true">
                {STEAM}
              </span>
              {logo ? <img src={logo.t} alt="" width={96} height={96} decoding="async" /> : <b aria-hidden="true">{monogramOf(menu)}</b>}
            </div>
            <h1 className="cover__title" data-len={titleLen}>
              {title}
            </h1>
            {tagline ? <p className="cover__tagline">{tagline}</p> : null}
            <div className="cover__meta">
              <CoverStatus kit={kit} />
              {table ? <span className="cover__chip">{t(kit.core, 'table', { n: kit.num(table) })}</span> : null}
            </div>
            <button type="button" className="cover__open" ref={openBtn} onClick={() => void open()}>
              <RIcon id="i-book" />
              {d.openMenu}
            </button>
            {canDrag ? (
              <span className="cover__hint" aria-hidden="true">
                <RIcon id="d-arrow" className="cover__arrow" dir />
                {d.coverHint}
              </span>
            ) : null}
          </div>
        </div>
        <div className="cover__face cover__back" aria-hidden="true">
          <div className="cover__back-pattern" />
          <h3>{d.coverWelcome}</h3>
          <p>{lining}</p>
          <div className="cover__shade" />
        </div>
      </div>
    </div>
  );
}

export function BackCover({ kit, onClose }: { kit: Kit; onClose: () => void }) {
  const { place, display } = kit.menu.index;
  const { d } = kit;
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    toast(d.copied);
  };
  return (
    <footer className="back-cover">
      <div className="back-cover__pattern" aria-hidden="true" />
      <h2 className="back-cover__end">{d.endTitle}</h2>
      {place.priceNote || display.averagePrice ? (
        <p className="back-cover__lead">{[pickStr(place.priceNote, place.priceNoteL2, kit.menu.lang), display.averagePrice ? d.averagePrice : null].filter(Boolean).join(' ')}</p>
      ) : null}
      <InfoList
        menu={kit.menu}
        labels={{ address: d.address, map: d.map, hours: d.hours, call: d.call, wifi: d.wifi, copy: d.copy, whatsapp: 'WhatsApp' }}
        onCopy={copy}
      />
      <Socials menu={kit.menu} websiteLabel={d.website} />
      <button type="button" className="btn back-cover__close" onClick={onClose}>
        <RIcon id="i-book" />
        {d.closeMenu}
      </button>
      <p className="powered">{d.powered}</p>
    </footer>
  );
}
