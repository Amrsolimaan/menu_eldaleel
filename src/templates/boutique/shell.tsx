'use client';
/**
 * boutique template entry (lazy chunk; plan §2.2, §9.4).
 * Run 1 (G1–G5): phone side only, page starts open (no wardrobe intro or
 * drawerPull yet — those belong to G6). Nothing here is imported by another
 * template (plan §9.1).
 */
import './tokens.css';
import './boutique.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { trackCategory } from '@/src/core/beacon';
import { useCart } from '@/src/core/cart';
import { readMotionTier } from '@/src/core/motion';
import { activeOffers } from '@/src/core/pricing';
import { getRoute, navigate, subscribeRoute } from '@/src/core/router';
import { loadCategory, visibleCategories } from '@/src/core/snapshot/load';
import { setLang, useMenu, type MenuData } from '@/src/core/store';
import type { Category } from '@/src/core/types';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { toast, ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { kickInitialGarments } from './anim';
import { LxDefs } from './art';
import { DeptSwitch, DrawerNav, Footer, WardrobeBar } from './header';
import { Compartment, TopCompartment } from './items';
import { BActions, LX_SPRITE, kitOf, sectionItems, stickyOffset, topItems, type Actions, type AddedInfo } from './kit';
import { NeonOffers } from './offers';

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
  useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const [dept, setDept] = useState<string | null>(null);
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
  const bagCount = cartLines.reduce((n, l) => n + l.qty, 0);

  // Initial gentle hanger kick on mount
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

  const openItem = useCallback((id: string) => {
    navigate({ itemId: id });
  }, []);

  const added = useCallback((info: AddedInfo) => {
    void info;
    toast(kitRef.current.d.added);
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
          onSearch={() => {}}
          onLang={() => setLang(menu.lang === 'ar' ? 'l2' : 'ar')}
          onBag={() => {}}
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
      <ToastHost />
    </BActions>
  );
}
