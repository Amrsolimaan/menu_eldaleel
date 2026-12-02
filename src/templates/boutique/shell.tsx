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
import { activeOffers } from '@/src/core/pricing';
import { getRoute, navigate, subscribeRoute } from '@/src/core/router';
import { loadCategory, loadItem, visibleCategories } from '@/src/core/snapshot/load';
import { setLang, useMenu, type MenuData } from '@/src/core/store';
import type { Category } from '@/src/core/types';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { toast, ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { flyToBag, kickInitialGarments, triggerBagDrop } from './anim';
import { LxDefs } from './art';
import { DeptSwitch, DrawerNav, Footer, WardrobeBar } from './header';
import { Compartment, TopCompartment } from './items';
import { BActions, LX_SPRITE, kitOf, sectionItems, stickyOffset, topItems, type Actions, type AddedInfo } from './kit';
import { NeonOffers } from './offers';
import { OrderSheet, PaperBag, StaffView } from './order';
import { BOUTIQUE_RECIPE } from './recipe';
import { SearchSheet } from './search';
import { FittingMirror } from './sheet';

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
  const navRef = useRef<HTMLElement>(null);
  const cartLines = useCart();
  const bagCount = cartCount(cartLines);

  useEffect(() => kickInitialGarments(roomRef.current), []);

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
      spyLock.current = Date.now() + 900;
      markActive(id);
      void loadCategory(id).then(() =>
        whenRendered(`#lx-sec-${id}`, (s) => {
          window.scrollTo({ top: scrollTop(s) - stickyOffset() + 4, behavior: readMotionTier() === 'none' ? 'instant' : 'smooth' });
        }),
      );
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
          onSearch={() => setSheet('search')}
          onLang={() => setLang(menu.lang === 'ar' ? 'l2' : 'ar')}
          onBag={() => setSheet('bag')}
        />
        <DeptSwitch kit={kit} types={publishedTypes} value={effectiveDept} onChange={setDept} />
        <NeonOffers kit={kit} firstCatId={cats[0]?.id ?? null} />
        <DrawerNav kit={kit} cats={cats} active={current} onSelect={goCat} scrollerRef={navRef} />
        <main className="lx-main">
          {tops.length ? <TopCompartment kit={kit} items={tops} /> : null}
          {cats.map((c) => (
            <Compartment key={c.id} kit={kit} cat={c} />
          ))}
        </main>
        <Footer kit={kit} />
      </div>
      <PaperBag kit={kit} hidden={!!fitItem} onOpen={() => setSheet('bag')} />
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
