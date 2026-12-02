/**
 * Pricing engine, display only (plan §8.2 item 2, §1.2, §9.2).
 * - Item / variant prices come from the snapshot: the selected branch's
 *   `prices_by_branch` on MERGED menus, else `price`; the active `offer_tl`
 *   interval (`from <= now < to`) replaces it and keeps the original as
 *   "was". No client discount math on items (rule M-2): the POS already
 *   computed every discounted price into `offer_tl`.
 * - Extras add at their (branch) price; a combo line costs `combo.price`.
 * - A hidden price (bit 8) is `null`: no label, and it is left out of totals
 *   (the total is then marked incomplete).
 * - Every total is an estimate («الإجمالي التقريبي»); the server never sees it.
 */
import { useMenu } from './store';
import type { MenuData } from './store';
import type { Item, Offer, OfferInterval, OfferRef, Variant } from './types';

export type Price = {
  /** Current unit price (the active offer price when one applies). */
  now: number;
  /** Pre-offer price when an auto offer applies, else null. */
  was: number | null;
  /** Public id of the applying offer card, else null. */
  offer: string | null;
};

const activeAt = (tl: OfferInterval[] | null, now: number): OfferInterval | null =>
  tl?.find((i) => (i.from === null || now >= i.from) && (i.to === null || now < i.to)) ?? null;

function priceOf(
  menu: MenuData,
  base: { price: number | null; pricesByBranch: Record<string, number> | null; offerTl: OfferInterval[] | null; offerTlByBranch: Record<string, OfferInterval[]> | null },
  now: number,
): Price | null {
  const b = menu.branch;
  const list = b && base.pricesByBranch && b in base.pricesByBranch ? base.pricesByBranch[b] : base.price;
  if (list === null || list === undefined) return null;
  // A present branch key wins even when empty (= no offer in that branch).
  const tl = b && base.offerTlByBranch && b in base.offerTlByBranch ? base.offerTlByBranch[b] : base.offerTl;
  const hit = activeAt(tl, now);
  return hit && hit.price < list ? { now: hit.price, was: list, offer: hit.offer } : { now: hit?.price ?? list, was: null, offer: hit?.offer ?? null };
}

/** Unit price of an item (no variant) or of one of its visible variants; null = price hidden. */
export function unitPrice(menu: MenuData, item: Item, variantId: string | null = null, now = Date.now()): Price | null {
  const visible = item.variants.filter((x) => x.visible !== false);
  if (variantId) {
    const v = visible.find((x) => x.id === variantId);
    return v ? priceOf(menu, v, now) : null;
  }
  if (visible.length) return null;
  return priceOf(menu, item, now);
}

/**
 * Card price of an item: its own price, or for an item with visible variants
 * the lowest variant price, flagged `from` when the variant prices differ
 * («يبدأ من»). Never falls back to dead parent `item.price` when visible
 * variants exist (pitfall 27). null = no price to show.
 */
export function displayPrice(menu: MenuData, item: Item, now = Date.now()): (Price & { from: boolean }) | null {
  const visible = item.variants.filter((v) => v.visible !== false);
  if (!visible.length) {
    const p = priceOf(menu, item, now);
    return p && { ...p, from: false };
  }
  const prices = visible.map((v: Variant) => priceOf(menu, v, now)).filter((p): p is Price => !!p);
  if (!prices.length) return null;
  const min = prices.reduce((a, b) => (b.now < a.now ? b : a));
  return { ...min, from: prices.some((p) => p.now !== min.now) };
}

/** Price of an extra (the selected branch's on MERGED menus). */
export function extraPrice(menu: MenuData, extraId: string): number | null {
  const x = menu.index.extras.find((e) => e.id === extraId);
  if (!x) return null;
  const b = menu.branch;
  return b && x.pricesByBranch && b in x.pricesByBranch ? x.pricesByBranch[b] : x.price;
}

/** Extras offered on an item (unknown ids ignored). */
export const extrasOf = (menu: MenuData, item: Item) => item.extras.map((id) => menu.index.extras.find((e) => e.id === id)).filter((e) => !!e);

// ── offers ──────────────────────────────────────────────────────────────────

/** Offers active now and in the selected branch (window + branch filter, plan §1.2 "Offer Cards"). */
export function activeOffers(menu: MenuData, now = Date.now()): Offer[] {
  return menu.index.offers.filter((o) => {
    if (o.window.from !== null && now < o.window.from) return false;
    if (o.window.to !== null && now >= o.window.to) return false;
    if (o.branches && menu.branch && !o.branches.includes(menu.branch)) return false;
    if (o.branches && menu.index.kind === 'BRANCH' && !o.branches.some((b) => menu.pointer.branches.includes(b))) return false;
    return true;
  });
}

/** Discount badge for a resolved price (from the linked offer card when actively discounted). */
export function discountBadgeForPrice(menu: MenuData, p: Price | null): { kind: 'PERCENT' | 'FIXED'; value: number } | null {
  if (!p?.offer || p.was === null) return null;
  const card = menu.index.offers.find((o) => o.id === p.offer);
  return card?.discount ? { kind: card.discount.kind, value: card.discount.value } : null;
}

/** Discount badge for an item whose price currently comes from an offer (from the linked card). */
export function discountBadge(menu: MenuData, item: Item, now = Date.now()): { kind: 'PERCENT' | 'FIXED'; value: number } | null {
  return discountBadgeForPrice(menu, displayPrice(menu, item, now));
}

/**
 * Combo price and its "was" value (G-10): Σ qty × current item price in the
 * same branch, only when every item is loaded and priced; else `was` = null.
 */
export function comboPrice(menu: MenuData, offer: Offer, now = Date.now()): { price: number; was: number | null } | null {
  if (!offer.combo) return null;
  let was = 0;
  for (const line of offer.combo.items) {
    const it = line.item ? menu.items[line.item] : undefined;
    const p = it ? (line.variant ? unitPrice(menu, it, line.variant, now) : displayPrice(menu, it, now)) : null;
    if (!p) return { price: offer.combo.price, was: null };
    was += p.now * line.qty;
  }
  return { price: offer.combo.price, was: was > offer.combo.price ? round2(was) : null };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

// ── cart reads ──────────────────────────────────────────────────────────────

/** A cart line as pricing sees it (core/cart.ts CartLine is assignable to it). */
export type PricedLineInput = { itemId: string; variantId?: string | null; extraIds: string[]; qty: number; comboOfferId?: string | null };

/** Unit price of one cart line incl. extras; null = not priced (hidden price, or item not loaded yet). */
export function lineUnit(menu: MenuData, line: PricedLineInput, now = Date.now()): number | null {
  if (line.comboOfferId) {
    const o = menu.index.offers.find((x) => x.id === line.comboOfferId);
    return o?.combo ? o.combo.price : null;
  }
  const it = menu.items[line.itemId];
  const p = it ? unitPrice(menu, it, line.variantId ?? null, now) : null;
  if (!p) return null;
  let sum = p.now;
  for (const x of line.extraIds) {
    const xp = extraPrice(menu, x);
    if (xp !== null) sum += xp;
  }
  return round2(sum);
}

/** Estimated cart total; `complete: false` when a line has no price (it is left out). */
export function cartTotal(menu: MenuData, lines: readonly PricedLineInput[], now = Date.now()): { total: number; complete: boolean; priced: boolean } {
  let total = 0;
  let complete = true;
  let priced = false;
  for (const l of lines) {
    const u = lineUnit(menu, l, now);
    if (u === null) complete = false;
    else {
      total += u * l.qty;
      priced = true;
    }
  }
  return { total: round2(total), complete, priced };
}

/** SPEND_THRESHOLD progress (ThresholdMeter): how far the estimated total is from `spend.min`. */
export function thresholds(menu: MenuData, lines: readonly PricedLineInput[], now = Date.now()) {
  const { total } = cartTotal(menu, lines, now);
  return activeOffers(menu, now)
    .filter((o) => o.spend)
    .map((o) => ({ offer: o, min: o.spend!.min, total, remaining: round2(Math.max(0, o.spend!.min - total)), reached: total >= o.spend!.min, progress: o.spend!.min > 0 ? Math.min(1, total / o.spend!.min) : 1 }));
}

const matches = (ref: OfferRef, line: PricedLineInput) => !line.comboOfferId && ref.item === line.itemId && (!ref.variant || ref.variant === line.variantId);

/** GIFT trigger hints: how many trigger units the cart has vs. needs. */
export function giftHints(menu: MenuData, lines: readonly PricedLineInput[], now = Date.now()) {
  return activeOffers(menu, now)
    .filter((o) => o.gift)
    .map((o) => {
      const t = o.gift!.trigger;
      const have = lines.filter((l) => !l.comboOfferId && (t.any || matches(t, l))).reduce((n, l) => n + l.qty, 0);
      return { offer: o, have, need: t.qty, met: have >= t.qty };
    });
}

/** Hook form for templates: the card price of an item in the current menu state. */
export function usePrice(item: Item | null) {
  const menu = useMenu();
  return menu && item ? displayPrice(menu, item) : null;
}
