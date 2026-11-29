'use client';
/**
 * restaurant template entry (lazy chunk; plan §2.2, §9.4). W3 = browse: the
 * book (header, offers, category rail, sections, back cover), the index and
 * search sheets, the scroll spy and the language / quick-view switches,
 * assembled as design.html L2925–2996. W4 adds the cover, item sheet, picks
 * tray, waiter view and the 3D moments. Nothing here may be imported by
 * another template (plan §9.1).
 */
import './tokens.css';
import './restaurant.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { trackCategory } from '@/src/core/beacon';
import { readMotionTier } from '@/src/core/motion';
import { getRoute, subscribeRoute } from '@/src/core/router';
import { loadCategory, loadItem, visibleCategories } from '@/src/core/snapshot/load';
import { setLang, useMenu, type MenuData } from '@/src/core/store';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { flash } from './anim';
import { BackCover } from './cover';
import { AppHeader, CategoryRail, IndexSheet, type RailCat } from './header';
import { MenuSection, offerItemIds, sectionItems } from './items';
import { R_SPRITE, kitOf, stickyOffset } from './kit';
import { OfferStrip } from './offers';
import { SearchSheet } from './search';

export default function RestaurantShell({ children }: TemplateShellProps) {
  const menu = useMenu();
  // While the menu loads the boundary shows the first-visit skeleton it was given.
  if (!menu) return <>{children}</>;
  return <RestaurantBook menu={menu} />;
}

const durBase = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-base')) || 260;
const scrollToEl = (el: Element, extra = 0) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stickyOffset() - extra, behavior: 'instant' });

/** Waits (≤ ~1 s) for an element that appears after the next renders. */
function whenRendered(selector: string, then: (el: Element) => void, tries = 60): void {
  const el = document.querySelector(selector);
  if (el) return then(el);
  if (tries > 0) requestAnimationFrame(() => whenRendered(selector, then, tries - 1));
}

function RestaurantBook({ menu }: { menu: MenuData }) {
  const kit = useMemo(() => kitOf(menu), [menu]);
  const route = useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const [quick, setQuick] = useState(false);
  const [sheet, setSheet] = useState<'index' | 'search' | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const spyLock = useRef(0);
  const seen = useRef(new Set<string>());
  const pages = useRef<HTMLElement>(null);

  // categories on the book's pages: visible now, and not empty once loaded
  const cats: RailCat[] = useMemo(
    () =>
      visibleCategories(menu)
        .filter((c) => {
          const items = sectionItems(menu, c);
          return items === null || items.length > 0;
        })
        .map((cat, i) => ({ cat, page: i + 1 })),
    [menu],
  );
  const catIndex = useMemo(() => new Map(menu.index.categories.map((c, i) => [c.id, i])), [menu.index.categories]);
  const offerItems = useMemo(() => offerItemIds(menu), [menu]);
  const catsKey = cats.map((c) => c.cat.id).join(',');
  const current = active ?? cats[0]?.cat.id ?? null;

  const markActive = useCallback((id: string) => {
    setActive(id);
    if (!seen.current.has(id)) {
      seen.current.add(id);
      trackCategory(id);
    }
  }, []);

  // scroll spy (I-10): the section under the line just below the sticky bars
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let io: IntersectionObserver | null = null;
    const build = () => {
      io?.disconnect();
      const top = stickyOffset() + 12;
      io = new IntersectionObserver(
        (entries) => {
          if (Date.now() < spyLock.current) return;
          const hit = entries.find((e) => e.isIntersecting);
          const id = hit && (hit.target as HTMLElement).dataset.cat;
          if (id) markActive(id);
        },
        { rootMargin: `-${top}px 0px -${Math.max(0, window.innerHeight - top - 1)}px 0px` },
      );
      document.querySelectorAll('.menu-section').forEach((s) => io!.observe(s));
    };
    build();
    window.addEventListener('resize', build);
    return () => {
      window.removeEventListener('resize', build);
      io?.disconnect();
    };
  }, [catsKey, quick, menu.shards, markActive]);

  const goTo = useCallback(
    (id: string) => {
      spyLock.current = Date.now() + 700;
      markActive(id);
      trackCategory(id);
      const sec = document.getElementById(`sec-${id}`);
      if (sec) scrollToEl(sec);
      void loadCategory(id);
    },
    [markActive],
  );

  const goToItem = useCallback(
    async (itemId: string) => {
      const it = await loadItem(itemId);
      if (!it) return;
      whenRendered(`#item-${itemId}`, (el) => {
        spyLock.current = Date.now() + 700;
        markActive(it.cat);
        scrollToEl(el, 8);
        flash(el);
      });
    },
    [markActive],
  );

  // deep links: /c/<id> scrolls to its section, /item/<id> to its row (the item sheet is W4)
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !route) return;
    arrived.current = true;
    if (route.itemId) void goToItem(route.itemId);
    else if (route.catId) {
      const id = route.catId;
      void loadCategory(id).then(() => whenRendered(`#sec-${id}`, () => goTo(id)));
    }
  }, [route, goTo, goToItem]);

  // language switch keeps the reading position (design setLang); the 3D langFlip is W4
  const anchor = useRef<{ id: string; ratio: number } | null>(null);
  const switchLang = () => {
    const sec = current ? document.getElementById(`sec-${current}`) : null;
    anchor.current = sec && current ? { id: current, ratio: (stickyOffset() - sec.getBoundingClientRect().top) / Math.max(1, sec.offsetHeight) } : null;
    setLang(menu.lang === 'ar' ? 'l2' : 'ar');
  };
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    const sec = a ? document.getElementById(`sec-${a.id}`) : null;
    if (a && sec) window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - stickyOffset() + a.ratio * sec.offsetHeight, behavior: 'instant' });
  }, [menu.lang]);

  // quick view toggle: same section stays in view, short fade (design toggleView)
  const toggleView = () => setQuick((q) => !q);
  const firstView = useRef(true);
  useLayoutEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    const sec = current ? document.getElementById(`sec-${current}`) : null;
    if (sec) scrollToEl(sec);
    if (readMotionTier() !== 'none') pages.current?.animate?.([{ opacity: 0.3 }, { opacity: 1 }], { duration: durBase() });
    // only on a view change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quick]);

  const closeThen = (fn: () => void) => {
    setSheet(null);
    setTimeout(fn, durBase());
  };

  return (
    <>
      <SpriteDefs of={UI_SPRITE} />
      <SpriteDefs of={R_SPRITE} />
      <div className="stage" data-app-root="">
        <div className={`book paper${quick ? ' view-quick' : ''}`}>
          <AppHeader kit={kit} table={route?.table ?? null} onSearch={() => setSheet('search')} onLang={switchLang} />
          <OfferStrip kit={kit} />
          <CategoryRail kit={kit} cats={cats} active={current} quick={quick} onGo={goTo} onIndex={() => setSheet('index')} onToggleView={toggleView} />
          <main className="pages" ref={pages}>
            {cats.map(({ cat, page }) => (
              <MenuSection key={cat.id} kit={kit} cat={cat} catIndex={catIndex.get(cat.id) ?? 0} page={page} compact={quick} offerItems={offerItems} />
            ))}
          </main>
          <BackCover kit={kit} />
        </div>
      </div>
      <IndexSheet kit={kit} open={sheet === 'index'} cats={cats} active={current} onClose={() => setSheet(null)} onGo={(id) => closeThen(() => goTo(id))} />
      <SearchSheet kit={kit} open={sheet === 'search'} onClose={() => setSheet(null)} onPick={(id) => closeThen(() => void goToItem(id))} />
      <ToastHost />
    </>
  );
}
