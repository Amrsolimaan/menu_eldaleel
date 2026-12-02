'use client';
/**
 * boutique 3D Wardrobe intro & DrawerPull overlay (G6; design.html L1631–1686,
 * JS L4422–4443, L4566–4580):
 * - Wardrobe: full 15-element 3D oak wardrobe with two panelled doors, brass
 *   knobs, arched mirror & brass towel rail on door backs, interior brass rod,
 *   4 swaying decorative garments (WardrobePeek, never catalog photos), 3
 *   folded colour stacks, shelf, 2 drawers, brass plaque, plinth with feet,
 *   separate wall+floor layer (D6 so the floor fades with the wall), CTA with
 *   hanger icon (`lx-hanger`, not `i-book`), drag hint pill (D25 contrast),
 *   and language switch when `l2` exists.
 * - DrawerPullLayer: React-managed 3D oak drawer box (front, left/right 230px
 *   sides, 230px felt bottom, double-ringed linen label, brass handle) over
 *   the scrim (never imperatively `.remove()`d, pitfall 30).
 */
import type { CSSProperties, Ref } from 'react';
import { createPortal } from 'react-dom';
import type { Lang } from '@/src/core/types';
import { WardrobePeek } from './art';
import { BrassPlaque } from './header';
import { LxIcon, placeName, type Kit } from './kit';

const SEEN = 'ed_menu_lxwardrobe:';

export function wardrobeSeen(slug: string): boolean {
  try {
    return window.sessionStorage.getItem(SEEN + slug) === '1';
  } catch {
    return false;
  }
}

export function markWardrobeSeen(slug: string): void {
  try {
    window.sessionStorage.setItem(SEEN + slug, '1');
  } catch {
    /* private mode: shown again next load */
  }
}

const STACKS: readonly (readonly string[])[] = [
  ['var(--lx-sw-grey)', 'var(--lx-sw-beige)', 'var(--lx-sw-navy)', 'var(--lx-sw-white)'],
  ['var(--lx-sw-sage)', 'var(--lx-sw-wine)', 'var(--lx-sw-camel)'],
  ['var(--lx-sw-denim)', 'var(--lx-sw-black)', 'var(--lx-sw-rose)', 'var(--lx-sw-sage)'],
];

export type WardrobeMode = 'closed' | 'closing' | 'flipping';

export function Wardrobe({
  kit,
  mode,
  sceneRef,
  onOpen,
  onLang,
}: {
  kit: Kit;
  mode: WardrobeMode;
  sceneRef: Ref<HTMLDivElement>;
  onOpen: () => void;
  onLang: (lang: Lang) => void;
}) {
  const { menu, d } = kit;
  const l2 = menu.index.lang.l2;
  const startOpen = mode === 'closing' || mode === 'flipping';
  const hideChrome = mode === 'closing' || mode === 'flipping';
  const name = placeName(menu);

  return createPortal(
    <div
      className={`lx-ward-scene${mode === 'flipping' ? ' is-flip' : ''}`}
      ref={sceneRef}
      data-component="Wardrobe"
      role="dialog"
      aria-modal="true"
      aria-label={name}
    >
      {/* D6: unified background layer holding wall + grain + floor + floor seam so all fade together in dolly */}
      <div className="lx-ward-bg" aria-hidden="true">
        <div className="lx-ward-floor" />
      </div>

      {l2 ? (
        <div
          className="lx-ward__lang"
          role="group"
          aria-label="Language"
          style={hideChrome ? { opacity: 0 } : undefined}
        >
          <button
            type="button"
            aria-pressed={menu.lang === 'ar'}
            onClick={(e) => {
              e.stopPropagation();
              if (menu.lang !== 'ar') onLang('ar');
            }}
          >
            عربي
          </button>
          <button
            type="button"
            aria-pressed={menu.lang === 'l2'}
            onClick={(e) => {
              e.stopPropagation();
              if (menu.lang !== 'l2') onLang('l2');
            }}
          >
            {l2.toLowerCase() === 'en' ? 'English' : l2.toUpperCase()}
          </button>
        </div>
      ) : null}

      <div className="lx-ward" data-anim="wardrobeOpen wardrobeDrag wardrobeDolly">
        <i className="lx-ward__crown" aria-hidden="true" />
        <div className="lx-ward__body" aria-hidden="true">
          <div className="lx-ward__inside">
            <i className="lx-rod" />
            <WardrobePeek />
            <div className="lx-ward__stacks">
              {STACKS.map((st, si) => (
                <span key={si}>
                  {st.map((c, ci) => (
                    <i key={ci} style={{ '--c': c } as CSSProperties} />
                  ))}
                </span>
              ))}
            </div>
            <i className="lx-ward__shelf" />
            <div className="lx-ward__drawers">
              <i />
              <i />
            </div>
          </div>
        </div>

        <div className={`lx-door lx-door--l${startOpen ? ' is-start-open' : ''}`}>
          <div className="lx-door__face">
            <i className="lx-door__panel lx-door__panel--a" />
            <i className="lx-door__panel lx-door__panel--b" />
            <i className="lx-door__knob" />
            <i className="lx-door__shade" />
          </div>
          <div className="lx-door__back" />
        </div>
        <div className={`lx-door lx-door--r${startOpen ? ' is-start-open' : ''}`}>
          <div className="lx-door__face">
            <i className="lx-door__panel lx-door__panel--a" />
            <i className="lx-door__panel lx-door__panel--b" />
            <i className="lx-door__knob" />
            <i className="lx-door__shade" />
          </div>
          <div className="lx-door__back" />
        </div>

        <div className="lx-ward__plaque">
          <BrassPlaque name={name} latin={menu.index.place.latin} />
        </div>
        <i className="lx-ward__plinth" aria-hidden="true" />
      </div>

      <div className="lx-ward__foot" style={hideChrome ? { opacity: 0 } : undefined}>
        <button
          type="button"
          className="lx-ward__cta"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          <LxIcon id="lx-hanger" />
          <span>{d.openWard}</span>
        </button>
        <span className="lx-ward__hint">{d.openHint}</span>
      </div>
    </div>,
    document.body,
  );
}

export type DrawerPullData = {
  name: string;
  countText: string | null;
  /** Desktop main-column rect when running in the 3-column desktop website (D22). */
  bounds: { left: number; width: number } | null;
};

export function DrawerPullLayer({
  data,
  layerRef,
}: {
  data: DrawerPullData;
  layerRef: Ref<HTMLDivElement>;
}) {
  const style: CSSProperties | undefined = data.bounds
    ? { left: data.bounds.left, right: 'auto', width: data.bounds.width, maxWidth: 'none', marginInline: 0 }
    : undefined;
  return createPortal(
    <div
      className="lx-pull"
      ref={layerRef}
      style={style}
      aria-hidden="true"
      data-component="DrawerPull"
      data-anim="drawerPull"
    >
      <div className="lx-pull__box">
        <i className="lx-pull__side lx-pull__side--l" />
        <i className="lx-pull__side lx-pull__side--r" />
        <i className="lx-pull__bottom" />
        <div className="lx-pull__front">
          <div className="lx-pull__label">
            <b>{data.name}</b>
            {data.countText ? <small>{data.countText}</small> : null}
          </div>
          <i className="lx-pull__handle" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
