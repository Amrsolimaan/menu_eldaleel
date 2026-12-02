'use client';
/**
 * boutique template entry (lazy chunk; plan §2.2, §9.4).
 * Run 1 (G1–G5): phone side only, page starts open (no wardrobe intro or
 * drawerPull yet — those belong to G6). Nothing here is imported by another
 * template (plan §9.1). FittingMirror follows the URL (`/item/<id>`).
 */
import './tokens.css';
import './boutique.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { availabilityView } from '@/src/core/availability';
import { trackCategory, trackItem } from '@/src/core/beacon';
import { registerBrandRecipe } from '@/src/core/brand';
import { cartCount, useCart } from '@/src/core/cart';
import { readMotionTier, tokenMs } from '@/src/core/motion';
import { activeOffers, cartTotal } from '@/src/core/pricing';
import { getRoute, navigate, subscribeRoute } from '@/src/core/router';
import { loadCategory, loadItem, visibleCategories } from '@/src/core/snapshot/load';
import { setLang, useMenu, type MenuData } from '@/src/core/store';
import type { Category, Lang } from '@/src/core/types';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { toast, ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { bindWardrobeDrag, flyToBag, kickInitialGarments, runDrawerPull, triggerBagDrop, wardrobeClose, wardrobeFlip, wardrobeOpen } from './anim';
import { LxDefs } from './art';
import { piecesCount } from './dict';
import { DeptSwitch, DrawerNav, Footer, WardrobeBar } from './header';
import { Compartment, TopCompartment } from './items';
import { BActions, LX_SPRITE, countOf, kitOf, placeName, sectionItems, stickyOffset, topItems, useMedia, type Actions, type AddedInfo } from './kit';
import { NeonOffers } from './offers';
import { OrderPanel, OrderSheet, PaperBag, StaffView } from './order';
import { BOUTIQUE_RECIPE } from './recipe';
import { SearchSheet } from './search';
import { FittingMirror } from './sheet';
import { DrawerPullLayer, Wardrobe, markWardrobeSeen, wardrobeSeen, type DrawerPullData, type WardrobeMode } from './wardrobe';

registerBrandRecipe('boutique', BOUTIQUE_RECIPE);

export default function BoutiqueShell({ children }: TemplateShellProps) {
  const menu = useMenu();
  if (!menu) return <>{children}</>;
  return <BoutiqueMenu menu={menu} />;
}

function whenRendered(selector: string, then: (el: Element) => void, tries = 60): void {
  const el = document.querySelector(selector);
  if (el) return then(el);
  if (tries > 0) requestAnimationFrame(() => whenRendered(selector, then, tries - 1));
}

function liveCategories(menu: MenuData, dept: string | null): Category[] {
  return visibleCategories(menu).filter((c) => {
    if (dept && c.type !== dept) return false;
    const items = sectionItems(menu, c);
    return items === null || items.length > 0;
  });
}

const scrollTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

function BoutiqueMenu({ menu }: { menu: MenuData }) {
  const route = useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const [dept, setDept] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'search' | 'bag' | null>(null);
  const [staff, setStaff] = useState(false);
  const [targetVariantId, setTargetVariantId] = useState<string | null>(null);

  const allCats = useMemo(() => liveCategories(menu, null), [menu]);
  const publishedTypes = useMemo(() => {
    const used = new Set(allCats.map((c) => c.type).filter((t): t is string => !!t));
    return menu.index.types.filter((t) => used.has(t.id));
  }, [allCats, menu.index.types]);
  const effectiveDept = dept && publishedTypes.some((t) => t.id === dept) ? dept : null;
  const cats = useMemo(() => liveCategories(menu, effectiveDept), [menu, effectiveDept]);
  const catsKey = cats.map((c) => c.id).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const kit = useMemo(() => kitOf(menu, allCats), [menu, catsKey]);
  const kitRef = useRef(kit);
  useEffect(() => {
    kitRef.current = kit;
  }, [kit]);

  const roomRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const wardSceneRef = useRef<HTMLDivElement>(null);
  const pullLayerRef = useRef<HTMLDivElement>(null);
  const wardBusy = useRef(false);
  const flipSeqRef = useRef(0);
  const [flipSeq, setFlipSeq] = useState(0);

  // ── G6 Wardrobe intro (D26: once per session, skipped on deep links /item or /c) ──
  const [wardMode, setWardMode] = useState<WardrobeMode | null>(() => {
    const r = getRoute();
    return r.itemId || r.catId || wardrobeSeen(menu.slug) ? null : 'closed';
  });
  const pendingFlip = useRef<{ lang: Lang; nextName: string; scrollY: number } | null>(null);
  const [pull, setPull] = useState<DrawerPullData | null>(null);
  const pendingPullMid = useRef<(() => void) | null>(null);

  const isDesktop = useMedia('(min-width: 1100px)');
  const cartLines = useCart();
  const bagCount = cartCount(cartLines);
  const bagTotals = cartTotal(menu, cartLines);
  const bagTotalText = bagTotals.priced && cartLines.length > 0 ? kit.money(bagTotals.total) : null;

  useEffect(() => {
    if (!wardMode) return kickInitialGarments(roomRef.current);
  }, [wardMode]);

  const openWardrobe = useCallback(async (from = 0) => {
    if (wardBusy.current || !wardSceneRef.current) return;
    wardBusy.current = true;
    markWardrobeSeen(kitRef.current.menu.slug);
    await wardrobeOpen(wardSceneRef.current, roomRef.current, dimRef.current, from);
    wardBusy.current = false;
    setWardMode(null);
  }, []);

  // Lock page behind closed/closing/flipping Wardrobe dialog
  useLayoutEffect(() => {
    if (!wardMode) return;
    const roots = document.querySelectorAll<HTMLElement>('[data-app-root]');
    roots.forEach((el) => el.setAttribute('inert', ''));
    document.body.classList.add('is-locked');
    if (wardMode === 'closed') {
      wardSceneRef.current?.querySelector<HTMLElement>('.lx-ward__cta')?.focus({ preventScroll: true });
    }
    return () => {
      roots.forEach((el) => el.removeAttribute('inert'));
      document.body.classList.remove('is-locked');
    };
  }, [wardMode]);

  // M3 wardrobeDrag (active in full & lite per D24; disabled in none)
  useEffect(() => {
    if (wardMode !== 'closed') return;
    return bindWardrobeDrag(wardSceneRef.current, () => wardBusy.current, (ang) => void openWardrobe(ang));
  }, [wardMode, openWardrobe]);

  // M4 wardrobeClose (triggered from footer «اقفل الدولاب»)
  useLayoutEffect(() => {
    if (wardMode !== 'closing' || !wardSceneRef.current) return;
    wardBusy.current = true;
    void wardrobeClose(wardSceneRef.current).then(() => {
      wardBusy.current = false;
      setWardMode('closed');
    });
  }, [wardMode]);

  // M5 wardrobeFlip (triggered from WardrobeBar language switch)
  useLayoutEffect(() => {
    if (wardMode !== 'flipping' || !wardSceneRef.current || !pendingFlip.current) return;
    const job = pendingFlip.current;
    pendingFlip.current = null;
    wardBusy.current = true;
    void wardrobeFlip(wardSceneRef.current, job.nextName, () => {
      setLang(job.lang);
      requestAnimationFrame(() => window.scrollTo({ top: job.scrollY, behavior: 'instant' }));
    }).then(() => {
      wardBusy.current = false;
      setWardMode(null);
      flipSeqRef.current += 1;
      setFlipSeq(flipSeqRef.current);
    });
  }, [wardMode]);

  // M7 drawerPull effect (runs WAAPI on mounted DrawerPullLayer, unmounts via React state)
  useLayoutEffect(() => {
    if (!pull || !pullLayerRef.current) return;
    const mid = pendingPullMid.current;
    pendingPullMid.current = null;
    void runDrawerPull(pullLayerRef.current, () => {
      mid?.();
    }).then(() => {
      setPull(null);
    });
  }, [pull]);

  const closeWardrobe = useCallback(() => {
    if (wardBusy.current) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    setWardMode('closing');
  }, []);

  const switchLang = useCallback(() => {
    if (wardBusy.current) return;
    const m = kitRef.current.menu;
    const next: Lang = m.lang === 'ar' ? 'l2' : 'ar';
    if (readMotionTier() === 'none') {
      setLang(next);
      return;
    }
    const nextName = placeName({ ...m, lang: next });
    pendingFlip.current = { lang: next, nextName, scrollY: window.scrollY };
    setWardMode('flipping');
  }, []);

  // ── active category + scroll spy (I-10) + DrawerNav centring (M9) ──
  const [active, setActive] = useState<string | null>(null);
  const current = active && cats.some((c) => c.id === active) ? active : (cats[0]?.id ?? null);
  const spyLock = useRef(0);
  const seen = useRef(new Set<string>());
  const markActive = useCallback((id: string) => {
    setActive((prev) => (prev === id ? prev : id));
    if (!seen.current.has(id)) {
      seen.current.add(id);
      trackCategory(id);
    }
  }, []);

  const firstNav = useRef(true);
  useLayoutEffect(() => {
    const sc = navRef.current;
    const el = current && sc ? sc.querySelector<HTMLElement>(`.lx-dfront[data-cat="${current}"]`) : null;
    if (!sc || !el) return;
    const d = el.getBoundingClientRect();
    const r = sc.getBoundingClientRect();
    sc.scrollBy({
      left: d.left + d.width / 2 - (r.left + r.width / 2),
      behavior: firstNav.current || readMotionTier() === 'none' ? 'instant' : 'smooth',
    });
    firstNav.current = false;
  }, [current]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let io: IntersectionObserver | null = null;
    const build = () => {
      io?.disconnect();
      const line = stickyOffset() + 20;
      io = new IntersectionObserver(
        () => {
          if (Date.now() < spyLock.current) return;
          const secs = document.querySelectorAll<HTMLElement>('.lx-sec[data-cat]');
          let id = secs[0]?.dataset.cat;
          secs.forEach((s) => {
            if (s.getBoundingClientRect().top <= line) id = s.dataset.cat;
          });
          if (id) markActive(id);
        },
        { rootMargin: `-${line}px 0px -${Math.max(0, window.innerHeight - line - 1)}px 0px` },
      );
      document.querySelectorAll('.lx-sec[data-cat]').forEach((s) => io!.observe(s));
    };
    build();
    window.addEventListener('resize', build);
    return () => {
      window.removeEventListener('resize', build);
      io?.disconnect();
    };
  }, [catsKey, menu.shards, markActive]);

  const goCat = useCallback(
    (id: string) => {
      spyLock.current = Date.now() + 1400;
      markActive(id);
      const jump = () => {
        const scrollOnce = (s: Element) => {
          window.scrollTo({ top: scrollTop(s) - stickyOffset() + 4, behavior: 'instant' });
          // Re-measure once after layout settles in case content-visibility shifted heights (B.2)
          requestAnimationFrame(() => {
            const cur = document.getElementById(`lx-sec-${id}`);
            if (cur) window.scrollTo({ top: scrollTop(cur) - stickyOffset() + 4, behavior: 'instant' });
          });
        };
        void loadCategory(id).then(() => whenRendered(`#lx-sec-${id}`, scrollOnce));
      };
      if (readMotionTier() === 'none') {
        jump();
        return;
      }
      const k = kitRef.current;
      const cat = k.menu.index.categories.find((c) => c.id === id);
      if (!cat) {
        jump();
        return;
      }
      const n = countOf(k.menu, cat);
      const mainEl = document.querySelector<HTMLElement>('.lx-main');
      const bounds =
        window.innerWidth >= 1100 && mainEl
          ? { left: mainEl.getBoundingClientRect().left, width: mainEl.getBoundingClientRect().width }
          : null;
      pendingPullMid.current = jump;
      setPull({
        name: k.text(cat.name),
        countText: n !== null ? piecesCount(n, k.menu.lang, k.num) : null,
        bounds,
      });
    },
    [markActive],
  );

  const focusGarment = useCallback((itemId: string) => {
    const el = document.getElementById(`lx-g-${itemId}`);
    const rail = el?.closest<HTMLElement>('.lx-rail');
    if (!el || !rail) return;
    const d = el.getBoundingClientRect();
    const r = rail.getBoundingClientRect();
    rail.scrollBy({ left: d.left + d.width / 2 - (r.left + r.width / 2), behavior: 'instant' });
  }, []);

  // ── FittingMirror follows /item/<id> ──
  const pushed = useRef(false);
  const arrivalItem = useRef(getRoute().itemId);
  const openItem = useCallback((id: string, variantId?: string | null) => {
    pushed.current = true;
    setSheet(null);
    setTargetVariantId(variantId ?? null);
    navigate({ itemId: id });
  }, []);

  const closeItem = useCallback(() => {
    setTargetVariantId(null);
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

  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !route) return;
    arrived.current = true;
    if (route.itemId) {
      void loadItem(route.itemId).then((it) => {
        if (!it) return;
        whenRendered(`#lx-sec-${it.cat}`, (sec) => {
          spyLock.current = Date.now() + 700;
          markActive(it.cat);
          window.scrollTo({ top: scrollTop(sec) - stickyOffset() + 4, behavior: 'instant' });
        });
      });
    } else if (route.catId) {
      const id = route.catId;
      void loadCategory(id).then(() =>
        whenRendered(`#lx-sec-${id}`, (s) => {
          spyLock.current = Date.now() + 700;
          markActive(id);
          window.scrollTo({ top: scrollTop(s) - stickyOffset() + 4, behavior: 'instant' });
        }),
      );
    }
  }, [route, markActive]);

  const itemId = route?.itemId ?? null;
  const fitItem = (itemId && menu.items[itemId]) || null;
  const known = !!fitItem;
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

  const shownId = fitItem ? fitItem.id : null;
  useEffect(() => {
    const m = kitRef.current.menu;
    const it = shownId ? m.items[shownId] : null;
    if (it) trackItem(it.id, !availabilityView(m, it).orderable);
  }, [shownId]);

  const added = useCallback((info: AddedInfo) => {
    const k = kitRef.current;
    toast(k.d.added);
    const img = info.img !== undefined ? info.img : (info.item.img?.t ?? null);
    const tint = k.tint(info.item.cat);
    const launch = () => {
      // When coming from FittingMirror, start from the garment on the rail if the mirror has unmounted
      const origin = info.from?.isConnected ? info.from : (document.querySelector(`#lx-g-${info.item.id} .lx-gar__body, #lx-g-${info.item.id} .lx-cell__media`) ?? info.from);
      void flyToBag(origin, img, tint, info.color).then(triggerBagDrop);
    };
    // D1 (C-2): after a mirror add, wait for mirror fade (260ms) so the bag springs in and catches the ghost
    if (info.fromFit && readMotionTier() !== 'none') setTimeout(launch, tokenMs('--dur-base', 260));
    else launch();
  }, []);

  const actions: Actions = useMemo(() => ({ open: openItem, added, goCat, focusGarment }), [openItem, added, goCat, focusGarment]);

  const hasOffers = activeOffers(menu).length > 0;
  const tops = hasOffers ? topItems(menu) : [];

  return (
    <BActions value={actions}>
      <SpriteDefs of={UI_SPRITE} />
      <SpriteDefs of={LX_SPRITE} />
      <LxDefs />
      <div className="lx-room" data-app-root="" ref={roomRef}>
        <WardrobeBar
          kit={kit}
          bagCount={bagCount}
          bagTotal={bagTotalText}
          onSearch={() => setSheet('search')}
          onPickItem={(id) => openItem(id)}
          onLang={switchLang}
          onBag={() => {
            if (isDesktop) document.querySelector<HTMLElement>('.lx-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            else setSheet('bag');
          }}
        />
        {!isDesktop ? <DeptSwitch kit={kit} types={publishedTypes} value={effectiveDept} onChange={setDept} /> : null}
        <NeonOffers kit={kit} firstCatId={cats[0]?.id ?? null} ready={!wardMode} replayKey={flipSeq} />
        {!isDesktop ? <DrawerNav kit={kit} cats={cats} active={current} onSelect={goCat} scrollerRef={navRef} /> : null}
        <div className="lx-layout">
          {isDesktop ? (
            <aside className="lx-side" aria-label={kit.d.sections}>
              <DeptSwitch kit={kit} types={publishedTypes} value={effectiveDept} onChange={setDept} />
              <DrawerNav kit={kit} cats={cats} active={current} onSelect={goCat} scrollerRef={navRef} />
            </aside>
          ) : null}
          <main className="lx-main">
            {tops.length ? <TopCompartment kit={kit} items={tops} /> : null}
            {cats.map((c) => (
              <Compartment key={c.id} kit={kit} cat={c} />
            ))}
          </main>
          {isDesktop ? <OrderPanel kit={kit} table={route?.table ?? null} onStaff={() => setStaff(true)} /> : null}
        </div>
        <Footer kit={kit} onCloseWardrobe={closeWardrobe} />
      </div>
      <div className="lx-room-dim" ref={dimRef} aria-hidden="true" />
      <PaperBag kit={kit} hidden={!!fitItem || !!wardMode} onOpen={() => setSheet('bag')} />
      {wardMode ? (
        <Wardrobe
          kit={kit}
          mode={wardMode}
          sceneRef={wardSceneRef}
          onOpen={() => void openWardrobe(0)}
          onLang={(l) => setLang(l)}
        />
      ) : null}
      {pull ? <DrawerPullLayer data={pull} layerRef={pullLayerRef} /> : null}
      <OrderSheet
        kit={kit}
        open={sheet === 'bag'}
        table={route?.table ?? null}
        onClose={() => setSheet(null)}
        onStaff={() => {
          setSheet(null);
          setStaff(true);
        }}
      />
      {staff ? <StaffView kit={kit} table={route?.table ?? null} onClose={() => setStaff(false)} /> : null}
      <SearchSheet kit={kit} open={sheet === 'search'} onClose={() => setSheet(null)} onPick={(id) => openItem(id)} />
      <FittingMirror
        kit={kit}
        item={fitItem}
        initialVariantId={targetVariantId}
        onClose={closeItem}
        onBag={() => {
          closeItem();
          setSheet('bag');
        }}
        onAdded={(info) => {
          added(info);
          closeItem();
        }}
      />
      <ToastHost />
    </BActions>
  );
}
