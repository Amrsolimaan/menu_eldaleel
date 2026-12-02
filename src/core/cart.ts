/**
 * One cart store for every template (plan §8.2 item 1, §9.1 rule 7): the
 * Restaurant tray, Retail register, Boutique bag and Universal pill all read
 * it through `useCart()`; templates never hold cart state.
 * - Line key = item | variant | sorted extras | note hash, so the same choice
 *   adds up instead of duplicating.
 * - A combo line is `{itemId: <combo offer id>, comboOfferId: <same id>}`.
 * - Weight items (`frac`) take quantities in 0.25 steps; others whole units.
 * - Lines whose item or variant is unavailable (`U`) are refused.
 * - Persisted per menu in sessionStorage: a new browser session starts empty.
 */
import { useSyncExternalStore } from 'react';
import { availabilityOf } from './availability';
import { getMenuState } from './store';

export type CartLine = {
  key: string;
  itemId: string;
  variantId?: string;
  extraIds: string[];
  qty: number;
  note?: string;
  comboOfferId?: string;
};

export type CartInput = Omit<CartLine, 'key' | 'qty'> & { qty?: number };

const MAX_LINES = 50;
const MAX_QTY = 99;
const NOTE_MAX = 140;
const PREFIX = 'ed_menu_cart:';

let menuKey: string | null = null;
let lines: readonly CartLine[] = [];
const listeners = new Set<() => void>();

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function lineKey(l: Pick<CartLine, 'itemId' | 'variantId' | 'extraIds' | 'note' | 'comboOfferId'>): string {
  if (l.comboOfferId) return `c:${l.comboOfferId}`;
  return [l.itemId, l.variantId ?? '', [...l.extraIds].sort().join('+'), l.note ? hash(l.note) : ''].join('|');
}

function isFrac(itemId: string): boolean {
  const s = getMenuState();
  return s.status === 'ready' && s.data.items[itemId]?.frac === true;
}

/** Clamp a quantity to the item's step (0.25 for weight items, 1 otherwise). */
function clampQty(itemId: string, qty: number): number {
  const step = isFrac(itemId) ? 0.25 : 1;
  const q = Math.round(qty / step) * step;
  return Math.min(MAX_QTY, Math.max(0, q));
}

function commit(next: readonly CartLine[]): void {
  lines = next;
  if (menuKey) {
    try {
      window.sessionStorage.setItem(PREFIX + menuKey, JSON.stringify(next));
    } catch {
      /* storage blocked: cart lives for this page only */
    }
  }
  listeners.forEach((l) => l());
}

/** Binds the cart to a menu and restores its saved lines (called by the loader). */
export function bindCart(key: string): void {
  if (menuKey === key) return;
  menuKey = key;
  let restored: CartLine[] = [];
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(PREFIX + key) ?? '[]');
    if (Array.isArray(raw)) {
      restored = raw
        .filter((l) => l && typeof l.itemId === 'string' && typeof l.qty === 'number' && l.qty > 0 && Array.isArray(l.extraIds))
        .slice(0, MAX_LINES)
        .map((l) => ({ ...l, key: lineKey(l) }));
    }
  } catch {
    /* corrupt or blocked: start empty */
  }
  lines = restored;
  listeners.forEach((l) => l());
}

/** Can this item / variant be added right now (not `U`)? Unknown (unloaded) items cannot. */
export function canAdd(itemId: string, variantId?: string): boolean {
  const s = getMenuState();
  if (s.status !== 'ready') return false;
  const item = s.data.items[itemId];
  if (!item) return false;
  const visible = item.variants.filter((v) => v.visible !== false);
  if (visible.length) {
    if (!variantId || !visible.some((v) => v.id === variantId)) return false;
  } else if (variantId) {
    return false;
  }
  return availabilityOf(s.data, item, variantId ?? null) !== 'U';
}

/** Adds a line (or more of the same line). Returns false when refused (unavailable, full cart). */
export function add(input: CartInput): boolean {
  if (!input.comboOfferId && !canAdd(input.itemId, input.variantId)) return false;
  const note = input.note?.trim().slice(0, NOTE_MAX) || undefined;
  const base = { ...input, note, extraIds: [...new Set(input.extraIds)] };
  const key = lineKey(base);
  const qty = clampQty(input.itemId, input.qty ?? (isFrac(input.itemId) ? 0.5 : 1));
  if (qty <= 0) return false;
  const at = lines.findIndex((l) => l.key === key);
  if (at >= 0) {
    commit(lines.map((l, i) => (i === at ? { ...l, qty: clampQty(l.itemId, l.qty + qty) } : l)));
    return true;
  }
  if (lines.length >= MAX_LINES) return false;
  commit([...lines, { key, itemId: base.itemId, variantId: base.variantId, extraIds: base.extraIds, qty, note, comboOfferId: base.comboOfferId }]);
  return true;
}

/** Sets a line's quantity (0 removes it). */
export function update(key: string, qty: number): void {
  commit(lines.flatMap((l) => {
    if (l.key !== key) return [l];
    const q = clampQty(l.itemId, qty);
    return q > 0 ? [{ ...l, qty: q }] : [];
  }));
}

export function remove(key: string): void {
  commit(lines.filter((l) => l.key !== key));
}

export function clear(): void {
  commit([]);
}

export const getCart = (): readonly CartLine[] => lines;

export function subscribeCart(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const EMPTY: readonly CartLine[] = [];

/** Cart lines for components (re-renders on every cart change). */
export function useCart(): readonly CartLine[] {
  return useSyncExternalStore(subscribeCart, getCart, () => EMPTY);
}

/** Total quantity (weight items count as one line each). */
export const cartCount = (l: readonly CartLine[]) => l.reduce((n, x) => n + (isFrac(x.itemId) ? 1 : x.qty), 0);
