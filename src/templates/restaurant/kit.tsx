/**
 * restaurant helpers shared by its component files: the template sprite,
 * text/number/money formatting for the active language, and the category
 * icon map. No component state lives here.
 */
import { createContext, useContext } from 'react';
import { dictFor, formatMoney, formatNumber, formatTime, pick } from '@/src/core/i18n';
import type { Dict } from '@/src/core/dict/ar';
import type { MenuData } from '@/src/core/store';
import type { Text } from '@/src/core/types';
import { Icon, sprite } from '@/src/ui/icon';
import raw from './sprite';
import { rdict, type RestaurantDict } from './dict';

export const R_SPRITE = sprite(raw);

export function RIcon({ id, className, dir }: { id: string; className?: string; dir?: boolean }) {
  return <Icon id={id} of={R_SPRITE} className={className} dir={dir} />;
}

/** Shell actions the component files call (open an item, report an add for flyToTray). */
export type KitActions = {
  open: (itemId: string) => void;
  added: (from: Element | null, img: string | null) => void;
};

const NO_ACTIONS: KitActions = { open: () => {}, added: () => {} };

/** Provided by the shell; read with `useActions()`. */
export const RActions = createContext<KitActions>(NO_ACTIONS);
export const useActions = (): KitActions => useContext(RActions);

export type Kit = {
  menu: MenuData;
  d: RestaurantDict;
  core: Dict;
  num: (n: number) => string;
  money: (n: number) => string;
  time: (hhmm: string) => string;
  text: (t: Text | null | undefined) => string;
};

export function kitOf(menu: MenuData): Kit {
  const { index, lang } = menu;
  return {
    menu,
    d: rdict(lang),
    core: dictFor(index, lang),
    num: (n) => formatNumber(n, index, lang),
    money: (n) => formatMoney(n, index, lang),
    time: (hhmm) => formatTime(hhmm, index, lang),
    text: (t) => pick(t, lang),
  };
}

/** Category doodles this sprite draws (contract ids, plan A-7). Unknown or absent id → no icon. */
const DOODLES = new Set(['grill', 'burger', 'pizza', 'salad', 'dessert', 'hot', 'cold']);
export const doodleOf = (icon: string | null): string | null => (icon && DOODLES.has(icon) ? `c-${icon}` : null);

/**
 * Monogram (G-4): `place.monogram`, else the first letter of the name after
 * a leading «ال» (Latin first letter in l2 when a Latin name exists).
 */
export function monogramOf(menu: MenuData): string {
  const { place } = menu.index;
  if (place.monogram) return place.monogram;
  const name = menu.lang === 'l2' && place.latin ? place.latin : (place.name ?? '');
  const bare = name.trim().replace(/^ال(?=\S{2,})/, '');
  return Array.from(bare)[0] ?? '';
}

/** Display name: the Latin / second name in l2 mode when published (A-5), else the place name. */
export const placeName = (menu: MenuData): string => (menu.lang === 'l2' && menu.index.place.latin ? menu.index.place.latin : (menu.index.place.name ?? ''));

/** Current scroll offset under the sticky ribbon + header + rail. */
export function stickyOffset(): number {
  const css = getComputedStyle(document.documentElement);
  const px = (n: string) => parseFloat(css.getPropertyValue(n)) || 0;
  return px('--sys-ribbon-h') + px('--header-h') + px('--rail-h') - 2;
}
