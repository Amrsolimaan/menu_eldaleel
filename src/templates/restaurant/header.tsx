'use client';
/**
 * AppHeader, CategoryRail and IndexSheet (design L290–304, L354–371,
 * L573–580, L2522–2546, L2730–2739).
 * - Logo: the real `place.logo` replaces the monogram (I-3).
 * - Status: open / closed from the published hours on the venue clock; no
 *   hours → no status at all (D-1, no fake "open now").
 * - Table chip only with `?table=`; language button only when the menu has l2.
 * - A category without an icon shows no icon (and no placeholder).
 */
import { useEffect, useRef } from 'react';
import { openState } from '@/src/core/hours';
import { langLabel, t } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { Icon } from '@/src/ui/icon';
import { Sheet } from '@/src/ui/sheet';
import type { Category } from '@/src/core/types';
import { itemsCount } from './dict';
import { sectionItems } from './items';
import { RIcon, ScrollStrip, doodleOf, monogramOf, placeName, type Kit } from './kit';

export type RailCat = { cat: Category; page: number };

function Status({ kit }: { kit: Kit }) {
  const { place } = kit.menu.index;
  const s = openState(place.hours, place.tz);
  if (!s.known) return null;
  const sep = kit.menu.lang === 'ar' ? '، ' : ', ';
  const text = s.open
    ? `${kit.core.openNow}${sep}${t(kit.core, 'closesAt', { t: kit.time(s.closesAt) })}`
    : `${kit.d.closedNow}${s.opensAt ? ` · ${t(kit.core, 'opensAt', { t: kit.time(s.opensAt) })}` : ''}`;
  return (
    <span className={`brand__status${s.open ? '' : ' is-closed'}`}>
      <i className="dot" />
      {text}
    </span>
  );
}

export function AppHeader({ kit, table, onSearch, onLang }: { kit: Kit; table: number | null; onSearch: () => void; onLang: () => void }) {
  const { index, lang } = kit.menu;
  const logo = index.place.logo;
  const l2 = index.lang.l2;
  const target = lang === 'ar' ? (l2 ?? 'en') : 'ar';
  return (
    <header className="app-header">
      <div className="brand">
        <span className={`brand__logo${logo ? ' brand__logo--img' : ''}`} aria-hidden="true">
          {logo ? <img src={logo.t} alt="" width={42} height={42} decoding="async" /> : monogramOf(kit.menu)}
        </span>
        <div className="brand__text">
          <h1 className="brand__name">{placeName(kit.menu)}</h1>
          <Status kit={kit} />
        </div>
      </div>
      <div className="app-header__actions">
        {table ? <span className="table-chip">{t(kit.core, 'table', { n: kit.num(table) })}</span> : null}
        <button type="button" className="icon-btn" aria-label={kit.d.search} onClick={onSearch}>
          <Icon id="i-search" />
        </button>
        {l2 ? (
          <button type="button" className="lang-btn" aria-label={langLabel(target)} lang={target} onClick={onLang}>
            {lang === 'ar' ? target.toUpperCase() : 'ع'}
          </button>
        ) : null}
      </div>
    </header>
  );
}

function ChipMark({ cat }: { cat: Category }) {
  const doodle = doodleOf(cat.icon);
  if (doodle) return <RIcon id={doodle} />;
  if (cat.img) return <img className="chip__img" src={cat.img.t} alt="" width={22} height={22} loading="lazy" decoding="async" />;
  return null;
}

export function CategoryRail({
  kit,
  cats,
  active,
  quick,
  onGo,
  onIndex,
  onToggleView,
}: {
  kit: Kit;
  cats: RailCat[];
  active: string | null;
  quick: boolean;
  onGo: (id: string) => void;
  onIndex: () => void;
  onToggleView: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  // keep the active chip centred (design scrollRailTo)
  useEffect(() => {
    const sc = scroller.current;
    const chip = sc?.querySelector<HTMLElement>(`.chip[data-cat="${active}"]`);
    if (!sc || !chip) return;
    const c = chip.getBoundingClientRect();
    const r = sc.getBoundingClientRect();
    sc.scrollBy({ left: c.left + c.width / 2 - (r.left + r.width / 2), behavior: readMotionTier() === 'none' ? 'instant' : 'smooth' });
  }, [active]);
  return (
    <nav className="rail" aria-label={kit.d.index}>
      <button type="button" className="rail__tool" aria-label={kit.d.index} onClick={onIndex}>
        <RIcon id="i-index" />
      </button>
      <ScrollStrip
        className="rail__wrap"
        scrollerClassName="rail__scroller"
        scrollerRef={scroller}
        prevLabel={kit.d.prevCats}
        nextLabel={kit.d.nextCats}
        watchKey={`${kit.menu.lang}:${cats.length}`}
      >
        {cats.map(({ cat }) => {
          const on = cat.id === active;
          return (
            <button key={cat.id} type="button" className={`chip${on ? ' is-active' : ''}`} data-cat={cat.id} aria-current={on ? 'true' : undefined} onClick={() => onGo(cat.id)}>
              <ChipMark cat={cat} />
              {kit.text(cat.name)}
              {/* design L2543: the scribble sits in its own span, a zero-width flex item that adds the trailing 6px gap */}
              <span aria-hidden="true">
                <svg className="chip__scribble" viewBox="0 0 100 40" preserveAspectRatio="none">
                  <path pathLength={1} d="M9 31C3 20 22 6 52 5c30-1 46 8 45 18-1 11-24 15-48 15C24 38 4 33 4 23 4 15 20 8 40 7" />
                </svg>
              </span>
            </button>
          );
        })}
      </ScrollStrip>
      <button type="button" className="rail__tool" aria-pressed={quick} aria-label={quick ? kit.d.photoView : kit.d.quickView} title={quick ? kit.d.photoView : kit.d.quickView} onClick={onToggleView}>
        <RIcon id={quick ? 'i-photos' : 'i-quick'} />
      </button>
    </nav>
  );
}

export function IndexSheet({ kit, open, cats, active, onClose, onGo }: { kit: Kit; open: boolean; cats: RailCat[]; active: string | null; onClose: () => void; onGo: (id: string) => void }) {
  return (
    <Sheet open={open} onClose={onClose} label={kit.d.index} plain closeLabel={kit.d.close}>
      <div className="sheet__scroll">
        <div className="sheet__head-plain">
          <h2 className="sheet__title">{kit.d.index}</h2>
        </div>
        <ol className="toc">
          {cats.map(({ cat, page }) => {
            const items = sectionItems(kit.menu, cat);
            const doodle = doodleOf(cat.icon);
            return (
              <li key={cat.id}>
                <button type="button" className={cat.id === active ? 'is-current' : undefined} onClick={() => onGo(cat.id)}>
                  {doodle ? (
                    <span className="toc__icon">
                      <RIcon id={doodle} />
                    </span>
                  ) : null}
                  <span>
                    <span className="toc__name">{kit.text(cat.name)}</span>
                    {items ? (
                      <>
                        <br />
                        <span className="toc__count">{itemsCount(items.length, kit.menu.lang, kit.num)}</span>
                      </>
                    ) : null}
                  </span>
                  <i className="leader" aria-hidden="true" />
                  <span className="toc__page">{kit.num(page)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </Sheet>
  );
}
