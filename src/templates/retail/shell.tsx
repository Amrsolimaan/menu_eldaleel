'use client';
/**
 * retail template entry (lazy chunk; plan §2.2, §9.4), assembled as design.html
 * RT.render (L3664): StoreBar, ShopHero, the leaflet block (offers, else the
 * «الأكثر طلبًا» leaflet), the sticky AisleRail, the «الأكثر طلبًا» shelf
 * (only when the leaflet shows offers), the aisles, the ShopFooter; the
 * ShopShutter intro over everything (once per session, skipped on deep links:
 * owner D19). Phone layout (< 768px) only: tablet / desktop, the register,
 * receipt and cashier view are W9. Nothing here may be imported by another
 * template (plan §9.1). The product sheet follows the URL (`/item/<id>`).
 */
import './tokens.css';
import './retail.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { availabilityView } from '@/src/core/availability';
import { trackCategory, trackItem } from '@/src/core/beacon';
import { useCart } from '@/src/core/cart';
import { langLabel } from '@/src/core/i18n';
import { readMotionTier } from '@/src/core/motion';
import { activeOffers, round2 } from '@/src/core/pricing';
import { getRoute, navigate, subscribeRoute } from '@/src/core/router';
import { loadCategory, loadItem, visibleCategories } from '@/src/core/snapshot/load';
import { setLang, useMenu, type MenuData } from '@/src/core/store';
import type { Category } from '@/src/core/types';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { toast, ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { aisleAccordion, flyToRegister, receiptFeed, registerBump, replay, shutterClose, shutterDrag, shutterOpen, tileFlip, type ShutterParts } from './anim';
import { productsCount } from './dict';
import { AisleRail, Footer, Hero, Shutter, StoreBar, markShutterSeen, shutterSeen } from './header';
import { AisleSection, StockCtx, TopShelf, useStocker } from './items';
import { R_SPRITE, RActions, ShelfColsCtx, catOfItem, countOf, kitOf, placeName, qtyText, sectionItems, stickyOffset, topItems, type Actions, type AddedInfo } from './kit';
import { OfferBlock } from './offers';
import { Cashier, ReceiptSheet, Register, RegisterPanel } from './register';
import { DirectorySheet, SearchBox, SearchSheet } from './search';
import { ProductSheet } from './sheet';

export default function RetailShell({ children }: TemplateShellProps) {
  const menu = useMenu();
  if (!menu) return <>{children}</>;
  return <RetailMenu menu={menu} />;
}

function whenRendered(selector: string, then: (el: Element) => void, tries = 60): void {
  const el = document.querySelector(selector);
  if (el) return then(el);
  if (tries > 0) requestAnimationFrame(() => whenRendered(selector, then, tries - 1));
}

/** Categories shown now: visible, and not empty once loaded. */
function liveCategories(menu: MenuData): Category[] {
  return visibleCategories(menu).filter((c) => {
    const items = sectionItems(menu, c);
    return items === null || items.length > 0;
  });
}

const scrollTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

function RetailMenu({ menu }: { menu: MenuData }) {
  const route = useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const cats = useMemo(() => liveCategories(menu), [menu]);
  const catsKey = cats.map((c) => c.id).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const kit = useMemo(() => kitOf(menu, cats), [menu, catsKey]);
  const kitRef = useRef(kit);
  useEffect(() => {
    kitRef.current = kit;
  }, [kit]);

  // ── shutter intro (owner D19) ──
  const [intro, setIntro] = useState<'closed' | 'closing' | null>(() => {
    const r = getRoute();
    return r.itemId || r.catId || shutterSeen(menu.slug) ? null : 'closed';
  });
  const [furledAtStart] = useState(() => intro !== null);
  const stocker = useStocker(intro === null);
  const scene = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const store = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLElement>(null);
  const awning = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const parts = (): ShutterParts | null =>
    scene.current && door.current && top.current ? { scene: scene.current, door: door.current, top: top.current, store: store.current, dim: dim.current, awning: awning.current } : null;

  const openShutter = useCallback(async (from = 0) => {
    const p = parts();
    if (!p || busy.current) return;
    busy.current = true;
    markShutterSeen(kitRef.current.menu.slug);
    await shutterOpen(p, from);
    busy.current = false;
    setIntro(null);
  }, []);

  // page behind the shutter: locked and inert (the shutter is a modal dialog)
  useLayoutEffect(() => {
    if (!intro) return;
    const roots = document.querySelectorAll<HTMLElement>('[data-app-root]');
    roots.forEach((el) => el.setAttribute('inert', ''));
    document.body.classList.add('is-locked');
    scene.current?.querySelector<HTMLElement>('.rt-door__cta')?.focus({ preventScroll: true });
    return () => {
      roots.forEach((el) => el.removeAttribute('inert'));
      document.body.classList.remove('is-locked');
    };
  }, [intro]);
  useEffect(() => {
    const p = intro ? parts() : null;
    if (!p) return;
    return shutterDrag(p, () => busy.current, (f) => void openShutter(f));
  }, [intro, openShutter]);
  // shutterClose: the shutter comes back open, then falls (design L3727)
  useLayoutEffect(() => {
    if (intro !== 'closing') return;
    const p = parts();
    if (!p) return;
    busy.current = true;
    void shutterClose(p).then(() => {
      busy.current = false;
    });
  }, [intro]);
  const closeShop = useCallback(() => {
    if (busy.current) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    setIntro('closing');
  }, []);

  // ── active aisle + scroll spy (I-10) ──
  const [active, setActive] = useState<string | null>(null);
  const current = active && cats.some((c) => c.id === active) ? active : (cats[0]?.id ?? null);
  const spyLock = useRef(0);
  const seen = useRef(new Set<string>());
  const rail = useRef<HTMLDivElement>(null);
  const markActive = useCallback((id: string) => {
    setActive((prev) => (prev === id ? prev : id));
    if (!seen.current.has(id)) {
      seen.current.add(id);
      trackCategory(id);
    }
  }, []);
  // signSwing + centre the sign (design setActive L3679; horizontal scroll only while rail is a horizontal bar)
  const first = useRef(true);
  useLayoutEffect(() => {
    const sc = rail.current;
    const chip = current && sc ? sc.querySelector<HTMLElement>(`.rt-signchip[data-aisle="${current}"]`) : null;
    if (!sc || !chip) return;
    if (!first.current && readMotionTier() !== 'none') replay(chip, 'is-swing');
    if (window.innerWidth < 1100) {
      const d = chip.getBoundingClientRect();
      const r = sc.getBoundingClientRect();
      sc.scrollBy({ left: d.left + d.width / 2 - (r.left + r.width / 2), behavior: first.current || readMotionTier() === 'none' ? 'instant' : 'smooth' });
    }
    first.current = false;
  }, [current]);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let io: IntersectionObserver | null = null;
    const build = () => {
      io?.disconnect();
      const line = stickyOffset() + 14;
      io = new IntersectionObserver(
        () => {
          if (Date.now() < spyLock.current) return;
          // design scroll spy (L3848): the last aisle above the line, else the first aisle
          const secs = document.querySelectorAll<HTMLElement>('.rt-aisle[data-aisle]');
          let id = secs[0]?.dataset.aisle;
          secs.forEach((s) => {
            if (s.getBoundingClientRect().top <= line) id = s.dataset.aisle;
          });
          if (id) markActive(id);
        },
        { rootMargin: `-${line}px 0px -${Math.max(0, window.innerHeight - line - 1)}px 0px` },
      );
      document.querySelectorAll('.rt-aisle[data-aisle]').forEach((s) => io!.observe(s));
    };
    build();
    window.addEventListener('resize', build);
    return () => {
      window.removeEventListener('resize', build);
      io?.disconnect();
    };
  }, [catsKey, menu.shards, markActive]);

  const scrollToAisle = (id: string) => {
    const s = document.getElementById(`rt-sec-${id}`);
    if (s) window.scrollTo({ top: scrollTop(s) - stickyOffset() + 6, behavior: 'instant' });
  };

  /** goAisle (design L3681): the accordion folds over the page, the jump happens under it. */
  const aisleBusy = useRef(false);
  const goAisle = useCallback(
    (id: string) => {
      const k = kitRef.current;
      const cat = k.menu.index.categories.find((c) => c.id === id);
      if (!cat || aisleBusy.current) return;
      aisleBusy.current = true;
      spyLock.current = Date.now() + 2500;
      markActive(id);
      void loadCategory(id);
      const n = countOf(k.menu, cat);
      void aisleAccordion(
        { word: k.d.aisleWord, no: k.num(k.aisle(id)), name: k.text(cat.name), count: n !== null ? productsCount(n, k.menu.lang, k.num) : null },
        () => whenRendered(`#rt-sec-${id}`, () => scrollToAisle(id)),
      ).finally(() => {
        aisleBusy.current = false;
        spyLock.current = Date.now() + 200;
      });
    },
    [markActive],
  );

  /** dealGo (design L3315): scroll to the product, then flash it. */
  const goItem = useCallback(
    (id: string) => {
      const k = kitRef.current;
      const cat = catOfItem(k.menu, id);
      if (!cat) return;
      spyLock.current = Date.now() + 1200;
      markActive(cat);
      void loadCategory(cat).then(() =>
        whenRendered(`#rt-p-${id}`, (el) => {
          const instant = readMotionTier() === 'none';
          window.scrollTo({ top: scrollTop(el) - stickyOffset() - 20, behavior: instant ? 'instant' : 'smooth' });
          setTimeout(() => replay(el, 'is-flash'), instant ? 0 : 600);
        }),
      );
    },
    [markActive],
  );

  // ── product sheet follows /item/<id>; register, receipt & cashier ──
  const cartLines = useCart();
  const [sheet, setSheet] = useState<'search' | 'dir' | 'receipt' | null>(null);
  const [cashier, setCashier] = useState(false);
  const pushed = useRef(false);
  const arrivalItem = useRef(getRoute().itemId);
  const openItem = useCallback((id: string) => {
    pushed.current = true;
    setSheet(null);
    navigate({ itemId: id });
  }, []);
  const added = useCallback((info: AddedInfo) => {
    const k = kitRef.current;
    toast(k.d.added);
    const img = info.img !== undefined ? info.img : (info.item.img?.t ?? null);
    const tint = k.tint(info.item.cat);
    const line = `${qtyText(k, info.item, info.qty)} × ${k.text(info.item.name)}`;
    const price = info.unit !== null ? k.money(round2(info.unit * info.qty)) : '';
    void flyToRegister(info.from, img, tint).then(() => {
      registerBump();
      receiptFeed(placeName(k.menu), line, price);
    });
  }, []);
  const actions: Actions = useMemo(() => ({ open: openItem, added, goAisle, goItem }), [openItem, added, goAisle, goItem]);

  // deep links: /c/<id> → its aisle; /item/<id> → its card (the sheet follows the URL)
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !route) return;
    arrived.current = true;
    if (route.itemId) {
      void loadItem(route.itemId).then((it) => {
        if (!it) return;
        whenRendered(`#rt-p-${it.id}`, (el) => {
          spyLock.current = Date.now() + 700;
          markActive(it.cat);
          window.scrollTo({ top: scrollTop(el) - stickyOffset() - 8, behavior: 'instant' });
        });
      });
    } else if (route.catId) {
      const id = route.catId;
      void loadCategory(id).then(() =>
        whenRendered(`#rt-sec-${id}`, () => {
          spyLock.current = Date.now() + 700;
          markActive(id);
          scrollToAisle(id);
        }),
      );
    }
  }, [route, markActive]);
  const itemId = route?.itemId ?? null;
  const sheetItem = (itemId && menu.items[itemId]) || null;
  const known = !!sheetItem;
  useEffect(() => {
    if (!itemId || known) return;
    let live = true;
    void loadItem(itemId).then((it) => {
      if (live && !it && getRoute().itemId === itemId) navigate({}, { replace: true });
    });
    return () => {
      live = false;
    };
  }, [itemId, known]);
  const shownId = sheetItem && !intro ? sheetItem.id : null;
  useEffect(() => {
    const m = kitRef.current.menu;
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

  // ── language: tileFlip, keeping the reading position (design setLang L3684) ──
  const anchor = useRef<{ id: string; ratio: number } | null>(null);
  const langBusy = useRef(false);
  const switchLang = () => {
    if (langBusy.current) return;
    langBusy.current = true;
    const to = menu.lang === 'ar' ? 'l2' : 'ar';
    const l2 = menu.index.lang.l2 ?? 'en';
    // design plate: «ع» / «En» and the target language name (I18N_RT[toLang].langName)
    const plate = to === 'ar' ? { big: 'ع', name: 'عربي' } : { big: l2.slice(0, 1).toUpperCase() + l2.slice(1, 2), name: langLabel(l2) };
    void tileFlip(plate, () => {
      const sec = current ? document.getElementById(`rt-sec-${current}`) : null;
      anchor.current = sec && current && window.scrollY > 0 ? { id: current, ratio: (stickyOffset() - sec.getBoundingClientRect().top) / Math.max(1, sec.offsetHeight) } : null;
      setLang(to);
    }).finally(() => {
      langBusy.current = false;
    });
  };
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    const sec = a ? document.getElementById(`rt-sec-${a.id}`) : null;
    if (a && sec) window.scrollTo({ top: scrollTop(sec) - stickyOffset() + Math.max(0, a.ratio) * sec.offsetHeight, behavior: 'instant' });
  }, [menu.lang]);

  // ── responsive shelf column count (owner D18f: 2 on phone, measured from main column on tablet/desktop) ──
  const mainRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [shelfCols, setShelfCols] = useState(2);
  useEffect(() => {
    const el = mainRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      if (window.innerWidth < 768) return setShelfCols(2);
      const w = el.clientWidth;
      if (w < 560) return setShelfCols(2);
      const min = window.innerWidth >= 1500 ? 200 : 180;
      const gap = 14;
      setShelfCols(Math.max(2, Math.floor((w + gap) / (min + gap))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  const focusPanel = useCallback(() => {
    panelRef.current?.focus({ preventScroll: true });
    panelRef.current?.scrollIntoView({ block: 'nearest', behavior: readMotionTier() === 'none' ? 'instant' : 'smooth' });
  }, []);

  const hasOffers = activeOffers(menu).length > 0;
  const tops = hasOffers ? topItems(menu) : [];

  return (
    <RActions value={actions}>
      <ShelfColsCtx.Provider value={shelfCols}>
        <StockCtx.Provider value={stocker}>
          <SpriteDefs of={UI_SPRITE} />
          <SpriteDefs of={R_SPRITE} />
          <div className={`rt-store${cartLines.length ? ' has-cart' : ''}`} data-app-root="" ref={store}>
            <StoreBar
              kit={kit}
              search={<SearchBox kit={kit} onPick={openItem} />}
              onSearch={() => setSheet('search')}
              onLang={() => switchLang()}
              onCart={focusPanel}
            />
            <Hero kit={kit} furled={furledAtStart} awningRef={awning} />
            <div className="rt-layout">
              <OfferBlock kit={kit} />
              <AisleRail kit={kit} cats={cats} active={current} onAisle={goAisle} onDirectory={() => setSheet('dir')} scrollerRef={rail} />
              <main className="rt-main" ref={mainRef}>
                {tops.length ? <TopShelf kit={kit} items={tops} /> : null}
                {cats.map((c) => (
                  <AisleSection key={c.id} kit={kit} cat={c} />
                ))}
              </main>
              <RegisterPanel kit={kit} table={route?.table ?? null} panelRef={panelRef} onCashier={() => setCashier(true)} />
            </div>
            <Footer kit={kit} onClose={closeShop} />
            <i className="rt-dim" ref={dim} aria-hidden="true" />
          </div>
          <Register kit={kit} onOpen={() => setSheet('receipt')} />
          <ReceiptSheet
            kit={kit}
            open={sheet === 'receipt'}
            table={route?.table ?? null}
            onClose={() => setSheet(null)}
            onCashier={() => {
              setSheet(null);
              setCashier(true);
            }}
          />
          {cashier ? <Cashier kit={kit} table={route?.table ?? null} onClose={() => setCashier(false)} /> : null}
          <SearchSheet kit={kit} open={sheet === 'search'} onClose={() => setSheet(null)} onPick={openItem} />
          <DirectorySheet kit={kit} cats={cats} open={sheet === 'dir'} onClose={() => setSheet(null)} onAisle={goAisle} />
          <ProductSheet
            kit={kit}
            item={shownId ? sheetItem : null}
            onClose={closeItem}
            onAdded={(info) => {
              added(info);
              closeItem();
            }}
          />
          {intro ? <Shutter kit={kit} sceneRef={scene} doorRef={door} topRef={top} onOpen={() => void openShutter(0)} closedStart={intro === 'closed'} /> : null}
          <ToastHost />
        </StockCtx.Provider>
      </ShelfColsCtx.Provider>
    </RActions>
  );
}
