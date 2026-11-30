'use client';
/**
 * restaurant template entry (lazy chunk; plan §2.2, §9.4), assembled as
 * design.html L2925–2996: the front cover (once per session), the book
 * (header, offers, category rail, sections, back cover), the item sheet,
 * the picks tray + sheet, the waiter view, the index and search sheets, the
 * scroll spy, the quick-view switch, and the 3D non-item moments (cover,
 * pageTurn on category jumps, langFlip). Nothing here may be imported by
 * another template (plan §9.1).
 * The item sheet follows the URL: opening pushes `/item/<id>`, closing goes
 * back (or replaces a deep link with the menu root), so the browser's back
 * button closes it and every item has a shareable URL.
 */
import './tokens.css';
import './restaurant.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { availabilityView } from '@/src/core/availability';
import { trackCategory, trackItem } from '@/src/core/beacon';
import { dirOf, langLabel } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { getRoute, navigate, pathFor, subscribeRoute } from '@/src/core/router';
import { loadCategory, loadItem, visibleCategories } from '@/src/core/snapshot/load';
import { setLang, useMenu, type MenuData } from '@/src/core/store';
import type { Lang } from '@/src/core/types';
import { flyTo } from '@/src/ui/fly';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { toast, ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { flash, langFlip, pageTurn, trayBump, type LangFace } from './anim';
import { BackCover, MenuCover, coverSeen } from './cover';
import { itemsCount, rdict, rt } from './dict';
import { AppHeader, CategoryRail, IndexSheet, type RailCat } from './header';
import { MenuSection, offerItemIds, sectionItems } from './items';
import { RActions, R_SPRITE, doodleOf, kitOf, stickyOffset, type Kit, type KitActions } from './kit';
import { OfferStrip } from './offers';
import { TopStrip, topIds } from './top';
import { SearchSheet } from './search';
import { ItemSheet } from './sheet';
import { PicksSheet, PicksTray, Waiter } from './tray';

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

/** Face of the language card (design langFlip): big letter, language name, hint, in that language's direction. */
function langFace(menu: MenuData, lang: Lang): LangFace {
  const code = lang === 'ar' ? 'ar' : (menu.index.lang.l2 ?? 'en');
  const d = rdict(lang);
  return {
    big: lang === 'ar' ? 'ع' : code.charAt(0).toUpperCase() + code.slice(1, 2),
    word: lang === 'ar' ? d.langName : langLabel(code),
    hint: d.langFlipHint,
    dir: dirOf(code),
    lang: code,
  };
}

function RestaurantBook({ menu }: { menu: MenuData }) {
  const route = useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const [quick, setQuick] = useState(false);
  const [sheet, setSheet] = useState<'index' | 'search' | 'picks' | null>(null);
  const [waiter, setWaiter] = useState(false);
  // front cover: once per session (I-14); item / category links land on what was shared
  const [cover, setCover] = useState<'open' | 'closing' | null>(() => {
    const r = getRoute();
    return r.itemId || r.catId || coverSeen(menu.slug) ? null : 'open';
  });
  const [active, setActive] = useState<string | null>(null);
  const spyLock = useRef(0);
  const seen = useRef(new Set<string>());
  const pages = useRef<HTMLElement>(null);
  const tray = useRef<HTMLButtonElement>(null);
  const pushed = useRef(false);
  const arrivalItem = useRef(getRoute().itemId);
  const flipping = useRef(false);
  const sheetRef = useRef(sheet);
  useEffect(() => {
    sheetRef.current = sheet;
  }, [sheet]);

  /** Opens an item sheet: pushes `/item/<id>` (after closing another sheet first). */
  const openItem = useCallback((id: string) => {
    const go = () => {
      pushed.current = true;
      navigate({ itemId: id });
    };
    if (sheetRef.current) {
      setSheet(null);
      setTimeout(go, durBase());
    } else go();
  }, []);

  /** After a cart add: toast, flyToTray from the tapped photo / button, then trayBump. */
  const added = useCallback((from: Element | null, img: string | null) => {
    toast(rdict(document.documentElement.lang === 'ar' ? 'ar' : 'l2').added);
    const t = tray.current;
    const bag = t?.querySelector('.tray__bag');
    if (!t || !bag) return;
    // measure the bag where it will be (the tray may still be sliding in), as the design does
    const prevTransition = t.style.transition;
    const prevTransform = t.style.transform;
    t.style.transition = 'none';
    t.style.transform = 'none';
    const rect = bag.getBoundingClientRect();
    t.style.transform = prevTransform;
    void t.offsetWidth;
    t.style.transition = prevTransition;
    void flyTo(from, rect, img).then(() => trayBump(t));
  }, []);

  const kit = useMemo(() => kitOf(menu), [menu]);
  const actions: KitActions = useMemo(() => ({ open: openItem, added }), [openItem, added]);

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
  const topItems = useMemo(() => topIds(menu), [menu]);
  const catsKey = cats.map((c) => c.cat.id).join(',');
  const current = active ?? cats[0]?.cat.id ?? null;
  const latest = useRef({ kit, cats, current });
  useEffect(() => {
    latest.current = { kit, cats, current };
  }, [kit, cats, current]);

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
        () => {
          if (Date.now() < spyLock.current) return;
          // design L2970: the current category is the last section that has passed the line (also right after a jump
          // that skips sections, e.g. straight to the page end); the observer is only the trigger
          let id: string | undefined;
          document.querySelectorAll<HTMLElement>('.menu-section').forEach((s) => {
            if (s.getBoundingClientRect().top <= top) id = s.dataset.cat;
          });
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

  /** Plain jump to a section (deep link `/c/<id>`). */
  const scrollToCat = useCallback(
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

  /** Chip / index jump: the chapter page turns over the book while the content moves (pageTurn). */
  const goTo = useCallback(
    (id: string) => {
      const { kit: k, cats: list, current: cur } = latest.current;
      const at = list.findIndex((c) => c.cat.id === id);
      const rc = list[at];
      if (!rc) return;
      const forward = at >= list.findIndex((c) => c.cat.id === cur);
      const items = sectionItems(k.menu, rc.cat);
      spyLock.current = Date.now() + 1500;
      markActive(id);
      trackCategory(id);
      void loadCategory(id);
      void pageTurn(
        {
          num: rt(k.d, 'page', { n: k.num(rc.page) }),
          title: k.text(rc.cat.name),
          count: items ? itemsCount(items.length, k.menu.lang, k.num) : null,
          icon: doodleOf(rc.cat.icon),
          img: rc.cat.img?.t ?? null,
        },
        forward,
        () => {
          spyLock.current = Date.now() + 700;
          const sec = document.getElementById(`sec-${id}`);
          if (sec) scrollToEl(sec);
        },
      );
    },
    [markActive],
  );

  /** Scrolls to an item's row (deep link behind its sheet; `withFlash` for arrivals from elsewhere). */
  const goToItem = useCallback(
    async (itemId: string, withFlash = true) => {
      const it = await loadItem(itemId);
      if (!it) return;
      whenRendered(`#item-${itemId}`, (el) => {
        spyLock.current = Date.now() + 700;
        markActive(it.cat);
        scrollToEl(el, 8);
        if (withFlash) flash(el);
      });
    },
    [markActive],
  );

  // deep links: /c/<id> scrolls to its section; /item/<id> scrolls to its row and opens its sheet
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !route) return;
    arrived.current = true;
    if (route.itemId) void goToItem(route.itemId, false);
    else if (route.catId) {
      const id = route.catId;
      void loadCategory(id).then(() => whenRendered(`#sec-${id}`, () => scrollToCat(id)));
    }
  }, [route, scrollToCat, goToItem]);

  // the item sheet follows /item/<id>; an id that is not in the menu falls back to the root
  const itemId = route?.itemId ?? null;
  const sheetItem = (itemId && menu.items[itemId]) || null;
  const itemKnown = !!sheetItem;
  useEffect(() => {
    if (!itemId || itemKnown) return;
    let live = true;
    void loadItem(itemId).then((it) => {
      if (live && !it && getRoute().itemId === itemId) navigate({}, { replace: true });
    });
    return () => {
      live = false;
    };
  }, [itemId, itemKnown]);
  useEffect(() => {
    if (!itemId) pushed.current = false;
  }, [itemId]);
  const shownId = sheetItem && !cover ? sheetItem.id : null;
  const trackRef = useRef({ menu });
  useEffect(() => {
    trackRef.current = { menu };
  }, [menu]);
  useEffect(() => {
    const m = trackRef.current.menu;
    const it = shownId ? m.items[shownId] : null;
    if (it) trackItem(it.id, !availabilityView(m, it).orderable);
  }, [shownId]);
  const closeItem = useCallback(() => {
    const id = getRoute().itemId;
    if (!id) return;
    if (pushed.current || id !== arrivalItem.current) {
      pushed.current = false;
      window.history.back();
    } else {
      arrivalItem.current = null;
      navigate({}, { replace: true });
    }
  }, []);
  const shareUrl = useCallback(() => window.location.origin + pathFor(getRoute(), { itemId: getRoute().itemId }), []);

  // language switch: langFlip covers the page while the language changes; the reading position is kept (design setLang)
  const anchor = useRef<{ id: string; ratio: number } | null>(null);
  const switchLang = () => {
    if (flipping.current) return;
    flipping.current = true;
    const from = menu.lang;
    const to: Lang = from === 'ar' ? 'l2' : 'ar';
    void langFlip(langFace(menu, from), langFace(menu, to), () => {
      const cur = latest.current.current;
      const sec = cur ? document.getElementById(`sec-${cur}`) : null;
      anchor.current = sec && cur ? { id: cur, ratio: (stickyOffset() - sec.getBoundingClientRect().top) / Math.max(1, sec.offsetHeight) } : null;
      setLang(to);
    }).finally(() => {
      flipping.current = false;
    });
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
  const table = route?.table ?? null;
  const closeWaiter = useCallback(() => setWaiter(false), []);

  return (
    <RActions value={actions}>
      <SpriteDefs of={UI_SPRITE} />
      <SpriteDefs of={R_SPRITE} />
      <div className="stage" data-app-root="">
        <div className={`book paper${quick ? ' view-quick' : ''}`}>
          <AppHeader kit={kit} table={table} onSearch={() => setSheet('search')} onLang={switchLang} />
          <OfferStrip kit={kit} />
          <TopStrip kit={kit} catIndex={catIndex} />
          <CategoryRail kit={kit} cats={cats} active={current} quick={quick} onGo={goTo} onIndex={() => setSheet('index')} onToggleView={toggleView} />
          <main className="pages" ref={pages}>
            {cats.map(({ cat, page }) => (
              <MenuSection key={cat.id} kit={kit} cat={cat} catIndex={catIndex.get(cat.id) ?? 0} page={page} compact={quick} offerItems={offerItems} topItems={topItems} />
            ))}
          </main>
          <BackCover kit={kit} onClose={() => setCover('closing')} />
        </div>
        <PicksTray kit={kit} ref={tray} onOpen={() => setSheet('picks')} />
      </div>
      <IndexSheet kit={kit} open={sheet === 'index'} cats={cats} active={current} onClose={() => setSheet(null)} onGo={(id) => closeThen(() => goTo(id))} />
      <SearchSheet kit={kit} open={sheet === 'search'} onClose={() => setSheet(null)} onPick={openItem} />
      <PicksSheet kit={kit} open={sheet === 'picks'} table={table} onClose={() => setSheet(null)} onWaiter={() => closeThen(() => setWaiter(true))} />
      <ItemSheet
        kit={kit}
        item={shownId ? sheetItem : null}
        catIndex={sheetItem ? (catIndex.get(sheetItem.cat) ?? 0) : 0}
        onClose={closeItem}
        onAdded={(from, img) => {
          added(from, img);
          closeItem();
        }}
        shareUrl={shareUrl}
      />
      {waiter ? <WaiterLayer kit={kit} table={table} trayRef={tray} onClose={closeWaiter} /> : null}
      {cover ? <MenuCover key={cover} kit={kit} table={table} closing={cover === 'closing'} onOpened={() => setCover(null)} /> : null}
      <ToastHost />
    </RActions>
  );
}

/** The waiter view with the book behind it inert; focus returns to the tray. */
function WaiterLayer({ kit, table, trayRef, onClose }: { kit: Kit; table: number | null; trayRef: RefObject<HTMLButtonElement | null>; onClose: () => void }) {
  useEffect(() => {
    const roots = document.querySelectorAll<HTMLElement>('[data-app-root]');
    roots.forEach((el) => el.setAttribute('inert', ''));
    const t = trayRef.current;
    return () => {
      roots.forEach((el) => el.removeAttribute('inert'));
      t?.focus({ preventScroll: true });
    };
  }, [trayRef]);
  return <Waiter kit={kit} table={table} onClose={onClose} />;
}
