'use client';
/**
 * universal template entry (lazy chunk; plan §2.2, §9.4), assembled as
 * design.html UV.render (L5161–5182) on one layout that is a phone column
 * under 768px and a full website from 768px (owner, pitfalls "Desktop is a
 * website"): head, hero, offers / most-ordered strip, type pills + category
 * bar, sections, footer; on desktop the bar is a sticky side list and the
 * order is a sticky panel on the other side. Nothing here may be imported by
 * another template (plan §9.1).
 * The detail sheet follows the URL (`/item/<id>`), as in the restaurant path.
 */
import './tokens.css';
import './universal.css';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { availabilityView } from '@/src/core/availability';
import { trackCategory, trackItem } from '@/src/core/beacon';
import { useCart } from '@/src/core/cart';
import { langLabel } from '@/src/core/i18n';
import { getRoute, navigate, pathFor, subscribeRoute } from '@/src/core/router';
import { loadCategory, loadItem, visibleCategories } from '@/src/core/snapshot/load';
import { setLang, useMenu, type MenuData } from '@/src/core/store';
import type { Category } from '@/src/core/types';
import { SpriteDefs, UI_SPRITE } from '@/src/ui/icon';
import { toast, ToastHost } from '@/src/ui/toast';
import type { TemplateShellProps } from '../registry';
import { bump, flashCover, longCover, tilePop, viewMorph } from './anim';
import { itemsCount } from './dict';
import { Bar, Footer, Head, Hero, Welcome, welcomeSeen } from './header';
import { Section, giftItems } from './items';
import { U_SPRITE, UActions, countOf, kitOf, sectionItems, stickyOffset, topIds, type Actions } from './kit';
import { CartPill, OrderPanel, OrderSheet, Staff } from './order';
import { SearchBox, SearchSheet } from './search';
import { DetailSheet } from './sheet';
import { OfferStrip } from './strip';

export default function UniversalShell({ children }: TemplateShellProps) {
  const menu = useMenu();
  if (!menu) return <>{children}</>;
  return <UniversalMenu menu={menu} />;
}

const scrollToEl = (el: Element, extra = 0) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stickyOffset() - extra, behavior: 'instant' });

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

function UniversalMenu({ menu }: { menu: MenuData }) {
  const route = useSyncExternalStore(subscribeRoute, getRoute, () => null);
  const kit = useMemo(() => kitOf(menu), [menu]);
  const kitRef = useRef(kit);
  useEffect(() => {
    kitRef.current = kit;
  }, [kit]);
  const lines = useCart();
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [sheet, setSheet] = useState<'search' | 'order' | null>(null);
  const [staff, setStaff] = useState(false);
  const pill = useRef<HTMLButtonElement>(null);
  const arrivalItem = useRef(getRoute().itemId);
  const [welcome, setWelcome] = useState(() => {
    const r = getRoute();
    return !(r.itemId || r.catId || welcomeSeen(menu.slug));
  });
  const [active, setActive] = useState<string | null>(null);
  const spyLock = useRef(0);
  const seen = useRef(new Set<string>());
  const pushed = useRef(false);
  const busy = useRef(false);

  // ── categories and type pills (owner D5) ──
  const all = useMemo(() => liveCategories(menu), [menu]);
  const types = useMemo(() => menu.index.types.filter((t) => all.some((c) => c.type === t.id)), [menu.index.types, all]);
  const [typePick, setTypePick] = useState<string | null>(() => {
    const id = getRoute().catId;
    return (id && menu.index.categories.find((c) => c.id === id)?.type) || null;
  });
  const type = types.length > 1 ? (types.some((t) => t.id === typePick) ? typePick : types[0].id) : null;
  const cats = useMemo(() => (type ? all.filter((c) => c.type === type) : all), [all, type]);
  const catsKey = cats.map((c) => c.id).join(',');
  const current = active && cats.some((c) => c.id === active) ? active : (cats[0]?.id ?? null);

  const tops = useMemo(() => topIds(menu), [menu]);
  const gifts = useMemo(() => giftItems(kit), [kit]);
  const qty = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines) if (!l.comboOfferId) m.set(l.itemId, (m.get(l.itemId) ?? 0) + l.qty);
    return m;
  }, [lines]);

  const markActive = useCallback((id: string) => {
    setActive(id);
    if (!seen.current.has(id)) {
      seen.current.add(id);
      trackCategory(id);
    }
  }, []);

  // scroll spy (I-10): the last section that passed the line under the sticky bars
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let io: IntersectionObserver | null = null;
    const build = () => {
      io?.disconnect();
      const top = stickyOffset() + 12;
      io = new IntersectionObserver(
        () => {
          if (Date.now() < spyLock.current) return;
          let id: string | undefined;
          document.querySelectorAll<HTMLElement>('.uv-main > .uv-sec').forEach((s) => {
            if (s.getBoundingClientRect().top <= top) id = s.dataset.cat;
          });
          if (id) markActive(id);
        },
        { rootMargin: `-${top}px 0px -${Math.max(0, window.innerHeight - top - 1)}px 0px` },
      );
      document.querySelectorAll('.uv-main > .uv-sec').forEach((s) => io!.observe(s));
    };
    build();
    window.addEventListener('resize', build);
    return () => {
      window.removeEventListener('resize', build);
      io?.disconnect();
    };
  }, [catsKey, view, menu.shards, markActive]);

  const jump = useCallback(
    (id: string) => {
      spyLock.current = Date.now() + 700;
      markActive(id);
      const sec = document.getElementById(`uv-sec-${id}`);
      if (sec) scrollToEl(sec);
    },
    [markActive],
  );

  /** Category jump (owner D3): the fast mosaic flash for chips, the long cover for offer "see items". */
  const goCat = useCallback(
    (id: string, from: Element | null, long = false) => {
      const cat = menu.index.categories.find((c) => c.id === id);
      if (!cat || busy.current) return;
      busy.current = true;
      spyLock.current = Date.now() + 1500;
      if (cat.type && cat.type !== type) setTypePick(cat.type);
      markActive(id);
      trackCategory(id);
      void loadCategory(id);
      const mid = () => whenRendered(`#uv-sec-${id}`, () => jump(id));
      const n = countOf(menu, cat);
      const run = long ? longCover(kit.seed(id), from, mid, { title: kit.text(cat.name), sub: n !== null ? itemsCount(n, menu.lang, kit.num) : null }) : flashCover(kit.seed(id), from, mid);
      void run.finally(() => {
        busy.current = false;
      });
    },
    [menu, kit, type, markActive, jump],
  );

  const openItem = useCallback((id: string) => {
    pushed.current = true;
    setSheet(null);
    navigate({ itemId: id });
  }, []);

  /** After a cart add: toast, tilePop to the cart (the desktop panel, else the pill), then uvBump. */
  const added = useCallback((from: Element | null, seed: string, img: string | null) => {
    toast(kitRef.current.d.added);
    const panel = document.querySelector<HTMLElement>('.uv-panel .uv-cart__tile');
    let target: Element | null = panel && panel.offsetParent ? panel : null;
    let rect: Element | null = target;
    const p = pill.current;
    if (!target && p) {
      // measure the pill tile where it will be (the pill may still be sliding in)
      const tr = p.style.transition;
      p.style.transition = 'none';
      p.style.transform = 'none';
      const r = p.querySelector('.uv-cart__tile')!.getBoundingClientRect();
      p.style.transform = '';
      void p.offsetWidth;
      p.style.transition = tr;
      target = p.querySelector('.uv-cart__tile');
      rect = { getBoundingClientRect: () => r } as Element;
    }
    void tilePop(from, rect, kitRef.current.seed(seed), img).then(() => bump(target));
  }, []);

  const openOrder = useCallback(() => {
    const panel = document.querySelector<HTMLElement>('.uv-panel');
    if (panel && panel.offsetParent) {
      bump(panel.querySelector('.uv-cart__tile'));
      panel.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
      return;
    }
    setSheet('order');
  }, []);

  const actions: Actions = useMemo(() => ({ open: openItem, added, goCat, openOrder }), [openItem, added, goCat, openOrder]);

  // deep links: /c/<id> scrolls to its section; /item/<id> scrolls to its row (the sheet follows the URL)
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !route) return;
    arrived.current = true;
    if (route.itemId) {
      void loadItem(route.itemId).then((it) => {
        if (!it) return;
        if (it.cat) setTypePick(menu.index.categories.find((c) => c.id === it.cat)?.type ?? null);
        whenRendered(`#uv-i-${it.id}`, (el) => {
          spyLock.current = Date.now() + 700;
          markActive(it.cat);
          scrollToEl(el, 8);
        });
      });
    } else if (route.catId) {
      const id = route.catId;
      void loadCategory(id).then(() => whenRendered(`#uv-sec-${id}`, () => jump(id)));
    }
  }, [route, menu.index.categories, jump, markActive]);

  // the detail sheet follows /item/<id>; an id that is not in the menu falls back to the root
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
  const shownId = sheetItem && !welcome ? sheetItem.id : null;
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
  const shareUrl = useCallback(() => window.location.origin + pathFor(getRoute(), { itemId: getRoute().itemId }), []);
  const table = route?.table ?? null;

  // language: the long mosaic cover with the language name; the reading position is kept (design setLang)
  const anchor = useRef<{ id: string; ratio: number } | null>(null);
  const switchLang = (from: Element | null) => {
    if (busy.current) return;
    busy.current = true;
    const to = menu.lang === 'ar' ? 'l2' : 'ar';
    const label = to === 'ar' ? 'العربية' : langLabel(menu.index.lang.l2 ?? 'en');
    void longCover(kit.seed('lang'), from, () => {
      const sec = current ? document.getElementById(`uv-sec-${current}`) : null;
      anchor.current = sec && current ? { id: current, ratio: (stickyOffset() - sec.getBoundingClientRect().top) / Math.max(1, sec.offsetHeight) } : null;
      setLang(to);
    }, { title: label }).finally(() => {
      busy.current = false;
    });
  };
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    const sec = a ? document.getElementById(`uv-sec-${a.id}`) : null;
    if (a && sec) window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - stickyOffset() + a.ratio * sec.offsetHeight, behavior: 'instant' });
  }, [menu.lang]);

  const changeView = (v: 'list' | 'grid') => {
    if (v === view) return;
    viewMorph(() => {
      document.querySelectorAll<HTMLElement>('.uv-main > .uv-sec').forEach((s) => (s.dataset.view = v));
      setView(v);
    }, stickyOffset());
  };

  const changeType = (id: string) => {
    if (id === type) return;
    setTypePick(id);
    setActive(null);
    const main = document.querySelector('.uv-main');
    if (main && main.getBoundingClientRect().top < stickyOffset()) scrollToEl(main, 8);
  };

  const common = { kit, tops, gifts, qty, onPick: openItem };
  return (
    <UActions value={actions}>
      <SpriteDefs of={UI_SPRITE} />
      <SpriteDefs of={U_SPRITE} />
      <div className="uv-app" data-app-root="">
        <Head kit={kit} search={<SearchBox {...common} />} onSearch={() => setSheet('search')} onLang={() => switchLang(document.querySelector('.uv-ib--lang'))} onOrder={openOrder} />
        <div className="uv-layout">
          <div className="uv-top">
            <Hero kit={kit} />
            <OfferStrip kit={kit} firstCat={cats[0]?.id ?? null} />
          </div>
          <Bar kit={kit} types={types} type={type} onType={changeType} cats={cats} active={current} view={view} onView={changeView} />
          <main className="uv-main">
            {cats.map((c) => (
              <Section key={c.id} kit={kit} cat={c} view={view} tops={tops} gifts={gifts} qty={qty} />
            ))}
          </main>
          <OrderPanel kit={kit} table={table} onStaff={() => setStaff(true)} />
        </div>
        <Footer kit={kit} />
        <CartPill kit={kit} ref={pill} onOpen={() => setSheet('order')} />
      </div>
      <SearchSheet {...common} open={sheet === 'search'} onClose={() => setSheet(null)} />
      <OrderSheet
        kit={kit}
        open={sheet === 'order'}
        table={table}
        onClose={() => setSheet(null)}
        onStaff={() => {
          setSheet(null);
          setTimeout(() => setStaff(true), 260);
        }}
      />
      <DetailSheet
        kit={kit}
        item={shownId ? sheetItem : null}
        tops={tops}
        gifts={gifts}
        onClose={closeItem}
        onAdded={(from, img, it) => {
          added(from, it.id, img);
          closeItem();
        }}
        shareUrl={shareUrl}
      />
      {staff ? <Staff kit={kit} table={table} onClose={() => setStaff(false)} /> : null}
      {welcome ? <Welcome kit={kit} onDone={() => setWelcome(false)} /> : null}
      <ToastHost />
    </UActions>
  );
}
