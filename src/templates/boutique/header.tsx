'use client';
/**
 * boutique chrome (design.html L1384–1397, L1431–1440, L1623–1630):
 * - WardrobeBar: sticky 60px dark-oak bar with brass plaque (D20 size-step fit
 *   measured once per pitfall 28, zero overflow at 320px), search, language, bag.
 * - DeptSwitch: shown only with ≥ 2 published types (D12).
 * - DrawerNav: sticky 66px oak strip of drawer fronts (`drawerPeek`, M8).
 * - Footer (`WardrobePlinth`): dark oak plinth, brass plaque, `price_note`
 *   (no demo lead, D18), shared InfoList (with Wi-Fi D28, RTL alignment
 *   pitfall 22), Socials (with website D28), powered-by.
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { pickStr } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import type { Category, MenuType } from '@/src/core/types';
import { Icon } from '@/src/ui/icon';
import { InfoList, Socials } from '@/src/ui/info';
import { toast } from '@/src/ui/toast';
import { LxIcon, placeName, useStripArrows, type Kit } from './kit';
import { SearchBox } from './search';

/** Brass plaque (D20): steps font size 22 → 18 → 16 px once on bar, wraps 2 lines on intro/footer. */
export function BrassPlaque({ name, latin, bar }: { name: string; latin: string | null; bar?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!bar) return;
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      // Measure at current size and scale cleanly (pitfall 28: never write then read mid-transition)
      const avail = el.parentElement ? Math.max(80, el.parentElement.clientWidth - 28) : 200;
      const cs = parseFloat(getComputedStyle(el).fontSize) || 22;
      const ratio = el.scrollWidth > 0 ? (el.scrollWidth * (22 / cs)) : 0;
      const step = ratio > avail * 1.18 ? 'sm' : ratio > avail ? 'md' : 'lg';
      el.dataset.fit = step;
    };
    fit();
    window.addEventListener('resize', fit);
    document.fonts?.ready.then(fit, () => {});
    return () => window.removeEventListener('resize', fit);
  }, [name, bar]);
  return (
    <div className={`lx-plaque${bar ? ' lx-plaque--bar' : ''}`} data-component="BrassPlaque">
      <b ref={ref} data-fit="lg">
        {name}
      </b>
      {latin ? <small>{latin}</small> : null}
    </div>
  );
}

export function WardrobeBar({
  kit,
  bagCount,
  bagTotal,
  onSearch,
  onPickItem,
  onLang,
  onBag,
}: {
  kit: Kit;
  bagCount: number;
  bagTotal: string | null;
  onSearch: () => void;
  onPickItem: (itemId: string) => void;
  onLang: () => void;
  onBag: () => void;
}) {
  const { menu, d, num } = kit;
  const l2 = menu.index.lang.l2;
  const langShort = menu.lang === 'ar' ? (l2 ?? 'en').toUpperCase() : 'ع';
  return (
    <header className="lx-bar" data-component="WardrobeBar">
      <div className="lx-bar__in">
        <div className="lx-bar__side">
          <button type="button" className="lx-ib lx-ib--search" aria-label={d.search} onClick={onSearch}>
            <Icon id="i-search" />
          </button>
          <SearchBox kit={kit} onPick={onPickItem} />
          {l2 ? (
            <button
              type="button"
              className="lx-langbtn lx-langbtn--phone"
              aria-label={menu.lang === 'ar' ? 'English' : 'العربية'}
              onClick={onLang}
            >
              {langShort}
            </button>
          ) : null}
        </div>
        <BrassPlaque name={placeName(menu)} latin={menu.index.place.latin} bar />
        <div className="lx-bar__side lx-bar__side--end">
          {l2 ? (
            <button
              type="button"
              className="lx-langbtn lx-langbtn--desk"
              aria-label={menu.lang === 'ar' ? 'English' : 'العربية'}
              onClick={onLang}
            >
              {langShort}
            </button>
          ) : null}
          <button type="button" className="lx-ib lx-ib--bag" aria-label={d.bag} onClick={onBag}>
            <LxIcon id="lx-bag" />
            {bagCount > 0 ? <span className="lx-ib__dot" aria-hidden="true">{num(bagCount)}</span> : null}
          </button>
          <button type="button" className="lx-bar__bag" aria-label={d.bag} onClick={onBag}>
            <span className="lx-bar__bag-ic">
              <LxIcon id="lx-bag" />
              {bagCount > 0 ? <span className="lx-bar__bag-n" aria-hidden="true">{num(bagCount)}</span> : null}
            </span>
            <span className="lx-bar__bag-lbl">{d.bag}</span>
            {bagTotal ? <span className="lx-bar__bag-tot">{bagTotal}</span> : null}
          </button>
        </div>
      </div>
    </header>
  );
}

export function DeptSwitch({
  kit,
  types,
  value,
  onChange,
}: {
  kit: Kit;
  types: MenuType[];
  value: string | null;
  onChange: (typeId: string | null) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const arrows = useStripArrows(scrollerRef, `${types.length}:${kit.menu.lang}`);
  useEffect(() => {
    const sc = scrollerRef.current;
    const active = sc?.querySelector<HTMLElement>('button[aria-pressed="true"]');
    if (!sc || !active) return;
    const d = active.getBoundingClientRect();
    const r = sc.getBoundingClientRect();
    if (d.left < r.left || d.right > r.right) {
      sc.scrollBy({
        left: d.left + d.width / 2 - (r.left + r.width / 2),
        behavior: readMotionTier() === 'none' ? 'instant' : 'smooth',
      });
    }
  }, [value]);
  if (types.length < 2) return null;
  const overflow = arrows.start || arrows.end;
  return (
    <div className={`lx-dept-wrap${overflow ? ' is-overflow' : ''}`} data-component="DeptSwitch">
      {overflow ? (
        <button
          type="button"
          className="lx-dept__arr lx-dept__arr--start"
          aria-label={kit.d.back}
          disabled={!arrows.start}
          onClick={() => arrows.step(-1)}
        >
          <Icon id="i-chev" dir />
        </button>
      ) : null}
      <div className="lx-dept" ref={scrollerRef} role="group" aria-label={kit.d.departments}>
        <button type="button" aria-pressed={value === null} onClick={() => onChange(null)}>
          {kit.d.allDept}
        </button>
        {types.map((t) => (
          <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
            {kit.text(t.name)}
          </button>
        ))}
      </div>
      {overflow ? (
        <button
          type="button"
          className="lx-dept__arr"
          aria-label={kit.d.departments}
          disabled={!arrows.end}
          onClick={() => arrows.step(1)}
        >
          <Icon id="i-chev" dir />
        </button>
      ) : null}
    </div>
  );
}

export function DrawerNav({
  kit,
  cats,
  active,
  onSelect,
  scrollerRef,
}: {
  kit: Kit;
  cats: Category[];
  active: string | null;
  onSelect: (catId: string) => void;
  scrollerRef: RefObject<HTMLElement | null>;
}) {
  const arrows = useStripArrows(scrollerRef, `${cats.length}:${kit.menu.lang}`);
  if (!cats.length) return null;
  return (
    <div className="lx-drawers-wrap">
      <button
        type="button"
        className="lx-strip-arrow lx-strip-arrow--start"
        aria-label={kit.d.back}
        disabled={!arrows.start}
        onClick={() => arrows.step(-1)}
      >
        <Icon id="i-chev" dir />
      </button>
      <nav className="lx-drawers" id="lx-drawers" ref={scrollerRef} aria-label={kit.d.sections} data-component="DrawerNav">
        {cats.map((c) => (
          <button
            key={c.id}
            type="button"
            className="lx-dfront"
            data-cat={c.id}
            aria-current={c.id === active ? 'true' : undefined}
            onClick={() => onSelect(c.id)}
          >
            <span className="lx-dfront__label">{kit.text(c.name)}</span>
            <i className="lx-dfront__knob" aria-hidden="true" />
          </button>
        ))}
      </nav>
      <button
        type="button"
        className="lx-strip-arrow lx-strip-arrow--end"
        aria-label={kit.d.sections}
        disabled={!arrows.end}
        onClick={() => arrows.step(1)}
      >
        <Icon id="i-chev" dir />
      </button>
    </div>
  );
}

export function Footer({ kit, onCloseWardrobe }: { kit: Kit; onCloseWardrobe?: () => void }) {
  const { menu, d } = kit;
  const { place } = menu.index;
  const note = pickStr(place.priceNote, place.priceNoteL2, menu.lang);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => toast(d.copied),
      () => toast(d.copied),
    );
  };
  return (
    <footer className="lx-footer" data-component="WardrobePlinth">
      <div className="lx-footer__in">
        <BrassPlaque name={placeName(menu)} latin={place.latin} />
        {note ? <p className="lx-footer__note">{note}</p> : null}
        <InfoList
          menu={menu}
          labels={{
            address: d.address,
            map: d.map,
            hours: d.hours,
            call: d.call,
            wifi: d.wifi,
            copy: d.copy,
            whatsapp: d.whatsapp,
          }}
          onCopy={copy}
        />
        <Socials menu={menu} websiteLabel={d.website} />
        {onCloseWardrobe ? (
          <button type="button" className="lx-btn lx-footer__close" onClick={onCloseWardrobe}>
            {d.closeWard}
          </button>
        ) : null}
        <p className="lx-footer__powered">{d.powered}</p>
      </div>
    </footer>
  );
}
