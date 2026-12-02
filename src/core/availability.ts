/**
 * Availability (plan §1.2 "Live Availability", O-7, §9.2).
 * - State per branch comes from `a/<branchKey>.json`; an id missing there,
 *   or a branch whose file could not be read, is `A` (never blocks browsing).
 * - BRANCH menu: its single branch. MERGED menu with a selected branch: that
 *   branch. MERGED without a filter (O-7): `A` if any carrying branch is `A`,
 *   else `L` if any is `L`, else `U`.
 * - `U` dims the item and blocks adding it (it stays viewable so the
 *   viewed-while-unavailable beacon measures demand). The `L` badge is hidden
 *   by `hide_badge` or `display.show_limited === false` (then it reads as available).
 */
import type { MenuData } from './store';
import type { Avail, Item } from './types';

function carrying(menu: MenuData, item: Item): string[] {
  if (menu.index.kind === 'MERGED') {
    const all = item.branches ?? menu.pointer.branches;
    return menu.branch ? all.filter((b) => b === menu.branch) : all;
  }
  return menu.pointer.branches.slice(0, 1);
}

function combine(states: Avail[]): Avail {
  if (!states.length || states.includes('A')) return 'A';
  return states.includes('L') ? 'L' : 'U';
}

/** Raw state of an item, or of one of its variants. */
export function availabilityOf(menu: MenuData, item: Item, variantId: string | null = null): Avail {
  const branches = carrying(menu, item);
  // A MERGED filter on a branch that does not carry the item: not orderable there.
  if (!branches.length) return 'U';
  const state = (b: string): Avail => {
    const a = menu.avail[b];
    if (!a) return 'A';
    const own: Avail = a.items[item.id] ?? 'A';
    const v: Avail = variantId ? (a.variants[variantId] ?? 'A') : 'A';
    // A variant is as available as the worse of itself and its item.
    return own === 'U' || v === 'U' ? 'U' : own === 'L' || v === 'L' ? 'L' : 'A';
  };
  return combine(branches.map(state));
}

/** What a template shows: the badge to render (null = none) and whether the line can be added. */
export function availabilityView(menu: MenuData, item: Item, variantId: string | null = null): { state: Avail; badge: 'L' | 'U' | null; orderable: boolean } {
  const state = availabilityOf(menu, item, variantId);
  const v = variantId ? item.variants.find((x) => x.id === variantId) : undefined;
  let badge: 'L' | 'U' | null = state === 'A' ? null : state;
  if (item.hideBadge || v?.hideBadge || (badge === 'L' && !menu.index.display.showLimited)) badge = null;
  return { state, badge, orderable: state !== 'U' };
}
